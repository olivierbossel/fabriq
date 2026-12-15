import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PROPERTY_TIMEOUT, runs } from "./property.ts";
import {
  deriveParts, machineParts, templateDesign, TEMPLATE_IDS, operationCounts, parseProfile, sampleSwissWorkshop, sideDirection, toCabinet,
  type Bore, type CompanyProfileInput, type AnyDesignInput, type MachiningResult, type PieceMachining,
} from "../src/index.ts";
import { profileWith } from "./helpers.ts";

const TOL = 0.02;
type V = [number, number, number];

function run(design: AnyDesignInput, profileInput: CompanyProfileInput = sampleSwissWorkshop) {
  const profile = parseProfile(profileInput);
  const result = deriveParts(design, profile);
  return { result, profile, machining: machineParts(result, profile) };
}

const one = (cab: Record<string, unknown>): AnyDesignInput => ({ schemaVersion: 1, cabinets: [{ id: "c1", ...cab } as never] });

const sizeOf = (pm: PieceMachining) => {
  const p = pm.piece;
  const s = { x: p.dx, y: p.dy, z: p.dz };
  return { L: s[p.axes.length], W: s[p.axes.width], T: s[p.axes.thickness] };
};

/** Entry point and axis of a bore in cabinet coordinates. */
function cabBore(pm: PieceMachining, b: Bore): { at: V; dir: V } {
  return { at: toCabinet(pm.frame, [b.x, b.y, b.z]), dir: sideDirection(pm.frame, b.side) };
}

const close = (a: V, b: V, tol = TOL) => a.every((v, i) => Math.abs(v - b[i]!) <= tol);
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Every rule of the machining spec that holds for any design. */
function check({ result, machining }: { result: ReturnType<typeof deriveParts>; machining: MachiningResult }) {
  // Counts: every piece's operations give its line's counts.
  for (const pm of machining.pieces) {
    const line = result.parts.find((l) => l.id === pm.piece.partId)!;
    expect(operationCounts(pm.operations), `${line.id} ${line.role} ${pm.piece.source}`).toEqual(line.operations);
  }
  // Programs cover every piece once.
  for (const line of result.parts) {
    const progs = machining.programs.filter((p) => p.partId === line.id);
    expect(progs.reduce((s, p) => s + p.quantity, 0)).toBe(line.quantity);
    expect(progs.flatMap((p) => p.sources).sort()).toEqual([...line.sources].sort());
  }

  for (const pm of machining.pieces) {
    const { L, W, T } = sizeOf(pm);
    const label = `${pm.piece.partId} ${pm.piece.role} ${pm.piece.source}`;
    // Right-handed frame whose top face is the piece's own box.
    const f = pm.frame;
    const cr: V = [f.xDir[1] * f.yDir[2] - f.xDir[2] * f.yDir[1], f.xDir[2] * f.yDir[0] - f.xDir[0] * f.yDir[2], f.xDir[0] * f.yDir[1] - f.xDir[1] * f.yDir[0]];
    expect(close(cr, f.zDir, 1e-9), label).toBe(true);
    const p = pm.piece;
    const corners = [toCabinet(f, [0, 0, 0]), toCabinet(f, [L, W, T])];
    const lo: V = [Math.min(corners[0]![0], corners[1]![0]), Math.min(corners[0]![1], corners[1]![1]), Math.min(corners[0]![2], corners[1]![2])];
    expect(close(lo, [p.x, p.y, p.z], 1e-6), label).toBe(true);

    for (const o of pm.operations) {
      const ol = `${label} ${JSON.stringify(o)}`;
      if (o.kind === "groove") {
        for (const [x, y] of [[o.x1, o.y1], [o.x2, o.y2]] as const) {
          expect(x, ol).toBeGreaterThanOrEqual(-TOL);
          expect(x, ol).toBeLessThanOrEqual(L + TOL);
          expect(y - o.width / 2, ol).toBeGreaterThanOrEqual(-TOL);
          expect(y + o.width / 2, ol).toBeLessThanOrEqual(W + TOL);
        }
        expect(o.depth, ol).toBeLessThan(T);
        continue;
      }
      if (o.kind === "cutout") {
        // A cut-out goes through the piece and stays inside its face.
        expect(o.x - o.width / 2, ol).toBeGreaterThanOrEqual(-TOL);
        expect(o.x + o.width / 2, ol).toBeLessThanOrEqual(L + TOL);
        expect(o.y - o.height / 2, ol).toBeGreaterThanOrEqual(-TOL);
        expect(o.y + o.height / 2, ol).toBeLessThanOrEqual(W + TOL);
        continue;
      }
      const r = o.diameter / 2;
      // Entry point on the piece, the hole's circle inside the surface it enters, its depth inside the piece.
      const within = (v: number, max: number, margin = 0) => {
        expect(v - margin, ol).toBeGreaterThanOrEqual(-TOL);
        expect(v + margin, ol).toBeLessThanOrEqual(max + TOL);
      };
      within(o.x, L); within(o.y, W); within(o.z, T);
      if (o.side === "top" || o.side === "bottom") {
        within(o.x, L, r); within(o.y, W, r);
        if (o.through) expect(o.depth, ol).toBeCloseTo(T, 6);
        else expect(o.depth, ol).toBeLessThan(T);
      } else if (o.side === "x0" || o.side === "xL") {
        within(o.y, W, r); within(o.z, T, r);
        expect(o.depth, ol).toBeLessThan(L);
      } else {
        within(o.x, L, r); within(o.z, T, r);
        expect(o.depth, ol).toBeLessThan(W);
      }
    }
  }

  // Joints: every edge bore meets a face bore of the same diameter in another piece, at the same point, facing it.
  const all = machining.pieces.flatMap((pm) => pm.operations.filter((o): o is Bore => o.kind === "bore").map((b) => ({ pm, b, ...cabBore(pm, b) })));
  for (const [edge, face] of [["connector_edge", "bolt"], ["dowel_edge", "dowel"]] as const) {
    const edges = all.filter((x) => x.b.purpose === edge);
    const faces = all.filter((x) => x.b.purpose === face);
    expect(edges.length).toBe(faces.length);
    for (const e of edges) {
      const mate = faces.find((x) => x.pm !== e.pm && close(x.at, e.at) && dot(x.dir, e.dir) < -0.99);
      expect(mate, `${e.pm.piece.source} ${edge} at ${e.at.join(",")}`).toBeDefined();
    }
  }
  // Every cam housing reaches the axis of one connector edge bore of its piece.
  for (const cam of all.filter((x) => x.b.purpose === "cam")) {
    const hit = all.some((e) => {
      if (e.pm !== cam.pm || e.b.purpose !== "connector_edge") return false;
      // Distance from the cam's entry to the edge bore's axis, measured along the cam's axis and across it.
      const d: V = [cam.at[0] - e.at[0], cam.at[1] - e.at[1], cam.at[2] - e.at[2]];
      const along = dot(d, e.dir);
      const depthToAxis = -dot(d, cam.dir);
      const rest: V = [d[0] - along * e.dir[0] - depthToAxis * -cam.dir[0], d[1] - along * e.dir[1] - depthToAxis * -cam.dir[1], d[2] - along * e.dir[2] - depthToAxis * -cam.dir[2]];
      return along > 0 && along < e.b.depth && depthToAxis > 0 && depthToAxis < cam.b.depth && Math.hypot(...rest) < TOL;
    });
    expect(hit, `${cam.pm.piece.source} cam at ${cam.at.join(",")}`).toBe(true);
  }
}

/** A version 2 design with every element, front kind, base, top overhang, fillers and cut-outs. */
const everything: AnyDesignInput = {
  schemaVersion: 2,
  cabinets: [{
    id: "c1", width: 1800, height: 2000, depth: 560,
    base: { kind: "feet", height: 100, skirting: { height: 90, depth: 16 } }, top: { kind: "board", overhang: { front: 20, left: 50 } },
    placement: { x: 100, y: 0, rotation: 90 },
    columns: [
      { id: "a", root: { id: "r", split: { along: "height", children: [
        { id: "low", size: 700, front: { kind: "double", position: "inset" }, elements: [{ id: "p0", type: "pullout_shelf" }, { id: "s0", type: "shelf", mount: "fixed" }] },
        { id: "mid", front: { kind: "hinged_left", glass: true }, elements: [{ id: "g0", type: "shelf", glass: true }, { id: "h0", type: "shelf", depth: "half" }] },
        { id: "up", size: 400, front: { kind: "lift_up" } },
      ] } } },
      { id: "b", root: { id: "r", split: { along: "width", children: [
        { id: "l", elements: [
          { id: "rail0", type: "rail", kind: "pull_out" }, { id: "bk", type: "back", position: "middle" },
          { id: "cut", type: "cutout", panel: "left", shape: "rect", width: 80, height: 40, u: 200, v: 300 },
          { id: "cut2", type: "cutout", panel: "back", shape: "round", width: 60, u: 100, v: 100 },
        ] },
        { id: "r2", front: { kind: "drop_down" }, elements: [{ id: "dr", type: "drawers", count: 2, runner: "push" }] },
      ] } } },
      { id: "c", root: { id: "r", front: { kind: "panel" }, elements: [{ id: "rf", type: "rail", kind: "fold_down" }, { id: "t", type: "cutout", panel: "top", shape: "round", width: 60, u: 200, v: 200 }] } },
      { id: "d", root: { id: "r", front: { kind: "hinged_right", opening: "wide" }, elements: [{ id: "drs", type: "drawers", count: 2 }] } },
    ],
  }],
  trims: [{ id: "f", kind: "filler", cabinet: "c1", side: "left", width: 40 }],
};

const sample: AnyDesignInput = {
  schemaVersion: 1,
  cabinets: [
    { id: "c1", name: "Wall unit", width: 1200, height: 2000, depth: 560, columns: [
      { sections: [{ kind: "drawers", drawers: 3, height: 500 }, { kind: "door", door: "left", shelves: 2 }] },
      { sections: [{ kind: "open", shelves: 3 }, { kind: "door", door: "double", shelves: 1 }] },
    ] },
    { id: "c2", width: 600, height: 900, depth: 400, columns: [{ sections: [{ kind: "door", door: "right", shelves: 1 }] }] },
  ],
};

describe("machining", () => {
  it("places the operations of a sample design consistently with the counts and the joints", () => {
    check(run(sample));
  });

  it("is deterministic", () => {
    expect(run(sample).machining.programs).toEqual(run(sample).machining.programs);
  });

  it("mirrors the left and right sides of a symmetric cabinet", () => {
    const { machining } = run(one({ width: 800, height: 1500, depth: 500, columns: [{ sections: [{ kind: "open", shelves: 3 }] }] }));
    const side = (s: string) => machining.pieces.find((p) => p.piece.source === `c1/${s}`)!;
    const l = side("sideL");
    const r = side("sideR");
    // Both sides drilled on their inner face, which faces the inside of the cabinet.
    expect(l.frame.zDir).toEqual([1, 0, 0]);
    expect(r.frame.zDir).toEqual([-1, 0, 0]);
    // Front edge at Y = 0 on both; X runs down the left side and up the right one.
    expect(l.frame.yDir).toEqual([0, 1, 0]);
    expect(r.frame.yDir).toEqual([0, 1, 0]);
    // In cabinet coordinates, every hole of the right side is the mirror image of one of the left side.
    const pts = (pm: PieceMachining) => pm.operations.filter((o): o is Bore => o.kind === "bore").map((b) => cabBore(pm, b).at);
    const mirrored = pts(l).map(([x, y, z]) => [800 - x, y, z] as V);
    expect(pts(r).length).toBe(mirrored.length);
    for (const p of pts(r)) expect(mirrored.some((q) => close(p, q))).toBe(true);
    // Different programs in part coordinates: one line, two hands.
    const progs = machining.programs.filter((p) => p.partId === l.piece.partId);
    expect(progs.map((p) => [p.variant, p.quantity])).toEqual([["a", 1], ["b", 1]]);
    for (const p of progs) expect(p.operations.every((o) => o.kind === "groove" || o.side === "top" || o.side === "x0" || o.side === "xL")).toBe(true);
  });

  it("puts the hinge cups on the hinge side and the plates on the matching side", () => {
    for (const door of ["left", "right"] as const) {
      const { machining, profile } = run(one({ width: 600, height: 1000, depth: 500, columns: [{ sections: [{ kind: "door", door, shelves: 0 }] }] }));
      const d = machining.pieces.find((p) => p.piece.role === "door")!;
      const h = profile.machining.hinges;
      const cups = d.operations.filter((o): o is Bore => o.kind === "bore" && o.purpose === "hinge_cup");
      expect(cups.length).toBe(2);
      for (const cup of cups) {
        const at = cabBore(d, cup).at;
        const fromLeft = at[0] - d.piece.x;
        expect(fromLeft).toBeCloseTo(door === "left" ? h.cupEdgeDistance : d.piece.dx - h.cupEdgeDistance, 6);
        expect(cup.side).toBe("top");
        expect(at[1]).toBeCloseTo(0, 6); // inner face of the door
        expect(cup.diameter).toBe(35);
      }
      // Cups at the end distance from the door's ends.
      expect(cups.map((c) => cabBore(d, c).at[2] - d.piece.z).sort((a, b) => a - b)).toEqual([h.endDistance, d.piece.dz - h.endDistance]);
      // Plate holes on the hinge side only, at the cups' heights ± half the spacing.
      const side = machining.pieces.find((p) => p.piece.source === `c1/side${door === "left" ? "L" : "R"}`)!;
      const other = machining.pieces.find((p) => p.piece.source === `c1/side${door === "left" ? "R" : "L"}`)!;
      const plates = (pm: PieceMachining) => pm.operations.filter((o): o is Bore => o.kind === "bore" && o.purpose === "hinge_plate").map((b) => cabBore(pm, b).at);
      expect(plates(other)).toEqual([]);
      const zs = plates(side).map((p) => p[2]).sort((a, b) => a - b);
      const cz = cups.map((c) => cabBore(d, c).at[2]).sort((a, b) => a - b);
      expect(zs).toEqual(cz.flatMap((z) => [z - 16, z + 16]).sort((a, b) => a - b).map((z) => expect.closeTo(z, 6)));
      for (const p of plates(side)) expect(p[1]).toBeCloseTo(h.plateFrontDistance, 6);
    }
  });

  it("puts the shelf pins under each adjustable shelf, front and rear rows on both sides", () => {
    const { machining, profile } = run(one({ width: 800, height: 1500, depth: 500, columns: [{ sections: [{ kind: "open", shelves: 2 }] }] }));
    const shelves = machining.layout.parts.filter((p) => p.role === "adjustable_shelf");
    const pins = machining.pieces.flatMap((pm) => pm.operations.filter((o): o is Bore => o.kind === "bore" && o.purpose === "shelf_pin").map((b) => ({ pm, ...cabBore(pm, b) })));
    expect(pins.length).toBe(8);
    for (const s of shelves) {
      const under = pins.filter((p) => Math.abs(p.at[2] + profile.machining.shelfPins.diameter / 2 - s.z) < TOL);
      expect(under.length).toBe(4);
      // Under the shelf's depth, at the board faces the shelf sits between.
      for (const p of under) {
        expect(p.at[1]).toBeGreaterThanOrEqual(s.y);
        expect(p.at[1]).toBeLessThanOrEqual(s.y + s.dy);
      }
      expect(new Set(under.map((p) => p.at[0]))).toEqual(new Set([19, 781]));
    }
  });

  it("drills full system-32 rows when the profile asks for rows", () => {
    const profile = profileWith((p) => { p.machining = { shelfPins: { layout: "rows", rowMargin: 64 } }; });
    const r = run(one({ width: 800, height: 1000, depth: 500, columns: [{ sections: [{ kind: "open", shelves: 2 }] }] }), profile);
    check(r);
    const left = r.machining.pieces.find((p) => p.piece.source === "c1/sideL")!;
    const zs = [...new Set(left.operations.filter((o): o is Bore => o.kind === "bore" && o.purpose === "shelf_pin").map((b) => cabBore(left, b).at[2]))].sort((a, b) => a - b);
    expect(zs.length).toBeGreaterThan(10);
    zs.slice(1).forEach((z, i) => expect(z - zs[i]!).toBeCloseTo(32, 6));
  });

  it("grooves the sides, top and bottom for an inset back, at the back's place", () => {
    const { machining, profile } = run(one({ width: 800, height: 1000, depth: 500, columns: [{ sections: [{ kind: "open", shelves: 0 }] }] }));
    const back = machining.layout.parts.find((p) => p.role === "back")!;
    for (const s of ["sideL", "sideR", "top", "bottom"]) {
      const pm = machining.pieces.find((p) => p.piece.source === `c1/${s}`)!;
      const g = pm.operations.find((o) => o.kind === "groove")!;
      expect(g.kind === "groove" && g.side).toBe("top");
      if (g.kind !== "groove") continue;
      expect(g.width).toBe(3 + profile.machining.grooveClearance);
      expect(g.depth).toBe(profile.construction.back.grooveDepth);
      // The groove's centre line is the back's mid-plane.
      const mid = toCabinet(pm.frame, [g.x1, g.y1, 0])[1];
      expect(mid).toBeCloseTo(back.y + back.dy / 2, 6);
    }
  });

  it("drills the slide holes at the drawer box height and omits them for slides without mounting data", () => {
    const design = one({ width: 600, height: 800, depth: 560, columns: [{ sections: [{ kind: "drawers", drawers: 2 }] }] });
    const a = run(design);
    check(a);
    const side = a.machining.pieces.find((p) => p.piece.source === "c1/sideL")!;
    const slides = side.operations.filter((o): o is Bore => o.kind === "bore" && o.purpose === "slide").map((b) => cabBore(side, b).at);
    expect(slides.length).toBe(6);
    const boxes = a.machining.layout.parts.filter((p) => p.role === "drawer_side");
    for (const z of new Set(slides.map((s) => s[2]))) expect(boxes.some((b) => Math.abs(b.z + 9 - z) < TOL)).toBe(true);
    const b = run(design, profileWith((p) => { for (const h of p.hardware) delete h.mountHoles; }));
    check(b);
    expect(b.machining.pieces.flatMap((p) => p.operations).some((o) => o.kind === "bore" && o.purpose === "slide")).toBe(false);
  });

  it("gives stacked drawers of one size a single program despite float noise in their positions", () => {
    const { machining } = run(one({ width: 1000, height: 800, depth: 500, columns: [{ sections: [{ kind: "drawers", drawers: 3 }] }] }));
    for (const role of ["drawer_side", "drawer_box_end"] as const) {
      expect(machining.programs.filter((p) => p.role === role).map((p) => p.variant)).toEqual([""]);
    }
  });

  it("drills both faces of an upright between two columns", () => {
    const { machining } = run(one({ width: 1200, height: 1000, depth: 500, columns: [{ sections: [{ kind: "open", shelves: 1 }] }, { sections: [{ kind: "open", shelves: 1 }] }] }));
    const up = machining.pieces.find((p) => p.piece.role === "upright")!;
    const sides = new Set(up.operations.filter((o) => o.kind === "bore" && o.purpose === "shelf_pin").map((o) => o.side));
    expect(sides).toEqual(new Set(["top", "bottom"]));
  });

  it("follows every rule on the version 2 templates and a design with every element", () => {
    for (const t of TEMPLATE_IDS) check(run(templateDesign(t)));
    check(run(everything));
  });

  it("follows every rule on any design", () => {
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
      profileWith((p) => { p.machining = { shelfPins: { layout: "rows" }, connectors: { dowels: 2 }, hinges: { plateHoles: 1 } }; p.construction.connectorsPerJoint = 3; }),
      profileWith((p) => { p.machining = { connectors: { dowels: 0 } }; p.construction.connectorsPerJoint = 1; delete p.construction.handleId; }),
    );
    fc.assert(fc.property(fc.array(cabinet, { minLength: 1, maxLength: 2 }), profiles, (cabs, profile) => {
      const design: AnyDesignInput = { schemaVersion: 1, cabinets: cabs.map((c, i) => ({ id: `c${i + 1}`, ...c })) };
      const r = run(design, profile);
      fc.pre(r.result.manufacturable);
      check(r);
    }), runs(80));
  }, PROPERTY_TIMEOUT);
});
