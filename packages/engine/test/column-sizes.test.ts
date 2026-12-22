import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PROPERTY_TIMEOUT, runs } from "./property.ts";
import {
  columnRuns, columnSizeRange, deriveParts, downgradeDesign, layoutParts, machineParts, migrateDesign, operationCounts, parseDesign, parseProfile,
  sampleSwissWorkshop, setCabinetSize, setColumnSize, addColumnAt, mirrorCabinet,
  type CompanyProfileInput, type Design, type DesignV1Input, type PlacedPart,
} from "../src/index.ts";
import { deriveParts as legacyDerive } from "./legacy-v2/engine.ts";
import { layoutParts as legacyLayout } from "./legacy-v2/layout.ts";
import { machineParts as legacyMachine } from "./legacy-v2/machining.ts";
import { profileWith, withoutUnitPieces } from "./helpers.ts";
import { liftTrims } from "../src/trims.ts";

/** The older engines have no width rule for hinges: compared with them, it is off. */
/** As the engines before: no more hinges for wide doors, and a rear plinth board under each cabinet (not feet). */
const noWidthRule = <P extends { construction: { hingeWidthExtra?: unknown; base: object } }>(p: P): P =>
  ({ ...p, construction: { ...p.construction, hingeWidthExtra: { over: 600, add: 0 }, base: { ...p.construction.base, rearPlinth: "cabinet" } } });


/* Generators -------------------------------------------------------------------------------------------------------- */

const section = fc.oneof(
  fc.record({ kind: fc.constant("open" as const), shelves: fc.integer({ min: 0, max: 3 }) }, { requiredKeys: ["kind"] }),
  fc.record({ kind: fc.constant("door" as const), door: fc.constantFrom("left" as const, "right" as const, "double" as const), shelves: fc.integer({ min: 0, max: 2 }) }, { requiredKeys: ["kind", "door"] }),
  fc.record({ kind: fc.constant("drawers" as const), drawers: fc.integer({ min: 1, max: 4 }) }, { requiredKeys: ["kind", "drawers"] }),
).chain((s) => fc.option(fc.integer({ min: 150, max: 700 }), { nil: undefined, freq: 4 }).map((height) => (height === undefined ? s : { ...s, height })));

const cabinetV1 = fc.record({
  width: fc.integer({ min: 400, max: 2600 }),
  height: fc.integer({ min: 500, max: 2400 }),
  depth: fc.integer({ min: 300, max: 700 }),
  columns: fc.array(fc.record({ sections: fc.array(section, { minLength: 1, maxLength: 3 }) }), { minLength: 1, maxLength: 4 }),
}, { requiredKeys: ["width", "height", "depth", "columns"] });

/** Construction options of version 2 on top of the version 1 grid. */
const options = fc.record({
  top: fc.constantFrom(undefined, { kind: "none" as const }, { kind: "board" as const, overhang: { front: 20, left: 10 } }),
  back: fc.constantFrom(undefined, { kind: "inset" as const }, { kind: "overlay" as const }, { kind: "none" as const }),
  base: fc.constantFrom(undefined, { kind: "none" as const }, { kind: "feet" as const, height: 100 }, { kind: "plinth" as const, height: 60, setback: 30 }),
  fillers: fc.constantFrom(undefined, { left: 40 }, { left: 25, right: 50 }),
  doubleSided: fc.constantFrom(undefined, true),
});

const strip = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

/** Version 2 designs without column sizes: the version 1 grid migrated, with version 2 construction options. */
const plainDesigns = fc.array(fc.tuple(cabinetV1, options), { minLength: 1, maxLength: 2 }).map(([...cabs]): Design => {
  const v1: DesignV1Input = { schemaVersion: 1, cabinets: cabs.map(([c], i) => ({ id: `c${i + 1}`, ...c })) };
  const d = migrateDesign(v1);
  return { ...d, cabinets: d.cabinets.map((c, i) => ({ ...c, ...strip(cabs[i]![1]) })) };
});

const profiles = fc.constantFrom<CompanyProfileInput>(
  sampleSwissWorkshop,
  profileWith((p) => { p.construction.back.type = "overlay"; }),
  profileWith((p) => { p.construction.back.type = "none"; p.construction.base = { type: "none", height: 0 }; }),
  profileWith((p) => { p.machining = { shelfPins: { layout: "rows" }, connectors: { dowels: 2 }, hinges: { plateHoles: 1 } }; p.construction.connectorsPerJoint = 3; }),
);

/** Each column lower or shallower than its cabinet, or not (never more than its cabinet). */
const withColumnSizes = (d: Design) => fc.array(fc.tuple(fc.option(fc.integer({ min: 0, max: 700 }), { nil: undefined, freq: 2 }), fc.option(fc.integer({ min: 0, max: 250 }), { nil: undefined, freq: 2 })), { minLength: 12, maxLength: 12 })
  .map((cuts): Design => {
    let k = 0;
    return {
      ...d,
      cabinets: d.cabinets.map((c) => ({
        ...c,
        // Sizes need a plain top: an overhanging top is checked on its own.
        top: c.top?.overhang ? undefined : c.top,
        columns: c.columns.map((col) => {
          const [dh, dd] = cuts[k++ % cuts.length]!;
          const out = { ...col };
          if (dh !== undefined) out.height = Math.max(c.height - dh, Math.round(c.height * 0.6));
          if (dd !== undefined) out.depth = Math.max(c.depth - dd, 260);
          return out;
        }),
      })).map((c) => strip(c)),
    };
  });

/* Checks ------------------------------------------------------------------------------------------------------------ */

const TOL = 0.1;
const FRONTS = new Set(["door", "drawer_front", "flap", "front_panel", "filler"]);
/** The boards column sizes change; what goes inside a column is placed as before and checked by layout.test.ts. */
const CARCASS = new Set(["side", "top", "bottom", "upright", "back", "plinth"]);
const overlap = (a: PlacedPart, b: PlacedPart): [number, number, number] => {
  const o = (a0: number, ad: number, b0: number, bd: number) => Math.min(a0 + ad, b0 + bd) - Math.max(a0, b0);
  return [o(a.x, a.dx, b.x, b.dx), o(a.y, a.dy, b.y, b.dy), o(a.z, a.dz, b.z, b.dz)];
};
/** A back in the grooves of the boards around it (a step upright's included), a drawer bottom in its box. */
const grooved = (a: PlacedPart, b: PlacedPart) => {
  const pair = (r1: string, r2: string[]) => (a.role === r1 && r2.includes(b.role)) || (b.role === r1 && r2.includes(a.role));
  return pair("back", ["side", "top", "bottom", "upright"]) || (a.source === b.source && pair("drawer_bottom", ["drawer_side", "drawer_box_end"]));
};

/** Carcass boards apart (grooves aside), pieces inside their cabinet and their column, machining matching the counts. */
function sound(design: Design, profileInput: CompanyProfileInput) {
  const profile = parseProfile(profileInput);
  const r = deriveParts(design, profile);
  const layout = layoutParts(r, profile);
  expect(layout.parts.length).toBe(r.parts.reduce((s, l) => s + l.quantity, 0));
  const ps = layout.parts;
  const gd = profile.construction.back.grooveDepth;
  // Designs with blocking messages (sizes that overflow, say) are not built: only buildable ones must be apart.
  for (let i = 0; i < (r.manufacturable ? ps.length : 0); i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i]!;
      const b = ps[j]!;
      const o = overlap(a, b);
      if (a.cabinetId !== b.cabinetId || !CARCASS.has(a.role) || !CARCASS.has(b.role) || !o.every((v) => v > TOL)) continue;
      const label = `${a.role} ${a.source} / ${b.role} ${b.source}`;
      expect(grooved(a, b), label).toBe(true);
      expect(Math.min(...o), label).toBeLessThanOrEqual(gd + TOL);
    }
  }
  for (const cab of r.manufacturable ? r.cabinets : []) {
    const place = layout.cabinets.find((c) => c.cabinetId === cab.id)!;
    for (const p of ps.filter((x) => x.cabinetId === cab.id && !FRONTS.has(x.role) && x.role !== "top")) {
      expect(p.z + p.dz, `${p.role} ${p.source}`).toBeLessThanOrEqual(place.height + TOL);
      expect(p.y + p.dy, `${p.role} ${p.source}`).toBeLessThanOrEqual(place.depth + TOL);
    }
    // Each run's top at its columns' height; nothing of a column above it.
    for (const run of columnRuns(cab)) {
      const top = ps.find((p) => p.source === run.top);
      if (top && cab.top.kind === "between") expect(top.z + top.dz).toBeCloseTo(run.height, 5);
      for (const col of cab.columns.slice(run.first, run.last + 1)) {
        for (const p of ps.filter((x) => x.source.startsWith(`${col.path}/`) && !FRONTS.has(x.role))) {
          // Loose shelves are spread in their niche as before, which may be too small for them: their middle is inside.
          const loose = p.role === "adjustable_shelf" || p.role === "glass_shelf" || p.role === "pullout_shelf";
          expect(loose ? p.z + p.dz / 2 : p.z + p.dz, p.source).toBeLessThanOrEqual(run.height + TOL);
          expect(p.y + p.dy, p.source).toBeLessThanOrEqual(run.depth + TOL);
        }
      }
    }
  }
  if (r.manufacturable) {
    const m = machineParts(r, profile);
    for (const pm of m.pieces) {
      const line = r.parts.find((l) => l.id === pm.piece.partId)!;
      expect(operationCounts(pm.operations), `${line.role} ${pm.piece.source}`).toEqual(line.operations);
    }
  }
  return r;
}

/* Properties -------------------------------------------------------------------------------------------------------- */

describe("column sizes: designs without them", () => {
  it("derive exactly the parts, hardware, messages, layout and machining of the engine before column sizes", () => {
    fc.assert(fc.property(plainDesigns, profiles, (design, profileInput) => {
      const profile = noWidthRule(parseProfile(profileInput));
      const now = deriveParts(design, profile);
      const before = legacyDerive(design, profile);
      const n = (v: unknown) => withoutUnitPieces(v, now.parts);
      const b = (v: unknown) => withoutUnitPieces(v, before.parts);
      expect(n(now.parts)).toEqual(b(before.parts));
      // Lines gained `role` and `pieces` (hardware step); the older engines have neither.
      expect(n(now.hardware.map(({ role: _r, pieces: _p, ...l }) => l))).toEqual(b(before.hardware));
      expect(n(now.messages)).toEqual(b(before.messages));
      expect(n(layoutParts(now, profile))).toEqual(b(legacyLayout(before, profile)));
      if (now.manufacturable) expect(n(machineParts(now, profile).programs)).toEqual(b(legacyMachine(before, profile).programs));
    }), runs(120));
  }, PROPERTY_TIMEOUT);

  it("give the same result with every column's size written out as the cabinet's", () => {
    fc.assert(fc.property(plainDesigns, profiles, (design, profileInput) => {
      const profile = parseProfile(profileInput);
      const explicit: Design = { ...design, cabinets: design.cabinets.map((c) => ({ ...c, columns: c.columns.map((col) => ({ ...col, height: c.height, depth: c.depth })) })) };
      const a = deriveParts(design, profile);
      const b = deriveParts(explicit, profile);
      expect(b.parts).toEqual(a.parts);
      expect(b.hardware).toEqual(a.hardware);
      expect(b.messages).toEqual(a.messages);
      expect(layoutParts(b, profile)).toEqual(layoutParts(a, profile));
      if (a.manufacturable) expect(machineParts(b, profile).programs).toEqual(machineParts(a, profile).programs);
    }), runs(80));
  }, PROPERTY_TIMEOUT);

  it("parse unchanged, and old snapshots without column sizes still lay out and machine the same", () => {
    fc.assert(fc.property(plainDesigns, profiles, (design, profileInput) => {
      // Fillers given on the cabinets (files before trims) are lifted into trims.
      expect(parseDesign(design)).toEqual(liftTrims(design));
      const profile = parseProfile(profileInput);
      const now = deriveParts(design, profile);
      // A stored result of engine 0.5 has columns without height and depth.
      const old = { ...now, cabinets: now.cabinets.map((c) => ({ ...c, columns: c.columns.map(({ height: _h, depth: _d, sideDepth: _s, innerDepth: _i, ...col }) => col) })) };
      expect(layoutParts(old as never, profile)).toEqual(layoutParts(now, profile));
    }), runs(40));
  }, PROPERTY_TIMEOUT);
});

describe("column sizes: lower and shallower columns", () => {
  it("are built soundly: pieces apart, inside their column, machining matching the parts list", () => {
    let built = 0;
    fc.assert(fc.property(plainDesigns.chain(withColumnSizes), profiles, (design, profileInput) => {
      if (sound(design, profileInput).manufacturable) built++;
    }), runs(200));
    // Enough of them are buildable for the checks to mean something.
    expect(built).toBeGreaterThan(30);
  }, PROPERTY_TIMEOUT);

  it("are deterministic", () => {
    fc.assert(fc.property(plainDesigns.chain(withColumnSizes), (design) => {
      expect(deriveParts(design, sampleSwissWorkshop)).toEqual(deriveParts(structuredClone(design), sampleSwissWorkshop));
    }), runs(30));
  }, PROPERTY_TIMEOUT);

  it("go through version 1 and back unchanged", () => {
    fc.assert(fc.property(fc.array(cabinetV1, { minLength: 1, maxLength: 2 }), fc.integer({ min: 0, max: 400 }), fc.integer({ min: 0, max: 200 }), (cabs, dh, dd) => {
      const v1: DesignV1Input = {
        schemaVersion: 1,
        cabinets: cabs.map((c, i) => ({ id: `c${i + 1}`, ...c, columns: c.columns.map((col, j) => (j === 0 ? { ...col, height: c.height - dh, depth: c.depth - dd } : col)) })),
      };
      const v2 = parseDesign(v1);
      v2.cabinets.forEach((c, i) => {
        expect(c.columns[0]!.height).toBe(cabs[i]!.height - dh);
        expect(c.columns[0]!.depth).toBe(cabs[i]!.depth - dd);
      });
      expect(migrateDesign(downgradeDesign(v2)!)).toEqual(v2);
    }), runs(60));
  }, PROPERTY_TIMEOUT);
});

/* Examples ---------------------------------------------------------------------------------------------------------- */

const profile = parseProfile(sampleSwissWorkshop);
/** A cabinet 1200 × 2000 × 600 of three open columns; `cols` sets their own sizes. */
const stepped = (cols: Array<{ height?: number; depth?: number }>, cab: Record<string, unknown> = {}): Design => ({
  schemaVersion: 2,
  cabinets: [{ id: "c1", width: 1200, height: 2000, depth: 600, ...cab, columns: cols.map((c, i) => ({ id: `k${i}`, ...c, root: { id: "n", elements: [{ id: "s0", type: "shelf" }] } })) }],
});
const part = (r: ReturnType<typeof deriveParts>, source: string) => r.parts.find((p) => p.sources.includes(source));

describe("column sizes: construction", () => {
  it("gives a lower column its own top, and the upright beside it rises to the taller column's top", () => {
    const r = sound(stepped([{}, { height: 1200 }, {}]), sampleSwissWorkshop);
    expect(r.manufacturable).toBe(true);
    const runsOf = columnRuns(r.cabinets[0]!);
    expect(runsOf.map((x) => [x.first, x.last, x.height])).toEqual([[0, 0, 2000], [1, 1, 1200], [2, 2, 2000]]);
    // Base 80: the sides 1920 high, the low column's top 1200 − 80 above the base.
    expect(part(r, "c1/sideL")!.length).toBe(1920);
    expect(part(r, "c1/top1")).toBeDefined();
    expect(part(r, "c1/top")).toBeUndefined();
    // Step uprights stand on the base and rise to the taller top: 1920, as deep as the uprights (in front of the back).
    expect(part(r, "c1/upright1")).toMatchObject({ length: 1920, width: 600 - 10 - 3 });
    const tops = r.parts.filter((p) => p.role === "top");
    expect(tops.reduce((s, p) => s + p.quantity, 0)).toBe(3);
    // One back per column, the low one shorter.
    const backs = ["c1/back0", "c1/back1", "c1/back2"].map((s) => part(r, s)!);
    expect(backs[1]!.width).toBeLessThan(backs[0]!.width);
    const low = r.cabinets[0]!.columns[1]!.root;
    expect(low.height).toBe(1200 - 80 - 2 * 19);
    expect(low.bounds.above).toBe("c1/top1");
  });

  it("makes a shallower column end further forward, its back in a groove of the step upright", () => {
    const r = sound(stepped([{}, { depth: 400 }]), sampleSwissWorkshop);
    expect(r.manufacturable).toBe(true);
    const node = r.cabinets[0]!.columns[1]!.root;
    expect(node.depth).toBe(400 - 10 - 3);
    expect(part(r, "c1/upright1")).toMatchObject({ length: 1920, width: 587, operations: expect.objectContaining({ grooves: 1 }) });
    expect(part(r, "c1/sideR")!.width).toBe(400);
    expect(part(r, "c1/bottom1")!.width).toBe(400);
    const m = machineParts(r, profile);
    const up = m.pieces.find((p) => p.piece.source === "c1/upright1")!;
    const groove = up.operations.find((o) => o.kind === "groove")!;
    // On the face towards the shallower column (the right one, not the machining face), stopped at its back's top.
    expect(groove).toMatchObject({ kind: "groove", side: "bottom", purpose: "back" });
  });

  it("keeps one carcass when neighbouring columns share a size", () => {
    const r = sound(stepped([{ height: 1500 }, { height: 1500 }, {}]), sampleSwissWorkshop);
    expect(columnRuns(r.cabinets[0]!).map((x) => [x.first, x.last])).toEqual([[0, 1], [2, 2]]);
    expect(part(r, "c1/top0")).toBeDefined();
    // The upright inside the low pair stands between its top and bottom.
    expect(part(r, "c1/upright1")!.length).toBe(1500 - 80 - 2 * 19);
  });

  it("blocks a column larger than its cabinet, sizes with an overhanging top and depth steps too small for the groove", () => {
    const big = deriveParts(stepped([{ height: 2100 }, {}]), profile);
    expect(big.messages).toContainEqual(expect.objectContaining({ code: "column_exceeds_cabinet", level: "blocking", path: "c1/k0", params: { axis: "height", size: 2100, max: 2000 } }));
    const on = deriveParts(stepped([{ height: 1500 }, {}], { top: { kind: "board", overhang: { front: 20 } } }), profile);
    expect(on.messages).toContainEqual(expect.objectContaining({ code: "column_sizes_with_overhang", level: "blocking" }));
    expect(on.cabinets[0]!.columns[0]!.height).toBe(2000);
    const close = deriveParts(stepped([{}, { depth: 597 }]), profile);
    expect(close.messages).toContainEqual(expect.objectContaining({ code: "column_depth_step_too_small", level: "blocking", path: "c1/upright1", params: { step: 3, min: 3.5 } }));
    expect(deriveParts(stepped([{}, { depth: 596 }]), profile).messages.map((m) => m.code)).not.toContain("column_depth_step_too_small");
  });

  it("puts a lower column's drawers on slides that fit its depth", () => {
    const d: Design = { schemaVersion: 2, cabinets: [{ id: "c1", width: 1000, height: 900, depth: 600, columns: [
      { id: "a", root: { id: "n" } },
      { id: "b", depth: 340, root: { id: "n", elements: [{ id: "d", type: "drawers", count: 3 }] } },
    ] }] };
    const r = sound(d, sampleSwissWorkshop);
    const side = r.parts.find((p) => p.role === "drawer_side")!;
    expect(side.length).toBeLessThanOrEqual(340 - 13 - 10);
  });
});

describe("column sizes: edits and limits", () => {
  const d = stepped([{}, {}, {}]);
  const ref = (i: number) => ({ cabinetId: "c1", columnId: `k${i}` });

  it("sets a column's own height, never above the cabinet, and drops sizes equal to the cabinet's", () => {
    const a = setColumnSize(d, ref(1), "height", 1400);
    expect(a.cabinets[0]!.columns[1]!.height).toBe(1400);
    expect(setColumnSize(a, ref(1), "height", 2500).cabinets[0]!.columns[1]!.height).toBeUndefined();
    // Lowering every column lowers the cabinet to the tallest one.
    const b = setColumnSize(setColumnSize(a, ref(0), "height", 1800), ref(2), "height", 1700);
    expect(b.cabinets[0]!.height).toBe(1800);
    expect(b.cabinets[0]!.columns.map((c) => c.height)).toEqual([undefined, 1400, 1700]);
  });

  it("keeps columns' own sizes when the cabinet changes, unless they reach it", () => {
    const a = setColumnSize(d, ref(1), "depth", 400);
    expect(setCabinetSize(a, "c1", "depth", 700).cabinets[0]!.columns[1]!.depth).toBe(400);
    expect(setCabinetSize(a, "c1", "depth", 380).cabinets[0]!.columns[1]!.depth).toBeUndefined();
  });

  it("carries the size into a column added beside it and through a mirror", () => {
    const a = setColumnSize(d, ref(2), "height", 1000);
    const r = addColumnAt(a, "c1", 2, profile);
    expect(r.design.cabinets[0]!.columns.map((c) => c.height)).toEqual([undefined, undefined, 1000, 1000]);
    expect(mirrorCabinet(a, "c1", profile).cabinets[0]!.columns.map((c) => c.height)).toEqual([1000, undefined, undefined]);
  });

  it("gives the range of a column's height and depth from the profile", () => {
    const h = columnSizeRange(d, ref(0), "height", profile);
    expect(h.max).toBe(2000);
    expect(h.min).toBeGreaterThanOrEqual(80 + 2 * 19 + 38);
    const withDrawers: Design = { ...d, cabinets: [{ ...d.cabinets[0]!, columns: [{ id: "k0", root: { id: "n", elements: [{ id: "w", type: "drawers" }] } }] }] };
    const shortest = Math.min(...profile.hardware.filter((x) => x.kind === "slide").map((x) => x.slideLength!));
    expect(columnSizeRange(withDrawers, ref(0), "depth", profile).min).toBeGreaterThanOrEqual(shortest + 10 + 10 + 3);
    expect(columnSizeRange(d, { cabinetId: "c1", columnId: "nope" }, "depth", profile)).toEqual({ min: 0, max: 0 });
  });
});
