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
