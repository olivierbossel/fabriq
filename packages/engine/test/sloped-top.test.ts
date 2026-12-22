import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PROPERTY_TIMEOUT, runs } from "./property.ts";
import {
  deriveParts, downgradeDesign, downgradeDesignPath, layoutParts, machineParts, migrateDesign, migrateDesignPath, mirrorCabinet, operationCounts, parseDesign,
  parseProfile, sampleSwissWorkshop, setCabinetSize, setTopSlope, slopeHeightRange, slopeOf, topAt, toCabinet,
  type Compartment, type CompanyProfileInput, type Design, type DesignV1Input, type PlacedPart,
} from "../src/index.ts";
import { deriveParts as legacyDerive } from "./legacy-0.6/engine.ts";
import { layoutParts as legacyLayout } from "./legacy-0.6/layout.ts";
import { machineParts as legacyMachine } from "./legacy-0.6/machining.ts";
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

const options = fc.record({
  top: fc.constantFrom(undefined, { kind: "none" as const }, { kind: "board" as const, overhang: { front: 20, left: 10 } }),
  back: fc.constantFrom(undefined, { kind: "inset" as const }, { kind: "overlay" as const }, { kind: "none" as const }),
  base: fc.constantFrom(undefined, { kind: "none" as const }, { kind: "feet" as const, height: 100 }, { kind: "plinth" as const, height: 60, setback: 30 }),
  fillers: fc.constantFrom(undefined, { left: 40 }, { left: 25, right: 50 }),
  doubleSided: fc.constantFrom(undefined, true),
  placement: fc.constantFrom(undefined, { x: 500, y: 200, rotation: 90 as const }, { x: 0, y: 0, rotation: 180 as const }, { x: 300, y: 900, rotation: 270 as const }),
});

const strip = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

/** Version 2 designs with level tops: the version 1 grid migrated, with version 2 construction options. */
const levelDesigns = fc.array(fc.tuple(cabinetV1, options), { minLength: 1, maxLength: 2 }).map(([...cabs]): Design => {
  const v1: DesignV1Input = { schemaVersion: 1, cabinets: cabs.map(([c], i) => ({ id: `c${i + 1}`, ...c })) };
  const d = migrateDesign(v1);
  return { ...d, cabinets: d.cabinets.map((c, i) => ({ ...c, ...strip(cabs[i]![1]) })) };
});

/** Some columns lower or shallower than their cabinet (column sizes), on a top between the sides. */
const withColumnSizes = (d: Design) => fc.array(fc.option(fc.integer({ min: 0, max: 600 }), { nil: undefined, freq: 2 }), { minLength: 8, maxLength: 8 }).map((cuts): Design => {
  let k = 0;
  return {
    ...d,
    cabinets: d.cabinets.map((c) => strip({
      ...c, top: c.top?.overhang ? undefined : c.top,
      columns: c.columns.map((col) => {
        const dh = cuts[k++ % cuts.length];
        return dh === undefined ? col : { ...col, height: Math.max(c.height - dh, Math.round(c.height * 0.6)) };
      }),
    })),
  };
});

/** Drawers that would reach the slope (not allowed) become an open compartment. */
const underSlope = (root: Compartment): Compartment => {
  const open = (n: Compartment): Compartment => (!n.front && n.elements?.some((e) => e.type === "drawers") ? { id: n.id, ...(n.size !== undefined ? { size: n.size } : {}) } : n);
  if (!root.split) return open(root);
  const kids = root.split.children;
  return { ...root, split: { ...root.split, children: [...kids.slice(0, -1), open(kids[kids.length - 1]!)] } };
};

/**
 * The same designs with a sloped top on every cabinet: no overhang, the top falling by up to 90 % of the width (under
 * 45°) and 60 % of the height.
 */
const slopedDesigns = levelDesigns.chain((d) => fc.array(fc.tuple(fc.constantFrom("left" as const, "right" as const), fc.double({ min: 0.05, max: 1, noNaN: true })), { minLength: 2, maxLength: 2 })
  .map((slopes): Design => ({
    ...d,
    cabinets: d.cabinets.map((c, i) => {
      const [low, k] = slopes[i]!;
      const top = c.top?.kind === "none" ? { kind: "none" as const } : { kind: "board" as const };
      const drop = Math.max(1, Math.round(Math.min(0.9 * c.width, 0.6 * c.height) * k));
      return { ...c, top: { ...top, slope: { low, height: c.height - drop } }, columns: c.columns.map((col) => ({ ...col, root: underSlope(col.root) })) };
    }),
  })));

const profiles = fc.constantFrom<CompanyProfileInput>(
  sampleSwissWorkshop,
  profileWith((p) => { p.construction.back.type = "overlay"; }),
  profileWith((p) => { p.construction.back.type = "none"; p.construction.base = { type: "none", height: 0 }; }),
  profileWith((p) => { p.machining = { shelfPins: { layout: "rows" }, connectors: { dowels: 2 }, hinges: { plateHoles: 1 } }; p.construction.connectorsPerJoint = 3; }),
);

/* Checks ------------------------------------------------------------------------------------------------------------ */

const TOL = 0.15;
const CARCASS = new Set(["side", "top", "bottom", "upright", "divider", "back"]);
const FRONTS = new Set(["door", "front_panel"]);

/** Points of a piece seen from the front (its outline, or its box), in the cabinet's own frame. */
const frontView = (p: PlacedPart): Array<[number, number]> => p.outline?.points ?? [[p.x, p.z], [p.x + p.dx, p.z], [p.x + p.dx, p.z + p.dz], [p.x, p.z + p.dz]];

/** A sloped design is built soundly: shapes inside their boxes, nothing above the slope, machining matching the counts. */
function sound(design: Design, profileInput: CompanyProfileInput) {
  const profile = parseProfile(profileInput);
  const r = deriveParts(design, profile);
  const layout = layoutParts(r, profile);
  expect(layout.parts.length).toBe(r.parts.reduce((s, l) => s + l.quantity, 0));
  // Buildable designs only: sizes that overflow give pieces of no real shape.
  for (const p of r.manufacturable ? layout.parts : []) {
    if (!p.outline) continue;
    // The outline lies in the piece's box, across its `along` axis.
    const [u, v] = p.outline.along === "y" ? (["x", "z"] as const) : p.outline.along === "x" ? (["y", "z"] as const) : (["x", "y"] as const);
    const box = { x: [p.x, p.x + p.dx], y: [p.y, p.y + p.dy], z: [p.z, p.z + p.dz] };
    for (const [a, b] of p.outline.points) {
      expect(a, `${p.source} ${u}`).toBeGreaterThanOrEqual(box[u][0]! - TOL);
      expect(a, `${p.source} ${u}`).toBeLessThanOrEqual(box[u][1]! + TOL);
      expect(b, `${p.source} ${v}`).toBeGreaterThanOrEqual(box[v][0]! - TOL);
      expect(b, `${p.source} ${v}`).toBeLessThanOrEqual(box[v][1]! + TOL);
    }
  }
  // In the cabinets' own frames (as machining lays them out): the carcass and the fronts stay under the slope.
  const local = layoutParts({ ...r, cabinets: r.cabinets.map(({ placement: _p, ...c }) => c) }, profile);
  for (const cab of r.cabinets) {
    const g = slopeOf(cab);
    if (!g) continue;
    const ox = local.cabinets.find((c) => c.cabinetId === cab.id)!.x;
    for (const p of local.parts.filter((x) => x.cabinetId === cab.id && (CARCASS.has(x.role) || (r.manufacturable && FRONTS.has(x.role))))) {
      for (const [x, z] of frontView(p)) {
        const limit = topAt(g, Math.min(cab.width, Math.max(0, x - ox)));
        // Overlay fronts cover half of the top board.
        expect(z, `${p.role} ${p.source}`).toBeLessThanOrEqual(limit + (FRONTS.has(p.role) ? cab.thickness : 0) + TOL);
      }
    }
    for (const l of r.manufacturable ? r.parts.filter((x) => x.cabinetId === cab.id && x.cuts) : []) {
      for (const c of l.cuts!) {
        expect(c.angle).toBeCloseTo(g.angle, 0);
        expect(c.short).toBeLessThan(c.kind === "face" && c.at === "edge" ? l.width : l.length);
        expect(c.short).toBeGreaterThan(0);
      }
    }
  }
  if (r.manufacturable) {
    const m = machineParts(r, profile);
    for (const pm of m.pieces) {
      const line = r.parts.find((l) => l.id === pm.piece.partId)!;
      expect(operationCounts(pm.operations), `${line.role} ${pm.piece.source}`).toEqual(line.operations);
      // Grooves of a tilted top lie on its piece: inside its length and width.
      if (pm.piece.tilt !== undefined) {
        for (const o of pm.operations) {
          if (o.kind !== "groove") continue;
          for (const [x, y] of [[o.x1, o.y1], [o.x2, o.y2]] as const) {
            expect(x).toBeGreaterThanOrEqual(-TOL);
            expect(x).toBeLessThanOrEqual(line.length + TOL);
            expect(y).toBeGreaterThanOrEqual(-TOL);
            expect(y).toBeLessThanOrEqual(line.width + TOL);
          }
        }
      }
    }
  }
  return r;
}

/* Properties -------------------------------------------------------------------------------------------------------- */

describe("sloped tops: designs without one", () => {
  it("derive exactly the parts, hardware, messages, layout and machining of the engine before sloped tops", () => {
    fc.assert(fc.property(fc.oneof(levelDesigns, levelDesigns.chain(withColumnSizes)), profiles, (design, profileInput) => {
      const profile = noWidthRule(parseProfile(profileInput));
      const now = deriveParts(design, profile);
      const before = legacyDerive(design, profile);
      const n = (v: unknown) => withoutUnitPieces(v, now.parts);
      const b = (v: unknown) => withoutUnitPieces(v, before.parts);
      expect(n(now.parts)).toEqual(b(before.parts));
      // Lines gained `role` and `pieces` (hardware step); the older engines have neither.
      expect(n(now.hardware.map(({ role: _r, pieces: _p, ...l }) => l))).toEqual(b(before.hardware));
      expect(n(now.messages)).toEqual(b(before.messages));
      expect(n(now.cabinets)).toEqual(b(before.cabinets));
      expect(n(layoutParts(now, profile))).toEqual(b(legacyLayout(before, profile)));
      if (now.manufacturable) expect(n(machineParts(now, profile).programs)).toEqual(b(legacyMachine(before, profile).programs));
    }), runs(120));
  }, PROPERTY_TIMEOUT);

  it("parse unchanged, and levelling a sloped top gives the level design back", () => {
    fc.assert(fc.property(levelDesigns, slopedDesigns, (level, sloped) => {
      // Fillers given on the cabinets (files before trims) are lifted into trims.
      expect(parseDesign(level)).toEqual(liftTrims(level));
      const profile = noWidthRule(parseProfile(sampleSwissWorkshop));
      let d = sloped;
      for (const c of d.cabinets) d = setTopSlope(d, c.id, null, profile);
      expect(d.cabinets.every((c) => !c.top?.slope)).toBe(true);
      const now = deriveParts(d, profile).parts;
      const before = legacyDerive(d, profile).parts;
      expect(withoutUnitPieces(now, now)).toEqual(withoutUnitPieces(before, before));
    }), runs(40));
  }, PROPERTY_TIMEOUT);
});

describe("sloped tops: construction", () => {
  it("is sound: outlines in their boxes, nothing above the slope, cut angles, machining matching the counts", () => {
    let built = 0;
    fc.assert(fc.property(slopedDesigns, profiles, (design, profileInput) => {
      if (sound(design, profileInput).manufacturable) built++;
    }), runs(150));
    expect(built).toBeGreaterThan(20);
  }, PROPERTY_TIMEOUT);

  it("is deterministic and mirrors to the same parts", () => {
    const profile = parseProfile(sampleSwissWorkshop);
    fc.assert(fc.property(slopedDesigns, (design) => {
      expect(deriveParts(design, profile)).toEqual(deriveParts(structuredClone(design), profile));
      const id = design.cabinets[0]!.id;
      const mirrored = mirrorCabinet(design, id, profile);
      expect(mirrored.cabinets[0]!.top!.slope!.low).not.toBe(design.cabinets[0]!.top!.slope!.low);
      expect(mirrorCabinet(mirrored, id, profile)).toEqual(design);
      const count = (d: Design) => deriveParts(d, profile).parts.filter((p) => p.cabinetId === id).reduce((s, p) => s + p.quantity, 0);
      expect(count(mirrored)).toBe(count(design));
    }), runs(40));
  }, PROPERTY_TIMEOUT);

  it("goes through version 1 and back unchanged", () => {
    fc.assert(fc.property(fc.array(cabinetV1, { minLength: 1, maxLength: 2 }), fc.constantFrom("left" as const, "right" as const), (cabs, low) => {
      const v1: DesignV1Input = { schemaVersion: 1, cabinets: cabs.map((c, i) => ({ id: `c${i + 1}`, ...c, slope: { low, height: Math.round(c.height * 0.7) } })) };
      const v2 = parseDesign(v1);
      v2.cabinets.forEach((c, i) => expect(c.top).toEqual({ kind: "board", slope: { low, height: Math.round(cabs[i]!.height * 0.7) } }));
      expect(downgradeDesign(v2)!.cabinets.map((c) => c.slope)).toEqual(v1.cabinets.map((c) => c.slope));
      expect(migrateDesign(downgradeDesign(v2)!)).toEqual(v2);
    }), runs(40));
  }, PROPERTY_TIMEOUT);
});

/* Examples ---------------------------------------------------------------------------------------------------------- */

const profile = parseProfile(sampleSwissWorkshop);
/** A cabinet 1200 × 2000 × 600 on an 80 mm plinth, its top falling to 1400 on the left; two columns with doors. */
const attic = (cab: Record<string, unknown> = {}, cols?: Design["cabinets"][number]["columns"]): Design => ({
  schemaVersion: 2,
  cabinets: [{
    id: "c1", width: 1200, height: 2000, depth: 600, top: { kind: "board", slope: { low: "left", height: 1400 } }, ...cab,
    columns: cols ?? [
      { id: "a", root: { id: "n", front: { kind: "hinged_left" }, elements: [{ id: "s0", type: "shelf" }] } },
      { id: "b", root: { id: "n", front: { kind: "hinged_right" }, elements: [{ id: "s0", type: "shelf" }] } },
    ],
  }],
});
const part = (r: ReturnType<typeof deriveParts>, source: string) => r.parts.find((p) => p.sources.includes(source));

describe("sloped tops: parts", () => {
  const r = sound(attic(), sampleSwissWorkshop);
  const a = Math.atan(600 / 1200);
  const deg = Math.round((a * 180) / Math.PI * 10) / 10;

  it("cuts the top along the slope, bevelled at both ends", () => {
    expect(r.manufacturable).toBe(true);
    const top = part(r, "c1/top")!;
    const face = (1200 - 2 * 19) / Math.cos(a);
    expect(top.length).toBeCloseTo(face + 19 * Math.tan(a), 0);
    expect(top.cuts).toEqual([{ at: "ends", kind: "bevel", angle: deg, short: Math.round(face * 10) / 10 }]);
  });

  it("bevels the top ends of the sides and uprights to the slope", () => {
    const left = part(r, "c1/sideL")!;
    // Its outer face 1400 − 80 high, its inner face 19 · 0.5 higher.
    expect(left.length).toBeCloseTo(1320 + 9.5, 1);
    expect(left.cuts).toEqual([{ at: "end", kind: "bevel", angle: deg, short: 1320 }]);
    expect(part(r, "c1/sideR")!.length).toBe(1920);
    const up = part(r, "c1/upright1")!;
    expect(up.cuts![0]).toMatchObject({ kind: "bevel", at: "end" });
    expect(up.length - up.cuts![0]!.short).toBeCloseTo(9.5, 1);
  });

  it("makes the back and the doors trapezoids whose top edge follows the slope", () => {
    const back = part(r, "c1/back")!;
    expect(back.cuts![0]).toMatchObject({ kind: "face", at: "edge", angle: deg });
    expect(back.width - back.cuts![0]!.short).toBeCloseTo((back.length) * Math.tan(a), 0);
    const left = part(r, "c1/a/n/door")!;
    const right = part(r, "c1/b/n/door")!;
    for (const d of [left, right]) expect(d.cuts![0]).toMatchObject({ kind: "face", at: "end", angle: deg });
    expect(right.length).toBeGreaterThan(left.length);
  });

  it("keeps shelves under the column's lower corner and gives the compartment its rise", () => {
    const col = r.cabinets[0]!.columns[0]!;
    expect(col.root.rise!.left).toBe(0);
    expect(col.root.rise!.right).toBeCloseTo(col.width / 2, 0);
    expect(col.root.front!.rise).toBeDefined();
    const shelf = r.parts.find((p) => p.role === "adjustable_shelf")!;
    expect(shelf.cuts).toBeUndefined();
  });

  it("puts a door's hinges along its hinge edge and says that the joints at the slope are assembled by hand", () => {
    const m = machineParts(r, profile);
    const door = m.pieces.find((p) => p.piece.source === "c1/a/n/door")!;
    const cups = door.operations.filter((o) => o.kind === "bore" && o.purpose === "hinge_cup");
    // The left door is hinged on its low (left) edge: every cup below that edge's top.
    const edge = r.cabinets[0]!.columns[0]!.root.front!;
    expect(cups.length).toBeGreaterThan(0);
    for (const c of cups) if (c.kind === "bore") expect(c.y).toBeLessThan(edge.height + (edge.rise?.left ?? 0));
    expect(r.messages).toContainEqual(expect.objectContaining({ code: "sloped_top_joints", level: "info", path: "c1/top", params: { joints: 3 } }));
    const top = m.pieces.find((p) => p.piece.source === "c1/top")!;
    expect(top.operations.filter((o) => o.kind === "groove")).toHaveLength(1);
    expect(top.operations.filter((o) => o.kind === "bore")).toHaveLength(0);
    // The groove runs along the top's lower face, at the back's depth.
    const g = top.operations.find((o) => o.kind === "groove")!;
    if (g.kind === "groove") {
      const [x, y, z] = toCabinet(top.frame, [g.x1, g.y1, top.piece.dz]);
      expect(y).toBeCloseTo(600 - 10 - 1.5, 0);
      expect(x).toBeGreaterThan(0);
      expect(z).toBeGreaterThan(1300);
    }
  });

  it("turns outlines with the cabinet", () => {
    for (const rotation of [90, 180, 270] as const) {
      const d = attic({ placement: { x: 400, y: 300, rotation } });
      sound(d, sampleSwissWorkshop);
      const side = layoutParts(deriveParts(d, profile), profile).parts.find((p) => p.source === "c1/sideL")!;
      expect(side.outline!.along).toBe(rotation === 180 ? "y" : "x");
    }
  });
});

describe("sloped tops: checks", () => {
  const codes = (d: Design) => deriveParts(d, profile).messages.filter((m) => m.level === "blocking").map((m) => [m.code, m.params.with ?? m.params.height ?? m.params.angle]);

  it("refuses an overhanging top, columns of their own size, a low side out of range and too steep a slope", () => {
    expect(codes(attic({ top: { kind: "board", overhang: { front: 20 }, slope: { low: "left", height: 1400 } } }))).toContainEqual(["sloped_top_unsupported", "overhang"]);
    const stepped = attic({}, [{ id: "a", height: 1500, root: { id: "n" } }, { id: "b", root: { id: "n" } }]);
    expect(codes(stepped)).toContainEqual(["sloped_top_unsupported", "column_sizes"]);
    expect(deriveParts(stepped, profile).cabinets[0]!.top.slope).toBeUndefined();
    expect(codes(attic({ top: { kind: "board", slope: { low: "left", height: 2000 } } }))).toContainEqual(["sloped_top_height", 2000]);
    expect(codes(attic({ top: { kind: "board", slope: { low: "right", height: 100 } } }))).toContainEqual(["sloped_top_height", 100]);
    expect(codes(attic({ width: 500 }))).toContainEqual(["sloped_top_too_steep", 50.2]);
  });

  it("refuses drawers and flaps that reach the slope, not drawers behind a door", () => {
    const cols = (root: Design["cabinets"][number]["columns"][number]["root"]) => [{ id: "a", root }, { id: "b", root: { id: "n" } }];
    expect(codes(attic({}, cols({ id: "n", elements: [{ id: "d", type: "drawers", count: 3 }] })))).toContainEqual(["sloped_top_unsupported", "drawers"]);
    expect(codes(attic({}, cols({ id: "n", front: { kind: "lift_up" } })))).toContainEqual(["sloped_top_unsupported", "flap"]);
    expect(codes(attic({}, cols({ id: "n", front: { kind: "hinged_left" }, elements: [{ id: "d", type: "drawers", count: 2 }] })))).toEqual([]);
    // Under a fixed shelf they are fine.
    const lower = { id: "r", split: { along: "height" as const, children: [{ id: "lo", size: 500, elements: [{ id: "d", type: "drawers" as const, count: 2 }] }, { id: "hi" }] } };
    expect(codes(attic({}, cols(lower)))).toEqual([]);
  });

  it("slopes a cabinet without a top: the sides and uprights end along the slope", () => {
    const r = sound(attic({ top: { kind: "none", slope: { low: "right", height: 1500 } } }), sampleSwissWorkshop);
    expect(part(r, "c1/top")).toBeUndefined();
    expect(part(r, "c1/sideR")!.cuts).toBeDefined();
    expect(r.messages.map((m) => m.code)).not.toContain("sloped_top_joints");
  });
});

describe("sloped tops: edits and limits", () => {
  const flat = attic({ top: undefined });

  it("slopes and levels a top, within the range from the profile", () => {
    const range = slopeHeightRange(flat, "c1", profile);
    // No steeper than 45°: 2000 − 1200; at most 1 mm under the cabinet.
    expect(range).toEqual({ min: 800, max: 1999 });
    const a = setTopSlope(flat, "c1", { low: "right", height: 300 }, profile);
    expect(a.cabinets[0]!.top).toEqual({ kind: "board", slope: { low: "right", height: 800 } });
    expect(setTopSlope(a, "c1", null, profile).cabinets[0]!.top).toBeUndefined();
    expect(setTopSlope(flat, "c1", null, profile)).toBe(flat);
    expect(setTopSlope(flat, "nope", { low: "left", height: 1000 }, profile)).toBe(flat);
  });

  it("levels the top when the cabinet is lowered to its low side", () => {
    const d = attic();
    expect(setCabinetSize(d, "c1", "height", 2200).cabinets[0]!.top!.slope!.height).toBe(1400);
    expect(setCabinetSize(d, "c1", "height", 1400).cabinets[0]!.top).toBeUndefined();
  });

  it("maps version 1 paths of the slope", () => {
    const d = parseDesign({ schemaVersion: 1, cabinets: [{ id: "c1", width: 900, height: 2000, depth: 500, slope: { low: "left", height: 1500 }, columns: [{ sections: [{ kind: "open" }] }] }] });
    expect(migrateDesignPath("cabinets.0.slope.height", d)).toBe("cabinets.0.top.slope.height");
    expect(downgradeDesignPath("cabinets.0.top.slope.height", d)).toBe("cabinets.0.slope.height");
  });
});
