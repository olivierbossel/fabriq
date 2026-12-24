import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PROPERTY_TIMEOUT, runs } from "./property.ts";
import {
  ALL_CORNERS, CORNER_METHODS, bandLength, DEPTH_CORNERS, baseFeet, bendLength, blockSquareInside, cabinetNodes, cornerBlocked, cornerRadiusRange, cornersMeet, deriveParts,
  downgradeDesign, downgradeDesignPath, footInsets, handleSegment, keepCorners, layoutParts, machineParts, migrateDesign, migrateDesignPath, mirrorCabinet, operationCounts, parseProfile, placeHandle, removeBoard,
  sampleSwissWorkshop, setCabinetSize, setCorner, toCabinet, viewOf,
  type AnyCorner, type Cabinet, type Column, type CornerMethod, type DepthCorner, type Design, type PlacedPart,
} from "../src/index.ts";
import { deriveParts as legacyDerive } from "./legacy-0.9/engine.ts";
import { layoutParts as legacyLayout } from "./legacy-0.9/layout.ts";
import { machineParts as legacyMachine } from "./legacy-0.9/machining.ts";
import { profileWith } from "./helpers.ts";

const profile = parseProfile(sampleSwissWorkshop);
const T = 19;
type Spec = { radius: number; method?: CornerMethod };
const field = (k: DepthCorner) => (viewOf(k) === "plan" ? "planCorners" : "sideCorners");

/** A cabinet 1000 wide, 800 high, 500 deep on the floor, one column. */
function cabinet(corners: Partial<Record<DepthCorner, Spec>>, more: Partial<Cabinet> = {}, root: Column["root"] = { id: "n0" }): Design {
  const c: Cabinet = { id: "c1", width: 1000, height: 800, depth: 500, base: { kind: "none" }, back: { kind: "none" }, columns: [{ id: "col0", root }], ...more };
  for (const [k, v] of Object.entries(corners) as Array<[DepthCorner, Spec]>) (c as Record<string, unknown>)[field(k)] = { ...(c[field(k)] ?? {}), [k]: v };
  return { schemaVersion: 2, cabinets: [c] };
}
const codes = (d: Design) => deriveParts(d, profile).messages.map((m) => `${m.code}:${m.params.with ?? m.params.corner ?? ""}`);
const blocking = (d: Design) => deriveParts(d, profile).messages.filter((m) => m.level === "blocking");
const placed = (d: Design, p = profile) => layoutParts(deriveParts(d, p), p).parts;
const bySource = (d: Design, source: string) => placed(d).find((p) => p.source === `c1/${source}`)!;

const inPoly = (pts: Array<[number, number]>, u: number, v: number): boolean => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = pts[i]!, [c, d] = pts[j]!;
    if (b > v !== d > v && u < ((c - a) * (v - b)) / (d - b) + a) inside = !inside;
  }
  return inside;
};
const contains = (p: PlacedPart, [x, y, z]: [number, number, number], e = 0.05): boolean => {
  if (x < p.x + e || x > p.x + p.dx - e || y < p.y + e || y > p.y + p.dy - e || z < p.z + e || z > p.z + p.dz - e) return false;
  if (!p.outline) return true;
  const [u, v] = p.outline.along === "y" ? [x, z] : p.outline.along === "x" ? [y, z] : [x, y];
  return inPoly(p.outline.points, u, v);
};
/** Boards a back sits in with a groove, and drawer boxes: they go into each other on purpose. */
const GROOVED = new Set(["side", "top", "bottom", "upright"]);
/** Since 0.9, a back in its groove also reaches into the small square block of a corner seen from the front. */
const FRONT_BLOCK = /corner(Top|Bottom)(Left|Right)$/;
const nested = (a: PlacedPart, b: PlacedPart) => (a.role === "back" && FRONT_BLOCK.test(b.source)) || (a.role === "back" && GROOVED.has(b.role)) || a.role.startsWith("drawer_b") || a.role === "drawer_side";

/** Two pieces in the same place, by points spread over the box they share. */
function overlap(parts: PlacedPart[]): string | null {
  const STEPS = [0.07, 0.29, 0.5, 0.71, 0.93];
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
    const a = parts[i]!, b = parts[j]!;
    if (nested(a, b) || nested(b, a)) continue;
    const lo = [Math.max(a.x, b.x), Math.max(a.y, b.y), Math.max(a.z, b.z)] as const;
    const hi = [Math.min(a.x + a.dx, b.x + b.dx), Math.min(a.y + a.dy, b.y + b.dy), Math.min(a.z + a.dz, b.z + b.dz)] as const;
    if (lo.some((v, k) => hi[k]! - v < 0.6)) continue;
    for (const s of STEPS) for (const u of STEPS) for (const w of STEPS) {
      const at: [number, number, number] = [lo[0] + s * (hi[0] - lo[0]), lo[1] + u * (hi[1] - lo[1]), lo[2] + w * (hi[2] - lo[2])];
      if (contains(a, at, 0.25) && contains(b, at, 0.25)) return `${a.role} ${a.source} × ${b.role} ${b.source} at ${at.map((v) => v.toFixed(1)).join(", ")}`;
    }
  }
  return null;
}

/** What must hold of any cabinet that can be made: everything stands apart, inside, and is drilled where there is wood. */
function sound(d: Design, p = profile) {
  const r = deriveParts(d, p);
  const m = machineParts(r, p);
  const parts = layoutParts(r, p).parts;
  expect(parts.length).toBe(r.parts.reduce((n, l) => n + l.quantity, 0));
  if (!r.manufacturable) return r;
  for (const q of parts) {
    if (!q.outline) continue;
    const [u, v] = q.outline.along === "y" ? ["x", "z"] as const : q.outline.along === "x" ? ["y", "z"] as const : ["x", "y"] as const;
    for (const [a, b] of q.outline.points) {
      expect(a, `${q.source} ${u}`).toBeGreaterThanOrEqual(q[u] - 0.06);
      expect(a, `${q.source} ${u}`).toBeLessThanOrEqual(q[u] + q[`d${u}`] + 0.06);
      expect(b, `${q.source} ${v}`).toBeGreaterThanOrEqual(q[v] - 0.06);
      expect(b, `${q.source} ${v}`).toBeLessThanOrEqual(q[v] + q[`d${v}`] + 0.06);
    }
  }
  expect(overlap(parts)).toBeNull();
  for (const pm of m.pieces) {
    const l = r.parts.find((x) => x.id === pm.piece.partId)!;
    expect(operationCounts(pm.operations), `${l.role} ${pm.piece.source}`).toEqual(l.operations);
    if (pm.piece.bent) continue;
    const TH = l.thickness;
    for (const o of pm.operations) {
      if (o.kind !== "bore") continue;
      const into = { top: [0, 0, -1], bottom: [0, 0, 1], x0: [1, 0, 0], xL: [-1, 0, 0], y0: [0, 1, 0], yW: [0, -1, 0] }[o.side] as [number, number, number];
      const local: [number, number, number] = [o.x + into[0], o.y + into[1], o.side === "top" ? TH - 1 : o.side === "bottom" ? 1 : o.z];
      expect(contains(pm.piece, toCabinet(pm.frame, local)), `${o.purpose} of ${pm.piece.role} ${pm.piece.source} at ${local.join(", ")}`).toBe(true);
    }
  }
  return r;
}

describe("rounded corners in the depth: each edge, each way", () => {
  for (const method of CORNER_METHODS) for (const k of DEPTH_CORNERS) {
    it(`${k}, ${method}`, () => {
      for (const back of ["none", "inset", "overlay"] as const) {
        const d = cabinet({ [k]: { radius: 120, method } }, { back: { kind: back }, base: { kind: "feet", height: 100 } }, { id: "n0", elements: [{ type: "shelf", id: "s1" }] });
        const r = sound(d);
        expect(r.messages.filter((m) => m.level === "blocking")).toEqual([]);
      }
    });
  }
});

describe("rounded corners seen from above", () => {
  it("the side stops at the curve, a shell as high as it goes on, the bottom and shelves are cut round inside it", () => {
    const d = cabinet({ frontLeft: { radius: 150, method: "bent" } }, {}, { id: "n0", elements: [{ type: "shelf", id: "s1", mount: "fixed" }] });
    const r = sound(d);
    const side = r.parts.filter((p) => p.role === "side");
    expect(side.map((p) => p.width).sort((a, b) => a - b)).toEqual([350, 500]);
    const shell = r.parts.find((p) => p.role === "bent_corner")!;
    expect(shell).toMatchObject({ length: 800, curve: { radius: 150 } });
    expect(shell.width).toBeCloseTo(bendLength(150, T), 1);
    for (const role of ["top", "bottom", "fixed_shelf"]) {
      expect(r.parts.find((p) => p.role === role)!.cornerCuts, role).toEqual({ x0y0: { radius: 150 - T, u: 150 - T, v: 150 } });
    }
    // The side's front edge is inside the curve: it takes no band.
    expect(side.find((p) => p.width === 350)!.edges.length1).toBeNull();
    expect(bySource(d, "cornerFrontLeft")).toMatchObject({ x: 0, y: 0, z: 0, dx: 150, dy: 150, dz: 800 });
  });
  it("kerf-bent: the side and its curve are one flat piece, its kerfs along its height", () => {
    const d = cabinet({ frontLeft: { radius: 150, method: "kerf" }, backLeft: { radius: 100, method: "kerf" } });
    const r = sound(d);
    const s = r.parts.find((p) => p.bends)!;
    expect(s.role).toBe("side");
    expect(s.length).toBe(800);
    expect(s.width).toBeCloseTo(500 - 250 + bendLength(150, T) + bendLength(100, T), 0);
    const ops = machineParts(r, profile).pieces.find((p) => p.piece.bent)!.operations.filter((o) => o.kind === "groove");
    expect(ops).toHaveLength(s.bends!.reduce((n, b) => n + b.kerfs, 0));
    for (const o of ops) if (o.kind === "groove") expect([o.x1, o.x2, o.y1 === o.y2]).toEqual([0, 800, true]);
  });
  it("a small block keeps the inside square: a square notch in the boards", () => {
    expect(blockSquareInside(35, T)).toBe(true);
    const r = sound(cabinet({ frontRight: { radius: 35, method: "block" } }));
    expect(r.parts.find((p) => p.role === "bottom")!.cornerCuts).toEqual({ xLy0: { radius: 0, u: 35 - T, v: T } });
  });
  it("the back starts where the curve ends", () => {
    const d = cabinet({ backLeft: { radius: 90, method: "bent" } }, { back: { kind: "inset" } });
    sound(d);
    expect(bySource(d, "back").x).toBe(90);
  });
});

describe("rounded corners seen from the side", () => {
  it("the sides are cut round, the top starts at the curve, the curved piece runs between the sides", () => {
    const d = cabinet({ topFront: { radius: 140, method: "bent" } });
    const r = sound(d);
    expect(r.parts.find((p) => p.role === "side")).toMatchObject({ quantity: 2, length: 800, width: 500, rounded: { xLy0: 140 } });
    expect(r.parts.find((p) => p.role === "top")).toMatchObject({ width: 360 });
    expect(r.parts.find((p) => p.role === "bent_corner")).toMatchObject({ length: 1000 - 2 * T });
    expect(bySource(d, "cornerTopFront")).toMatchObject({ x: T, y: 0, z: 660, dx: 1000 - 2 * T, dy: 140, dz: 140 });
  });
  it("uprights are cut round inside the curve", () => {
    const d = cabinet({ topFront: { radius: 140, method: "bent" } }, { columns: [{ id: "a", root: { id: "n0" } }, { id: "b", root: { id: "n1" } }] });
    expect(sound(d).parts.find((p) => p.role === "upright")!.cornerCuts).toEqual({ xLy0: { radius: 121, u: 121, v: 140 } });
  });
});

describe("everything follows the curve", () => {
  const door = (kind: "hinged_left" | "hinged_right" | "double" | "lift_up" | "drop_down" | "panel", position: "overlay" | "inset" = "overlay"): Column["root"] => ({ id: "n0", front: { kind, position, handle: { kind: "model" } }, elements: [{ type: "shelf", id: "s1" }] });
  const gap = profile.construction.doorGap;

  it("a door starts where the curve ends; hinged there, a post carries its hinges", () => {
    for (const position of ["overlay", "inset"] as const) {
      const d = cabinet({ frontLeft: { radius: 150, method: "bent" } }, {}, door("hinged_left", position));
      const r = sound(d);
      const leaf = bySource(d, "col0/n0/door");
      expect(leaf.x).toBeCloseTo(position === "overlay" ? 150 + gap / 2 : 150 + T + gap, 5);
      expect(r.parts.filter((p) => p.role === "hinge_post")).toHaveLength(1);
      const post = bySource(d, "col0/n0/postL");
      expect(post).toMatchObject({ x: 150, y: 0, dx: T });
      const plates = machineParts(r, profile).pieces.find((p) => p.piece.role === "hinge_post")!.operations.filter((o) => o.kind === "bore" && o.purpose === "hinge_plate");
      expect(plates.length).toBeGreaterThan(0);
      // Hinged on the flat side, no post.
      const other = sound(cabinet({ frontLeft: { radius: 150, method: "bent" } }, {}, door("hinged_right", position)));
      expect(other.parts.some((p) => p.role === "hinge_post")).toBe(false);
    }
  });
  it("double doors share what is left equally, flaps hinge on a rail at a curve above", () => {
    const d = cabinet({ frontLeft: { radius: 150, method: "bent" } }, {}, door("double"));
    sound(d);
    expect(bySource(d, "col0/n0/doorL").dx).toBeCloseTo(bySource(d, "col0/n0/doorR").dx, 5);
    const f = cabinet({ topFront: { radius: 120, method: "bent" } }, {}, door("lift_up"));
    expect(sound(f).parts.find((p) => p.role === "hinge_post")).toMatchObject({ length: 1000 - 2 * T });
    const flap = bySource(f, "col0/n0/flap");
    expect(flap.z + flap.dz).toBeCloseTo(680 - gap / 2, 5);
  });
  it("the handle and its holes are on the narrowed door", () => {
    const d = cabinet({ frontRight: { radius: 200, method: "bent" } }, {}, door("hinged_left"));
    const r = sound(d);
    const f = cabinetNodes(r.cabinets[0]!)[0]!.front!;
    const leaf = f.leaves[0]!;
    const h = placeHandle({ kind: "door", x: leaf.x, z: f.z, width: leaf.width, height: f.height, hinge: "left" }, f.handle)!;
    expect(h.x).toBeLessThan(800);
    expect(handleSegment(h).x1).toBe(h.x);
  });
  it("feet stand under the flat part of the bottom", () => {
    const d = cabinet({ frontLeft: { radius: 150, method: "bent" }, backRight: { radius: 100, method: "bent" } }, { base: { kind: "feet", height: 100 } });
    const cab = deriveParts(d, profile).cabinets[0]!;
    expect(baseFeet(1000, 500, 4, footInsets(cab))).toEqual([{ x: 200, y: 50 }, { x: 950, y: 50 }, { x: 50, y: 450 }, { x: 850, y: 450 }]);
    const s = deriveParts(cabinet({ bottomFront: { radius: 120, method: "bent" } }, { base: { kind: "feet", height: 100 } }), profile).cabinets[0]!;
    expect(baseFeet(1000, 500, 4, footInsets(s)).map((f) => f.y)).toEqual([170, 170, 450, 450]);
  });
  it("plinth boards stop where the bottom is flat, and stand back under a curve at the front", () => {
    const base = { kind: "plinth", height: 80, setback: 40 } as const;
    const a = cabinet({ frontLeft: { radius: 150, method: "bent" }, backRight: { radius: 100, method: "bent" } }, { base });
    const own = profileWith((p) => { p.construction.base = { ...p.construction.base, rearPlinth: "cabinet" }; });
    const front = placed(a, parseProfile(own)).filter((p) => p.role === "plinth");
    expect(front.map((p) => [p.x, p.dx]).sort((x, y) => x[0]! - y[0]!)).toEqual([[0, 900], [150, 850]]);
    const b = placed(cabinet({ bottomFront: { radius: 120, method: "bent" }, bottomBack: { radius: 90, method: "bent" } }, { base }), parseProfile(own)).filter((p) => p.role === "plinth").sort((x, y) => x.y - y.y);
    expect(b[0]!.y).toBe(120);
    expect(b[1]!.y + b[1]!.dy).toBe(410);
  });
  it("shelf pins go on the flat part of the side", () => {
    const r = sound(cabinet({ frontLeft: { radius: 150, method: "bent" } }, {}, { id: "n0", elements: [{ type: "shelf", id: "s1" }] }));
    const m = machineParts(r, profile);
    const pins = (s: string) => m.pieces.find((p) => p.piece.source === `c1/${s}`)!.operations.filter((o) => o.kind === "bore" && o.purpose === "shelf_pin").length;
    expect(pins("sideL")).toBe(pins("sideR"));
  });
  it("drawer fronts lose height under a curve at the top front; beside a curve seen from above drawers are refused", () => {
    const drawers: Column["root"] = { id: "n0", elements: [{ type: "drawers", id: "d", count: 3 }] };
    const d = cabinet({ topFront: { radius: 100, method: "bent" } }, {}, drawers);
    const r = sound(d);
    expect(r.manufacturable).toBe(true);
    expect(Math.max(...placed(d).filter((p) => p.role === "drawer_front").map((p) => p.z + p.dz))).toBeCloseTo(700 - gap / 2, 0);
    expect(codes(cabinet({ frontLeft: { radius: 100, method: "bent" } }, {}, drawers))).toContain("corner_clash:frontLeft");
    expect(codes(cabinet({ topBack: { radius: 100, method: "bent" } }, {}, drawers))).toContain("corner_clash:topBack");
  });
  it("an upright, a fixed shelf or a cut-out in a curve is refused, naming it", () => {
    const narrow = cabinet({ frontLeft: { radius: 200, method: "bent" } }, { columns: [{ id: "a", width: 120, root: { id: "n0" } }, { id: "b", root: { id: "n1" } }] });
    expect(blocking(narrow).map((m) => [m.code, m.path])).toContainEqual(["corner_clash", "c1/upright1"]);
    const shelf = cabinet({ topFront: { radius: 200, method: "bent" } }, {}, { id: "n0", elements: [{ type: "shelf", id: "s1", mount: "fixed", at: 700 }] });
    expect(blocking(shelf).map((m) => [m.code, m.path])).toContainEqual(["corner_clash", "c1/col0/n0/s1"]);
    const hole = cabinet({ frontLeft: { radius: 200, method: "bent" } }, {}, { id: "n0", elements: [{ type: "cutout", id: "h", panel: "left", shape: "round", width: 60, u: 80, v: 300 }] });
    expect(blocking(hole).map((m) => [m.code, m.path])).toContainEqual(["corner_clash", "c1/col0/n0/h"]);
  });
});

describe("corners that cannot be round", () => {
  it("curves of two views that meet, or boards bent two ways", () => {
    expect(cornersMeet("frontLeft", "topLeft")).toBe(true);
    expect(cornersMeet("frontLeft", "topRight")).toBe(false);
    expect(cornersMeet("topFront", "frontRight")).toBe(true);
    expect(cornersMeet("topFront", "backRight")).toBe(false);
    expect(cornersMeet("topFront", "bottomLeft")).toBe(false);
    expect(codes(cabinet({ frontLeft: { radius: 100 } }, { corners: { topLeft: { radius: 100 } } })).some((c) => c.endsWith(":meets"))).toBe(true);
    expect(codes(cabinet({ frontLeft: { radius: 100, method: "kerf" }, topBack: { radius: 100, method: "bent" } }))).toContain("corner_unsupported:two_ways");
    expect(blocking(cabinet({ frontLeft: { radius: 100, method: "bent" }, topBack: { radius: 100, method: "bent" } }))).toEqual([]);
    sound(cabinet({ frontLeft: { radius: 100, method: "bent" }, topBack: { radius: 100, method: "bent" } }, { back: { kind: "inset" } }));
  });
  it("a slope, columns of their own size, an overhang, a board taken out, a filler, a skirting notch", () => {
    const at = (more: Partial<Cabinet>, k: DepthCorner) => codes(cabinet({ [k]: { radius: 100, method: "bent" } }, more)).filter((c) => c.startsWith("corner_unsupported"));
    expect(at({ top: { kind: "board", slope: { low: "left", height: 600 } } }, "frontLeft")).toEqual(["corner_unsupported:slope"]);
    expect(at({ top: { kind: "board", overhang: { front: 20 } } }, "topFront")).toEqual(["corner_unsupported:overhang"]);
    expect(at({ top: { kind: "board", overhang: { front: 20 } } }, "frontLeft")).toEqual([]);
    expect(at({ top: { kind: "none" } }, "topBack")).toEqual(["corner_unsupported:no_top"]);
    expect(at({ removed: ["sideL"] }, "frontLeft")).toEqual(["corner_unsupported:removed"]);
    expect(at({ base: { kind: "none", skirting: { height: 60, depth: 15 } } }, "backLeft")).toEqual(["corner_unsupported:skirting"]);
    const f = cabinet({ frontLeft: { radius: 100 } });
    expect(codes({ ...f, trims: [{ id: "f", kind: "filler", cabinet: "c1", side: "left", width: 40 }] })).toContain("corner_unsupported:filler");
    expect(codes(cabinet({ frontLeft: { radius: 495 } }))).toContain("corner_radius:frontLeft");
  });
});

describe("editing", () => {
  it("setCorner keeps the radius in its range and squares it at 0; what is possible is what the check accepts", () => {
    const d = cabinet({});
    for (const k of ALL_CORNERS) {
      const range = cornerRadiusRange(d, "c1", k, profile)!;
      const big = setCorner(d, "c1", k, { radius: 5000 }, profile);
      expect(blocking(big), k).toEqual([]);
      expect(cornerRadiusRange(big, "c1", k, profile)).toEqual(range);
      expect(setCorner(big, "c1", k, null, profile)).toEqual(d);
    }
    const one = setCorner(d, "c1", "frontLeft", { radius: 100 }, profile);
    expect(cornerBlocked(deriveParts(one, profile).cabinets[0]!, "topLeft", "block")).toBe("meets");
    expect(setCorner(one, "c1", "topLeft", { radius: 100 }, profile)).toBe(one);
  });
  it("mirroring twice gives the same design; taking a board out squares what it carries; a smaller cabinet keeps corners that fit", () => {
    const d = cabinet({ frontLeft: { radius: 100, method: "bent" }, bottomBack: { radius: 80, method: "bent" } });
    const m = mirrorCabinet(d, "c1", profile);
    expect(m.cabinets[0]!.planCorners).toEqual({ frontRight: { radius: 100, method: "bent" } });
    expect(mirrorCabinet(m, "c1", profile)).toEqual(d);
    expect(removeBoard(d, "c1/sideL", profile).cabinets[0]).not.toHaveProperty("planCorners");
    const tight = setCabinetSize(cabinet({ frontLeft: { radius: 200 }, backLeft: { radius: 150 } }), "c1", "depth", 300);
    expect(tight.cabinets[0]!.planCorners).toEqual({ frontLeft: { radius: 150 }, backLeft: { radius: 150 } });
    expect(blocking(keepCorners(tight, "c1", profile))).toEqual([]);
  });
  it("a version 1 design carries them, apart from the top's own plan corners, both ways", () => {
    const { back: _, ...c } = cabinet({ frontLeft: { radius: 100, method: "bent" }, bottomBack: { radius: 80 } }, { top: { kind: "board", overhang: { front: 20 }, plan: { frontLeft: 30 } } }, { id: "sec0" }).cabinets[0]!;
    const d: Design = { schemaVersion: 2, cabinets: [c] };
    const v1 = downgradeDesign(d)!;
    expect(v1.cabinets[0]).toMatchObject({ verticalCorners: { frontLeft: { radius: 100, method: "bent" } }, sideCorners: { bottomBack: { radius: 80 } }, planCorners: { frontLeft: 30 } });
    const again = migrateDesign(v1);
    expect(again.cabinets[0]).toMatchObject({ planCorners: { frontLeft: { radius: 100, method: "bent" } }, sideCorners: { bottomBack: { radius: 80 } } });
    expect(migrateDesignPath("cabinets.0.verticalCorners.frontLeft.radius", again)).toBe("cabinets.0.planCorners.frontLeft.radius");
    expect(downgradeDesignPath("cabinets.0.planCorners.frontLeft.radius", again)).toBe("cabinets.0.verticalCorners.frontLeft.radius");
  });
});

/* Random cabinets --------------------------------------------------------------------------------------- */

const element = fc.constantFrom<NonNullable<Column["root"]["elements"]>>([], [{ type: "shelf", id: "s1" }, { type: "shelf", id: "s2" }], [{ type: "shelf", id: "s1", mount: "fixed" }], [{ type: "shelf", id: "s1", depth: "half" }], [{ type: "rail", id: "r1" }], [{ type: "drawers", id: "d1", count: 2 }]);
const frontKind = fc.constantFrom(undefined, "hinged_left", "hinged_right", "double", "lift_up", "drop_down", "panel") as fc.Arbitrary<"hinged_left" | undefined>;
const root = (id: string) => fc.record({ kind: frontKind, position: fc.constantFrom("overlay" as const, "inset" as const), els: element, split: fc.constantFrom("none", "height", "width"), els2: element }).map((r): Column["root"] => {
  const front = r.kind ? { front: { kind: r.kind, position: r.position, handle: { kind: "model" as const } } } : {};
  return r.split === "none" ? { id, ...front, elements: r.els } : { id, ...front, split: { along: r.split as "height" | "width", children: [{ id: `${id}a`, elements: r.els }, { id: `${id}b`, elements: r.els2 }] } };
});
const designs = fc.record({
  width: fc.integer({ min: 500, max: 1600 }), height: fc.integer({ min: 500, max: 2200 }), depth: fc.integer({ min: 350, max: 700 }),
  roots: fc.array(root("x"), { minLength: 1, maxLength: 3 }),
  back: fc.constantFrom("none" as const, "inset" as const, "overlay" as const), base: fc.constantFrom("none" as const, "feet" as const, "plinth" as const), top: fc.constantFrom(undefined, { kind: "none" as const }, { kind: "board" as const, overhang: { left: 10, right: 10 } }),
}).map((r): Design => ({ schemaVersion: 2, cabinets: [{
  id: "c1", width: r.width, height: r.height, depth: r.depth, base: r.base === "none" ? { kind: "none" } : { kind: r.base, height: 100 }, back: { kind: r.back }, ...(r.top ? { top: r.top } : {}),
  columns: r.roots.map((x, i) => ({ id: `col${i}`, root: JSON.parse(JSON.stringify(x).replaceAll('"x', `"n${i}`)) as Column["root"] })),
}] }));
const corners = fc.array(fc.tuple(fc.constantFrom<AnyCorner>(...ALL_CORNERS), fc.integer({ min: 19, max: 400 }), fc.constantFrom(...CORNER_METHODS)), { minLength: 1, maxLength: 5 });
const withCorners = (d: Design, list: ReadonlyArray<readonly [AnyCorner, number, CornerMethod]>) => list.reduce((o, [k, radius, method]) => setCorner(o, "c1", k, { radius, method }, profile), d);

describe("pieces a curve reaches", () => {
  const clashes = (d: Design) => deriveParts(d, profile).messages.filter((m) => m.code === "corner_clash").map((m) => m.path);
  it("drawers behind the post of a flap are refused", () => {
    const d = cabinet({ bottomFront: { radius: 19, method: "kerf" } }, {}, { id: "n0", front: { kind: "drop_down" }, elements: [{ type: "drawers", id: "d1", count: 2 }] });
    expect(clashes(d)).toContain("c1/col0/n0"); // a stack of drawers goes by its compartment
  });
  it("a half-depth shelf is refused where the curved side cannot hold it", () => {
    const at = (radius: number) => cabinet({ backLeft: { radius } }, {}, { id: "n0", elements: [{ type: "shelf", id: "s1", depth: "half" }] });
    expect(clashes(at(260))).toEqual(["c1/col0/n0/s1"]);
    expect(clashes(at(100))).toEqual([]);
  });
  it("a door narrower than a curve seen from the front is refused", () => {
    const at = (radius: number): Design => cabinet({}, { width: 500, height: 500, corners: { topLeft: { radius, method: "block" } }, columns: [{ id: "col0", root: { id: "n0", front: { kind: "double" } } }, { id: "col1", root: { id: "n1" } }] });
    expect(clashes(at(124))).toContain("c1/col0/n0");
    expect(clashes(at(30))).toEqual([]);
  });
});

describe("edge band", () => {
  const edges = { length1: "a", length2: null, width1: null, width2: null };
  const all = { length1: "a", length2: "a", width1: "a", width2: "a" };
  it("goes round a rounded corner, counted once", () => {
    const p = { length: 800, width: 500, edges, rounded: { x0y0: 100 } };
    expect(bandLength(p, "length1")).toBeCloseTo(700 + 50 * Math.PI, 6);
    expect(bandLength(p, "width1")).toBe(0);
    const round = { ...p, edges: all };
    const sum = (["length1", "length2", "width1", "width2"] as const).reduce((n, s) => n + bandLength(round, s), 0);
    expect(sum).toBeCloseTo(2600 - 200 + 50 * Math.PI, 6);
  });
  it("stops where the board is cut away behind a curve", () => {
    const p = { length: 800, width: 500, edges: all, cornerCuts: { x0y0: { radius: 0, u: 60, v: 40 }, xLy0: { radius: 131, u: 131, v: 150 } } };
    expect(bandLength(p, "length1")).toBeCloseTo(800 - 60 - 131, 6);
    expect(bandLength(p, "width1")).toBe(460);
    expect(bandLength(p, "width2")).toBe(350);
  });
});

describe("random cabinets", () => {
  it("rounded anywhere: pieces apart and inside, holes in wood, feet under the flat bottom, or a message", () => {
    let made = 0;
    fc.assert(fc.property(designs, corners, (d, list) => {
      const round = withCorners(d, list);
      const r = sound(round);
      if (r.manufacturable && round !== d) made++;
      const cab = r.cabinets[0]!;
      const feet = cab.plinthFeet?.at ?? (cab.base.kind === "feet" ? baseFeet(cab.width, cab.depth, 4, footInsets(cab)) : []);
      const bottom = layoutParts(r, profile).parts.find((p) => p.source === "c1/bottom");
      if (r.manufacturable && bottom && !bottom.bent) for (const f of feet) expect(contains({ ...bottom, z: 0, dz: 10 }, [f.x, f.y, 5]), `foot ${f.x}, ${f.y}`).toBe(true);
    }), runs(150));
    expect(made).toBeGreaterThan(30);
  }, PROPERTY_TIMEOUT);
  it("a corner made square again gives back the same cabinet", () => {
    fc.assert(fc.property(designs, corners, (d, list) => {
      const back = ALL_CORNERS.reduce((o, k) => setCorner(o, "c1", k, null, profile), withCorners(d, list));
      expect(back).toEqual(d);
    }), runs(60));
  }, PROPERTY_TIMEOUT);
  it("with corners seen from the front only: exactly what the 0.9 engine gives", () => {
    fc.assert(fc.property(designs, corners, (d, list) => {
      const front = withCorners(d, list.filter(([k]) => viewOf(k) === "front"));
      const now = deriveParts(front, profile);
      const before = legacyDerive(front, profile);
      // One more thing is refused: a shelf whose pins would be drilled past the end of a side.
      const known = new Set(before.messages.map((m) => JSON.stringify(m)));
      const more = now.messages.filter((x) => !known.has(JSON.stringify(x)));
      for (const m of more) expect(m.code, JSON.stringify([more, before.messages])).toBe("corner_clash");
      if (more.length || !now.manufacturable) return;
      expect(now.parts).toEqual(before.parts);
      expect(now.hardware).toEqual(before.hardware);
      expect(now.messages).toEqual(before.messages);
      expect(now.cabinets).toEqual(before.cabinets);
      expect(layoutParts(now, profile)).toEqual(legacyLayout(before, profile));
      if (now.manufacturable && !Object.keys(front.cabinets[0]!.corners ?? {}).length) expect(machineParts(now, profile)).toEqual(legacyMachine(before, profile));
    }), runs(60));
  }, PROPERTY_TIMEOUT);
});
