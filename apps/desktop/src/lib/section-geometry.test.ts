import { createBuild, parseDesign, parseProfile, sampleSwissWorkshop, type Design } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../sample-project";
import { sceneFittings } from "./editor/scene-fittings";
import { depthsDiffer, extent, firstFloorCabinet, sideSection, topPlan, type SectionGeometry } from "./section-geometry";

const profile = parseProfile(sampleSwissWorkshop);
const build = (d: unknown) => createBuild(d as Design, profile, { nesting: false });
const cab = (id: string, more: object = {}) => ({ id, width: 600, height: 870, depth: 560, columns: [{ id: "col0", root: { id: "sec0", elements: [{ id: "s", type: "shelf" }] } }], ...more });
const design = (cabinets: object[], more: object = {}) => parseDesign({ schemaVersion: 2, cabinets, ...more });
const cuts = (g: SectionGeometry | null, role: string) => g!.shapes.filter((s) => s.kind === "cut" && s.role === role).map((s) => extent(s.points));
const wall = cab("w", { depth: 320, height: 720, placement: { x: 0, y: 0, z: 1500 } });

describe("the section", () => {
  it("cuts the boards of the sample across, and sees a side behind them", () => {
    const b = build(sampleDesign);
    const own = b.layout.cabinets[0]!;
    const g = sideSection(b, own.cabinetId)!;
    expect(cuts(g, "top")).toHaveLength(1);
    expect(cuts(g, "bottom")).toHaveLength(1);
    expect(cuts(g, "back").length).toBeGreaterThan(0);
    expect(g.shapes.some((s) => s.kind === "beyond" && s.role === "side")).toBe(true);
    // Never along an upright, nor in the gap between two doors.
    expect(cuts(g, "side")).toHaveLength(0);
    expect(cuts(g, "upright")).toHaveLength(0);
    expect(cuts(g, "door")).toHaveLength(1);
    // The front is on the left, its doors before the carcass.
    expect(cuts(g, "door")[0]!.u0).toBeLessThan(0);
    expect(g.dims.find((d) => d.what === "cabinet")).toMatchObject({ from: 0, to: own.depth });
    expect(g.bounds.v0).toBe(0);
  });

  it("goes through the niche asked for, beside a divider in the middle", () => {
    const split = { id: "sec0", split: { along: "width", children: [{ id: "a" }, { id: "b" }] } };
    const b = build(design([cab("a", { columns: [{ id: "col0", root: split }] })]));
    expect(sideSection(b, "a", { place: { columnId: "col0", nodeId: "b" } })!.at).toBeGreaterThan(300);
    expect(sideSection(b, "a", { place: { columnId: "col0", nodeId: "a" } })!.at).toBeLessThan(300);
    expect(cuts(sideSection(b, "a"), "divider")).toHaveLength(0);
  });

  it("shows the wall unit over a base unit, unless the cabinet is alone", () => {
    const b = build(design([cab("a"), cab("b"), wall]));
    const g = sideSection(b, "a")!;
    expect(g.cabinets.map((c) => c.id)).toEqual(["a", "w"]);
    expect(g.bounds.v1).toBe(2220);
    expect(g.dims.filter((d) => d.what === "cabinet").map((d) => d.to - d.from)).toEqual([560, 320]);
    expect(sideSection(b, "b")!.cabinets.map((c) => c.id)).toEqual(["b"]);
    expect(sideSection(b, "a", { alone: true })!.cabinets.map((c) => c.id)).toEqual(["a"]);
  });

  it("measures the worktop's overhang and the plinth's setback, also under the next cabinet", () => {
    const base = { kind: "plinth", height: 100, setback: 50 };
    const b = build(design([cab("a", { base }), cab("b", { base })], { trims: [{ id: "t", kind: "worktop", cabinets: ["a", "b"], overhang: { front: 30, back: 0, left: 0, right: 0 } }] }));
    for (const id of ["a", "b"]) {
      const g = sideSection(b, id)!;
      const [top] = cuts(g, "worktop");
      expect(top!.v0).toBe(870);
      expect(g.dims.find((d) => d.what === "overhang")).toMatchObject({ from: top!.u0, to: 0 });
      expect(g.dims.find((d) => d.what === "setback")).toMatchObject({ from: 0, to: 50 });
    }
  });

  it("has the clothes rail and the feet", () => {
    const b = build(design([cab("a", { height: 2000, base: { kind: "feet", height: 100 }, columns: [{ id: "col0", root: { id: "sec0", elements: [{ id: "r", type: "rail", kind: "fixed" }] } }] })]));
    const g = sideSection(b, "a", { fittings: sceneFittings(b, profile) })!;
    expect(g.shapes.filter((s) => s.role === "rail")).toHaveLength(1);
    expect(g.shapes.filter((s) => s.role === "foot")).toHaveLength(2);
  });

  it("cuts a hole in the back open", () => {
    const hole = { id: "h", type: "cutout", panel: "back", shape: "rect", width: 100, height: 100, u: 281, v: 400 };
    const plain = cuts(sideSection(build(design([cab("a")])), "a"), "back").length;
    const d = design([cab("a", { columns: [{ id: "col0", root: { id: "sec0", elements: [hole] } }] })]);
    expect(cuts(sideSection(build(d), "a"), "back")).toHaveLength(plain + 1);
  });

  it("keeps the round outline of a corner seen from the side", () => {
    const b = build(design([cab("a", { sideCorners: { topFront: { radius: 80, method: "block" } } })]));
    expect(sideSection(b, "a")!.shapes.some((s) => s.role === "corner_block" && s.kind === "cut" && s.points.length > 6)).toBe(true);
  });

  it("follows a sloped top", () => {
    const b = build(design([cab("a", { height: 2000, top: { kind: "board", slope: { low: "left", height: 1500 } } })]));
    const [top] = cuts(sideSection(b, "a"), "top");
    expect(top!.v1).toBeGreaterThan(1500);
    expect(top!.v1).toBeLessThan(2000);
  });

  it("cuts a turned cabinet along its own depth", () => {
    const b = build(design([cab("a"), cab("t", { placement: { x: 3000, y: 0, rotation: 90 } })]));
    const straight = sideSection(b, "a")!;
    const g = sideSection(b, "t")!;
    expect(g.cabinets).toMatchObject([{ id: "t", turned: true, w: 560 }]);
    const size = (e: { u0: number; u1: number; v0: number; v1: number }) => [e.u1 - e.u0, e.v1 - e.v0].map(Math.round);
    expect(cuts(g, "bottom").map(size)).toEqual(cuts(straight, "bottom").map(size));
  });

  it("is null for a cabinet that is not there", () => expect(sideSection(build(design([cab("a")])), "x")).toBeNull());
});

describe("the view from above", () => {
  it("draws the floor units, and the wall unit over them as an outline", () => {
    const g = topPlan(build(design([cab("a"), cab("b", { depth: 400 }), wall])));
    expect(g.cabinets.map((c) => [c.id, c.over])).toEqual([["a", false], ["b", false], ["w", true]]);
    expect(g.shapes.filter((s) => s.kind === "hidden").map((s) => s.source)).toEqual(["w"]);
    expect(g.shapes.some((s) => s.cabinetId === "w" && s.kind !== "hidden")).toBe(false);
    expect(g.dims.filter((d) => d.what === "cabinet").map((d) => [d.from, d.to])).toEqual([[0, 600], [600, 1200]]);
    expect(depthsDiffer(g)).toBe(true);
  });

  it("outlines the cabinets under a worktop", () => {
    const g = topPlan(build(design([cab("a"), cab("b")], { trims: [{ id: "t", kind: "worktop", cabinets: ["a", "b"] }] })));
    expect(g.shapes.filter((s) => s.kind === "hidden").map((s) => s.source)).toEqual(["a", "b"]);
    // The worktop is over everything else.
    expect(g.shapes.filter((s) => s.kind === "beyond").pop()!.role).toBe("worktop");
  });

  it("puts a cabinet set back, and a turned one, where they stand", () => {
    const g = topPlan(build(design([cab("a"), cab("b", { depth: 300, depthPosition: "back" }), cab("t", { placement: { x: 3000, y: 0, rotation: 90 } })])));
    expect(g.cabinets.find((c) => c.id === "b")).toMatchObject({ u: 600, v: 260, w: 600, h: 300 });
    const t = g.cabinets.find((c) => c.id === "t")!;
    const parts = g.shapes.filter((s) => s.cabinetId === "t" && s.role === "side").map((s) => extent(s.points));
    expect([t.u, t.v, t.u + t.w, t.v + t.h]).toEqual([Math.min(...parts.map((p) => p.u0)), Math.min(...parts.map((p) => p.v0)), Math.max(...parts.map((p) => p.u1)), Math.max(...parts.map((p) => p.v1))]);
  });

  it("gives a cabinet by itself its share of the pieces of the unit, whichever cabinet they start at", () => {
    const base = { kind: "plinth", height: 100, setback: 50 };
    const b = build(design([cab("a", { base }), cab("b", { base }), wall], { trims: [{ id: "t", kind: "worktop", cabinets: ["a", "b"], overhang: { front: 30, back: 0, left: 20, right: 0 } }] }));
    const x = b.layout.cabinets.find((c) => c.cabinetId === "b")!.x;
    for (const [id, from, to] of [["a", -20, x], ["b", x, x + 600]] as const) {
      const g = topPlan(b, { cabinetId: id });
      expect(g.cabinets.map((c) => c.id)).toEqual([id]);
      for (const role of ["worktop", "plinth"]) expect(g.shapes.filter((s) => s.role === role), role).toHaveLength(1);
      expect(g.bounds).toMatchObject({ u0: from, u1: to });
    }
    // The wall unit over them has none of theirs.
    expect(topPlan(b, { cabinetId: "w" }).shapes.some((s) => s.role === "worktop")).toBe(false);
    expect(cuts(sideSection(b, "w", { alone: true }), "worktop")).toHaveLength(0);
    expect(cuts(sideSection(b, "b", { alone: true }), "worktop")).toHaveLength(1);
  });

  it("names the first floor cabinet for a section of the whole", () => {
    expect(firstFloorCabinet(build(design([wall, cab("a"), cab("b")])))).toBe("a");
    expect(firstFloorCabinet(build(design([wall])))).toBe("w");
  });

  it("keeps the round outline of a corner, and one cabinet alone", () => {
    const g = topPlan(build(design([cab("a", { planCorners: { frontLeft: { radius: 80, method: "block" } } }), cab("b")])), { cabinetId: "a" });
    expect(g.cabinets.map((c) => c.id)).toEqual(["a"]);
    expect(g.shapes.some((s) => s.points.length > 6)).toBe(true);
  });
});
