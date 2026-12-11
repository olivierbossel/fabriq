import { readFileSync } from "node:fs";
import { sampleSwissWorkshop, type DesignV1Input } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { score, tolerance } from "../src/score.ts";

const expected = JSON.parse(readFileSync(new URL("../drawings/synthetic-sideboard.expected.json", import.meta.url), "utf8")) as DesignV1Input;
const clone = () => structuredClone(expected) as { schemaVersion: 1; cabinets: Array<Record<string, any>> };

describe("benchmark scoring", () => {
  it("a perfect proposal scores every field and equal parts", () => {
    const s = score(expected, expected, sampleSwissWorkshop);
    expect(s.correct).toBe(s.total);
    expect(s.partsEqual).toBe(true);
  });

  it("layout: a run read as one cabinet with columns matches the same run built as separate cabinets", () => {
    const run = (n: number) => ({ schemaVersion: 1 as const, cabinets: [{ id: "c1", width: 900 * n, height: 880, depth: 560, columns: Array.from({ length: n }, () => ({ sections: [{ kind: "drawers" as const, drawers: 3 }] })) }] });
    const split: DesignV1Input = { schemaVersion: 1, cabinets: [1, 2].map((i) => ({ id: `c${i}`, width: 900, height: 880, depth: 560, columns: [{ sections: [{ kind: "drawers", drawers: 3 }] }] })) };
    expect(score(split, run(2), sampleSwissWorkshop).layout).toEqual({ matched: 2, expected: 2 });
    expect(score(split, run(2), sampleSwissWorkshop).structure.correct).toBeLessThan(score(split, split, sampleSwissWorkshop).structure.correct);
    expect(score(split, run(1), sampleSwissWorkshop).layout).toEqual({ matched: 1, expected: 2 });
  });

  it("an omitted width that resolves to the same size scores the same", () => {
    const d = clone();
    delete d.cabinets[0]!.columns[2].width;
    const s = score(expected, d as DesignV1Input, sampleSwissWorkshop);
    expect(s.correct).toBe(s.total);
    expect(s.partsEqual).toBe(true);
  });

  it("dimensions within max(5 mm, 1 %) are right", () => {
    expect(tolerance(450)).toBe(5);
    expect(tolerance(1800)).toBe(18);
    const d = clone();
    d.cabinets[0]!.depth = 454;
    d.cabinets[0]!.height = 858;
    const s = score(expected, d as DesignV1Input, sampleSwissWorkshop);
    const ok = (path: string) => s.fields.find((f) => f.path === path)?.ok;
    expect(ok("cabinets.0.depth")).toBe(true);
    expect(ok("cabinets.0.height")).toBe(true); // 8 mm off, tolerance 8.5 mm
    const far = clone();
    far.cabinets[0]!.depth = 460;
    expect(score(expected, far as DesignV1Input, sampleSwissWorkshop).fields.find((f) => f.path === "cabinets.0.depth")?.ok).toBe(false);
    expect(s.partsEqual).toBe(false);
  });

  it("a wrong structure fails its fields and the parts", () => {
    const d = clone();
    d.cabinets[0]!.columns.pop();
    const s = score(expected, d as DesignV1Input, sampleSwissWorkshop);
    expect(s.fields.find((f) => f.path === "cabinets.0.columns.length")?.ok).toBe(false);
    expect(s.fields.filter((f) => f.path.startsWith("cabinets.0.columns.0.") && f.ok)).toHaveLength(0);
    expect(s.partsEqual).toBe(false);
  });

  it("no proposal scores nothing", () => {
    const s = score(expected, null, sampleSwissWorkshop);
    expect(s.correct).toBe(0);
    expect(s.partLines.matched).toBe(0);
  });
});
