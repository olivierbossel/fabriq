import { cabinetOverlaps, createBuild, keepApart, parseDesign, parseProfile, sampleSwissWorkshop, setUnitPieceDepth, wallUnitsFollow, type Design } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { unitRuns } from "../elevation-geometry";
import { snapEdge } from "./guides";
import { carriedBy, dragGrip, gripsOf, wholeRects, type Grip } from "./whole-grips";

const profile = parseProfile(sampleSwissWorkshop);
const col = (id: string, width?: number) => ({ id, ...(width ? { width } : {}), root: { id: `${id}-s` } });
const cab = (id: string, width = 600, height = 870, more: object = {}) => ({ id, width, height, depth: 560, columns: [col("col0")], ...more });
const wall = (id: string, x: number, width = 600) => cab(id, width, 700, { depth: 350, placement: { x, y: 0, z: 1400 } });
// Two floor cabinets on one plinth front with a filler on the right and a worktop over them; two wall units, a fascia on the first.
const kitchen = (more: object = {}): Design => parseDesign({
  schemaVersion: 2,
  cabinets: [cab("b1"), cab("b2", 800), wall("w1", 0), wall("w2", 700, 500)],
  trims: [
    { id: "f1", kind: "fascia", from: "w1", height: 100 },
    { id: "fl", kind: "filler", cabinet: "b2", side: "right", width: 50 },
    { id: "wt", kind: "worktop", cabinets: ["b1", "b2"], thickness: 40, overhang: { left: 10 } },
  ],
  ...more,
});
const build = (d: Design) => createBuild(d, profile, { nesting: false }).cabinets;
const rect = (d: Design, id: string) => wholeRects(d, build(d)).find((r) => r.id === id)!;
const grip = (d: Design, sel: { cabinet: string } | { trim: string }, side: Grip["side"]) => gripsOf(d, build(d), profile, sel).find((g) => g.side === side)!;
/** The design with the grip's edge moved by `by` mm. */
const drag = (d: Design, g: Grip, by: number, policy: "proportional" | "last" = "proportional") => dragGrip(d, build(d), profile, g, g.edge.at + by, policy);
const resolved = (d: Design, id: string) => build(d).find((c) => c.id === id)!;

describe("grips of the whole unit", () => {
  it("give a plinth front and a fascia before the carcass the height asked for, while the drawing shows them as cut", () => {
    const door = { root: { id: "s", front: { kind: "hinged_left" } } };
    const plain = kitchen({ cabinets: [cab("b1", 600, 870, { base: { kind: "plinth", height: 100 }, columns: [{ id: "col0", ...door }] })], trims: [{ id: "f1", kind: "fascia", from: "b1", height: 120 }] });
    const d = ["f1", "plinth-b1"].reduce((x, id) => setUnitPieceDepth(x, build(x), profile, id, "fronts"), plain);
    const gap = profile.construction.doorGap;
    const cut = unitRuns(build(d)[0]!);
    expect(cut.find((r) => r.source === "@unit/plinth-b1")).toMatchObject({ z: 0, h: 100 - gap });
    expect(cut.find((r) => r.source === "@unit/f1")).toMatchObject({ z: 870 + gap, h: 120 - gap });
    const higher = drag(d, grip(d, { trim: "plinth-b1" }, "top"), 10).design;
    expect(higher.cabinets[0]!.base).toMatchObject({ height: 110, align: "fronts" });
    expect(drag(d, grip(d, { trim: "f1" }, "top"), 10).design.trims![0]).toMatchObject({ height: 130, depth: "fronts" });
  });

  it("offers the right side and the top of a floor cabinet, all four sides of a wall unit", () => {
    const d = kitchen();
    expect(gripsOf(d, build(d), profile, { cabinet: "b1" }).map((g) => g.id)).toEqual(["b1:right", "b1:top"]);
    expect(gripsOf(d, build(d), profile, { cabinet: "w1" }).map((g) => g.id)).toEqual(["w1:left", "w1:right", "w1:top", "w1:bottom"]);
  });

  it("widens a floor cabinet from its right side: the cabinets after it move along, the wall unit over it stays", () => {
    const d = kitchen();
    const next = drag(d, grip(d, { cabinet: "b1" }, "right"), 100).design;
    expect(rect(next, "b1").w).toBe(700);
    expect(rect(next, "b2").x).toBe(700);
    expect(rect(next, "w1")).toMatchObject({ x: 0, w: 600 });
  });

  it("shares a new width among the columns by the rule chosen", () => {
    const d = kitchen({ cabinets: [cab("b1", 1000, 870, { columns: [col("a"), col("b")] }), cab("b2", 800)] , trims: [] });
    const g = grip(d, { cabinet: "b1" }, "right");
    const widths = (x: Design) => resolved(x, "b1").columns.map((c) => c.width);
    const [a, b] = widths(d);
    expect(widths(drag(d, g, 100, "last").design)).toEqual([a, b! + 100]);
    expect(widths(drag(d, g, 100, "proportional").design)).toEqual([a! + 50, b! + 50]);
  });

  it("keeps a wall unit's right side when its left side is dragged, and its top when its bottom is", () => {
    const d = kitchen();
    const wider = drag(d, grip(d, { cabinet: "w2" }, "left"), -100).design;
    expect(rect(wider, "w2")).toMatchObject({ x: 600, w: 600 });
    const taller = drag(d, grip(d, { cabinet: "w2" }, "bottom"), -200).design;
    // From the floor: its bottom 200 lower, its top where it was.
    expect(rect(taller, "w2")).toMatchObject({ z: 1200, h: 900 });
    expect(rect(taller, "w2").z + rect(taller, "w2").h).toBe(rect(d, "w2").z + rect(d, "w2").h);
  });

  it("raises a cabinet's top, its height from the floor", () => {
    const d = kitchen();
    const next = drag(d, grip(d, { cabinet: "b2" }, "top"), 30).design;
    expect(next.cabinets.find((c) => c.id === "b2")!.height).toBe(900);
    expect(rect(next, "b2")).toMatchObject({ z: 0, h: 900 });
  });

  it("sets the plinth's height under every cabinet of its front, their heights from the floor kept", () => {
    const d = kitchen();
    const next = drag(d, grip(d, { trim: "plinth-b1" }, "top"), 20).design;
    expect(["b1", "b2"].map((id) => resolved(next, id).baseHeight)).toEqual([100, 100]);
    expect(["b1", "b2"].map((id) => rect(next, id).h)).toEqual([870, 870]);
  });

  it("takes a plinth front's end from one cabinet side to another, and the piece to select", () => {
    const d = kitchen();
    const end = grip(d, { trim: "plinth-b1" }, "right");
    // Its stops: the right sides of b1 and of b2 (with b2's filler).
    expect(end.edge.stops).toEqual([600, 1450]);
    const r = dragGrip(d, build(d), profile, end, 700, "proportional");
    expect(resolved(r.design, "b1").plinthFront).toMatchObject({ length: 600 });
    expect(resolved(r.design, "b2").plinthId).toBeUndefined();
    const start = grip(d, { trim: "plinth-b1" }, "left");
    const s = dragGrip(d, build(d), profile, start, 590, "proportional");
    expect(s.select).toBe("plinth-b2");
    expect(resolved(s.design, "b2").plinthFront).toMatchObject({ id: "plinth-b2" });
  });

  it("sets a fascia's height, a filler's width, a worktop's overhangs and thickness", () => {
    const d = kitchen();
    const trim = (x: Design, id: string) => x.trims!.find((t) => t.id === id)!;
    expect(trim(drag(d, grip(d, { trim: "f1" }, "top"), 50).design, "f1")).toMatchObject({ height: 150 });
    expect(trim(drag(d, grip(d, { trim: "fl" }, "right"), 25).design, "fl")).toMatchObject({ width: 75 });
    expect(trim(drag(d, grip(d, { trim: "wt" }, "left"), -20).design, "wt")).toMatchObject({ overhang: { left: 30 } });
    expect(trim(drag(d, grip(d, { trim: "wt" }, "right"), 15).design, "wt")).toMatchObject({ overhang: { left: 10, right: 15 } });
    expect(trim(drag(d, grip(d, { trim: "wt" }, "left"), 10).design, "wt")).not.toHaveProperty("overhang");
    expect(trim(drag(d, grip(d, { trim: "wt" }, "top"), -2).design, "wt")).toMatchObject({ thickness: 38 });
  });

  it("does not snap a floor cabinet's right side to what it pushes along or stretches, measured by trying the drag", () => {
    const d = kitchen();
    const g = grip(d, { cabinet: "b1" }, "right");
    // The wall unit over b1 and its fascia stay put.
    const c = carriedBy(d, build(d), profile, g, "proportional");
    expect(c.carried).toEqual(new Set(["b2", "w2", "plinth-b1", "wt", "fl"]));
    // Those only moved keep their size, and are still compared by size.
    expect(c.resized).toEqual(new Set(["plinth-b1", "wt"]));
  });

  it("lines a base unit's filler up with the wider filler of the wall unit over it, which stays put", () => {
    const d = parseDesign({
      schemaVersion: 2,
      cabinets: [cab("b1"), wall("w1", 0)],
      trims: [{ id: "fb", kind: "filler", cabinet: "b1", side: "right", width: 50 }, { id: "fw", kind: "filler", cabinet: "w1", side: "right", width: 60 }],
    });
    const g = grip(d, { trim: "fb" }, "right");
    const carried = carriedBy(d, build(d), profile, g, "proportional");
    expect(carried.carried.has("fw")).toBe(false);
    const s = snapEdge(wholeRects(d, build(d)), { ...g.edge, ...carried }, g.edge.at + 7, 8);
    expect(s).toMatchObject({ at: 660, size: 60 });
    expect(s.guides).toContainEqual(expect.objectContaining({ kind: "align", ids: expect.arrayContaining(["fw"]) }));
    expect(s.guides).toContainEqual({ kind: "same", axis: "x", size: 60, ids: ["fw"] });
    expect(dragGrip(d, build(d), profile, g, s.at, "proportional").design.trims!.find((t) => t.id === "fb")).toMatchObject({ width: 60 });
  });

  it("lines a base unit's side up with the side of a wider wall unit over it", () => {
    const d = parseDesign({ schemaVersion: 2, cabinets: [cab("b1"), wall("w1", 0, 700)] });
    const g = grip(d, { cabinet: "b1" }, "right");
    const carried = carriedBy(d, build(d), profile, g, "proportional");
    expect(carried.carried.has("w1")).toBe(false);
    const s = snapEdge(wholeRects(d, build(d)), { ...g.edge, ...carried }, 695, 8);
    expect(s.at).toBe(700);
    expect(s.guides).toContainEqual(expect.objectContaining({ kind: "align", ids: ["w1"] }));
  });

  it("leaves no two cabinets in the same place once the edit is kept, whatever is dragged", () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const targets = [{ cabinet: "b1" }, { cabinet: "b2" }, { cabinet: "w1" }, { cabinet: "w2" }, { trim: "fl" }, { trim: "wt" }, { trim: "f1" }];
    for (let k = 0; k < 60; k++) {
      const d = kitchen();
      const all = targets.flatMap((t) => gripsOf(d, build(d), profile, t));
      const g = all[Math.floor(rand() * all.length)]!;
      const next = drag(d, g, Math.round((rand() - 0.5) * 800)).design;
      const kept = keepApart(d, wallUnitsFollow(d, next), profile).design;
      expect(cabinetOverlaps(kept, profile), `${g.id}`).toEqual([]);
    }
  });

  it("gives a base unit the width of the one after it, which moves along but keeps its size", () => {
    const d = kitchen();
    const g = grip(d, { cabinet: "b1" }, "right");
    const s = snapEdge(wholeRects(d, build(d)), { ...g.edge, ...carriedBy(d, build(d), profile, g, "proportional") }, 796, 8);
    expect(s).toMatchObject({ at: 800, size: 800 });
    expect(s.guides).toEqual([{ kind: "same", axis: "x", size: 800, ids: ["b2"] }]);
  });
});
