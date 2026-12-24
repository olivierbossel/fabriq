import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PROPERTY_TIMEOUT, runs } from "./property.ts";
import {
  arcPoints, bendLength, blockSquareInside, cabinetOutline, innerOutline, insideOutline, hingeCentres, hingeClear, baseFeet, plinthFeet, frontAtCurve, frontCanBeSquare, cornerRadiusRange, deriveParts, downgradeDesign, downgradeDesignPath, layoutParts, machineParts, migrateDesign, migrateDesignPath,
  keepCorners, machiningFrame, mirrorCabinet, nestingInput, toLocal, updateCabinet, operationCounts, parseProfile, removeBoard, sampleSwissWorkshop, setCabinetSize, setCorner, setPlanCorner,
  type Cabinet, type CabinetCorner, type CompanyProfileInput, type CornerMethod, type Corners, type Design, type DesignV1Input, type PlacedPart,
} from "../src/index.ts";
import { deriveParts as legacyDerive } from "./legacy-0.8/engine.ts";
import { layoutParts as legacyLayout } from "./legacy-0.8/layout.ts";
import { machineParts as legacyMachine } from "./legacy-0.8/machining.ts";
import { profileWith } from "./helpers.ts";

const profile = parseProfile(sampleSwissWorkshop);
const T = 19;
const GD = profile.construction.back.grooveDepth;

/** A console: 1000 wide, 800 high, 350 deep, standing on its sides, one open column. */
function consoleTable(corners: Corners, more: Partial<Cabinet> = {}): Design {
  return { schemaVersion: 2, cabinets: [{ id: "c1", width: 1000, height: 800, depth: 350, base: { kind: "none" }, back: { kind: "none" }, corners, columns: [{ id: "col0", root: { id: "sec0" } }], ...more }] };
}
const both = (radius: number, method: CornerMethod): Corners => ({ topLeft: { radius, method }, topRight: { radius, method } });
const codes = (d: Design, p: CompanyProfileInput = sampleSwissWorkshop) => deriveParts(d, p).messages.map((m) => m.code);
const line = (d: Design, role: string) => deriveParts(d, profile).parts.filter((p) => p.role === role);

/** Area of a polygon (shoelace). */
const area = (pts: Array<[number, number]>) => Math.abs(pts.reduce((s, [x0, z0], i) => {
  const [x1, z1] = pts[(i + 1) % pts.length]!;
  return s + x0 * z1 - x1 * z0;
}, 0)) / 2;

/** Every piece machined as its line says, and every outline inside its box. */
function sound(design: Design, p: CompanyProfileInput = sampleSwissWorkshop) {
  const prof = parseProfile(p);
  const r = deriveParts(design, prof);
  const m = machineParts(r, prof);
  for (const pm of m.pieces) {
    const l = r.parts.find((x) => x.id === pm.piece.partId)!;
    expect(operationCounts(pm.operations), `${l.role} ${pm.piece.source}`).toEqual(l.operations);
  }
  for (const piece of layoutParts(r, prof).parts) inBox(piece);
  return r;
}
function inBox(p: PlacedPart) {
  if (!p.outline) return;
  const [u, v] = p.outline.along === "y" ? (["x", "z"] as const) : p.outline.along === "x" ? (["y", "z"] as const) : (["x", "y"] as const);
  const box = { x: [p.x, p.x + p.dx], y: [p.y, p.y + p.dy], z: [p.z, p.z + p.dz] };
  for (const [a, b] of p.outline.points) {
    expect(a, `${p.source} ${u}`).toBeGreaterThanOrEqual(box[u][0]! - 0.01);
    expect(a, `${p.source} ${u}`).toBeLessThanOrEqual(box[u][1]! + 0.01);
    expect(b, `${p.source} ${v}`).toBeGreaterThanOrEqual(box[v][0]! - 0.01);
    expect(b, `${p.source} ${v}`).toBeLessThanOrEqual(box[v][1]! + 0.01);
  }
}

describe("rounded corners: designs without them", () => {
  const cabinet = fc.record({
    width: fc.integer({ min: 400, max: 2400 }),
    height: fc.integer({ min: 500, max: 2200 }),
    depth: fc.integer({ min: 300, max: 650 }),
    columns: fc.array(fc.record({ sections: fc.array(fc.oneof(
      fc.record({ kind: fc.constant("open" as const), shelves: fc.integer({ min: 0, max: 3 }) }),
      fc.record({ kind: fc.constant("door" as const), door: fc.constantFrom("left" as const, "double" as const) }),
      fc.record({ kind: fc.constant("drawers" as const), drawers: fc.integer({ min: 1, max: 3 }) }),
    ), { minLength: 1, maxLength: 3 }) }), { minLength: 1, maxLength: 3 }),
  });
  const options = fc.record({
    top: fc.constantFrom(undefined, { kind: "none" as const }, { kind: "board" as const, overhang: { front: 20, left: 10 } }),
    back: fc.constantFrom(undefined, { kind: "inset" as const }, { kind: "overlay" as const }, { kind: "none" as const }),
    base: fc.constantFrom(undefined, { kind: "none" as const }, { kind: "feet" as const, height: 100 }, { kind: "plinth" as const, height: 60, setback: 30 }),
  });
  const designs = fc.array(fc.tuple(cabinet, options), { minLength: 1, maxLength: 2 }).map((cabs): Design => {
    const v1: DesignV1Input = { schemaVersion: 1, cabinets: cabs.map(([c], i) => ({ id: `c${i + 1}`, ...c })) };
    const d = migrateDesign(v1);
    return { ...d, cabinets: d.cabinets.map((c, i) => ({ ...c, ...Object.fromEntries(Object.entries(cabs[i]![1]).filter(([, v]) => v !== undefined)) })) };
  });
  it("derive exactly the parts, hardware, messages, layout and machining of the 0.8 engine", () => {
    fc.assert(fc.property(designs, (design) => {
      const now = deriveParts(design, profile);
      const before = legacyDerive(design, profile);
      expect(now.parts).toEqual(before.parts);
      expect(now.hardware).toEqual(before.hardware);
      expect(now.messages).toEqual(before.messages);
      expect(now.cabinets).toEqual(before.cabinets);
      expect(layoutParts(now, profile)).toEqual(legacyLayout(before, profile));
      if (now.manufacturable) expect(machineParts(now, profile)).toEqual(legacyMachine(before, profile));
    }), runs(80));
  }, PROPERTY_TIMEOUT);
});

describe("rounded corners: parts", () => {
  it("solid blocks: the top and sides stop at the curve, a block per corner as deep as the cabinet", () => {
    const d = consoleTable(both(100, "block"));
    expect(line(d, "top")[0]).toMatchObject({ length: 1000 - 2 * 100, width: 350 });
    expect(line(d, "side")[0]).toMatchObject({ length: 800 - 100, quantity: 2 });
    expect(line(d, "corner_block")[0]).toMatchObject({ length: 350, width: 100, thickness: 100, quantity: 2, curve: { radius: 100 } });
    // The joints at the curves are glued, not drilled; the bottom between the sides still is.
    expect(codes(d)).toContain("corner_joints");
    expect(line(d, "bottom")[0]!.operations.holes).toBeGreaterThan(0);
    sound(d);
  });

  it("kerf-bent: the top and the sides are one flat piece, as long as the flat parts and the bends", () => {
    const d = consoleTable(both(100, "kerf"));
    const strips = line(d, "top");
    expect(strips).toHaveLength(1);
    expect(line(d, "side")).toHaveLength(0);
    const s = strips[0]!;
    expect(s.length).toBeCloseTo(700 + 800 + 700 + 2 * bendLength(100, T), 0);
    expect(s.bends).toHaveLength(2);
    const bend = s.bends![0]!;
    expect(bend.at).toBe(700);
    expect(bend.length).toBeCloseTo(bendLength(100, T), 1);
    expect(bend.depth).toBe(T - profile.construction.corners.kerfSkin);
    expect(bend.spacing).toBeLessThanOrEqual(profile.construction.corners.kerfSpacing);
    expect(s.bends![1]!.at).toBeCloseTo(700 + bend.length + 800, 0);
    expect(s.operations.grooves).toBe(2 * bend.kerfs);
    expect(s.operations.holes).toBe(0);
    // Machined flat: one kerf across the piece per groove counted.
    const m = machineParts(deriveParts(d, profile), profile);
    const ops = m.pieces.find((p) => p.piece.source === "c1/top")!.operations;
    expect(ops.filter((o) => o.kind === "groove" && o.purpose === "kerf")).toHaveLength(2 * bend.kerfs);
    sound(d);
  });

  it("one kerf-bent corner: the top and one side bent, the other side and the bottom flat", () => {
    const d = consoleTable({ topLeft: { radius: 120, method: "kerf" } });
    const r = deriveParts(d, profile);
    const top = r.parts.find((p) => p.role === "top")!;
    expect(top.length).toBeCloseTo((800 - 120) + (1000 - 120 - T) + bendLength(120, T), 0);
    expect(r.parts.filter((p) => p.role === "side")).toHaveLength(1);
    sound(d);
  });

  it("bent plywood: a shell per corner, as long as the bend, not cut from sheets", () => {
    const d = consoleTable(both(100, "bent"));
    const shell = line(d, "bent_corner")[0]!;
    expect(shell).toMatchObject({ width: 350, thickness: T, quantity: 2, curve: { radius: 100 } });
    expect(shell.length).toBeCloseTo(bendLength(100, T), 1);
    const nested = nestingInput(deriveParts(d, profile).parts, profile).boards.flatMap((b) => b.parts.map((p) => p.id));
    expect(nested).not.toContain(shell.id);
    expect(nested).not.toContain(line(consoleTable(both(100, "block")), "corner_block")[0]!.id);
    sound(d);
  });

  it("bottom corners on feet, and the back in its groove follows corners round inside", () => {
    const d = consoleTable({ bottomLeft: { radius: 80, method: "bent" }, topRight: { radius: 80, method: "kerf" } }, { base: { kind: "feet", height: 100 }, back: { kind: "inset" } });
    const r = sound(d);
    expect(r.manufacturable).toBe(true);
    const back = r.parts.find((p) => p.role === "back")!;
    expect(back.rounded).toEqual({ x0y0: 80 - T + GD, xLyW: 80 - T + GD });
  });

  it("the default way is the workshop's", () => {
    const kerf = profileWith((p) => { p.construction.corners = { method: "kerf" }; });
    expect(deriveParts(consoleTable({ topLeft: { radius: 150 } }), kerf).parts.some((p) => p.bends)).toBe(true);
    expect(deriveParts(consoleTable({ topLeft: { radius: 150 } }), sampleSwissWorkshop).parts.some((p) => p.role === "corner_block")).toBe(true);
  });

  it("the outlines: a small block's section is a quarter disc less its rebate, a large one a ring; the pieces fill the cabinet's outline", () => {
    const r = deriveParts(consoleTable(both(40, "block")), profile);
    const block = layoutParts(r, profile).parts.find((p) => p.role === "corner_block")!;
    expect(block.outline!.along).toBe("y");
    expect(blockSquareInside(40, T)).toBe(true);
    expect(area(block.outline!.points)).toBeCloseTo((Math.PI * 40 * 40) / 4 - (40 - T) * (40 - T), -1);
    // Square inside, its rebate's corner would cut through the round face: the block is round inside too, as thick as the boards.
    expect(blockSquareInside(100, T)).toBe(false);
    const large = layoutParts(deriveParts(consoleTable(both(100, "block")), profile), profile).parts.find((p) => p.role === "corner_block")!;
    expect(area(large.outline!.points)).toBeCloseTo((Math.PI / 4) * (100 * 100 - 81 * 81), -1);
    expect(large).toMatchObject({ dx: 100, dz: 100 });
    const bent = layoutParts(deriveParts(consoleTable(both(100, "bent")), profile), profile).parts.find((p) => p.role === "bent_corner")!;
    expect(area(bent.outline!.points)).toBeCloseTo((Math.PI / 4) * (100 * 100 - 81 * 81), -1);
    const strip = layoutParts(deriveParts(consoleTable(both(100, "kerf")), profile), profile).parts.find((p) => p.bent)!;
    expect(strip).toMatchObject({ x: 0, z: 0, dx: 1000, dz: 800 });
    // The strip's section: its flat length times its thickness, give or take the bends.
    expect(area(strip.outline!.points)).toBeCloseTo((700 + 800 + 700 + 2 * bendLength(100, T)) * T, -2);
  });

  it("a turned cabinet turns its curved pieces with it", () => {
    const d = consoleTable(both(100, "kerf"), { placement: { x: 0, y: 0, rotation: 90 } });
    const strip = layoutParts(deriveParts(d, profile), profile).parts.find((p) => p.bent)!;
    expect(strip.outline!.along).toBe("x");
    expect(strip.dy).toBe(1000);
  });
});

describe("rounded corners: checks", () => {
  it("refuses what cannot be built, and keeps the corner square", () => {
    const params = (d: Design) => deriveParts(d, profile).messages.filter((m) => m.code === "corner_unsupported").map((m) => m.params.with);
    // A plinth does not stop a bottom corner (it keeps clear of the curve).
    expect(params(consoleTable({ bottomLeft: { radius: 60 } }, { base: { kind: "plinth", height: 80 } }))).toEqual([]);
    expect(params(consoleTable({ topLeft: { radius: 60 } }, { top: { kind: "board", overhang: { front: 20 } } }))).toEqual(["overhang"]);
    expect(params(consoleTable({ topLeft: { radius: 60 } }, { top: { kind: "none" } }))).toEqual(["no_top"]);
    expect(params(consoleTable({ topLeft: { radius: 60 } }, { top: { kind: "board", slope: { low: "left", height: 600 } } }))).toEqual(["slope"]);
    expect(params(consoleTable({ topLeft: { radius: 60, method: "kerf" } }, { thicknesses: { top: 16 } }))).toEqual(["thickness"]);
    expect(params(consoleTable({ topLeft: { radius: 60 } }, { removed: ["sideL"] }))).toEqual(["removed"]);
    const all: Corners = { topLeft: { radius: 100, method: "kerf" }, topRight: { radius: 100, method: "kerf" }, bottomLeft: { radius: 100, method: "kerf" }, bottomRight: { radius: 100, method: "kerf" } };
    expect(params(consoleTable(all))).toEqual(["closed"]);
    const refused = deriveParts(consoleTable({ topLeft: { radius: 60 } }, { removed: ["sideL"] }), profile);
    expect(refused.parts.some((p) => p.role === "corner_block")).toBe(false);
    expect(refused.manufacturable).toBe(false);
  });

  it("a radius smaller than the boards or larger than the room left is refused with its range", () => {
    const tooSmall = deriveParts(consoleTable({ topLeft: { radius: 10 } }), profile).messages.find((m) => m.code === "corner_radius")!;
    expect(tooSmall.params).toMatchObject({ radius: 10, min: T });
    const tooLarge = deriveParts(consoleTable({ topLeft: { radius: 600 }, topRight: { radius: 600 } }), profile).messages.filter((m) => m.code === "corner_radius");
    expect(tooLarge.length).toBeGreaterThan(0);
  });

  it("warns about a tight kerf bend", () => {
    expect(codes(consoleTable({ topLeft: { radius: 60, method: "kerf" } }))).toContain("kerf_radius_tight");
    expect(codes(consoleTable({ topLeft: { radius: 200, method: "kerf" } }))).not.toContain("kerf_radius_tight");
  });

  it("nothing may stand in a corner round inside; a door kept square there is only warned about when inset", () => {
    // A door kept square (a door follows the curve by default: see below).
    const withDoor = (method: CornerMethod, radius = 100, position?: "inset") =>
      consoleTable({ topLeft: { radius, method } }, { columns: [{ id: "col0", root: { id: "sec0", front: { kind: "hinged_left", followCurve: false, ...(position ? { position } : {}) } } }] });
    for (const method of ["bent", "kerf", "block"] as const) {
      // Overlay: it stands in front of the curve.
      expect(codes(withDoor(method))).not.toContain("corner_clash");
      expect(codes(withDoor(method))).not.toContain("front_in_curve");
      // Inset: it runs into the curve (a large block is round inside too).
      const inset = deriveParts(withDoor(method, 100, "inset"), profile);
      expect(inset.messages.find((m) => m.code === "front_in_curve")?.level).toBe("warning");
      expect(inset.messages.map((m) => m.code)).not.toContain("corner_clash");
    }
    // A small block keeps the inside square.
    expect(codes(withDoor("block", 40, "inset"))).not.toContain("front_in_curve");
    const shelf = consoleTable({ topLeft: { radius: 100, method: "kerf" } }, { columns: [{ id: "col0", root: { id: "sec0", elements: [{ id: "s1", type: "shelf", mount: "fixed", at: 750 }] } }] });
    expect(codes(shelf)).toContain("corner_clash");
  });
});

describe("rounded corners: edits", () => {
  it("setCorner keeps the radius within its range, and 0 squares the corner", () => {
    const d = consoleTable({});
    const range = cornerRadiusRange(d, "c1", "topLeft", profile)!;
    expect(range).toMatchObject({ min: T, method: "block" });
    const big = setCorner(d, "c1", "topLeft", { radius: 5000 }, profile);
    expect(big.cabinets[0]!.corners!.topLeft!.radius).toBe(range.max);
    const small = setCorner(d, "c1", "topLeft", { radius: 2 }, profile);
    expect(small.cabinets[0]!.corners!.topLeft!.radius).toBe(T);
    const kerf = setCorner(small, "c1", "topLeft", { method: "kerf" }, profile);
    expect(kerf.cabinets[0]!.corners!.topLeft).toEqual({ radius: T, method: "kerf" });
    expect(setCorner(kerf, "c1", "topLeft", { radius: 0 }, profile).cabinets[0]!.corners).toBeUndefined();
    expect(deriveParts(big, profile).manufacturable).toBe(true);
  });

  it("a corner that cannot be round has no range, and is not set", () => {
    const d = consoleTable({}, { top: { kind: "none" } });
    expect(cornerRadiusRange(d, "c1", "topLeft", profile)).toBeNull();
    expect(setCorner(d, "c1", "topLeft", { radius: 60 }, profile)).toBe(d);
    // On a plinth, a bottom corner can be round.
    expect(cornerRadiusRange(consoleTable({}, { base: { kind: "plinth", height: 80 } }), "c1", "bottomLeft", profile)).not.toBeNull();
  });

  it("the other corner on the same board leaves room", () => {
    let d = setCorner(consoleTable({}), "c1", "topLeft", { radius: 700 }, profile);
    d = setCorner(d, "c1", "topRight", { radius: 700 }, profile);
    const c = d.cabinets[0]!.corners!;
    expect(c.topLeft!.radius + c.topRight!.radius).toBeLessThanOrEqual(1000);
    expect(deriveParts(d, profile).manufacturable).toBe(true);
  });

  it("mirroring swaps left and right, and so do the corners seen from above", () => {
    const d = consoleTable({ topLeft: { radius: 100, method: "kerf" } }, { top: { kind: "board" } });
    const m = mirrorCabinet(d, "c1", profile);
    expect(m.cabinets[0]!.corners).toEqual({ topRight: { radius: 100, method: "kerf" } });
    const plan = setPlanCorner(consoleTable({}, { top: { kind: "board", overhang: { front: 20, left: 20, right: 20 } } }), { cabinetId: "c1" }, "frontLeft", 50, profile);
    expect(mirrorCabinet(plan, "c1", profile).cabinets[0]!.top!.plan).toEqual({ frontRight: 50 });
  });

  it("a lower cabinet keeps its curves within its sides", () => {
    const d = consoleTable({ topLeft: { radius: 300 }, bottomLeft: { radius: 300 } });
    const lower = setCabinetSize(d, "c1", "height", 500);
    const c = lower.cabinets[0]!.corners!;
    expect((c.topLeft?.radius ?? 0) + (c.bottomLeft?.radius ?? 0)).toBeLessThanOrEqual(500);
  });

  it("another edit squares the corners it makes impossible, and brings radii back in range", () => {
    const d = consoleTable({ topLeft: { radius: 100 }, bottomLeft: { radius: 100, method: "kerf" } });
    const overhang = updateCabinet(d, "c1", { top: { kind: "board", overhang: { front: 20 } } });
    expect(keepCorners(overhang, "c1", profile).cabinets[0]!.corners).toEqual({ bottomLeft: { radius: 100, method: "kerf" } });
    // A plinth keeps the bottom curves.
    const plinth = updateCabinet(d, "c1", { base: { kind: "plinth", height: 100 } });
    expect(keepCorners(plinth, "c1", profile).cabinets[0]!.corners).toEqual(d.cabinets[0]!.corners);
    for (const x of [overhang, plinth]) expect(codes(keepCorners(x, "c1", profile))).not.toContain("corner_unsupported");
    expect(keepCorners(d, "c1", profile)).toBe(d);
  });

  it("taking a board out squares the corners it meets", () => {
    const d = consoleTable(both(100, "block"));
    expect(removeBoard(d, "c1/top", profile).cabinets[0]!.corners).toBeUndefined();
    expect(removeBoard(d, "c1/sideL", profile).cabinets[0]!.corners).toEqual({ topRight: { radius: 100, method: "block" } });
  });
});

describe("rounded corners seen from above", () => {
  it("round the top on the sides, nested as its blank", () => {
    const d = setPlanCorner(consoleTable({}, { top: { kind: "board", overhang: { front: 20, left: 20, right: 20 } } }), { cabinetId: "c1" }, "all", 40, profile);
    const r = deriveParts(d, profile);
    const top = r.parts.find((p) => p.role === "top")!;
    expect(top.rounded).toEqual({ x0y0: 40, xLy0: 40, x0yW: 40, xLyW: 40 });
    expect(top.length).toBe(1040);
    const placed = layoutParts(r, profile).parts.find((p) => p.role === "top")!;
    expect(placed.outline!.along).toBe("z");
    inBox(placed);
    expect(area(placed.outline!.points)).toBeCloseTo(1040 * 370 - 4 * (40 * 40 - (Math.PI * 40 * 40) / 4), -1);
  });

  it("are refused on a top between the sides, and kept within half the shorter side", () => {
    const between = consoleTable({}, { top: { kind: "board", plan: { frontLeft: 30 } } });
    expect(deriveParts(between, profile).messages.find((m) => m.code === "corner_unsupported")?.params).toMatchObject({ corner: "plan", with: "between" });
    const d = setPlanCorner(consoleTable({}, { top: { kind: "board", overhang: { front: 20 } } }), { cabinetId: "c1" }, "frontLeft", 900, profile);
    expect(d.cabinets[0]!.top!.plan!.frontLeft).toBe(Math.floor(370 / 2));
  });

  it("round a worktop", () => {
    const d: Design = { ...consoleTable({}), trims: [{ id: "w1", kind: "worktop", cabinets: ["c1"], overhang: { front: 30 } }] };
    const rounded = setPlanCorner(d, { worktopId: "w1" }, "frontRight", 60, profile);
    const w = deriveParts(rounded, profile).parts.find((p) => p.role === "worktop")!;
    expect(w.rounded).toEqual({ xLy0: 60 });
    const placed = layoutParts(deriveParts(rounded, profile), profile).parts.find((p) => p.role === "worktop")!;
    inBox(placed);
    expect(setPlanCorner(rounded, { worktopId: "w1" }, "frontRight", 0, profile).trims![0]).not.toHaveProperty("plan");
  });
});

describe("rounded corners in version 1 (drawing intake)", () => {
  it("migrate, map their error paths both ways and downgrade", () => {
    const v1: DesignV1Input = {
      schemaVersion: 1,
      cabinets: [{ id: "c1", width: 1000, height: 800, depth: 350, base: { kind: "none" }, corners: { topLeft: { radius: 100 }, topRight: { radius: 100, method: "kerf" } }, overhang: { front: 20 }, planCorners: { frontLeft: 30 }, columns: [{ sections: [{ kind: "open" }] }] }],
    };
    const d = migrateDesign(v1);
    expect(d.cabinets[0]!.corners).toEqual({ topLeft: { radius: 100 }, topRight: { radius: 100, method: "kerf" } });
    expect(d.cabinets[0]!.top).toEqual({ kind: "board", overhang: { front: 20 }, plan: { frontLeft: 30 } });
    expect(migrateDesignPath("cabinets.0.corners.topLeft.radius", d)).toBe("cabinets.0.corners.topLeft.radius");
    expect(migrateDesignPath("cabinets.0.planCorners.frontLeft", d)).toBe("cabinets.0.top.plan.frontLeft");
    expect(downgradeDesignPath("cabinets.0.top.plan.frontLeft", d)).toBe("cabinets.0.planCorners.frontLeft");
    expect(downgradeDesignPath("cabinets.0.corners.topLeft.radius", d)).toBe("cabinets.0.corners.topLeft.radius");
    const back = downgradeDesign(d)!;
    expect(back.cabinets[0]).toMatchObject({ corners: v1.cabinets[0]!.corners, planCorners: { frontLeft: 30 } });
  });
});

describe("arcs", () => {
  it("sample at least every 3°, ends included", () => {
    const pts = arcPoints(0, 0, 10, 0, 90);
    expect(pts.length).toBeGreaterThanOrEqual(31);
    expect(pts[0]).toEqual([10, 0]);
    expect(pts[pts.length - 1]![0]).toBeCloseTo(0, 6);
    for (const [x, z] of pts) expect(Math.hypot(x, z)).toBeCloseTo(10, 6);
  });
  it("corner names cover the four corners", () => {
    const all: CabinetCorner[] = ["topLeft", "topRight", "bottomLeft", "bottomRight"];
    expect(all).toHaveLength(4);
  });
});

describe("rounded corners: fronts follow the curve", () => {
  const withDoor = (corners: Corners, front: Record<string, unknown> = {}) =>
    consoleTable(corners, { columns: [{ id: "col0", root: { id: "sec0", front: { kind: "hinged_left", ...front } } }] });

  it("an overlay door's corner follows the outside of the curve, less its gaps; nothing is refused", () => {
    const d = withDoor({ topLeft: { radius: 100, method: "kerf" } });
    const r = deriveParts(d, profile);
    expect(r.messages.map((m) => m.code)).not.toContain("corner_clash");
    const f = r.cabinets[0]!.columns[0]!.root.front!;
    const leaf = f.leaves[0]!;
    const gap = Math.max(leaf.x, 800 - (f.z + f.height));
    expect(leaf.corners).toEqual({ topLeft: 100 - gap });
    const door = r.parts.find((p) => p.role === "door")!;
    expect(Object.values(door.rounded!)).toEqual([100 - gap]);
    // Placed as its outline, which stays inside the cabinet's curve.
    const placed = layoutParts(r, profile).parts.find((p) => p.role === "door")!;
    expect(placed.outline!.along).toBe("y");
    for (const [x, z] of placed.outline!.points) {
      if (x < 100 && z > 700) expect(Math.hypot(x - 100, z - 700)).toBeLessThanOrEqual(100 + 1e-6);
    }
    // In the frame of its machining program (the DXF's), the rounded corner is the one at the top left.
    const frame = machiningFrame(placed, [0, 1, 0]);
    const [lx, ly] = toLocal(frame, [placed.x, placed.y, placed.z + placed.dz]);
    const key = `${lx > 1 ? "xL" : "x0"}${ly > 1 ? "yW" : "y0"}`;
    expect(door.rounded).toHaveProperty(key);
  });

  it("an inset door follows the inside of a curve round inside, and stays square at a small block", () => {
    const kerf = deriveParts(withDoor({ topRight: { radius: 120, method: "kerf" } }, { position: "inset" }), profile);
    const f = kerf.cabinets[0]!.columns[0]!.root.front!;
    expect(f.leaves[0]!.corners?.topRight).toBeGreaterThan(0);
    expect(f.leaves[0]!.corners!.topRight!).toBeLessThanOrEqual(120 - T);
    expect(kerf.messages.map((m) => m.code)).not.toContain("corner_clash");
    const block = deriveParts(withDoor({ topRight: { radius: 40, method: "block" } }, { position: "inset" }), profile);
    expect(block.cabinets[0]!.columns[0]!.root.front!.leaves[0]!.corners).toBeUndefined();
  });

  it("kept square, a door stays square in a curve round inside: overlay without a word, inset with a warning", () => {
    const d = withDoor({ topLeft: { radius: 100, method: "bent" } }, { followCurve: false });
    expect(deriveParts(d, profile).manufacturable).toBe(true);
    expect(codes(d)).not.toContain("front_in_curve");
    expect(deriveParts(d, profile).parts.find((p) => p.role === "door")!.rounded).toBeUndefined();
    expect(codes(withDoor({ topLeft: { radius: 100, method: "bent" } }, { followCurve: false, position: "inset" }))).toContain("front_in_curve");
  });

  it("tells whether a front reaches a curve, and whether it may stay square", () => {
    const at = (d: ReturnType<typeof withDoor>) => deriveParts(d, profile).cabinets[0]!;
    const block = at(withDoor({ topLeft: { radius: 40, method: "block" } }, { followCurve: false }));
    expect(frontAtCurve(block, "c1/col0/sec0")).toBe(true);
    expect(frontCanBeSquare(block, "c1/col0/sec0")).toBe(true);
    const bent = at(withDoor({ topLeft: { radius: 100, method: "bent" } }));
    expect(frontAtCurve(bent, "c1/col0/sec0")).toBe(true);
    expect(frontCanBeSquare(bent, "c1/col0/sec0")).toBe(true);
    expect(frontCanBeSquare(at(withDoor({ topLeft: { radius: 100, method: "bent" } }, { position: "inset" })), "c1/col0/sec0")).toBe(false);
    const square = at(withDoor({}));
    expect(frontAtCurve(square, "c1/col0/sec0")).toBe(false);
    expect(frontAtCurve(block, "c1/col0/nothing")).toBe(false);
  });

  it("a double door rounds only the leaves at the corners", () => {
    const d = consoleTable(both(80, "block"), { columns: [{ id: "col0", root: { id: "sec0", front: { kind: "double" } } }] });
    const leaves = deriveParts(d, profile).cabinets[0]!.columns[0]!.root.front!.leaves;
    expect(Object.keys(leaves[0]!.corners!)).toEqual(["topLeft"]);
    expect(Object.keys(leaves[1]!.corners!)).toEqual(["topRight"]);
  });
});

describe("rounded corners: outlines for highlights", () => {
  it("the cabinet's outline and its inside follow the curves", () => {
    const cab = deriveParts(consoleTable({ topLeft: { radius: 100, method: "kerf" }, topRight: { radius: 40, method: "block" } }), profile).cabinets[0]!;
    const out = cabinetOutline(cab);
    expect(area(out)).toBeCloseTo(1000 * 800 - (1 - Math.PI / 4) * (100 * 100 + 40 * 40), -2);
    expect(area(cabinetOutline(cab, 3))).toBeGreaterThan(area(out));
    // Inside: round at the kerf-bent corner, square at the small block.
    const inner = innerOutline(cab);
    expect(area(inner)).toBeCloseTo((1000 - 2 * T) * (800 - 2 * T) - (1 - Math.PI / 4) * 81 * 81, -2);
  });
});

describe("rounded bottom corners on a plinth, and feet clear of the curves", () => {
  const onPlinth = (corners: Corners, more: Partial<Cabinet> = {}) => consoleTable(corners, { base: { kind: "plinth", height: 80 }, ...more });
  const perCabinet = parseProfile(profileWith((p) => { p.construction.base.rearPlinth = "cabinet"; }));

  it("the plinth front starts where the bottom is flat, under the curve", () => {
    const r = deriveParts(onPlinth({ bottomLeft: { radius: 60, method: "block" } }), profile);
    expect(r.manufacturable).toBe(true);
    expect(r.cabinets[0]!.plinthFront).toMatchObject({ x: 60, length: 940 });
    const placed = layoutParts(r, profile).parts.filter((p) => p.role === "plinth");
    expect(Math.min(...placed.map((p) => p.x))).toBe(60);
  });

  it("a plinth front under a row keeps clear of the curve at its end only", () => {
    const d: Design = { schemaVersion: 2, cabinets: [
      { id: "c1", width: 600, height: 800, depth: 350, base: { kind: "plinth", height: 80 }, back: { kind: "none" }, columns: [{ id: "col0", root: { id: "sec0" } }] },
      { id: "c2", width: 600, height: 800, depth: 350, base: { kind: "plinth", height: 80 }, back: { kind: "none" }, corners: { bottomRight: { radius: 80, method: "block" } }, columns: [{ id: "col0", root: { id: "sec0" } }] },
    ] };
    const r = deriveParts(d, profile);
    expect(r.cabinets[0]!.plinthFront).toMatchObject({ x: 0, length: 1120 });
  });

  it("the rear plinth board is shorter by the curves too", () => {
    const r = deriveParts(onPlinth({ bottomLeft: { radius: 60, method: "block" }, bottomRight: { radius: 40, method: "block" } }), perCabinet);
    expect(r.cabinets[0]!.plinthRearRun).toEqual({ x: 60, length: 900 });
    const rear = layoutParts(r, perCabinet).parts.find((p) => p.source === "c1/plinthRear")!;
    expect(rear.x).toBe(60);
  });

  it("feet behind the plinth and feet of a cabinet on feet stand where the bottom is flat", () => {
    const r = deriveParts(onPlinth({ bottomLeft: { radius: 100, method: "block" } }), profile);
    const xs = r.cabinets[0]!.plinthFeet!.at.map((f) => f.x);
    expect(Math.min(...xs)).toBe(150);
    expect(Math.max(...xs)).toBe(950);
    expect(plinthFeet(1000, 350, 70).at[0]!.x).toBe(50);
    expect(baseFeet(1000, 350, 4, { front: 0, back: 0, at: () => ({ left: 100, right: 0 }) }).map((f) => f.x)).toEqual([150, 950, 150, 950]);
    expect(baseFeet(1000, 350, 6).map((f) => f.x)).toEqual([50, 500, 950, 50, 500, 950]);
  });

  it("a niche's outline runs along the inside of a curve round inside", () => {
    const cab = deriveParts(consoleTable({ topLeft: { radius: 100, method: "kerf" } }), profile).cabinets[0]!;
    const pts = insideOutline(cab, T, T, 1000 - T, 800 - T);
    expect(pts.length).toBeGreaterThan(4);
    for (const [x, z] of pts) if (x < 100 && z > 700) expect(Math.hypot(x - 100, z - 700)).toBeCloseTo(100 - T, 0);
    expect(insideOutline(cab, 400, T, 600, 300)).toHaveLength(4);
  });
});

describe("hinges keep clear of rounded corners", () => {
  const withDoor = (corners: Corners, front: Record<string, unknown> = {}) =>
    consoleTable(corners, { columns: [{ id: "col0", root: { id: "sec0", front: { kind: "hinged_left", ...front } } }] });

  it("on the straight part of the hinge edge, as on a door of that length", () => {
    expect(hingeCentres(700, 2, 100)).toEqual([100, 600]);
    expect(hingeCentres(700, 2, 100, { start: 0, end: 150 })).toEqual([100, 450]);
    expect(hingeCentres(700, 3, 100, { start: 100, end: 100 })).toEqual([200, 350, 500]);
  });

  it("a door at a rounded corner: its hinge edge is clear of the curve at that end, followed or kept square", () => {
    for (const front of [{}, { followCurve: false }]) {
      const r = deriveParts(withDoor({ topLeft: { radius: 150, method: "kerf" } }, front), profile);
      const f = r.cabinets[0]!.columns[0]!.root.front!;
      const clear = hingeClear(r.cabinets[0]!, f, f.leaves[0]!);
      expect(clear.start).toBe(0);
      expect(clear.end).toBeGreaterThan(140);
    }
    // The corner on the other side is not on its hinge edge.
    const r = deriveParts(withDoor({ topRight: { radius: 150, method: "kerf" } }), profile);
    const f = r.cabinets[0]!.columns[0]!.root.front!;
    expect(hingeClear(r.cabinets[0]!, f, f.leaves[0]!)).toEqual({ start: 0, end: 0 });
  });

  it("the cups are drilled lower on a door under a rounded top corner", () => {
    const cups = (d: Design) => {
      const r = deriveParts(d, profile);
      const door = machineParts(r, profile).pieces.find((p) => p.piece.source === "c1/col0/sec0/door")!;
      return door.operations.filter((o) => o.kind === "bore" && o.purpose === "hinge_cup").map((o) => (o.kind === "bore" ? [o.x, o.y] : [])).flat();
    };
    expect(cups(withDoor({ topLeft: { radius: 150, method: "kerf" } }))).not.toEqual(cups(withDoor({})));
  });
});

