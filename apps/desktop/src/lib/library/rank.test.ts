import { migrateDesign, parseProfile, sampleSwissWorkshop, type DesignInput, type DesignV1Input } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { designSummary, jobText, textHash } from "./job-text";
import { filterJobs, priceSanity, searchJobs, similarJobs, words, type Ranked } from "./rank";
import { emptyJob, type Job } from "./store";

const profile = parseProfile(sampleSwissWorkshop);
const cab = (width: number, height: number, depth: number, columns: DesignV1Input["cabinets"][number]["columns"]): DesignInput =>
  migrateDesign({ schemaVersion: 1, cabinets: [{ id: "c1", width, height, depth, columns }] });
const door = (side: "left" | "right" | "double", shelves = 1) => ({ sections: [{ kind: "door" as const, door: side, shelves }] });
const drawers = (n: number) => ({ sections: [{ kind: "drawers" as const, drawers: n }] });

const sideboard = cab(1800, 900, 450, [door("left"), drawers(4), door("right")]);
let n = 0;
const job = (title: string, o: Partial<Job> = {}): Job => ({
  ...emptyJob(title), id: `j${++n}`, status: "reviewed", currency: "CHF", createdAt: "", updatedAt: "", files: [], ...o,
});
const jobs: Job[] = [
  job("Oak sideboard Muller", { design: cab(1900, 900, 450, [door("left"), drawers(3), door("right")]), actualPrice: 3400, tags: ["sideboard", "oak"], date: "2025-05-02" }),
  job("White wardrobe Rossi", { design: cab(1000, 2200, 600, [door("left", 4), door("right", 2)]), actualPrice: 2900, tags: ["wardrobe"], date: "2025-03-14" }),
  job("Low sideboard Weber", { design: cab(1600, 800, 420, [door("left"), drawers(4), door("right")]), actualPrice: 2600, tags: ["sideboard"], date: "2024-11-20" }),
  job("Draft sideboard", { status: "draft", design: sideboard, actualPrice: 100 }),
  job("Quote without design", { tags: ["kitchen"], notes: "Küche mit Eiche" }),
];

describe("similar jobs", () => {
  it("structure only: reviewed jobs with a design, best first, from 0.5 (pinned scores)", () => {
    const r = similarJobs({ jobs, design: sideboard, profile });
    expect(r.map((x) => [x.job.title, x.score])).toEqual([
      ["Oak sideboard Muller", 0.9675],
      ["Low sideboard Weber", 0.9133],
      ["White wardrobe Rossi", 0.5083],
    ]);
    expect(r.every((x) => x.vector === null)).toBe(true);
    // The same input gives the same order.
    expect(similarJobs({ jobs, design: sideboard, profile })).toEqual(r);
  });

  it("hybrid: 0.6 × structure + 0.4 × vector; a job with only a vector counts its vector", () => {
    const vectors = new Map([["j1", 0.5], ["j3", 0.95], ["j5", 0.8]]);
    const r = similarJobs({ jobs, design: sideboard, profile, vectors });
    const byTitle = Object.fromEntries(r.map((x) => [x.job.title, x]));
    expect(byTitle["Low sideboard Weber"]!.score).toBeCloseTo(0.6 * 0.9133 + 0.4 * 0.95, 3);
    expect(byTitle["Oak sideboard Muller"]!.score).toBeCloseTo(0.6 * 0.9675 + 0.4 * 0.5, 3);
    expect(byTitle["Quote without design"]).toMatchObject({ score: 0.8, structure: null, vector: 0.8 });
    expect(r[0]!.job.title).toBe("Low sideboard Weber");
  });

  it("excludes drafts and the given ids", () => {
    const r = similarJobs({ jobs, design: sideboard, profile, exclude: new Set(["j1"]), min: 0 });
    expect(r.map((x) => x.job.title)).not.toContain("Oak sideboard Muller");
    expect(r.map((x) => x.job.title)).not.toContain("Draft sideboard");
  });
});

describe("search", () => {
  it("words without accents, prefix match, ranked by share of words found", () => {
    expect(words("Küche, Eiche & 1800mm")).toEqual(["kuche", "eiche", "1800mm"]);
    const r = searchJobs("oak sideb", jobs);
    expect(r.map((x) => [x.job.title, x.score])).toEqual([["Oak sideboard Muller", 1], ["Low sideboard Weber", 0.5], ["Draft sideboard", 0.5]]);
    expect(searchJobs("küche", jobs).map((x) => x.job.title)).toEqual(["Quote without design"]);
  });

  it("vectors add jobs close in meaning and weigh half", () => {
    const vectors = new Map([["j2", 0.7], ["j1", 0.3], ["j3", 0.2]]);
    const r = searchJobs("armoire", jobs, vectors);
    expect(r.map((x) => [x.job.title, x.score])).toEqual([["White wardrobe Rossi", 0.35]]);
  });

  it("an empty query keeps every job in list order", () => {
    expect(searchJobs("  ", jobs).map((x) => x.job.id)).toEqual(jobs.map((j) => j.id));
  });

  it("filters by status, tag and date", () => {
    expect(filterJobs(jobs, { status: "reviewed", tag: "sideboard", since: null }).map((j) => j.id)).toEqual(["j1", "j3"]);
    expect(filterJobs(jobs, { status: "all", tag: null, since: "2025-01-01" }).map((j) => j.id)).toEqual(["j1", "j2"]);
    expect(filterJobs(jobs, { status: "draft", tag: null, since: null }).map((j) => j.id)).toEqual(["j4"]);
  });
});

describe("price sanity", () => {
  const similar = similarJobs({ jobs, design: sideboard, profile, min: 0 });

  it("flags a quote far above comparable jobs by price per m² of front area", () => {
    // Muller 3400 / 1.71 m², Weber 2600 / 1.28 m² (the wardrobe scores below 0.6): median 2009.8 CHF/m² → 3255.84 for 1.62 m².
    const s = priceSanity({ net: 4400, currency: "CHF", design: sideboard }, similar);
    expect(s).toEqual({ deviation: 0.3514, expected: 3255.84, jobs: 2 });
  });

  it("no note within 25 %, with fewer than two comparable jobs, or in another currency", () => {
    expect(priceSanity({ net: 3400, currency: "CHF", design: sideboard }, similar)).toBeNull();
    expect(priceSanity({ net: 9000, currency: "EUR", design: sideboard }, similar)).toBeNull();
    expect(priceSanity({ net: 9000, currency: "CHF", design: sideboard }, similar.slice(0, 1))).toBeNull();
    const vectorOnly: Ranked[] = similar.map((r) => ({ ...r, structure: null }));
    expect(priceSanity({ net: 9000, currency: "CHF", design: sideboard }, vectorOnly)).toBeNull();
  });

  it("flags a quote far below", () => {
    expect(priceSanity({ net: 2000, currency: "CHF", design: sideboard }, similar)?.deviation).toBeCloseTo(2000 / 3255.84 - 1, 3);
  });
});

describe("job text", () => {
  it("summarises a design and builds the embedded text", () => {
    expect(designSummary(sideboard)).toBe("1 cabinet 1800 × 900 × 450 mm, 3 columns, 2 door leaves, 4 drawers, 2 shelves");
    const text = jobText({ title: "Oak sideboard", customer: "Muller", tags: ["oak"], notes: "Soft close", design: sideboard }, "Offerte 114");
    expect(text).toBe("Oak sideboard\nCustomer: Muller\nTags: oak\nFurniture: 1 cabinet 1800 × 900 × 450 mm, 3 columns, 2 door leaves, 4 drawers, 2 shelves\nSoft close\nOfferte 114");
    expect(textHash(text)).toMatch(/^[0-9a-f]{8}$/);
    expect(textHash(text)).toBe(textHash(text));
    expect(textHash(text)).not.toBe(textHash(`${text}.`));
  });
});
