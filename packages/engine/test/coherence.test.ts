import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PROPERTY_TIMEOUT, runs, SEED } from "./property.ts";
import { createQuote, parseProfile, sampleSwissWorkshop, type AnyDesignInput, type Quote } from "../src/index.ts";

/** Board material from the area estimate: monotone by construction. */
const profile = parseProfile({ ...sampleSwissWorkshop, nesting: { mode: "area" } });
/** Board material from the optimised cutting plan (the sample's own setting). */
const optimised = parseProfile(sampleSwissWorkshop);
const opts = { market: "CH", channel: "b2c", now: "2026-12-04T00:00:00Z" };

const section = fc.oneof(
  fc.record({ kind: fc.constant("open" as const), shelves: fc.integer({ min: 0, max: 3 }) }),
  fc.record({ kind: fc.constant("door" as const), door: fc.constantFrom("left" as const, "right" as const, "double" as const), shelves: fc.integer({ min: 0, max: 3 }) }),
  fc.record({ kind: fc.constant("drawers" as const), drawers: fc.integer({ min: 1, max: 4 }) }),
);
const cabinet = fc.record({
  width: fc.integer({ min: 400, max: 1800 }),
  height: fc.integer({ min: 500, max: 2300 }),
  depth: fc.integer({ min: 350, max: 650 }),
  columns: fc.array(fc.record({ sections: fc.array(section, { minLength: 1, maxLength: 3 }) }), { minLength: 1, maxLength: 3 }),
});
type Cab = typeof cabinet extends fc.Arbitrary<infer T> ? T : never;
const design = (c: Cab): AnyDesignInput => ({ schemaVersion: 1, cabinets: [{ id: "c1", ...c }] });
const quote = (d: AnyDesignInput) => createQuote(d, profile, opts);

describe("price coherence (material from the area estimate)", () => {
  it("is deterministic", () => {
    fc.assert(fc.property(cabinet, (c) => {
      expect(quote(design(c))).toEqual(quote(design(c)));
    }), runs(50));
  }, PROPERTY_TIMEOUT);

  for (const dim of ["width", "height", "depth"] as const) {
    it(`a larger ${dim} is never cheaper`, () => {
      fc.assert(fc.property(cabinet, fc.integer({ min: 1, max: 300 }), (c, grow) => {
        const a = quote(design(c));
        const b = quote(design({ ...c, [dim]: c[dim] + grow }));
        fc.pre(a.manufacturable && b.manufacturable);
        expect(b.price!.net).toBeGreaterThanOrEqual(a.price!.net);
      }), runs(150));
    }, PROPERTY_TIMEOUT);
  }

  it("adding a shelf, door, drawer or column is never cheaper", () => {
    const grow = fc.constantFrom("shelf", "door", "drawer", "column");
    fc.assert(fc.property(cabinet, grow, (c, what) => {
      const bigger = structuredClone(c);
      const col = bigger.columns[0]!;
      const sec = col.sections[0]!;
      if (what === "shelf") {
        if (sec.kind === "drawers") return;
        sec.shelves += 1;
      } else if (what === "door") {
        if (sec.kind !== "open") return;
        col.sections[0] = { kind: "door", door: "left", shelves: sec.shelves };
      } else if (what === "drawer") {
        if (sec.kind !== "drawers") return;
        sec.drawers += 1;
      }
      const a = quote(design(c));
      if (what === "column") {
        // Existing columns keep their resolved widths; the cabinet grows by the new column and one upright.
        bigger.columns.forEach((col, i) => Object.assign(col, { width: a.cabinets[0]!.columns[i]!.width }));
        bigger.columns.push({ width: 300, sections: [{ kind: "open", shelves: 0 }] } as never);
        bigger.width += 300 + a.cabinets[0]!.thickness;
      }
      const b = quote(design(bigger));
      fc.pre(a.manufacturable && b.manufacturable);
      expect(b.price!.net).toBeGreaterThanOrEqual(a.price!.net);
    }), runs(150));
  }, PROPERTY_TIMEOUT);
});

/**
 * With optimised sheets the quote prices the plan that will be cut, and a heuristic plan is not monotone in the part
 * sizes: a slightly larger part can leave a reusable offcut that a smaller one did not (credited on boards charged by
 * area), or in principle fall into a layout with fewer sheets. The engine accepts this and keeps these guarantees:
 * every other cost line stays monotone; the material never costs less than the parts' own area; and, measured on a
 * fixed sample (seeded, so the test is reproducible), sheet counts never drop when a cabinet grows and the net price
 * never drops by more than the channel coefficient × the offcut credit of one sheet per board.
 */
describe("price coherence (material from the optimised cutting plan)", () => {
  const q = (d: AnyDesignInput) => createQuote(d, optimised, opts);
  // Seeded in both modes: the sheet-count bound is measured on this sample, not proven for every input.
  const seeded = { numRuns: 150, seed: SEED };
  const others = (x: Quote) => x.costLines.filter((l) => l.category !== "material").reduce((s, l) => s + l.total, 0);
  const sheets = (x: Quote) => new Map(x.nesting!.boards.map((b) => [b.boardId, b.sheets.length]));
  const allowance = optimised.boards.reduce((s, b) => s + optimised.nesting.offcutCredit * b.sheetPrice, 0) * optimised.pricing.channels.b2c!;

  it("is deterministic, cutting plan included", () => {
    fc.assert(fc.property(cabinet, (c) => {
      const a = q(design(c));
      expect(a.nesting).not.toBeNull();
      expect(q(design(c))).toEqual(a);
    }), runs(30));
  }, PROPERTY_TIMEOUT);

  it("never charges less material than the parts' own area, nor fewer sheets than that area needs", () => {
    fc.assert(fc.property(cabinet, (c) => {
      const x = q(design(c));
      for (const l of x.costLines.filter((k) => k.category === "material")) {
        const b = optimised.boards.find((k) => k.id === l.key)!;
        const nb = x.nesting!.boards.find((k) => k.boardId === l.key)!;
        expect(nb.sheets.length).toBeGreaterThanOrEqual(nb.lowerBound);
        const perM2 = b.sheetPrice / ((b.sheetLength * b.sheetWidth) / 1e6);
        expect(l.total).toBeGreaterThanOrEqual(Math.floor(l.details!.netM2! * perM2 * 100) / 100 - 0.01);
      }
    }), runs(150));
  }, PROPERTY_TIMEOUT);

  for (const dim of ["width", "height", "depth"] as const) {
    it(`a larger ${dim}: other lines never cheaper, no fewer sheets, net within the offcut allowance`, () => {
      fc.assert(fc.property(cabinet, fc.integer({ min: 1, max: 300 }), (c, grow) => {
        const a = q(design(c));
        const b = q(design({ ...c, [dim]: c[dim] + grow }));
        fc.pre(a.manufacturable && b.manufacturable);
        expect(others(b)).toBeGreaterThanOrEqual(others(a) - 1e-9);
        const sb = sheets(b);
        for (const [board, n] of sheets(a)) expect(sb.get(board) ?? 0).toBeGreaterThanOrEqual(n);
        expect(b.price!.net).toBeGreaterThanOrEqual(a.price!.net - allowance);
      }), seeded);
    }, PROPERTY_TIMEOUT);
  }
});
