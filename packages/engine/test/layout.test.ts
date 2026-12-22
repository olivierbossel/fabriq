import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PROPERTY_TIMEOUT, runs } from "./property.ts";
import { deriveParts, layoutParts, parseProfile, sampleSwissWorkshop, type CompanyProfileInput, type AnyDesignInput, type PartLayout, type PlacedPart } from "../src/index.ts";
import { profileWith } from "./helpers.ts";

const TOL = 0.1;
const FRONTS = new Set(["door", "drawer_front"]);

const one = (cab: Record<string, unknown>): AnyDesignInput => ({ schemaVersion: 1, cabinets: [{ id: "c1", ...cab } as never] });

function run(design: AnyDesignInput, profileInput: CompanyProfileInput = sampleSwissWorkshop) {
  const profile = parseProfile(profileInput);
  const result = deriveParts(design, profile);
  return { result, profile, layout: layoutParts(result, profile) };
}

/** Overlap depth of two boxes along each axis (negative or zero: apart or touching). */
function overlap(a: PlacedPart, b: PlacedPart): [number, number, number] {
  const o = (a0: number, ad: number, b0: number, bd: number) => Math.min(a0 + ad, b0 + bd) - Math.max(a0, b0);
  return [o(a.x, a.dx, b.x, b.dx), o(a.y, a.dy, b.y, b.dy), o(a.z, a.dz, b.z, b.dz)];
}
const overlaps = (a: PlacedPart, b: PlacedPart) => overlap(a, b).every((v) => v > TOL);

/** Pairs allowed to overlap within the groove depth: a back in its grooves, a drawer bottom in its box. */
function grooved(a: PlacedPart, b: PlacedPart): boolean {
  const pair = (r1: string, r2: string[]) => (a.role === r1 && r2.includes(b.role)) || (b.role === r1 && r2.includes(a.role));
  if (a.cabinetId !== b.cabinetId) return false;
  if (pair("back", ["side", "top", "bottom"])) return true;
  return a.source === b.source && pair("drawer_bottom", ["drawer_side", "drawer_box_end"]);
}

/** Every rule of the layout spec, checked on one derivation. */
function check({ result, profile, layout }: ReturnType<typeof run>) {
  const gd = profile.construction.back.grooveDepth;
  // Every line's quantity placed, with the line's sizes.
  for (const line of result.parts) {
    const placed = layout.parts.filter((p) => p.partId === line.id);
    expect(placed.length, `${line.id} ${line.role}`).toBe(line.quantity);
    expect(placed.map((p) => p.source).sort()).toEqual([...line.sources].sort());
    for (const p of placed) {
      const size = { x: p.dx, y: p.dy, z: p.dz };
      expect([size[p.axes.length], size[p.axes.width], size[p.axes.thickness]]).toEqual([line.length, line.width, line.thickness]);
      expect(new Set(Object.values(p.axes)).size).toBe(3);
      expect([p.role, p.boardId, p.cabinetId]).toEqual([line.role, line.boardId, line.cabinetId]);
    }
  }
  expect(layout.parts.length).toBe(result.parts.reduce((s, l) => s + l.quantity, 0));

  // No two pieces overlap, except grooved pairs within the groove depth.
  const ps = layout.parts;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i]!;
      const b = ps[j]!;
      if (!overlaps(a, b)) continue;
      const label = `${a.role} ${a.source} / ${b.role} ${b.source}`;
      expect(grooved(a, b), label).toBe(true);
      expect(Math.min(...overlap(a, b)), label).toBeLessThanOrEqual(gd + TOL);
    }
  }

  // Envelope: carcass and inside within the cabinet; fronts in front of it, within its width and height.
  for (const p of ps) {
    const cab = layout.cabinets.find((c) => c.cabinetId === p.cabinetId)!;
    const label = `${p.role} ${p.source}`;
    // A piece of the unit (the plinth front) runs under the cabinets beside this one: within the whole row.
    const unit = p.source.startsWith("@unit/");
    const row = unit ? layout.cabinets.reduce((r, c) => ({ min: Math.min(r.min, c.x), max: Math.max(r.max, c.x + c.width) }), { min: Infinity, max: -Infinity }) : { min: cab.x, max: cab.x + cab.width };
    expect(p.x, label).toBeGreaterThanOrEqual(row.min - TOL);
    expect(p.x + p.dx, label).toBeLessThanOrEqual(row.max + TOL);
    expect(p.z, label).toBeGreaterThanOrEqual(-TOL);
    expect(p.z + p.dz, label).toBeLessThanOrEqual(cab.height + TOL);
    if (FRONTS.has(p.role)) {
      expect(p.y + p.dy, label).toBeLessThanOrEqual(TOL);
    } else {
      expect(p.y, label).toBeGreaterThanOrEqual(-TOL);
      expect(p.y + p.dy, label).toBeLessThanOrEqual(cab.depth + TOL);
    }
  }
}

const sample: AnyDesignInput = {
  schemaVersion: 1,
  cabinets: [{
    id: "c1", width: 2400, height: 2000, depth: 420, frontBoardId: "H1145-19",
    columns: [
      { sections: [{ kind: "door", door: "double", shelves: 1, height: 720 }, { kind: "open", shelves: 2 }] },
      { width: 600, sections: [{ kind: "drawers", drawers: 3, height: 720 }, { kind: "open", shelves: 2 }] },
      { sections: [{ kind: "door", door: "double", shelves: 1, height: 720 }, { kind: "open", shelves: 2 }] },
    ],
  }],
};

const find = (layout: PartLayout, source: string, role?: string) => layout.parts.filter((p) => p.source === source && (!role || p.role === role));

describe("part layout", () => {
  it("places every piece of the sample wall unit", () => {
    const r = run(sample);
    check(r);
    expect(r.layout.cabinets).toEqual([{ cabinetId: "c1", x: 0, y: 0, rotation: 0, z: 0, width: 2400, depth: 420, height: 2000 }]);
  });

  it("is deterministic", () => {
    expect(run(sample).layout).toEqual(run(sample).layout);
  });

  it("places the carcass from the construction standards", () => {
    const { layout } = run(one({ width: 600, height: 800, depth: 560, columns: [{ sections: [{ kind: "door", door: "left" }] }] }));
    const [left] = find(layout, "c1/sideL");
    const [right] = find(layout, "c1/sideR");
    const [top] = find(layout, "c1/top");
    const [bottom] = find(layout, "c1/bottom");
    expect(left).toMatchObject({ x: 0, y: 0, z: 80, dx: 19, dy: 560, dz: 720, axes: { length: "z", width: "y", thickness: "x" } });
    expect(right).toMatchObject({ x: 581, z: 80 });
    expect(top).toMatchObject({ x: 19, z: 781, dx: 562, dz: 19 });
    expect(bottom).toMatchObject({ x: 19, z: 80 });
    // The plinth front under the bottom; behind it feet, not a board.
    expect(find(layout, "@unit/plinth-c1")[0]).toMatchObject({ x: 0, y: 0, z: 0, dx: 600, dy: 19, dz: 80 });
    expect(find(layout, "c1/plinthRear")).toEqual([]);
  });

  it("places the rear plinth board at the back when the workshop has one", () => {
    const { layout } = run(one({ width: 600, height: 800, depth: 560, columns: [{ sections: [{ kind: "door", door: "left" }] }] }),
      { ...sampleSwissWorkshop, construction: { ...sampleSwissWorkshop.construction, base: { ...sampleSwissWorkshop.construction.base, rearPlinth: "cabinet" } } });
    expect(find(layout, "c1/plinthRear")[0]).toMatchObject({ y: 541, z: 0 });
  });

  it("puts a door in front of its opening, over the outer boards and half the inner ones, minus half the gap", () => {
    const { layout } = run(one({ width: 600, height: 800, depth: 560, columns: [{ sections: [{ kind: "door", door: "left" }] }] }));
    const [door] = find(layout, "c1/col0/sec0/door");
    // Opening: x 19..581, z 99..781, all round outer boards: door = carcass (x 0..600, z 80..800) less gap/2 each side.
    expect(door).toMatchObject({ x: 1.5, y: -19, z: 81.5, dx: 597, dy: 19, dz: 717, axes: { length: "z", width: "x", thickness: "y" } });
  });

  it("keeps one gap between the fronts of cabinets side by side, as between the fronts of one cabinet", () => {
    const { layout } = run({ schemaVersion: 1, cabinets: [
      { id: "a", width: 600, height: 800, depth: 560, columns: [{ sections: [{ kind: "door", door: "left" }] }, { sections: [{ kind: "door", door: "right" }] }] },
      { id: "b", width: 600, height: 800, depth: 560, columns: [{ sections: [{ kind: "drawers", drawers: 2 }] }] },
    ] } as AnyDesignInput);
    const fronts = layout.parts.filter((p) => p.role === "door" || p.role === "drawer_front").sort((p, q) => p.x - q.x);
    const gaps = fronts.slice(1).map((p, i) => p.x - (fronts[i]!.x + fronts[i]!.dx)).filter((g) => g > 0);
    expect(gaps).toEqual([expect.closeTo(3, 6), expect.closeTo(3, 6)]);
    // An inner upright: half of it each side; the outer sides: all of them.
    expect(fronts[0]!.x).toBeCloseTo(1.5, 6);
    expect(fronts.at(-1)!.x + fronts.at(-1)!.dx).toBeCloseTo(1200 - 1.5, 6);
  });

  it("splits a double door into two leaves separated by the gap", () => {
    const { layout } = run(one({ width: 800, height: 900, depth: 500, columns: [{ sections: [{ kind: "door", door: "double" }] }] }));
    const [l] = find(layout, "c1/col0/sec0/doorL");
    const [r] = find(layout, "c1/col0/sec0/doorR");
    expect(r!.x - (l!.x + l!.dx)).toBeCloseTo(3, 1);
  });

  it("sits an inset back in its grooves, at the inset distance from the rear", () => {
    const { layout, profile } = run(one({ width: 1000, height: 800, depth: 400, columns: [{ sections: [{ kind: "open", shelves: 1 }] }] }));
    const [back] = find(layout, "c1/back");
    const { insetFromRear, grooveDepth } = profile.construction.back;
    expect(back!.y + back!.dy).toBe(400 - insetFromRear);
    expect(back!.x).toBe(19 - grooveDepth);
    // Adjustable shelf flush with the back, set back at the front.
    const [shelf] = find(layout, "c1/col0/sec0/shelf0");
    expect(shelf!.y + shelf!.dy).toBe(back!.y);
    expect(shelf!.y).toBe(20);
  });

  it("puts an overlay back behind shortened sides", () => {
    const p = profileWith((x) => { x.construction.back.type = "overlay"; });
    const r = run(one({ width: 600, height: 800, depth: 400, columns: [{ sections: [{ kind: "open", shelves: 2 }] }] }), p);
    check(r);
    const [back] = find(r.layout, "c1/back");
    expect(back).toMatchObject({ x: 0, y: 397, z: 80, dx: 600, dy: 3, dz: 720 });
  });

  it("handles no back and feet instead of a plinth", () => {
    const p = profileWith((x) => { x.construction.back.type = "none"; x.construction.base = { type: "feet", height: 100 }; x.construction.footId = "foot-adj"; });
    const r = run(sample, p);
    check(r);
    expect(r.layout.parts.some((x) => x.role === "back" || x.role === "plinth")).toBe(false);
    expect(Math.min(...r.layout.parts.filter((x) => x.role === "side").map((x) => x.z))).toBe(100);
  });

  it("places drawer boxes inside their opening, behind their front", () => {
    const { layout, result } = run(one({ width: 900, height: 900, depth: 500, columns: [{ sections: [{ kind: "drawers", drawers: 3 }] }] }));
    const sec = result.cabinets[0]!.columns[0]!.root;
    for (let k = 0; k < 3; k++) {
      const pieces = find(layout, `c1/col0/sec0/drawer${k}`);
      expect(pieces.map((p) => p.role).sort()).toEqual(["drawer_bottom", "drawer_box_end", "drawer_box_end", "drawer_front", "drawer_side", "drawer_side"]);
      for (const p of pieces.filter((x) => x.role !== "drawer_front")) {
        expect(p.z).toBeGreaterThanOrEqual(sec.z);
        expect(p.z + p.dz).toBeLessThanOrEqual(sec.z + sec.height);
        expect(p.y).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("places no drawer box when no slide fits", () => {
    const { layout, result } = run(one({ width: 600, height: 600, depth: 250, columns: [{ sections: [{ kind: "drawers", drawers: 2 }] }] }));
    expect(result.manufacturable).toBe(false);
    expect(layout.parts.filter((p) => p.role.startsWith("drawer_") && p.role !== "drawer_front")).toEqual([]);
    expect(layout.parts.filter((p) => p.role === "drawer_front")).toHaveLength(2);
  });

  it("stands several cabinets side by side, fronts aligned", () => {
    const design: AnyDesignInput = { schemaVersion: 1, cabinets: [
      { id: "a", width: 600, height: 800, depth: 560, columns: [{ sections: [{ kind: "door", door: "right", shelves: 1 }] }] },
      { id: "b", width: 800, height: 2000, depth: 420, columns: [{ sections: [{ kind: "drawers", drawers: 2 }, { kind: "open", shelves: 3 }] }, { sections: [{ kind: "door", door: "left" }] }] },
    ] };
    const r = run(design);
    check(r);
    expect(r.layout.cabinets.map((c) => [c.cabinetId, c.x])).toEqual([["a", 0], ["b", 600]]);
    expect(Math.min(...r.layout.parts.filter((p) => p.cabinetId === "b").map((p) => p.x))).toBeGreaterThanOrEqual(600);
  });

  describe("any manufacturable cabinet", () => {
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
    const profiles = fc.constantFrom<CompanyProfileInput>(
      sampleSwissWorkshop,
      profileWith((p) => { p.construction.back.type = "overlay"; }),
      profileWith((p) => { p.construction.back.type = "none"; p.construction.base = { type: "none", height: 0 }; }),
    );

    it("places every piece without overlap, within the envelope", () => {
      fc.assert(fc.property(fc.array(cabinet, { minLength: 1, maxLength: 2 }), profiles, (cabs, profile) => {
        const design: AnyDesignInput = { schemaVersion: 1, cabinets: cabs.map((c, i) => ({ id: `c${i + 1}`, ...c })) };
        const r = run(design, profile);
        fc.pre(r.result.manufacturable);
        check(r);
      }), runs(150));
    }, PROPERTY_TIMEOUT);
  });
});
