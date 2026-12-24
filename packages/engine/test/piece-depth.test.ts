import { describe, expect, it } from "vitest";
import type { Design } from "../src/design.ts";
import {
  createBuild, joinPlinth, joinTrim, mergeFascias, mirrorCabinet, parseDesign, parseProfile, plinthRows, removePlinth, sampleSwissWorkshop, setCabinetSize, setUnitPieceDepth, splitPlinth, splitTrim, unitPieceDepth, unitSource, type PieceDepth,
} from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const build = (d: Design, p = profile) => createBuild(d, p, { nesting: false });
const cab = (id: string, front: object | null = { kind: "hinged_left" }, extra: object = {}) => ({
  id, width: 600, height: 870, depth: 560, base: { kind: "plinth", height: 100, setback: 40 }, columns: [{ id: "col0", root: { id: "sec0", ...(front ? { front } : {}) } }], ...extra,
});
const unit = (front?: object | null, extra?: object): Design => parseDesign({
  schemaVersion: 2, cabinets: [cab("a", front, extra), cab("b", front)],
  trims: [{ id: "top", kind: "fascia", from: "a", to: "b", height: 120 }, { id: "side", kind: "filler", cabinet: "b", side: "right", width: 50 }],
});
const PIECES = ["top", "side", "plinth-a"] as const;
const placed = (d: Design, id: string, p = profile) => build(d, p).layout.parts.find((x) => x.source === unitSource(id))!;
const line = (d: Design, id: string) => build(d).parts.find((x) => x.sources.includes(unitSource(id)))!;
const put = (d: Design, id: string, depth: PieceDepth, p = profile) => setUnitPieceDepth(d, build(d, p).cabinets, p, id, depth);
const state = (d: Design, id: string, p = profile) => unitPieceDepth(d, build(d, p).cabinets, p, id)!;
const T = profile.boards.find((b) => b.id === build(unit()).cabinets[0]!.frontBoardId)!.thickness;
const gap = profile.construction.doorGap;

describe("the place of a fascia, a filler and a plinth front in depth", () => {
  it("is what it always was without a choice", () => {
    const d = unit();
    expect(PIECES.map((id) => placed(d, id).y)).toEqual([0, -T, 40]);
    expect(PIECES.map((id) => state(d, id).choice)).toEqual(["carcass", "fronts", "set"]);
    expect(line(d, "top").width).toBe(120);
    expect(line(d, "plinth-a").width).toBe(100);
    expect(build(d).cabinets.every((c) => c.pieceDepths === undefined)).toBe(true);
  });

  it.each(PIECES)("%s: with the fronts, with the carcass, set back; kept in the file", (id) => {
    for (const [depth, y, choice] of [["fronts", -T, "fronts"], [0, 0, "carcass"], [75, 75, "set"], [-8, -8, "set"]] as const) {
      const d = put(unit(), id, depth);
      expect(placed(d, id).y).toBeCloseTo(y);
      expect(state(d, id)).toMatchObject({ at: y, choice });
      expect(parseDesign(JSON.parse(JSON.stringify(d)))).toEqual(d);
      // Only the piece moves.
      const others = (x: Design) => build(x).layout.parts.filter((p) => p.source !== unitSource(id)).map((p) => [p.source, p.x, p.y, p.z, p.dx, p.dy, p.dz]);
      expect(others(d)).toEqual(others(unit()));
    }
  });

  it("stops at the fronts and at its furthest back", () => {
    expect(state(put(unit(), "plinth-a", 900), "plinth-a").at).toBe(200);
    expect(state(put(unit(), "top", 900), "top").at).toBe(560 - T);
    expect(state(put(unit(), "top", -90), "top").at).toBe(-T);
    const d = put(unit(), "top", 30);
    expect(put(d, "top", 30)).toBe(d);
  });

  it("before the carcass, a plinth and a fascia are cut lower by the gap between doors, on the doors' side", () => {
    const d = put(put(unit(), "plinth-a", "fronts"), "top", "fronts");
    expect(line(d, "plinth-a").width).toBe(100 - gap);
    expect(placed(d, "plinth-a")).toMatchObject({ z: 0, dz: 100 - gap });
    expect(line(d, "top").width).toBe(120 - gap);
    expect(placed(d, "top")).toMatchObject({ z: 870 + gap, dz: 120 - gap });
    expect(line(put(unit(), "plinth-a", 0), "plinth-a").width).toBe(100);
    // Nothing to clear without fronts.
    expect(line(put(unit(null), "plinth-a", "fronts"), "plinth-a").width).toBe(100);
    // A filler keeps its size.
    expect(line(put(unit(), "side", "fronts"), "side")).toMatchObject({ width: 50, length: line(unit(), "side").length });
  });

  it("follows the thickness of the fronts", () => {
    const front = profile.boards.find((b) => b.thickness === T)!;
    const thick = parseProfile({ ...profile, boards: profile.boards.map((b) => (b.thickness === T ? { ...b, thickness: T + 3 } : b)) });
    expect(front).toBeDefined();
    for (const id of PIECES) expect(placed(put(unit(), id, "fronts"), id, thick).y).toBe(-T - 3);
  });

  it("inset fronts are level with the carcass", () => {
    const d = put(unit({ kind: "hinged_left", position: "inset" }), "plinth-a", "fronts");
    expect(placed(d, "plinth-a").y).toBe(0);
    expect(line(d, "plinth-a").width).toBe(100);
  });

  it("the feet stay behind the plinth front", () => {
    const feetY = (d: Design) => Math.min(...build(d).cabinets[1]!.plinthFeet!.at.map((f) => f.y));
    const t = placed(unit(), "plinth-a").dy;
    expect(feetY(unit())).toBe(40 + t + 50);
    expect(feetY(put(unit(), "plinth-a", "fronts"))).toBe(-T + t + 50);
  });

  it("moves along the depth of a turned cabinet", () => {
    const one = parseDesign({ schemaVersion: 2, cabinets: [cab("a", undefined, { placement: { x: 1000, y: 0, rotation: 90 } })], trims: [{ id: "top", kind: "fascia", from: "a", height: 120 }] });
    const x = placed(one, "top").x;
    const d = put(one, "top", 50);
    expect(placed(d, "top").x).toBe(x - 50);
    expect(placed(d, "top").y).toBe(placed(one, "top").y);
  });

  it("is kept by a cut, a join, a merge, a mirror and a change of depth", () => {
    let d = put(put(put(unit(), "top", 30), "side", 20), "plinth-a", "fronts");
    const cut = splitTrim(d, "top", "a");
    expect(cut.trims!.filter((t) => t.kind === "fascia").map((t) => t.kind === "fascia" && t.depth)).toEqual([30, 30]);
    expect(placed(joinTrim(cut, "top"), "top").y).toBe(30);
    expect(mergeFascias(d).trims).toEqual(d.trims);
    const p = splitPlinth(d, build(d).cabinets, "plinth-a", "a").design;
    expect([placed(p, "plinth-a").y, placed(p, "plinth-b").y]).toEqual([-T, -T]);
    expect(placed(joinPlinth(p, build(p).cabinets, "plinth-a").design, "plinth-a").y).toBe(-T);
    d = setCabinetSize(mirrorCabinet(d, "b", profile), "b", "depth", 400);
    expect(PIECES.map((id) => placed(d, id).y)).toEqual([30, 20, -T]);
  });

  it("one of two boards of a row put elsewhere stays a board of its own; without a plinth nothing is left of it", () => {
    const cut = splitPlinth(unit(), build(unit()).cabinets, "plinth-a", "a").design;
    const d = put(cut, "plinth-b", "fronts");
    expect(plinthRows(d, build(d).cabinets)).toEqual([["a"], ["b"]]);
    expect([placed(d, "plinth-a").y, placed(d, "plinth-b").y]).toEqual([40, -T]);
    expect(removePlinth(d, build(d).cabinets, "plinth-b", "floor").cabinets[1]!.base).toEqual({ kind: "none" });
  });

  it("a plinth front stays under the flat part of a bottom that curves up to the front; its choice comes back with the square corner", () => {
    const round = (d: Design) => ({ ...d, cabinets: d.cabinets.map((c) => ({ ...c, sideCorners: { bottomFront: { radius: 80 } } })) }) as Design;
    for (const depth of ["fronts", -8, 0] as const) {
      const d = put(unit(), "plinth-a", depth);
      expect(placed(round(d), "plinth-a").y).toBe(80);
      expect(state(round(d), "plinth-a")).toMatchObject({ at: 80, fronts: 80 });
      expect(placed(d, "plinth-a").y).toBeCloseTo(depth === "fronts" ? -T : depth);
    }
    expect(placed(put(round(unit()), "plinth-a", 120), "plinth-a").y).toBe(120);
  });
});
