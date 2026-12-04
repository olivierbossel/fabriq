import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createQuote, parseProfile, sampleSwissWorkshop, type DesignInput } from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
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
const design = (c: Cab): DesignInput => ({ schemaVersion: 1, cabinets: [{ id: "c1", ...c }] });
const quote = (d: DesignInput) => createQuote(d, profile, opts);
const runs = { numRuns: 150 };

describe("price coherence", () => {
  it("is deterministic", () => {
    fc.assert(fc.property(cabinet, (c) => {
      expect(quote(design(c))).toEqual(quote(design(c)));
    }), { numRuns: 50 });
  });

  for (const dim of ["width", "height", "depth"] as const) {
    it(`a larger ${dim} is never cheaper`, () => {
      fc.assert(fc.property(cabinet, fc.integer({ min: 1, max: 300 }), (c, grow) => {
        const a = quote(design(c));
        const b = quote(design({ ...c, [dim]: c[dim] + grow }));
        fc.pre(a.manufacturable && b.manufacturable);
        expect(b.price!.net).toBeGreaterThanOrEqual(a.price!.net);
      }), runs);
    });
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
    }), runs);
  });
});
