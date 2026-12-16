import { sampleSwissWorkshop, type CompanyProfileInput } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { applyProfile, exportName, localProfileStore } from "./profiles";

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), map: m };
}

function store(storage = memoryStorage()) {
  let t = Date.parse("2026-12-04T10:00:00Z");
  return localProfileStore(storage, () => new Date((t += 1000)));
}

const withPrice = (price: number): CompanyProfileInput => {
  const p = structuredClone(sampleSwissWorkshop);
  p.boards[0]!.sheetPrice = price;
  return p;
};

describe("browser profile store", () => {
  it("seeds the sample once as version 1", async () => {
    const s = store();
    expect(await s.current()).toBeNull();
    const v1 = await s.seed(sampleSwissWorkshop, "Sample");
    expect(v1).toMatchObject({ version: 1, profileId: "atelier-demo", name: sampleSwissWorkshop.name, note: "Sample", publishedAt: expect.stringMatching(/^2026-12-04T10:00:0/) });
    expect(v1!.profile).toEqual(sampleSwissWorkshop);
    expect(await s.seed(sampleSwissWorkshop, "Sample")).toBeNull();
    expect(await s.versions()).toHaveLength(1);
  });

  it("keeps one draft and publishes it as the next version", async () => {
    const s = store();
    await s.seed(sampleSwissWorkshop, "");
    expect(await s.getDraft()).toBeNull();
    await s.saveDraft(withPrice(80), 1);
    const d = await s.saveDraft(withPrice(82), 1);
    expect(d.basedOn).toBe(1);
    expect((await s.getDraft())!.profile.boards[0]!.sheetPrice).toBe(82);
    const v2 = await s.publish(d.profile, "  New sheet prices ");
    expect(v2).toMatchObject({ version: 2, note: "New sheet prices" });
    expect(v2.profile.version).toBe(2);
    expect(await s.getDraft()).toBeNull();
    expect((await s.current())!.version).toBe(2);
    expect((await s.versions()).map((v) => v.version)).toEqual([2, 1]);
    expect((await s.getVersion(1))!.profile.boards[0]!.sheetPrice).toBe(78);
    expect(await s.getVersion(9)).toBeNull();
  });

  it("discards the draft", async () => {
    const s = store();
    await s.seed(sampleSwissWorkshop, "");
    await s.saveDraft(withPrice(1), 1);
    await s.discardDraft();
    expect(await s.getDraft()).toBeNull();
    expect((await s.current())!.profile.boards[0]!.sheetPrice).toBe(78);
  });

  it("refuses what is not a profile", async () => {
    const s = store();
    await expect(s.seed([] as unknown as CompanyProfileInput, "")).rejects.toThrow(/not an object/);
    await expect(s.publish({ id: "x" } as unknown as CompanyProfileInput, "")).rejects.toThrow(/name/);
    expect(await s.versions()).toEqual([]);
  });

  it("refuses a document from a newer version", async () => {
    const storage = memoryStorage();
    storage.setItem("timbr.profiles", JSON.stringify({ schemaVersion: 9, versions: [], draft: null }));
    await expect(store(storage).current()).rejects.toThrow(/newer version/);
  });
});

describe("exportName", () => {
  it("names the file after the profile", () => {
    expect(exportName({ id: "atelier-demo" })).toBe("profile-atelier-demo.json");
    expect(exportName({ id: "Atelier Müller/2" })).toBe("profile-Atelier-Müller-2.json");
    expect(exportName({})).toBe("profile-profile.json");
  });
});

describe("applyProfile", () => {
  const sample = sampleSwissWorkshop as unknown as CompanyProfileInput;

  it("puts an edited profile in use and drops the edits that change nothing", async () => {
    const store = localProfileStore(memoryStorage());
    await store.seed(sample, "seed");
    const v1 = (await store.current())!;
    await store.saveDraft(v1.profile, 1);
    // Same as the profile in use: no snapshot, the leftover edits are dropped.
    expect(await applyProfile(store, v1.profile)).toBeNull();
    expect(await store.getDraft()).toBeNull();
    expect((await store.versions()).length).toBe(1);
    // Changed: stored as the next snapshot, now the one in use, and the edits are gone.
    const edited = { ...v1.profile, name: "Atelier modifié" } as CompanyProfileInput;
    await store.saveDraft(edited, 1);
    const v2 = await applyProfile(store, edited);
    expect(v2?.version).toBe(2);
    expect((await store.current())!.name).toBe("Atelier modifié");
    expect(await store.getDraft()).toBeNull();
  });
});

describe("several profiles", () => {
  it("a store from before becomes the first profile, with its edits", async () => {
    const storage = memoryStorage();
    const row = { version: 3, profileId: "atelier-demo", name: "Atelier", publishedAt: "2026-12-04T10:00:00Z", note: "", profileJson: JSON.stringify(sampleSwissWorkshop) };
    storage.setItem("timbr.profiles", JSON.stringify({ schemaVersion: 1, versions: [row], draft: { basedOn: 3, updatedAt: "2026-12-04T10:00:00Z", profileJson: JSON.stringify(withPrice(80)) } }));
    const s = store(storage);
    expect(await s.slots()).toMatchObject([{ name: "Atelier", active: true, shared: null }]);
    expect((await s.current())!.version).toBe(3);
    expect((await s.getDraft())!.profile.boards[0]!.sheetPrice).toBe(80);
  });

  it("each has its own versions and edits; numbers are never used twice", async () => {
    const s = store();
    await s.seed(sampleSwissWorkshop, "");
    const [first] = await s.slots();
    const second = await s.createSlot({ name: "Cuisines", profile: withPrice(50), settings: { theme: "dark" }, shared: null });
    expect((await s.current())!.profile.boards[0]!.sheetPrice).toBe(sampleSwissWorkshop.boards[0]!.sheetPrice);
    await s.activateSlot(second.id);
    expect(await s.versions()).toMatchObject([{ version: 2 }]);
    await s.saveDraft(withPrice(51), 2);
    await s.activateSlot(first!.id);
    expect(await s.getDraft()).toBeNull();
    expect((await s.publish(withPrice(60), "")).version).toBe(3);
    await expect(s.removeSlot(first!.id)).rejects.toThrow("in_use");
    await s.removeSlot(second.id);
    expect(await s.slots()).toHaveLength(1);
    // A quote made with it still finds its version; taken again from the folder, it comes back.
    expect((await s.getVersion(2))!.profile.boards[0]!.sheetPrice).toBe(50);
    await s.createSlot({ id: second.id, name: "Cuisines", profile: withPrice(70), settings: {}, shared: null });
    expect((await s.slotProfile(second.id))!.profile.boards[0]!.sheetPrice).toBe(70);
  });
});
