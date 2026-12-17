import { createQuote, LEGACY_MEUBLE_ID, meubleDesign, projectOf, sampleSwissWorkshop, type DesignV1Input, type Quote } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../sample-project";
import { currentMeubleDesign, localProjectStore, meubleSource, quoteFields, type ProjectAsset } from "./projects";

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), map: m };
}

/** A store whose clock advances one second per call, so orderings are deterministic. */
function store(storage = memoryStorage()) {
  let t = Date.parse("2026-12-04T10:00:00Z");
  let n = 0;
  return localProjectStore(storage, () => new Date((t += 1000)), () => `id${++n}`);
}

const input = (name: string) => ({ name, customer: "Muller", notes: "", design: projectOf(sampleDesign, name) });
const quote = (at: string, channel = "pro"): Quote =>
  createQuote(sampleDesign, sampleSwissWorkshop, { market: "CH", channel, now: at });

describe("browser project store", () => {
  it("creates, lists (most recently changed first), updates and gets projects", async () => {
    const s = store();
    const a = await s.create(input("  Kitchen Muller "));
    await s.create(input("Wardrobe"));
    expect(a.name).toBe("Kitchen Muller");
    expect(meubleDesign(a.design, LEGACY_MEUBLE_ID)).toEqual(sampleDesign);
    expect((await s.list()).map((p) => p.name)).toEqual(["Wardrobe", "Kitchen Muller"]);
    const a2 = await s.update(a.id, { name: "Kitchen Müller", notes: "2nd floor" });
    expect([a2.name, a2.customer, a2.notes]).toEqual(["Kitchen Müller", "Muller", "2nd floor"]);
    expect((await s.list())[0]!.id).toBe(a.id);
    expect(await s.get("nope")).toBeNull();
  });

  it("refuses an empty name", async () => {
    const s = store();
    await expect(s.create(input(" "))).rejects.toThrow("name");
    const a = await s.create(input("A"));
    await expect(s.update(a.id, { name: "" })).rejects.toThrow("name");
  });

  it("numbers quotes per project and lists them newest first", async () => {
    const s = store();
    const a = await s.create(input("A"));
    const b = await s.create(input("B"));
    const q1 = await s.createQuote(a.id, quote("2026-12-04T10:00:00Z"));
    const q2 = await s.createQuote(a.id, quote("2026-12-04T11:00:00Z", "b2c"));
    const qb = await s.createQuote(b.id, quote("2026-12-04T12:00:00Z"));
    expect([q1.number, q2.number, qb.number]).toEqual([1, 2, 1]);
    expect(q2).toMatchObject({ market: "CH", currency: "CHF", channel: "b2c", profileId: sampleSwissWorkshop.id });
    expect(q1.gross).toBe(quote("2026-12-04T10:00:00Z").price!.gross);
    expect((await s.listQuotes(a.id)).map((q) => q.number)).toEqual([2, 1]);
    expect((await s.list()).find((p) => p.id === a.id)!.quoteCount).toBe(2);
  });

  it("returns the quote JSON exactly as stored", async () => {
    const s = store();
    const a = await s.create(input("A"));
    const q = quote("2026-12-04T10:00:00Z");
    const stored = await s.createQuote(a.id, q);
    const back = (await s.getQuote(stored.id))!;
    expect(back.quoteJson).toBe(JSON.stringify(q));
    expect(back.quote).toEqual(JSON.parse(JSON.stringify(q)));
  });

  it("refuses something that is not a quote, or an unknown project", async () => {
    const s = store();
    const a = await s.create(input("A"));
    await expect(s.createQuote(a.id, {} as Quote)).rejects.toThrow("missing");
    await expect(s.createQuote("nope", quote("2026-12-04T10:00:00Z"))).rejects.toThrow("no project");
  });

  it("duplicates a project without its quotes", async () => {
    const s = store();
    const a = await s.create({ ...input("Wall unit"), notes: "oak" });
    await s.createQuote(a.id, quote("2026-12-04T10:00:00Z"));
    const c = await s.duplicate(a.id, "Wall unit (copy)");
    expect(c.id).not.toBe(a.id);
    expect([c.name, c.customer, c.notes]).toEqual(["Wall unit (copy)", "Muller", "oak"]);
    expect(c.design).toEqual(a.design);
    expect(await s.listQuotes(c.id)).toEqual([]);
    expect((await s.createQuote(c.id, quote("2026-12-04T10:00:00Z"))).number).toBe(1);
  });

  it("deletes a project with its quotes", async () => {
    const s = store();
    const a = await s.create(input("A"));
    const b = await s.create(input("B"));
    const q = await s.createQuote(a.id, quote("2026-12-04T10:00:00Z"));
    await s.createQuote(b.id, quote("2026-12-04T10:00:00Z"));
    expect(await s.remove(a.id)).toBe(true);
    expect(await s.remove(a.id)).toBe(false);
    expect(await s.getQuote(q.id)).toBeNull();
    expect((await s.list()).map((p) => p.name)).toEqual(["B"]);
    expect(await s.listQuotes(b.id)).toHaveLength(1);
  });

  it("seeds only once, even after every project was deleted", async () => {
    const storage = memoryStorage();
    const s = store(storage);
    const p = (await s.seed(input("Sample")))!;
    expect(await s.seed(input("Sample"))).toBeNull();
    await s.remove(p.id);
    expect(await store(storage).seed(input("Sample"))).toBeNull();
    expect(await s.list()).toEqual([]);
  });

  it("keeps the data across store instances and refuses a newer document", async () => {
    const storage = memoryStorage();
    await store(storage).create(input("Kept"));
    expect((await store(storage).list()).map((p) => p.name)).toEqual(["Kept"]);
    storage.setItem("timbr.projects", JSON.stringify({ schemaVersion: 99, seeded: true, projects: [], quotes: [] }));
    await expect(store(storage).list()).rejects.toThrow("newer version");
  });
});

describe("quoteFields", () => {
  it("reads a quote without price", () => {
    const blocked: DesignV1Input = { schemaVersion: 1, cabinets: [{ id: "c1", width: 9000, height: 2000, depth: 600, columns: [{ sections: [{ kind: "open", shelves: 0 }] }] }] };
    const q = createQuote(blocked, sampleSwissWorkshop, { market: "CH", channel: "pro", now: "2026-12-04T10:00:00Z" });
    expect(q.price).toBeNull();
    expect(quoteFields(JSON.parse(JSON.stringify(q))).gross).toBeNull();
  });
});

describe("project assets (browser preview store)", () => {
  it("keeps the same bytes once, copies them with a duplicate and drops them with the last project", async () => {
    const { localProjectStore: make, memoryAssetBlobs } = await import("./projects");
    const blobs = memoryAssetBlobs();
    const s = make(memoryStorage(), undefined, undefined, blobs);
    const a = await s.create(input("A"));
    const bytes = new Uint8Array([9, 8, 7]);
    const x = await s.addAsset(a.id, { name: "plan.png", mediaType: "image/png", role: "source", bytes });
    await s.addAsset(a.id, { name: "again.png", mediaType: "image/png", role: "source", bytes });
    expect((await s.listAssets(a.id)).map((f) => f.name)).toEqual(["plan.png"]);
    expect(x.size).toBe(3);
    const b = await s.duplicate(a.id, "B");
    expect(b.filePath).toBeNull();
    expect(await s.readAsset(b.id, x.sha256)).toEqual(bytes);
    await s.remove(a.id);
    expect(await blobs.get(x.sha256)).toEqual(bytes);
    await s.remove(b.id);
    expect(await blobs.get(x.sha256)).toBeNull();
    await expect(s.readAsset(b.id, x.sha256)).rejects.toThrow();
  });

  it("links an asset to a meuble, and keeps the first meuble given for the same bytes", async () => {
    const s = store();
    const a = await s.create(input("A"));
    const bytes = new Uint8Array([1, 2]);
    expect((await s.addAsset(a.id, { name: "p.png", mediaType: "image/png", role: "source", bytes, meubleId: "m_x" })).meubleId).toBe("m_x");
    expect((await s.addAsset(a.id, { name: "p.png", mediaType: "image/png", role: "source", bytes, meubleId: "m_y" })).meubleId).toBe("m_x");
    const other = await s.addAsset(a.id, { name: "q.png", mediaType: "image/png", role: "source", bytes: new Uint8Array([3]) });
    expect(other.meubleId).toBeNull();
    expect(await s.setAssetMeuble(a.id, other.sha256, "m_z")).toBe(true);
    expect((await s.listAssets(a.id)).map((x) => x.meubleId)).toEqual(["m_x", "m_z"]);
    expect(await s.setAssetMeuble(a.id, "0".repeat(64), "m_z")).toBe(false);
  });

  it("keeps the thumbnail of a project", async () => {
    const s = store();
    const a = await s.create(input("A"));
    await s.update(a.id, { thumbnail: "data:image/png;base64,AAAA" });
    expect((await s.list())[0]).toMatchObject({ thumbnail: "data:image/png;base64,AAAA", filePath: null, fileMissing: false });
  });
});

describe("stored designs", () => {
  it("reads a project stored with a version 2 (or 1) design as one meuble named after it", async () => {
    const storage = memoryStorage();
    const doc = { schemaVersion: 1, seeded: true, quotes: [], projects: [{ id: "old", name: "Hall", customer: "", notes: "", designJson: JSON.stringify(sampleDesign), createdAt: "t", updatedAt: "t" }] };
    storage.setItem("timbr.projects", JSON.stringify(doc));
    const p = (await store(storage).get("old"))!;
    expect(p.design.schemaVersion).toBe(3);
    expect(p.design.meubles.map((m) => [m.id, m.name])).toEqual([[LEGACY_MEUBLE_ID, "Hall"]]);
    expect(meubleDesign(p.design, LEGACY_MEUBLE_ID)).toEqual(sampleDesign);
    // Saved again, it is version 3.
    await store(storage).update("old", { design: p.design });
    expect(JSON.parse(JSON.parse(storage.getItem("timbr.projects")!).projects[0].designJson).schemaVersion).toBe(3);
  });

  it("gives library jobs and quotes one design: a project's meubles side by side", () => {
    const two = projectOf(sampleDesign, "A");
    const flat = currentMeubleDesign({ ...two, meubles: [...two.meubles, { ...two.meubles[0]!, id: "m_b", name: "B" }] });
    expect(flat.cabinets.map((c) => c.id)).toEqual(["1.c1", "2.c1"]);
    expect(currentMeubleDesign(sampleDesign)).toBe(sampleDesign);
  });
});

describe("a meuble's source drawing", () => {
  const asset = (sha: string, meubleId: string | null = null): ProjectAsset => ({ sha256: sha, name: sha, mediaType: "image/png", size: 1, role: "source", addedAt: "t", meubleId });
  it("is the one it names, else one linked to it, else (one meuble) the project's first", () => {
    const list = [asset("a"), asset("b", "m_2"), asset("c")];
    expect(meubleSource(list, { id: "m_1", sourceAssetSha: "c" }, false)?.sha256).toBe("c");
    expect(meubleSource(list, { id: "m_2" }, false)?.sha256).toBe("b");
    expect(meubleSource(list, { id: "m_1" }, true)?.sha256).toBe("a");
    expect(meubleSource(list, { id: "m_3" }, false)).toBeNull();
  });
});

describe("what is saved", () => {
  const bytes = (n: number) => ({ name: `${n}.png`, mediaType: "image/png", role: "render" as const, bytes: new Uint8Array([n]) });

  it("a change waits for save; undone or discarded, the project is as it was", async () => {
    const s = store();
    const p = await s.create(input("Kitchen"));
    expect(p.unsaved).toBe(false);
    expect((await s.update(p.id, { design: projectOf(sampleDesign, "B") })).unsaved).toBe(true);
    expect((await s.list())[0]!.unsaved).toBe(true);
    expect(await s.update(p.id, { design: p.design })).toEqual(p); // undone
    await s.update(p.id, { scene: { ...p.scene, thumbnailRender: "r1" }, thumbnail: "data:image/png;base64,AAAA" });
    expect(await s.discard(p.id)).toEqual(p);
    await s.update(p.id, { design: projectOf(sampleDesign, "C") });
    expect((await s.save(p.id)).unsaved).toBe(false);
    expect((await s.discard(p.id)).design.meubles[0]!.name).toBe("C");
  });

  it("keeps the files the draft or the saved project names", async () => {
    const s = store();
    const p = await s.create(input("Kitchen"));
    const old = (await s.addAsset(p.id, bytes(1))).sha256;
    await s.save(p.id);
    await s.removeAsset(p.id, old);
    const added = (await s.addAsset(p.id, bytes(2))).sha256;
    await s.discard(p.id);
    expect((await s.listAssets(p.id)).map((a) => a.sha256)).toEqual([old]);
    expect(await s.readAsset(p.id, old)).toEqual(new Uint8Array([1]));
    await expect(s.readAsset(p.id, added)).rejects.toThrow();
  });

  it("a name is saved at once, with or without a draft", async () => {
    const s = store();
    const p = await s.create(input("Kitchen"));
    expect((await s.update(p.id, { name: "Bath" })).unsaved).toBe(false);
    await s.update(p.id, { design: projectOf(sampleDesign, "B") });
    expect((await s.update(p.id, { name: "Hall", notes: "x" })).unsaved).toBe(true);
    expect(await s.discard(p.id)).toMatchObject({ name: "Hall", notes: "x", design: p.design });
  });
});
