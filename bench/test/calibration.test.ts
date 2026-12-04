import { applyAdjustments, calibrateJobs, gapMetrics, gapPairs, sampleSwissWorkshop, suggestCalibration, type Adjustment } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { calibrationJobs, loadSynthetic, SYNTHETIC_DIRS, withActuals } from "../src/calibration.ts";

const files = loadSynthetic(SYNTHETIC_DIRS);
const jobs = calibrationJobs(files);
const NOW = "2026-12-04T00:00:00Z";

describe("synthetic calibration data", () => {
  it("is labelled synthetic and matches its generator", () => {
    expect(files.length).toBe(15);
    for (const f of files) {
      expect(f.job.title).toMatch(/^Synthetic/);
      expect(f.job.tags).toContain("synthetic");
      expect(f.job.notes.toLowerCase()).toContain("not a real order");
      const regenerated = withActuals(f.file, f.job);
      expect([f.job.actualCost, f.job.actualPrice]).toEqual([regenerated.actualCost, regenerated.actualPrice]);
    }
  });

  it("the sample profile is off, and the suggestions recover the true workshop", () => {
    const run = calibrateJobs(jobs, sampleSwissWorkshop, { now: NOW, defaultChannel: "pro" });
    expect(run.every((r) => r.status === "ok")).toBe(true);
    const before = { cost: gapMetrics(gapPairs(run, "cost"))!, price: gapMetrics(gapPairs(run, "price"))! };
    expect(before.cost.bias).toBeLessThan(-0.05);

    const s = suggestCalibration(run);
    const f = Object.fromEntries(s.cost.map((c) => [c.category, c.factor]));
    // Truth: machine × 1.25, material × 1.10, pro 1.7; ± 2 % noise on 15 jobs. Hardware moves with machine time
    // (drawers bring both), so with this noise the fit trades a little machine time for hardware (see the README).
    expect(f.machine).toBeGreaterThan(1.15);
    expect(f.machine).toBeLessThan(1.3);
    expect(f.material).toBeGreaterThan(1.05);
    expect(f.material).toBeLessThan(1.15);
    expect(f.edging).toBeUndefined();
    expect(s.channels.find((c) => c.channel === "pro")!.proposed).toBeGreaterThan(1.65);
    expect(s.channels.find((c) => c.channel === "pro")!.proposed).toBeLessThan(1.75);

    const adjusted = applyAdjustments(sampleSwissWorkshop, [
      ...s.cost.map((c): Adjustment => ({ kind: "cost", category: c.category, factor: c.factor })),
      ...s.channels.map((c): Adjustment => ({ kind: "channel", channel: c.channel, factor: c.proposed / c.coefficient })),
    ]);
    const after = calibrateJobs(jobs, adjusted, { now: NOW });
    const cost = gapMetrics(gapPairs(after, "cost"))!;
    const price = gapMetrics(gapPairs(after, "price"))!;
    expect(cost.mape).toBeLessThan(before.cost.mape / 3);
    expect(cost.mape).toBeLessThan(0.025);
    expect(price.mape).toBeLessThan(0.025);
  });
});
