import { migrateDesign } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { currentJob, emptyJob, localLibraryStore, memoryBlobStore, sha256Hex, type JobInput } from "./store";

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), map: m };
}
function store() {
  let t = Date.parse("2026-12-04T10:00:00Z");
  let n = 0;
  const blobs = memoryBlobStore();
  return { blobs, s: localLibraryStore(memoryStorage(), blobs, () => new Date((t += 1000)), () => `id${++n}`) };
}
const v1 = { schemaVersion: 1 as const, cabinets: [{ id: "c1", width: 1800, height: 900, depth: 450, columns: [{ sections: [{ kind: "open" as const, shelves: 2 }] }] }] };
const design = migrateDesign(v1);
const job = (title: string, o: Partial<JobInput> = {}): JobInput => ({ ...emptyJob(title), customer: " Muller ", currency: "chf", tags: ["Oak", "oak", " sideboard "], ...o });
const bytes = (s: string) => new TextEncoder().encode(s);

describe("browser library store", () => {
  it("creates, lists (dated first, newest first), updates and checks jobs", async () => {
    const { s } = store();
    const a = await s.create(job("Sideboard Muller"));
    expect(a).toMatchObject({ id: "id1", customer: "Muller", currency: "CHF", tags: ["oak", "sideboard"], status: "draft", files: [] });
    await s.create(job("Wardrobe Rossi", { date: "2025-03-14" }));
    expect((await s.list()).map((j) => j.title)).toEqual(["Wardrobe Rossi", "Sideboard Muller"]);
    const b = await s.update(a.id, job("Sideboard Muller", { status: "reviewed", design, actualPrice: 3400 }));
    expect(b).toMatchObject({ status: "reviewed", actualPrice: 3400, design, createdAt: a.createdAt });
    expect(b.updatedAt > a.updatedAt).toBe(true);
    await expect(s.create(job("  "))).rejects.toThrow("title");
    await expect(s.create(job("x", { actualPrice: -1 }))).rejects.toThrow("positive");
    await expect(s.update("nope", job("x"))).rejects.toThrow("no job");
  });

  it("stores a document once by content and reads it back", async () => {
    const { s, blobs } = store();
    const a = await s.create(job("A"));
    const b = await s.create(job("B"));
    const r = await s.addFile(a.id, { name: "offerte.pdf", mediaType: "application/pdf", kind: "quote", bytes: bytes("%PDF quote") });
    expect("file" in r).toBe(true);
    if (!("file" in r)) return;
    expect(r.file).toMatchObject({ jobId: a.id, size: 10, kind: "quote", hasText: false, sha256: await sha256Hex(bytes("%PDF quote")) });
    expect(new TextDecoder().decode(await s.readFile(r.file.id))).toBe("%PDF quote");
    expect(await s.addFile(b.id, { name: "copy.pdf", mediaType: "application/pdf", kind: "quote", bytes: bytes("%PDF quote") }))
      .toEqual({ duplicate: { jobId: a.id, jobTitle: "A", fileId: r.file.id } });
    expect(blobs.size()).toBe(1);
    await s.setFileText(r.file.id, "Offerte 2025-114");
    expect(await s.fileText(r.file.id)).toBe("Offerte 2025-114");
    expect((await s.get(a.id))!.files[0]!.hasText).toBe(true);
    await expect(s.addFile(a.id, { name: "x", mediaType: "", kind: "nonsense" as never, bytes: bytes("1") })).rejects.toThrow("kind");
  });

  it("deleting a job removes its documents and vectors", async () => {
    const { s, blobs } = store();
    const a = await s.create(job("A"));
    await s.addFile(a.id, { name: "a.png", mediaType: "image/png", kind: "drawing", bytes: bytes("png") });
    await s.setEmbedding(a.id, "bge-m3", [1, 0], "h1");
    expect(await s.remove(a.id)).toBe(true);
    expect(blobs.size()).toBe(0);
    expect(await s.embeddingHashes("bge-m3")).toEqual({});
    expect(await s.remove(a.id)).toBe(false);
  });

  it("ranks vectors by cosine distance, per model and size", async () => {
    const { s } = store();
    const ids: string[] = [];
    for (const [t, v] of [["east", [1, 0]], ["north-east", [0.7, 0.7]], ["north", [0, 1]], ["west", [-1, 0]]] as const) {
      const j = await s.create(job(t));
      ids.push(j.id);
      await s.setEmbedding(j.id, "m1", [...v], "h");
    }
    await s.setEmbedding(ids[3]!, "m2", [1, 0], "h");
    await s.setEmbedding(ids[2]!, "m1", [0, 1], "h2");
    const hits = await s.vectorSearch("m1", [1, 0.1], 3);
    expect(hits.map((h) => h.jobId)).toEqual([ids[0], ids[1], ids[2]]);
    expect(hits[0]!.distance).toBeCloseTo(1 - 1 / Math.sqrt(1.01), 6);
    expect(await s.vectorSearch("m1", [1, 0, 0], 3)).toEqual([]);
    expect(await s.embeddingHashes("m1")).toMatchObject({ [ids[2]!]: "h2" });
    await expect(s.setEmbedding(ids[0]!, "m1", [], "h")).rejects.toThrow();
  });

  it("loads a job stored with a version 1 design as version 2, guessed paths included", () => {
    const stored = { ...emptyJob("Old"), design: v1 as never, extraction: {
      status: "ok" as const, at: "", notes: [], designProblems: [], guesses: { fields: [], design: ["cabinets.0.depth", "cabinets.0.columns.0.sections.0.shelves"] },
    } };
    const job = currentJob(stored);
    expect(job.design).toEqual(design);
    expect(job.extraction!.guesses.design).toEqual(["cabinets.0.depth", "cabinets.0.columns.0.root.elements"]);
    expect(currentJob(job)).toBe(job);
  });

  it("calibration set: reviewed jobs with a design and a price or cost", async () => {
    const { s } = store();
    const keep = await s.create(job("reviewed with cost", { status: "reviewed", design, actualCost: 1200 }));
    await s.create(job("reviewed without price", { status: "reviewed", design }));
    await s.create(job("draft with price", { design, actualPrice: 2000 }));
    expect((await s.calibrationSet()).map((j) => j.id)).toEqual([keep.id]);
  });
});
