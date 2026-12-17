import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PROPERTY_TIMEOUT, runs } from "./property.ts";
import { nestingInput, nestingKey, nestParts, NESTING_ALGORITHM, parseProfile, profileCutting, recutsOf, sampleSwissWorkshop, type CompanyProfileInput, type NestingInput, type NestingResult, type Placement } from "../src/index.ts";
import { NESTING_JOBS } from "./nesting-jobs.ts";

const EPS = 1e-6;

/** Two pieces are apart by at least the kerf along x or along y. */
const apart = (a: Placement, b: Placement, kerf: number) =>
  a.x + a.length + kerf <= b.x + EPS || b.x + b.length + kerf <= a.x + EPS ||
  a.y + a.width + kerf <= b.y + EPS || b.y + b.width + kerf <= a.y + EPS;

/**
 * Independent guillotine check: some straight cut across the region separates the pieces (every piece ends before the
 * cut or starts after its kerf) into two non-empty groups, and each group is guillotine in turn.
 */
function guillotine(ps: Placement[], kerf: number): boolean {
  if (ps.length <= 1) return true;
  for (const axis of ["x", "y"] as const) {
    const lo = (p: Placement) => (axis === "x" ? p.x : p.y);
    const hi = (p: Placement) => (axis === "x" ? p.x + p.length : p.y + p.width);
    for (const c of ps.map(hi)) {
      const before = ps.filter((p) => hi(p) <= c + EPS);
      const after = ps.filter((p) => lo(p) >= c + kerf - EPS);
      if (before.length > 0 && after.length > 0 && before.length + after.length === ps.length) {
        return guillotine(before, kerf) && guillotine(after, kerf);
      }
    }
  }
  return false;
}

/** Interiors of two rectangles overlap. */
const overlaps = (ax0: number, ax1: number, ay0: number, ay1: number, b: { x: number; y: number; length: number; width: number }) =>
  ax0 < b.x + b.length - EPS && b.x < ax1 - EPS && ay0 < b.y + b.width - EPS && b.y < ay1 - EPS;

/** Every rule a cutting plan must follow, checked from the input and the result alone. */
function expectValid(input: NestingInput, r: NestingResult) {
  expect(r.algorithm).toBe(NESTING_ALGORITHM);
  expect(r.key).toBe(nestingKey(input));
  expect(r.boards.map((b) => b.boardId)).toEqual(input.boards.map((b) => b.boardId));
  for (const [i, b] of input.boards.entries()) {
    const nb = r.boards[i]!;
    const x0 = b.trim, x1 = b.sheetLength - b.trim, y0 = b.trim, y1 = b.sheetWidth - b.trim;
    const seen = new Map<string, number>();
    const note = (partId: string, copy: number) => seen.set(`${partId}#${copy}`, (seen.get(`${partId}#${copy}`) ?? 0) + 1);
    for (const u of nb.unplaced) {
      const p = b.parts.find((x) => x.id === u.partId)!;
      // Only pieces that fit no sheet are left out.
      const fits = (p.length <= x1 - x0 + EPS && p.width <= y1 - y0 + EPS) || (p.rotatable && p.width <= x1 - x0 + EPS && p.length <= y1 - y0 + EPS);
      expect(fits).toBe(false);
      note(u.partId, u.copy);
    }
    for (const s of nb.sheets) {
      expect(s.placements.length).toBeGreaterThan(0);
      for (const p of s.placements) {
        note(p.partId, p.copy);
        const part = b.parts.find((x) => x.id === p.partId)!;
        // Inside the usable area (the trim is never used).
        expect(p.x).toBeGreaterThanOrEqual(x0 - EPS);
        expect(p.y).toBeGreaterThanOrEqual(y0 - EPS);
        expect(p.x + p.length).toBeLessThanOrEqual(x1 + EPS);
        expect(p.y + p.width).toBeLessThanOrEqual(y1 + EPS);
        // The part's own size; turned only when allowed (grain).
        if (p.rotated) {
          expect(part.rotatable).toBe(true);
          expect([p.length, p.width]).toEqual([part.width, part.length]);
        } else {
          expect([p.length, p.width]).toEqual([part.length, part.width]);
        }
      }
      // No overlap, and the kerf between every two pieces.
      for (let a = 0; a < s.placements.length; a++) {
        for (let c = a + 1; c < s.placements.length; c++) expect(apart(s.placements[a]!, s.placements[c]!, input.kerf)).toBe(true);
      }
      expect(guillotine(s.placements, input.kerf)).toBe(true);
      // No cut runs through a piece: the kerf [pos, pos + kerf] (a line without kerf) never enters one.
      for (const c of s.cuts) {
        for (const p of s.placements) {
          const [lo, hi, a0, a1] = c.axis === "y" ? [p.y, p.y + p.width, p.x, p.x + p.length] : [p.x, p.x + p.length, p.y, p.y + p.width];
          const across = c.pos < hi - EPS && c.pos + input.kerf > lo + EPS;
          const along = c.from < a1 - EPS && a0 < c.to - EPS;
          expect(across && along).toBe(false);
        }
        expect(c.stage).toBeGreaterThanOrEqual(1);
      }
      // Offcuts: large enough, inside, clear of the pieces.
      for (const o of s.offcuts) {
        expect(Math.max(o.length, o.width)).toBeGreaterThanOrEqual(input.minOffcutLength - EPS);
        expect(Math.min(o.length, o.width)).toBeGreaterThanOrEqual(input.minOffcutWidth - EPS);
        expect(o.x).toBeGreaterThanOrEqual(x0 - EPS);
        expect(o.x + o.length).toBeLessThanOrEqual(x1 + EPS);
        for (const p of s.placements) expect(overlaps(o.x, o.x + o.length, o.y, o.y + o.width, p)).toBe(false);
      }
      const area = s.placements.reduce((t, p) => t + p.length * p.width, 0) / 1e6;
      expect(s.partArea).toBeCloseTo(area, 5);
      expect(s.usage).toBeCloseTo(area / ((b.sheetLength * b.sheetWidth) / 1e6), 3);
      expect(s.partArea + s.offcutArea).toBeLessThanOrEqual(((x1 - x0) * (y1 - y0)) / 1e6 + EPS);
    }
    // Every piece exactly once.
    const expected = b.parts.reduce((t, p) => t + p.quantity, 0);
    expect(seen.size).toBe(expected);
    expect([...seen.values()].every((n) => n === 1)).toBe(true);
    expect(nb.sheets.length).toBeGreaterThanOrEqual(nb.lowerBound);
    expect(nb.cuts).toBe(nb.sheets.reduce((t, x) => t + x.cuts.length, 0));
    expect(nb.recuts).toBe(nb.sheets.reduce((t, x) => Math.max(t, recutsOf(x.stages)), 0));
    if (input.maxRecuts !== null) expect(nb.recuts).toBeLessThanOrEqual(input.maxRecuts);
    expect(nb.sheetsWithoutLimit).toBeLessThanOrEqual(nb.sheets.length);
    if (input.maxRecuts === null) expect(nb.sheetsWithoutLimit).toBe(nb.sheets.length);
  }
}

const board = (parts: NestingInput["boards"][number]["parts"], over: Partial<NestingInput["boards"][number]> = {}): NestingInput["boards"][number] =>
  ({ boardId: "B", sheetLength: 2800, sheetWidth: 2070, trim: 10, parts, ...over });
const job = (parts: NestingInput["boards"][number]["parts"], over: Partial<NestingInput> = {}): NestingInput =>
  ({ kerf: 4, minOffcutLength: 600, minOffcutWidth: 300, maxRecuts: 1, priority: "waste", boards: [board(parts)], ...over });

describe("sheet optimisation: examples", () => {
  it("puts four quarter sheets on one sheet, kerf and trim included", () => {
    // Usable 2780 × 2050: two 1388 pieces + 4 mm kerf = 2780 exactly.
    const input = job([{ id: "P01", length: 1388, width: 1023, quantity: 4, rotatable: false }]);
    const r = nestParts(input);
    expectValid(input, r);
    expect(r.boards[0]!.sheets).toHaveLength(1);
    expect(r.boards[0]!.sheets[0]!.offcuts).toEqual([]);
  });

  it("needs a second sheet when the kerf no longer fits", () => {
    const input = job([{ id: "P01", length: 1389, width: 1023, quantity: 4, rotatable: false }]);
    const r = nestParts(input);
    expectValid(input, r);
    expect(r.boards[0]!.sheets).toHaveLength(2);
  });

  it("never turns a part with grain, even when turning would save a sheet", () => {
    // 2000 × 1300 pieces: two fit across a 2780 × 2050 area only when turned (1300 + 1300 + kerf ≤ 2780, 2000 ≤ 2050).
    const grain = job([{ id: "P01", length: 2000, width: 1300, quantity: 2, rotatable: false }]);
    const free = job([{ id: "P01", length: 2000, width: 1300, quantity: 2, rotatable: true }]);
    const g = nestParts(grain);
    const f = nestParts(free);
    expectValid(grain, g);
    expectValid(free, f);
    expect(g.boards[0]!.sheets).toHaveLength(2);
    expect(g.boards[0]!.sheets.flatMap((s) => s.placements).every((p) => !p.rotated)).toBe(true);
    expect(f.boards[0]!.sheets).toHaveLength(1);
    expect(f.boards[0]!.sheets[0]!.placements.every((p) => p.rotated)).toBe(true);
  });

  it("leaves out pieces larger than the sheet and says so", () => {
    const input = job([{ id: "P01", length: 2790, width: 500, quantity: 2, rotatable: false }, { id: "P02", length: 600, width: 400, quantity: 1, rotatable: true }]);
    const r = nestParts(input);
    expectValid(input, r);
    expect(r.boards[0]!.unplaced).toEqual([{ partId: "P01", copy: 1 }, { partId: "P01", copy: 2 }]);
    expect(r.boards[0]!.sheets).toHaveLength(1);
  });

  it("keeps a large leftover as a reusable offcut and gives the cuts in order, stage by stage", () => {
    const input = job([{ id: "P01", length: 1000, width: 500, quantity: 2, rotatable: true }]);
    const r = nestParts(input);
    expectValid(input, r);
    const s = r.boards[0]!.sheets[0]!;
    expect(s.offcuts.length).toBeGreaterThan(0);
    expect(Math.max(...s.offcuts.map((o) => o.length * o.width))).toBeGreaterThan(2780 * 1000);
    expect(s.cuts[0]!.stage).toBe(1);
    expect(s.stages).toBeGreaterThanOrEqual(2);
    expect(s.cuts.map((c) => c.stage).every((st) => st <= s.stages)).toBe(true);
  });

  it("works without kerf and without trim", () => {
    const input = job([{ id: "P01", length: 700, width: 1035, quantity: 8, rotatable: false }], { kerf: 0, boards: [board([{ id: "P01", length: 700, width: 1035, quantity: 8, rotatable: false }], { trim: 0, sheetLength: 2800, sheetWidth: 2070 })] });
    const r = nestParts(input);
    expectValid(input, r);
    expect(r.boards[0]!.sheets).toHaveLength(1);
    expect(r.boards[0]!.sheets[0]!.usage).toBe(1);
  });
});

describe("sheet optimisation: properties", () => {
  const part = fc.record({
    length: fc.integer({ min: 300, max: 30000 }).map((v) => v / 10),
    width: fc.integer({ min: 300, max: 21000 }).map((v) => v / 10),
    quantity: fc.integer({ min: 1, max: 5 }),
    rotatable: fc.boolean(),
  });
  const input = fc.record({
    kerf: fc.integer({ min: 0, max: 60 }).map((v) => v / 10),
    minOffcutLength: fc.integer({ min: 0, max: 1000 }),
    minOffcutWidth: fc.integer({ min: 0, max: 500 }),
    maxRecuts: fc.constantFrom(0, 1, 2, 3, null),
    priority: fc.constantFrom("waste" as const, "simple" as const),
    boards: fc.array(fc.record({
      sheetLength: fc.integer({ min: 1200, max: 3100 }),
      sheetWidth: fc.integer({ min: 600, max: 2100 }),
      trim: fc.integer({ min: 0, max: 20 }),
      parts: fc.array(part, { minLength: 1, maxLength: 12 }),
    }), { minLength: 1, maxLength: 2 }),
  }).map((x): NestingInput => ({
    ...x,
    boards: x.boards.map((b, i) => ({ boardId: `B${i}`, ...b, parts: b.parts.map((p, k) => ({ id: `P${k + 1}`, ...p })) })),
  }));

  it("every plan is valid: inside the usable area, kerf apart, grain kept, guillotine, every piece once", () => {
    fc.assert(fc.property(input, (i) => expectValid(i, nestParts(i))), runs(150));
  }, PROPERTY_TIMEOUT);

  it("is deterministic", () => {
    fc.assert(fc.property(input, (i) => {
      expect(nestParts(structuredClone(i))).toEqual(nestParts(i));
    }), runs(40));
  }, PROPERTY_TIMEOUT);

  it("the key changes with any input that changes the layout", () => {
    fc.assert(fc.property(input, fc.integer({ min: 1, max: 50 }), (i, d) => {
      const changed = structuredClone(i);
      changed.boards[0]!.parts[0]!.length += d / 10;
      expect(nestingKey(changed)).not.toBe(nestingKey(i));
      expect(nestingKey({ ...i, kerf: i.kerf + d / 10 })).not.toBe(nestingKey(i));
      expect(nestingKey({ ...i, maxRecuts: i.maxRecuts === 2 ? null : 2 })).not.toBe(nestingKey(i));
      expect(nestingKey({ ...i, priority: i.priority === "waste" ? "simple" : "waste" })).not.toBe(nestingKey(i));
    }), runs(50));
  }, PROPERTY_TIMEOUT);
});

describe("recut limit and priority", () => {
  const LIMITS = [0, 1, 2, 3, null];
  type BoardPlan = NestingResult["boards"][number];
  const simplerOrSame = (a: BoardPlan, b: BoardPlan) => a.recuts < b.recuts || (a.recuts === b.recuts && a.cuts <= b.cuts);

  it("on every job: the limit holds, loosening it costs no sheet, and simpler sawing neither", () => {
    for (const { name, input } of NESTING_JOBS.filter((j) => !j.name.includes("300"))) {
      let before: NestingResult | null = null;
      for (const maxRecuts of LIMITS) {
        const waste = nestParts({ ...input, maxRecuts, priority: "waste" });
        const simple = nestParts({ ...input, maxRecuts, priority: "simple" });
        expectValid({ ...input, maxRecuts, priority: "waste" }, waste);
        expectValid({ ...input, maxRecuts, priority: "simple" }, simple);
        for (const [i, b] of waste.boards.entries()) {
          if (before) expect(b.sheets.length, name).toBeLessThanOrEqual(before.boards[i]!.sheets.length);
          expect(simple.boards[i]!.sheets.length, name).toBe(b.sheets.length);
          expect(simplerOrSame(simple.boards[i]!, b), name).toBe(true);
        }
        before = waste;
      }
    }
  });

  it("on random cut lists too", () => {
    const part = fc.record({ length: fc.integer({ min: 100, max: 1500 }), width: fc.integer({ min: 60, max: 900 }), quantity: fc.integer({ min: 1, max: 5 }), rotatable: fc.boolean() });
    fc.assert(fc.property(fc.array(part, { minLength: 1, maxLength: 10 }), fc.constantFrom(0, 1, 2), (parts, maxRecuts) => {
      const i = job(parts.map((p, k) => ({ id: `P${k}`, ...p })), { maxRecuts });
      const tight = nestParts(i).boards[0]!;
      const simple = nestParts({ ...i, priority: "simple" }).boards[0]!;
      expect(nestParts({ ...i, maxRecuts: maxRecuts + 1 }).boards[0]!.sheets.length).toBeLessThanOrEqual(tight.sheets.length);
      expect(simple.sheets.length).toBe(tight.sheets.length);
      expect(simplerOrSame(simple, tight)).toBe(true);
    }), runs(40));
  }, PROPERTY_TIMEOUT);

  it("says what the limit costs: the kitchen needs a fifth sheet without any recut", () => {
    const kitchen = NESTING_JOBS[0]!.input;
    const [none, one] = [0, 1].map((maxRecuts) => nestParts({ ...kitchen, maxRecuts }).boards[0]!);
    expect([none!.sheets.length, none!.sheetsWithoutLimit]).toEqual([5, 4]);
    expect([one!.sheets.length, one!.sheetsWithoutLimit]).toEqual([4, 4]);
  });

  it("comes from the workshop's saw, one recut and less waste when it says nothing, then from the project", () => {
    const workshop = (saw: object) => parseProfile({
      ...structuredClone(sampleSwissWorkshop),
      machines: [{ id: "cnc", name: "CNC", kind: "cnc", hourlyRate: 0 }, { id: "saw", name: "Saw", kind: "panel_saw", hourlyRate: 0, ...saw }],
    } as CompanyProfileInput);
    const settings = (p: ReturnType<typeof workshop>, own?: Parameters<typeof nestingInput>[2]) => {
      const { maxRecuts, priority } = nestingInput([], p, own);
      return [maxRecuts, priority];
    };
    expect(settings(workshop({}))).toEqual([1, "waste"]);
    expect(settings({ ...workshop({}), machines: [] })).toEqual([1, "waste"]);
    const strict = workshop({ maxRecuts: 0, cutPriority: "simple" });
    expect(profileCutting(strict)).toEqual({ maxRecuts: 0, priority: "simple" });
    expect(settings(strict)).toEqual([0, "simple"]);
    expect(settings(strict, { maxRecuts: "unlimited" })).toEqual([null, "simple"]);
    expect(settings(strict, { priority: "waste" })).toEqual([0, "waste"]);
  });
});

/**
 * Quality: sheets against the area lower bound and against PackingSolver (fontanf/packingsolver, MIT), run at dev time
 * on the same jobs (3-stage non-exact guillotine, hard trims, same kerf, 10 s): see the add-nesting design.
 */
const PACKINGSOLVER: Record<string, number[]> = {
  "kitchen (10 cabinets)": [4, 1, 2],
  "two wardrobes": [6, 1, 2],
  "generated 60 pieces": [8],
  "generated 120 pieces, half grain": [11],
  "generated 300 pieces": [26],
  "generated 300 pieces, all grain": [28],
};

describe("sheet optimisation: benchmark", () => {
  it("is within one sheet of PackingSolver on every board, valid, and fast", () => {
    const report: string[] = [];
    for (const { name, input } of NESTING_JOBS) {
      const t0 = performance.now();
      const r = nestParts(input);
      const ms = performance.now() - t0;
      expectValid(input, r);
      r.boards.forEach((b, i) => {
        const ref = PACKINGSOLVER[name]![i]!;
        report.push(`${name.padEnd(34)} ${b.boardId.padEnd(9)} pieces ${String(input.boards[i]!.parts.reduce((s, p) => s + p.quantity, 0)).padStart(3)}  sheets ${String(b.sheets.length).padStart(2)}  lower bound ${String(b.lowerBound).padStart(2)}  PackingSolver ${String(ref).padStart(2)}  ${Math.round(ms)} ms`);
        expect(b.sheets.length).toBeLessThanOrEqual(ref + 1);
      });
      // Typical jobs stay well under the 1–2 s the interface allows (generous for slow CI machines).
      expect(ms).toBeLessThan(3000);
    }
    console.info(`Sheet optimisation benchmark\n${report.join("\n")}`);
  });
});
