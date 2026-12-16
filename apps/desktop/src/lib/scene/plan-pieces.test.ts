import { RoomPlanSchema, type RoomPlan } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import { addInner, addObstacle, addOpening, doorSwing, dragCorner, dragPiece, piecesOf, turnPiece, type Piece } from "./plan-pieces";
import { planProblems } from "./room-plan";

const plan = (over: object = {}): RoomPlan => RoomPlanSchema.parse({
  walls: [{ id: "n", x: 0, y: 0 }, { id: "e", x: 4000, y: 0 }, { id: "s", x: 4000, y: 3000 }, { id: "w", x: 0, y: 3000 }],
  openings: [{ id: "o1", kind: "window", wall: "e", at: 500, width: 1200, sill: 850, height: 1300 }, { id: "o2", kind: "door", wall: "s", at: 200, width: 830, sill: 0, height: 2050 }],
  spots: [{ id: "f1", x: 1500, y: 315, width: 2000, depth: 600, meuble: null }],
  ...over,
});
const piece = (p: RoomPlan, id: string): Piece => piecesOf(p).find((x) => x.id === id)!;

describe("the pieces of a plan", () => {
  it("are numbered among their kind", () => {
    expect(piecesOf(plan()).map((p) => `${p.kind} ${p.n}`)).toEqual(["wall 1", "wall 2", "wall 3", "wall 4", "window 1", "door 1", "spot 1"]);
  });
});

describe("adding", () => {
  it("puts an opening in the chosen wall's longest free stretch", () => {
    const { plan: p, id } = addOpening(plan(), "window", "e");
    const o = p.openings.find((x) => x.id === id)!;
    expect(o).toMatchObject({ wall: "e", width: 1200, origin: "edited" });
    expect(o.at).toBeGreaterThanOrEqual(1700);
    expect(planProblems(p)).toEqual([]);
  });

  it("puts every kind of built-in piece in the room without a problem", () => {
    for (const kind of ["pillar", "beam", "radiator", "chimney", "slope"] as const) {
      for (const on of [null, "w"]) {
        const { plan: p, id } = addObstacle(plan(), kind, on);
        expect(p.obstacles.map((o) => o.id)).toEqual([id]);
        expect(planProblems(p)).toEqual([]);
      }
    }
    expect(addObstacle(plan(), "radiator", "w").plan.obstacles[0]).toMatchObject({ x: 50, y: 1500 });
  });

  it("starts an inner wall from the chosen wall, into the room", () => {
    expect(addInner(plan(), "n").plan.inner[0]).toMatchObject({ x1: 2000, y1: 0, x2: 2000, y2: 1500 });
  });
});

describe("dragging", () => {
  it("moves a wall across itself only, and its openings stay on it", () => {
    const p = plan();
    const q = dragPiece(p, piece(p, "e"), [304, 900]);
    expect(q.walls.map((w) => w.x)).toEqual([0, 4300, 4300, 0]);
    expect(q.openings[0]).toMatchObject({ wall: "e", at: 500 });
  });

  it("slides an opening along its wall and stops at its end", () => {
    const p = plan();
    expect(dragPiece(p, piece(p, "o1"), [0, 5000]).openings[0]).toMatchObject({ wall: "e", at: 1800 });
  });

  it("takes an opening to the wall under the pointer", () => {
    const p = plan();
    expect(dragPiece(p, piece(p, "o1"), [-3000, -900], [1500, 20]).openings[0]).toMatchObject({ wall: "n", at: 900 });
  });

  it("holds the back of a unit against the wall near it", () => {
    const p = plan();
    expect(dragPiece(p, piece(p, "f1"), [200, 40]).spots[0]).toMatchObject({ x: 1700, y: 300 });
    expect(dragPiece(p, piece(p, "f1"), [0, 900]).spots[0]!.y).toBeGreaterThan(1000);
  });

  it("lines a corner up with the others near it", () => {
    expect(dragCorner(plan(), "e", [4040, 333]).walls[1]).toMatchObject({ x: 4000, y: 330 });
  });
});

describe("turning", () => {
  it("turns a unit by a quarter, and a door's hinges to the other side", () => {
    expect(turnPiece(plan(), "f1").spots[0]!.rotation).toBe(90);
    const p = turnPiece(plan(), "o2");
    expect(p.openings[1]!.hinge).toBe("end");
    expect(turnPiece(p, "n")).toBe(p);
  });

  it("knows where a door's leaf goes", () => {
    expect(doorSwing(plan(), "o2")).toEqual({ hinge: [3800, 3000], shut: [2970, 3000], open: [3800, 2170], width: 830 });
    expect(doorSwing(plan(), "o1")).toBeNull();
  });
});
