import { applyAdjustments, createQuote, ENGINE_VERSION, migrateDesign, parseProfile, sampleSwissWorkshop, type DesignV1Input } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { emptyJob, type Job } from "../library/store";
import { localProfileStore } from "../profiles";
import { adjustmentsOf, addToDraft, calibrationJob, effectOf, filtered, gapRows, priceRun, suggestionsFor, trend, type SuggestionKey } from "./service";
import { localCalibrationStore } from "./store";

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

const truth = applyAdjustments(sampleSwissWorkshop, [
  { kind: "cost", category: "machine", factor: 1.25 },
  { kind: "cost", category: "material", factor: 1.1 },
  { kind: "channel", channel: "pro", factor: 1.7 / 1.8 },
]);
const cab = (width: number, height: number, depth: number, columns: DesignV1Input["cabinets"][number]["columns"]): DesignV1Input =>
  ({ schemaVersion: 1, cabinets: [{ id: "c1", width, height, depth, columns }] });
const door = (shelves = 1) => ({ sections: [{ kind: "door" as const, door: "double" as const, shelves }] });
const drawers = (n: number) => ({ sections: [{ kind: "drawers" as const, drawers: n }] });
const open = (shelves: number) => ({ sections: [{ kind: "open" as const, shelves }] });
const designs: Array<[string, string, DesignV1Input]> = [
  ["Sideboard", "2025-02-01", cab(1800, 800, 450, [door(), drawers(3), door()])],
  ["Wardrobe", "2025-05-01", cab(1200, 2200, 600, [door(4), door(2)])],
  ["Bookcase", "2025-08-01", cab(900, 2000, 350, [open(4), open(4)])],
  ["Pedestal", "2026-01-10", cab(450, 700, 550, [drawers(4)])],
  ["Shoe cabinet", "2026-03-01", cab(1000, 1000, 350, [door(2)])],
  ["Shelving", "2026-05-01", cab(1200, 1800, 300, [open(4), open(4), open(4)])],
  ["Vanity", "2026-07-01", cab(1000, 500, 480, [drawers(2), drawers(2)])],
  ["Wall cabinet", "", cab(800, 700, 350, [door(1)])],
];
const jobs: Job[] = designs.map(([title, date, design], i) => {
  const q = createQuote(design, truth, { market: "CH", channel: "pro", now: new Date(0) });
  return {
    ...emptyJob(title), id: `j${i}`, status: "reviewed", date, design: migrateDesign(design), currency: "CHF", tags: i % 2 ? ["white"] : ["oak"], createdAt: "", updatedAt: "", files: [],
    actualCost: q.totalCost, actualPrice: q.price!.net,
    engine: { engineVersion: ENGINE_VERSION, profileId: "x", profileVersion: 1, market: "CH", channel: "pro", currency: "CHF", costCurrency: "CHF", partCount: 0, partLines: 0, totalCost: 0, net: 0, computedAt: "" },
  };
});

describe("calibration service", () => {
  it("prices library jobs in the market and channel they were reviewed in", () => {
    expect(calibrationJob({ ...jobs[0]!, design: null })).toBeNull();
    const run = priceRun({ source: "published", version: 1, profile: sampleSwissWorkshop, jobs, now: new Date(0) });
    expect(run.jobs).toHaveLength(8);
    expect(run.results.every((r) => r.status === "ok" && r.market === "CH" && r.channel === "pro")).toBe(true);
    expect(run).toMatchObject({ profileSource: "published", profileVersion: 1, engineVersion: ENGINE_VERSION, profileId: sampleSwissWorkshop.id });
    expect(priceRun({ source: "published", version: 1, profile: sampleSwissWorkshop, jobs, now: new Date(5) }).results).toEqual(run.results);
  });

  it("filters by tag, date and cabinet type and follows the error across runs", async () => {
    const store = localCalibrationStore(memory(), (() => { let t = 0; return () => new Date(Date.UTC(2026, 0, 1, 0, t++)); })());
    const a = await store.create(priceRun({ source: "published", version: 1, profile: sampleSwissWorkshop, jobs, now: new Date(0) }));
    expect(filtered(a, { tag: "oak", since: null, type: null })).toHaveLength(4);
    expect(filtered(a, { tag: null, since: "2026-01-01", type: null }).map((r) => r.title)).toEqual(["Pedestal", "Shoe cabinet", "Shelving", "Vanity"]);
    expect(filtered(a, { tag: null, since: null, type: "drawers" }).map((r) => r.title)).toEqual(["Pedestal", "Vanity"]);
    const b = await store.create(priceRun({ source: "draft", version: 1, profile: truth, jobs, now: new Date(0) }));
    const points = trend([b, a], "cost", { tag: null, since: null, type: null });
    expect(points.map((p) => p.run.id)).toEqual([a.id, b.id]);
    expect(points[0]!.metrics!.mape).toBeGreaterThan(0.05);
    expect(points[1]!.metrics!.mape).toBeLessThan(1e-4);
    expect(gapRows(a.results, "cost")).toHaveLength(8);
  });

  it("measures the effect of the selected suggestions and refits the coefficient", async () => {
    const run = { ...priceRun({ source: "published", version: 1, profile: sampleSwissWorkshop, jobs, now: new Date(0) }), id: "r", createdAt: "2026-01-01T00:00:00Z" };
    const all = new Set<SuggestionKey>(["cost:machine", "cost:material", "channel:pro"]);
    const s = suggestionsFor(run.results, all);
    expect(s.cost.map((c) => c.category).sort()).toEqual(expect.arrayContaining(["machine", "material"]));
    const noCost = suggestionsFor(run.results, new Set(["channel:pro"]));
    expect(noCost.channels[0]!.proposed).toBeGreaterThan(s.channels[0]!.proposed);
    const adj = adjustmentsOf(s, all, "time");
    expect(adj.find((a) => a.kind === "cost" && a.category === "machine")).toMatchObject({ target: "time" });
    const e = effectOf(run, { tag: null, since: null, type: null }, adj);
    expect(e.after.cost!.mape).toBeLessThan(e.before.cost!.mape / 3);
    expect(e.after.price!.mape).toBeLessThan(e.before.price!.mape);
  });

  it("puts the adjustments into the draft, never into the published version", async () => {
    const profiles = localProfileStore(memory());
    await profiles.seed(sampleSwissWorkshop, "sample");
    const r = await addToDraft(profiles, [{ kind: "channel", channel: "pro", factor: 1.7 / 1.8 }]);
    expect(r).toEqual({ basedOn: 1, created: true });
    expect((await profiles.getDraft())!.profile.pricing.channels.pro).toBe(1.7);
    expect((await profiles.current())!.profile.pricing.channels.pro).toBe(1.8);
    await addToDraft(profiles, [{ kind: "cost", category: "hardware", factor: 2 }]);
    const draft = parseProfile((await profiles.getDraft())!.profile);
    expect(draft.pricing.channels.pro).toBe(1.7);
    expect(draft.hardware[0]!.unitPrice).toBeCloseTo(sampleSwissWorkshop.hardware[0]!.unitPrice * 2, 2);
  });
});
