import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PROPERTY_TIMEOUT, runs } from "./property.ts";
import {
  applyAdjustments, cabinetType, calibrateJobs, calibrationMarket, COST_CATEGORIES, createQuote, fitCategoryFactors, fitScale, gapMetrics, gapPairs,
  outlierFlags, parseProfile, sampleSwissWorkshop, suggestCalibration, type Adjustment, type CalibrationJob, type CategoryCosts, type CompanyProfileInput,
  type AnyDesignInput,
} from "../src/index.ts";
import { profileWith } from "./helpers.ts";

const NOW = "2026-12-04T00:00:00Z";

const section = fc.oneof(
  fc.record({ kind: fc.constant("open" as const), shelves: fc.integer({ min: 0, max: 3 }) }),
  fc.record({ kind: fc.constant("door" as const), door: fc.constantFrom("left" as const, "right" as const, "double" as const), shelves: fc.integer({ min: 0, max: 3 }) }),
  fc.record({ kind: fc.constant("drawers" as const), drawers: fc.integer({ min: 1, max: 4 }) }),
);
const cabinet = fc.record({
  width: fc.integer({ min: 500, max: 1800 }),
  height: fc.integer({ min: 600, max: 2200 }),
  depth: fc.integer({ min: 350, max: 600 }),
  columns: fc.array(fc.record({ sections: fc.array(section, { minLength: 1, maxLength: 3 }) }), { minLength: 1, maxLength: 3 }),
});
const designs: AnyDesignInput[] = fc
  .sample(fc.array(cabinet, { minLength: 1, maxLength: 2 }), { seed: 42, numRuns: 40 })
  .map((cabs) => ({ schemaVersion: 1, cabinets: cabs.map((c, i) => ({ id: `c${i + 1}`, ...c })) }));

/** Jobs priced by a "true workshop": the actual cost and net are what that profile computes. */
function jobsFrom(truth: CompanyProfileInput, list: AnyDesignInput[], channel = "pro"): CalibrationJob[] {
  const out: CalibrationJob[] = [];
  list.forEach((design, i) => {
    const q = createQuote(design, truth, { market: "CH", channel, now: NOW });
    if (!q.price) return;
    out.push({ id: `j${i}`, title: `Job ${i}`, date: `2026-01-${String((i % 28) + 1).padStart(2, "0")}`, tags: [], design, currency: "CHF", actualCost: q.totalCost, actualPrice: q.price.net, market: "CH", channel });
  });
  return out;
}

const costsOf = (o: Partial<CategoryCosts>): CategoryCosts => ({ material: 0, edging: 0, machine: 0, hardware: 0, fixed: 0, ...o });

describe("cabinet type", () => {
  const d = (sections: Array<Record<string, unknown>>): AnyDesignInput => ({ schemaVersion: 1, cabinets: [{ id: "c1", width: 800, height: 800, depth: 400, columns: [{ sections: sections as never }] }] });
  it("comes from the fronts", () => {
    expect(cabinetType(d([{ kind: "open", shelves: 2 }]))).toBe("open");
    expect(cabinetType(d([{ kind: "door", door: "left" }]))).toBe("doors");
    expect(cabinetType(d([{ kind: "drawers", drawers: 3 }]))).toBe("drawers");
    expect(cabinetType(d([{ kind: "drawers", drawers: 1 }, { kind: "door", door: "double" }]))).toBe("mixed");
  });
});

describe("gap metrics", () => {
  it("on known inputs", () => {
    const m = gapMetrics([{ computed: 110, actual: 100 }, { computed: 90, actual: 100 }, { computed: 100, actual: 100 }, { computed: 130, actual: 100 }])!;
    expect(m.n).toBe(4);
    expect(m.meanGap).toBeCloseTo(7.5, 10);
    expect(m.medianGap).toBeCloseTo(5, 10);
    expect(m.bias).toBeCloseTo(0.075, 10);
    expect(m.medianPct).toBeCloseTo(0.05, 10);
    expect(m.mape).toBeCloseTo(0.125, 10);
    expect(m.spread).toBeCloseTo(Math.sqrt(0.0875 / 3), 10);
    expect(m.minPct).toBeCloseTo(-0.1, 10);
    expect(m.maxPct).toBeCloseTo(0.3, 10);
  });

  it("is null without pairs and has no spread with one", () => {
    expect(gapMetrics([])).toBeNull();
    expect(gapMetrics([{ computed: 50, actual: 0 }])).toBeNull();
    expect(gapMetrics([{ computed: 120, actual: 100 }])).toMatchObject({ n: 1, bias: 0.2, mape: 0.2, spread: 0 });
  });

  it("mean absolute error is never below the absolute bias", () => {
    fc.assert(fc.property(fc.array(fc.record({ computed: fc.double({ min: 1, max: 1e5, noNaN: true }), actual: fc.double({ min: 1, max: 1e5, noNaN: true }) }), { minLength: 1, maxLength: 30 }), (pairs) => {
      const m = gapMetrics(pairs)!;
      expect(m.mape).toBeGreaterThanOrEqual(Math.abs(m.bias) - 1e-12);
      expect(m.minPct).toBeLessThanOrEqual(m.medianPct + 1e-12);
      expect(m.maxPct).toBeGreaterThanOrEqual(m.medianPct - 1e-12);
    }));
  }, PROPERTY_TIMEOUT);

  it("flags jobs outside Tukey's fences, none below five jobs", () => {
    const p = (pct: number) => ({ computed: 100 * (1 + pct), actual: 100 });
    expect(outlierFlags([p(0), p(0.01), p(-0.01), p(0.02), p(0.5)])).toEqual([false, false, false, false, true]);
    expect(outlierFlags([p(0), p(0.01), p(0.02), p(0.6)])).toEqual([false, false, false, false]);
    expect(outlierFlags([p(0.1), p(0.1), p(0.1), p(0.1), p(0.115)])).toEqual([false, false, false, false, false]);
  });
});

describe("fits", () => {
  it("one scale factor recovers a known factor", () => {
    fc.assert(fc.property(fc.double({ min: 0.3, max: 3, noNaN: true }), fc.array(fc.double({ min: 10, max: 1e5, noNaN: true }), { minLength: 1, maxLength: 20 }), (k, xs) => {
      expect(fitScale(xs.map((x) => ({ computed: x, actual: k * x })))).toBeCloseTo(k, 9);
    }));
    expect(fitScale([])).toBeNull();
  }, PROPERTY_TIMEOUT);

  it("category factors recover known factors from exact data", () => {
    const factor = fc.double({ min: 0.5, max: 2, noNaN: true });
    const row = fc.record({ material: fc.double({ min: 50, max: 800, noNaN: true }), edging: fc.double({ min: 10, max: 120, noNaN: true }), machine: fc.double({ min: 50, max: 800, noNaN: true }), hardware: fc.double({ min: 5, max: 400, noNaN: true }), fixed: fc.double({ min: 20, max: 200, noNaN: true }) });
    fc.assert(fc.property(fc.tuple(factor, factor, factor, factor, factor), fc.array(row, { minLength: 12, maxLength: 25 }), (ks, rows) => {
      const truth = Object.fromEntries(COST_CATEGORIES.map((c, i) => [c, ks[i]!])) as CategoryCosts;
      const fit = fitCategoryFactors(rows.map((costs) => ({ costs, actual: COST_CATEGORIES.reduce((s, c) => s + truth[c] * costs[c], 0) })), { ridge: 0, minShare: 0 })!;
      for (const c of COST_CATEGORIES) expect(fit.factors[c]).toBeCloseTo(truth[c], 4);
    }), runs(60));
  }, PROPERTY_TIMEOUT);

  it("needs three jobs; small categories keep factor 1; the ridge pulls weak factors towards 1", () => {
    const rows = [costsOf({ material: 100, machine: 100, edging: 0.5 }), costsOf({ material: 200, machine: 50, edging: 0.5 }), costsOf({ material: 50, machine: 300, edging: 0.5 })];
    expect(fitCategoryFactors(rows.slice(0, 2).map((costs) => ({ costs, actual: 100 })))).toBeNull();
    const fit = fitCategoryFactors(rows.map((costs) => ({ costs, actual: 1.2 * costs.material + 0.8 * costs.machine + costs.edging })))!;
    expect(fit.fitted).toEqual(["material", "machine"]);
    expect(fit.factors.edging).toBe(1);
    expect(fit.factors.material).toBeCloseTo(1.2, 2);
    expect(fit.factors.machine).toBeCloseTo(0.8, 2);
    const strong = fitCategoryFactors(rows.map((costs) => ({ costs, actual: 1.2 * costs.material + 0.8 * costs.machine + costs.edging })), { ridge: 10 })!;
    expect(Math.abs(strong.factors.material - 1)).toBeLessThan(Math.abs(fit.factors.material - 1));
  });
});

describe("re-pricing past jobs", () => {
  const sample = parseProfile(sampleSwissWorkshop);

  it("is deterministic and gives cost by category, net, market and channel", () => {
    const jobs = jobsFrom(sampleSwissWorkshop, designs.slice(0, 5));
    const a = calibrateJobs(jobs, sampleSwissWorkshop, { now: NOW, defaultChannel: "pro" });
    expect(calibrateJobs(jobs, sampleSwissWorkshop, { now: "2030-01-01" })).toEqual(a);
    for (const r of a) {
      expect(r.status).toBe("ok");
      expect(r).toMatchObject({ market: "CH", channel: "pro", coefficient: 1.8, currency: "CHF" });
      expect(r.cost).toBeCloseTo(COST_CATEGORIES.reduce((s, c) => s + r.costs![c], 0), 1);
      // Same profile as the one that produced the actual amounts: no gap.
      expect(r.cost).toBeCloseTo(r.actualCost!, 2);
      expect(r.net).toBeCloseTo(r.actualPrice!, 2);
    }
    expect(gapMetrics(gapPairs(a, "cost"))!.mape).toBeLessThan(1e-4);
  });

  it("says why a job cannot be priced", () => {
    const base = jobsFrom(sampleSwissWorkshop, designs)[0]!;
    const [bad, eur, gone, unknownChannel] = calibrateJobs([
      { ...base, id: "bad", design: { schemaVersion: 1, cabinets: [] } as unknown as AnyDesignInput },
      { ...base, id: "eur", currency: "USD", market: undefined },
      { ...base, id: "gone", market: "XX" },
      { ...base, id: "ch", channel: "nope" },
    ], sampleSwissWorkshop, { now: NOW, defaultChannel: "b2c" });
    expect(bad!.status).toBe("invalid_design");
    expect(eur!.status).toBe("no_market");
    expect(gone).toMatchObject({ status: "ok", market: "CH" });
    expect(unknownChannel).toMatchObject({ status: "ok", channel: "b2c", coefficient: 2.1 });
    expect(gapPairs([bad!, eur!], "cost")).toEqual([]);
  });

  it("picks the job's market only in the job's currency", () => {
    expect(calibrationMarket(sample, { market: "CH", currency: "CHF" })!.code).toBe("CH");
    expect(calibrationMarket(sample, { market: "CH", currency: "EUR" })!.currency).toBe("EUR");
    expect(calibrationMarket(sample, { currency: "" })!.code).toBe(sample.pricing.markets[0]!.code);
  });
});

describe("adjustments", () => {
  const quoteOf = (p: CompanyProfileInput, d: AnyDesignInput) => createQuote(d, p, { market: "CH", channel: "pro", now: NOW });
  const cat = (p: CompanyProfileInput, d: AnyDesignInput, c: string) => quoteOf(p, d).costLines.filter((l) => l.category === c).reduce((s, l) => s + l.total, 0);

  it("never change the input", () => {
    const input = profileWith();
    const before = JSON.stringify(input);
    applyAdjustments(input, [{ kind: "cost", category: "machine", factor: 1.3 }, { kind: "channel", channel: "pro", factor: 0.9 }]);
    expect(JSON.stringify(input)).toBe(before);
  });

  it("scale each category's cost by its factor", () => {
    fc.assert(fc.property(fc.constantFrom(...designs.slice(0, 10)), fc.double({ min: 0.6, max: 1.6, noNaN: true }), (d, k) => {
      for (const a of [
        { kind: "cost", category: "machine", factor: k },
        { kind: "cost", category: "machine", factor: k, target: "rate" },
        { kind: "cost", category: "edging", factor: k },
        { kind: "cost", category: "hardware", factor: k },
        { kind: "cost", category: "fixed", factor: k },
        { kind: "cost", category: "material", factor: k },
      ] as Adjustment[]) {
        if (a.kind !== "cost") continue;
        const before = cat(sampleSwissWorkshop, d, a.category);
        const after = cat(applyAdjustments(sampleSwissWorkshop, [a]), d, a.category);
        // Rounding of the adjusted values (0.001 min, 0.01 CHF) and of each line to the cent.
        expect(Math.abs(after - before * k)).toBeLessThanOrEqual(0.01 * before * k + 0.5);
      }
    }), runs(25));
  }, PROPERTY_TIMEOUT);

  it("material changes waste factors in area mode and sheet prices otherwise", () => {
    const area = profileWith((p) => (p.nesting = { mode: "area" }));
    const a = applyAdjustments(area, [{ kind: "cost", category: "material", factor: 1.1 }]);
    const w = area.boards.find((b) => b.id === "W1000-19")!;
    expect(a.boards.find((b) => b.id === "W1000-19")!.wasteFactor).toBeCloseTo((1 + w.wasteFactor!) * 1.1 - 1, 3);
    expect(a.boards.find((b) => b.id === "W1000-19")!.sheetPrice).toBe(w.sheetPrice);
    const o = applyAdjustments(sampleSwissWorkshop, [{ kind: "cost", category: "material", factor: 1.1 }]);
    expect(o.boards[0]!.sheetPrice).toBeCloseTo(sampleSwissWorkshop.boards[0]!.sheetPrice * 1.1, 2);
    const cheaper = applyAdjustments(area, [{ kind: "cost", category: "material", factor: 0.5 }]);
    expect(cheaper.boards[0]!.wasteFactor).toBe(area.boards[0]!.wasteFactor);
    expect(cheaper.boards[0]!.sheetPrice).toBeCloseTo(area.boards[0]!.sheetPrice * 0.5, 2);
  });

  it("change a channel's coefficient", () => {
    expect(applyAdjustments(sampleSwissWorkshop, [{ kind: "channel", channel: "pro", factor: 1.7 / 1.8 }]).pricing.channels.pro).toBe(1.7);
  });
});

describe("suggestions recover a known profile change", () => {
  // The "true workshop": machines 25 % slower, 10 % more material, hardware 8 % cheaper, a pro coefficient of 1.7.
  const truth = applyAdjustments(sampleSwissWorkshop, [
    { kind: "cost", category: "machine", factor: 1.25 },
    { kind: "cost", category: "material", factor: 1.1 },
    { kind: "cost", category: "hardware", factor: 0.92 },
    { kind: "channel", channel: "pro", factor: 1.7 / 1.8 },
  ]);
  const jobs = jobsFrom(truth, designs);
  const run = calibrateJobs(jobs, sampleSwissWorkshop, { now: NOW, defaultChannel: "pro" });

  it("finds the cost factors and the coefficient", () => {
    expect(jobs.length).toBeGreaterThanOrEqual(20);
    const s = suggestCalibration(run);
    const f = Object.fromEntries(s.cost.map((c) => [c.category, c.factor]));
    // Within 1 %: the light ridge keeps a little of the pull towards 1.
    expect(Math.abs(f.machine! - 1.25)).toBeLessThan(0.01);
    expect(Math.abs(f.material! - 1.1)).toBeLessThan(0.01);
    expect(Math.abs(f.hardware! - 0.92)).toBeLessThan(0.01);
    expect(f.edging).toBeUndefined();
    expect(f.fixed).toBeUndefined();
    expect(s.channels).toHaveLength(1);
    expect(s.channels[0]).toMatchObject({ channel: "pro", coefficient: 1.8 });
    expect(s.channels[0]!.proposed).toBeCloseTo(1.7, 2);
  });

  it("applying them closes the gap", () => {
    const s = suggestCalibration(run);
    const adjusted = applyAdjustments(sampleSwissWorkshop, [
      ...s.cost.map((c): Adjustment => ({ kind: "cost", category: c.category, factor: c.factor })),
      ...s.channels.map((c): Adjustment => ({ kind: "channel", channel: c.channel, factor: c.proposed / c.coefficient })),
    ]);
    const after = calibrateJobs(jobs, adjusted, { now: NOW });
    expect(gapMetrics(gapPairs(run, "cost"))!.mape).toBeGreaterThan(0.05);
    expect(gapMetrics(gapPairs(after, "cost"))!.mape).toBeLessThan(0.01);
    expect(gapMetrics(gapPairs(after, "price"))!.mape).toBeLessThan(0.01);
  });

  it("fits the coefficient on the net with only the cost factors kept", () => {
    const none = suggestCalibration(run, { applied: [] });
    // Without the cost factors, the price gap is closed by the coefficient alone.
    expect(none.channels[0]!.proposed).toBeGreaterThan(1.8);
  });
});
