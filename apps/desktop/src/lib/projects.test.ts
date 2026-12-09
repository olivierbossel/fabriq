import { createQuote, sampleSwissWorkshop, type DesignV1Input, type Quote } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { sampleProject } from "../sample-project";
import { localProjectStore, quoteFields } from "./projects";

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

const input = (name: string) => ({ name, customer: "Muller", notes: "", design: sampleProject.design });
const quote = (at: string, channel = "pro"): Quote =>
  createQuote(sampleProject.design, sampleSwissWorkshop, { market: "CH", channel, now: at });

describe("browser project store", () => {
  it("creates, lists (most recently changed first), updates and gets projects", async () => {
    const s = store();
    const a = await s.create(input("  Kitchen Muller "));
    await s.create(input("Wardrobe"));
    expect(a.name).toBe("Kitchen Muller");
    expect(a.design).toEqual(sampleProject.design);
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

  it("keeps the thumbnail of a project", async () => {
    const s = store();
    const a = await s.create(input("A"));
    await s.update(a.id, { thumbnail: "data:image/png;base64,AAAA" });
    expect((await s.list())[0]).toMatchObject({ thumbnail: "data:image/png;base64,AAAA", filePath: null, fileMissing: false });
  });
});
