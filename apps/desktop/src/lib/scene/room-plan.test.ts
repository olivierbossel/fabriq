import { RoomPlanSchema, type RoomPlan, type RoomPlanInput } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import {
  assignSpot, axes, backToWall, backWall, boxCorners, changePiece, completeRoom, completeWindow, insidePolygon, matchSpots, moveCorner, moveWall, newPlan, normalisePlan, outlineWalls, planProblems,
  removePiece, setWallLength, signedArea, splitWall, turnFacing, wallLine, type DraftRoom, type Pt,
} from "./room-plan";

const plan = (p: Partial<RoomPlanInput> = {}): RoomPlan => RoomPlanSchema.parse({
  walls: [{ id: "n", x: 0, y: 0 }, { id: "e", x: 4000, y: 0 }, { id: "s", x: 4000, y: 3000 }, { id: "w", x: 0, y: 3000 }],
  ...p,
});
const win = { id: "o1", kind: "window" as const, wall: "e", at: 800, width: 1200, sill: 900, height: 1300 };
const corners = (p: RoomPlan): Pt[] => p.walls.map((w) => [w.x, w.y]);
const draft = (points: Pt[], over: Partial<DraftRoom> = {}): DraftRoom => ({
  points, closed: false, cut: { start: false, end: false }, inner: [], openings: [], obstacles: [], spots: [], sourceSha: null,
  walls: Array.from({ length: over.closed ? points.length : points.length - 1 }, (_, i) => ({ id: `w${i + 1}`, thickness: 160, origin: "drawn" as const })),
  ...over,
});

describe("geometry of a plan", () => {
  it("has the room on the right of every wall, whichever way it was drawn", () => {
    const back = plan({ walls: [...plan().walls].reverse(), openings: [{ ...win, wall: "s", at: 100, width: 800, hinge: "start" }] });
    const was = wallLine(back, "s")!;
    const at: Pt = [was.a[0] + was.dir[0] * 100, was.a[1] + was.dir[1] * 100];
    const n = normalisePlan(back);
    expect(signedArea(corners(n))).toBeGreaterThan(0);
    for (const w of outlineWalls(n)) expect(insidePolygon([(w.a[0] + w.b[0]) / 2 + w.normal[0] * 10, (w.a[1] + w.b[1]) / 2 + w.normal[1] * 10], corners(n))).toBe(true);
    // The opening has not moved: its near side is now its far one, and the hinges with it.
    const o = n.openings[0]!;
    const l = wallLine(n, "s")!;
    expect([l.a[0] + l.dir[0] * (o.at + o.width), l.a[1] + l.dir[1] * (o.at + o.width)]).toEqual(at);
    expect(o.hinge).toBe("end");
    expect(normalisePlan(n)).toBe(n);
  });

  it("turns counter-clockwise on the page, 0 facing down it", () => {
    expect(turnFacing([0, 1])).toBe(0);
    expect(turnFacing([1, 0])).toBe(90);
    expect(axes(90).facing[0]).toBeCloseTo(1, 9);
    const c = boxCorners({ x: 0, y: 0, width: 200, depth: 100, rotation: 90 });
    expect(Math.max(...c.map((p) => p[0]))).toBeCloseTo(50, 6);
    expect(Math.max(...c.map((p) => p[1]))).toBeCloseTo(100, 6);
  });

  it("names what keeps it from being a room", () => {
    expect(planProblems(plan({ openings: [win] }))).toEqual([]);
    expect(planProblems(moveCorner(plan(), "e", -3000, 1500)).some((p) => p.kind === "crossing")).toBe(true);
    expect(planProblems(plan({ openings: [{ ...win, at: 2500 }] }))).toEqual([{ kind: "outside", item: "o1" }]);
    expect(planProblems(plan({ openings: [win, { ...win, id: "o2", at: 1500 }] }))).toEqual([{ kind: "overlap", item: "o2" }]);
    expect(planProblems(moveCorner(plan(), "e", 0, 10)).some((p) => p.kind === "short" && p.item === "n")).toBe(true);
  });
});

describe("edits", () => {
  it("moves a wall across itself, its neighbours stretching, the openings staying where they are", () => {
    const p = moveWall(plan({ openings: [win, { ...win, id: "o2", wall: "w", at: 500 }] }), "n", -500);
    expect(corners(p)).toEqual([[0, -500], [4000, -500], [4000, 3000], [0, 3000]]);
    expect(p.openings[0]!.at).toBe(1300);
    expect(p.openings[1]!.at).toBe(500);
    expect(p.walls.map((w) => w.origin)).toEqual(["edited", "drawn", "drawn", "drawn"]);
  });

  it("keeps the angle of a slanted neighbour", () => {
    const slant = plan({ walls: [{ id: "n", x: 0, y: 0 }, { id: "e", x: 4000, y: 0 }, { id: "s", x: 3000, y: 3000 }, { id: "w", x: 0, y: 3000 }] });
    expect(corners(moveWall(slant, "s", 600))).toEqual([[0, 0], [4000, 0], [3200, 2400], [0, 2400]]);
  });

  it("gives a wall its length by moving the next one", () => {
    const p = setWallLength(plan({ openings: [win] }), "n", 4500);
    expect(corners(p)).toEqual([[0, 0], [4500, 0], [4500, 3000], [0, 3000]]);
    expect(p.walls.map((w) => w.origin)).toEqual(["edited", "drawn", "drawn", "drawn"]);
    expect(wallLine(setWallLength(plan(), "w", 2000), "w")!.length).toBe(2000);
  });

  it("adds a corner, sharing out the openings, and takes a wall away with what is in it", () => {
    const s = splitWall(plan({ openings: [win] }), "e", 600)!;
    expect(s.plan.walls.map((w) => w.id)).toEqual(["n", "e", s.id, "s", "w"]);
    expect(s.plan.openings[0]).toMatchObject({ wall: s.id, at: 200 });
    const r = removePiece(s.plan, s.id);
    expect(corners(r)).toEqual(corners(plan()));
    expect(r.openings).toEqual([]);
    const three = removePiece(plan(), "n");
    expect(three.walls).toHaveLength(3);
    expect(removePiece(three, "e")).toBe(three);
  });

  it("marks what is changed by hand and settles what the reading said of it", () => {
    const p = plan({ openings: [win], notes: [{ item: "o1", kind: "guess" }, { item: null, kind: "conflict" }] });
    const c = changePiece(p, "o1", { width: 1400 });
    expect(c.openings[0]).toMatchObject({ width: 1400, origin: "edited" });
    expect(c.notes).toHaveLength(1);
  });

  it("puts a box against the wall behind it when it is near", () => {
    const b = { x: 2000, y: 340, width: 1800, depth: 600, rotation: 0 };
    expect(backToWall(plan(), b)).toMatchObject({ x: 2000, y: 300 });
    expect(backToWall(plan(), { ...b, y: 900 })).toMatchObject({ y: 900 });
    expect(backToWall(plan(), { ...b, rotation: 180, y: 2650 })).toMatchObject({ y: 2700 });
  });
});

describe("completing a room drawn in part", () => {
  const drawn = (p: RoomPlan) => p.walls.filter((w) => w.origin === "drawn").map((w) => Math.round(wallLine(p, w.id)!.length));
  const ok = (p: RoomPlan) => {
    expect(planProblems(p)).toEqual([]);
    expect(signedArea(corners(p))).toBeGreaterThan(0);
    expect(p.openings.filter((o) => o.kind === "window")).toHaveLength(1);
  };

  it("makes a room from one wall, on the side of the furniture, keeping the wall's length", () => {
    const spot = { id: "f", x: 1500, y: -300, width: 1800, depth: 600, rotation: 180, meuble: null, origin: "drawn" as const };
    const p = completeRoom(draft([[0, 0], [3000, 0]], { spots: [spot] }), "living");
    ok(p);
    expect(drawn(p)).toEqual([3000]);
    expect(insidePolygon([1500, -300], corners(p))).toBe(true);
    expect(p.walls).toHaveLength(4);
    expect(p.openings[0]!.origin).toBe("added");
  });

  it("continues a wall the sketch cuts, to the size of the room type", () => {
    const p = completeRoom(draft([[0, 0], [1000, 0]], { cut: { start: false, end: true } }), "living");
    ok(p);
    expect(drawn(p)).toEqual([1000]);
    const xs = corners(p).map((c) => c[0]);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([0, 5200]);
  });

  it("closes a corner, whichever way it was drawn", () => {
    for (const pts of [[[0, 3000], [0, 0], [4000, 0]], [[4000, 0], [0, 0], [0, 3000]]] as Pt[][]) {
      const p = completeRoom(draft(pts), "kitchen");
      ok(p);
      expect(drawn(p).sort()).toEqual([3000, 4000]);
      expect(p.walls).toHaveLength(4);
      expect(corners(p).some(([x, y]) => x === 4000 && y === 3000)).toBe(true);
    }
  });

  it("closes a room open on one side at its deepest wall", () => {
    const p = completeRoom(draft([[0, 2500], [0, 0], [3600, 0], [3600, 3200]]), "kitchen");
    ok(p);
    expect(drawn(p)).toEqual([2500, 3600, 3200]);
    expect(Math.max(...corners(p).map((c) => c[1]))).toBe(3200);
    const cut = completeRoom(draft([[0, 800], [0, 0], [3600, 0], [3600, 800]], { cut: { start: true, end: true } }), "kitchen");
    ok(cut);
    expect(Math.max(...corners(cut).map((c) => c[1]))).toBeGreaterThanOrEqual(4200);
  });

  it("keeps an L-shaped room as drawn and adds only the window", () => {
    const L: Pt[] = [[0, 0], [5000, 0], [5000, 2500], [3000, 2500], [3000, 4500], [0, 4500]];
    const p = completeRoom(draft(L, { closed: true }), "living");
    ok(p);
    expect(corners(p)).toEqual(L);
    expect(p.walls.every((w) => w.origin === "drawn")).toBe(true);
  });

  it("adds no window when one is drawn, and puts an added one clear of doors and furniture", () => {
    const has = plan({ openings: [win] });
    expect(completeWindow(has)).toBe(has);
    const p = completeWindow(plan({ openings: [{ id: "d", kind: "door", wall: "e", at: 1000, width: 900, height: 2050 }], spots: [{ id: "f", x: 2000, y: 300, width: 3000, depth: 600 }] }));
    const o = p.openings[1]!;
    expect(o.wall).toBe("w");
    expect(planProblems(p)).toEqual([]);
    expect(newPlan("office").openings[0]).toMatchObject({ kind: "window", wall: "w2", origin: "edited" });
  });
});

describe("the furniture of a plan", () => {
  const spots = [{ id: "a", x: 300, y: 1500, width: 2000, depth: 600, rotation: 90 }, { id: "b", x: 2000, y: 300, width: 900, depth: 600 }];

  it("looks at the wall behind the first unit, or the one chosen", () => {
    expect(backWall(plan({ spots })).id).toBe("w");
    expect(backWall(plan({ spots: [spots[0]!, { ...spots[1]!, meuble: "m_2" }] })).id).toBe("n");
    expect(backWall(plan({ spots, back: "s" })).id).toBe("s");
    expect(backWall(plan()).id).toBe("n");
  });

  it("gives each cross the unit of the closest width, one place per unit", () => {
    const m = matchSpots(plan({ spots }), [{ id: "m_1", width: 950 }, { id: "m_2", width: 1900 }]);
    expect(m.spots.map((s) => s.meuble)).toEqual(["m_2", "m_1"]);
    expect(matchSpots(plan({ spots }), [{ id: "m_1", width: 4000 }]).spots.map((s) => s.meuble)).toEqual([null, null]);
    expect(matchSpots(plan({ spots: [spots[0]!] }), [{ id: "m_1", width: 4000 }]).spots[0]!.meuble).toBe("m_1");
    const moved = assignSpot(m, "b", "m_2");
    expect(moved.spots.map((s) => s.meuble)).toEqual([null, "m_2"]);
    // A unit the project no longer has leaves its place.
    expect(matchSpots(moved, []).spots.map((s) => s.meuble)).toEqual([null, null]);
  });
});
