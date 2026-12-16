import { readRoom, type RoomReading } from "@timbr/ai";
import { ROOM_PRESETS, RoomPlanSchema } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import { outlineWalls, planProblems, wallLine } from "./room-plan";
import { solvePlan } from "./solve-plan";

const size = { width: 1000, height: 800 };
const read = (o: object): RoomReading => {
  const { reading, problems } = readRoom(o, size, ROOM_PRESETS);
  expect(problems).toEqual([]);
  return reading!;
};
const solve = (o: object) => {
  const r = solvePlan(read(o), size, "living");
  expect(RoomPlanSchema.parse(r.plan)).toEqual(r.plan);
  expect(planProblems(r.plan)).toEqual([]);
  return r;
};
const lengths = (o: object) => outlineWalls(solve(o).plan).map((w) => Math.round(w.length));

/** A rectangle drawn by a shaky hand: 100–900 across, 100–700 down. */
const rect = (l1: number | null = 4000, l2: number | null = 3000) => [
  { id: "a", from: [100, 104], to: [902, 97], length: l1 }, { id: "b", from: [899, 100], to: [905, 703], length: l2 },
  { id: "c", from: [900, 699], to: [98, 706] }, { id: "d", from: [102, 700], to: [97, 98] },
];

describe("the plan of a sketch", () => {
  it("makes near-right angles right, at the written lengths", () => {
    const { plan, height } = solve({ walls: rect(), ceiling: 2450 });
    expect(outlineWalls(plan).map((w) => [w.length, Math.abs(w.dir[0]), Math.abs(w.dir[1])])).toEqual([[4000, 1, 0], [3000, 0, 1], [4000, 1, 0], [3000, 0, 1]]);
    expect(height).toBe(2450);
    expect(plan.walls.every((w) => w.origin === "drawn")).toBe(true);
    // No window is drawn: one is added for the light.
    expect(plan.openings.map((o) => o.origin)).toEqual(["added"]);
    expect(plan.notes).toEqual([]);
  });

  it("gives the same room whichever way its walls are listed", () => {
    const back = rect().reverse().map((w) => ({ ...w, from: w.to, to: w.from }));
    const { plan } = solve({ walls: back, openings: [{ kind: "window", wall: "a", from: [300, 100], to: [500, 100], width: 1000 }], dimensions: [{ mm: 900, from: [100, 60], to: [300, 60] }] });
    const l = wallLine(plan, plan.openings[0]!.wall)!;
    expect(l.length).toBe(4000);
    expect(l.dir[0]).toBeCloseTo(1, 9); // the room on the right: the top wall runs to the right
    expect(plan.openings[0]).toMatchObject({ at: 900, width: 1000, origin: "drawn" });
  });

  it("uses the sketch's scale for a side without a dimension", () => {
    expect(lengths({ walls: rect(4000, null) })[1]).toBeGreaterThan(2900);
    expect(lengths({ walls: rect(4000, null) })[1]).toBeLessThan(3100);
  });

  it("adds up a chain of dimensions, and places what is between by them", () => {
    const { plan } = solve({
      walls: rect(null, 3000),
      openings: [{ kind: "window", wall: "a", from: [300, 100], to: [600, 100] }],
      dimensions: [{ mm: 1200, from: [101, 50], to: [302, 50] }, { mm: 1400, from: [298, 50], to: [603, 50] }, { mm: 1600, from: [600, 50], to: [900, 50] }],
    });
    expect(outlineWalls(plan)[0]!.length).toBe(4200);
    expect(plan.openings[0]).toMatchObject({ at: 1200, width: 1400 });
    expect(plan.notes).toEqual([]);
  });

  it("reports dimensions that contradict each other, and keeps the overall one", () => {
    const { plan } = solve({
      walls: rect(4000),
      openings: [{ kind: "door", wall: "a", from: [300, 100], to: [480, 100], width: 900 }],
      dimensions: [{ mm: 1000, from: [100, 50], to: [300, 50] }, { mm: 2300, from: [480, 50], to: [900, 50] }],
    });
    expect(outlineWalls(plan)[0]!.length).toBe(4000);
    expect(plan.notes).toEqual([{ item: "o1", kind: "conflict", written: 900, plan: 700, text: "" }]);
  });

  it("puts a unit against its wall, facing the room, whatever the wall", () => {
    const { plan } = solve({
      walls: rect(), furniture: [
        { box: [300, 112, 700, 210], wall: "a", width: 2000, depth: 600 }, { box: [780, 300, 893, 500], wall: "b", width: 1000, depth: 450 },
        { box: [300, 600, 500, 694], wall: "c", width: 1000, depth: 500 }, { box: [108, 300, 200, 500], width: 1000, depth: 400 },
      ],
    });
    const [a, b, c, d] = plan.spots;
    expect(a).toMatchObject({ width: 2000, depth: 600, rotation: 0 });
    expect(a!.y - outlineWalls(plan)[0]!.a[1]).toBe(300);
    expect(b).toMatchObject({ width: 1000, depth: 450, rotation: -90 });
    expect(wallLine(plan, "w2")!.a[0] - b!.x).toBe(225);
    expect(Math.abs(c!.rotation)).toBe(180);
    expect(d).toMatchObject({ width: 1000, depth: 400, rotation: 90 });
    expect(d!.x - outlineWalls(plan)[0]!.a[0]).toBe(200);
  });

  it("completes a corner, and never moves what is drawn", () => {
    const { plan } = solve({ walls: [{ id: "a", from: [100, 100], to: [800, 100], length: 3500, cutFrom: true }, { id: "b", from: [800, 100], to: [800, 500], length: 2000, cutTo: true }], furniture: [{ box: [300, 100, 600, 200], wall: "a", width: 1500, depth: 500 }] });
    expect(plan.walls.length).toBeGreaterThanOrEqual(4);
    expect(plan.walls.filter((w) => w.origin === "drawn").map((w) => w.id)).toEqual(["w1", "w2"]);
    expect(wallLine(plan, "w1")!.length).toBe(3500);
  });

  it("joins two facing walls with one Fabriq adds", () => {
    const { plan } = solve({ walls: [{ id: "a", from: [200, 100], to: [200, 600], length: 2500 }, { id: "b", from: [700, 100], to: [700, 600] }], dimensions: [{ mm: 2400, from: [200, 640], to: [700, 640] }] });
    expect(plan.walls.filter((w) => w.origin === "added")).toHaveLength(2);
    expect(outlineWalls(plan).map((w) => w.length).sort()).toEqual([2400, 2400, 2500, 2500]);
  });

  it("keeps a wall at an angle, with the window and the unit on it", () => {
    const { plan } = solve({
      walls: [{ id: "a", from: [100, 100], to: [900, 100], length: 4000 }, { id: "b", from: [900, 100], to: [600, 500], length: 2500 }, { id: "c", from: [600, 500], to: [100, 500] }, { id: "d", from: [100, 500], to: [100, 100] }],
      openings: [{ kind: "window", wall: "b", from: [840, 180], to: [780, 260], width: 500 }], furniture: [{ box: [640, 340, 720, 440], wall: "b", width: 600, depth: 300 }],
    });
    const w = wallLine(plan, "w2")!;
    expect(w.length).toBeCloseTo(2500, -1);
    expect(plan.openings[0]).toMatchObject({ wall: "w2", width: 500 });
    const s = plan.spots[0]!;
    // Its back is on the wall.
    expect((s.x - w.a[0]) * w.normal[0] + (s.y - w.a[1]) * w.normal[1]).toBeCloseTo(150, -1);
  });

  it("keeps the door's hinges and swing, and gives heights that are not written their usual value", () => {
    const { plan } = solve({ walls: rect(), openings: [{ kind: "door", wall: "c", from: [700, 700], to: [500, 700], width: 900, hinge: "to", swing: "out" }, { kind: "window", from: [102, 300], to: [98, 500], sill: 900, height: 1200 }] });
    const l = wallLine(plan, plan.openings[0]!.wall)!;
    // Hinged at the left end on the page: the wall runs to the left, so at the far side.
    expect(l.dir[0]).toBeCloseTo(-1, 9);
    expect(plan.openings[0]).toMatchObject({ hinge: "end", swing: "out", sill: 0, height: 2050 });
    expect(plan.openings[1]).toMatchObject({ wall: "w4", sill: 900, height: 1200 });
  });

  it("places what is built in, and slopes on their wall", () => {
    const { plan } = solve({
      walls: rect(), obstacles: [{ kind: "radiator", box: [300, 100, 500, 120], wall: "a", width: 1000, depth: 100 }, { kind: "pillar", box: [480, 380, 520, 420], width: 200, depth: 200 }],
      slopes: [{ wall: "b", low: 1100, depth: 1600 }],
    });
    expect(plan.obstacles).toMatchObject([{ kind: "radiator", width: 1000, depth: 100, height: 600 }, { kind: "pillar", width: 200, depth: 200, height: null }, { kind: "slope", wall: "w2", low: 1100, depth: 1600 }]);
  });

  it("without any dimension, takes a believable size and says so", () => {
    const { plan } = solve({ walls: rect(null, null) });
    expect(outlineWalls(plan)[0]!.length).toBeGreaterThan(3000);
    expect(plan.notes).toEqual([{ item: null, kind: "guess", written: null, plan: null, text: "" }]);
  });

  it("passes on what the reading is not sure of", () => {
    const { plan } = solve({ walls: rect(), openings: [{ kind: "window", wall: "a", from: [300, 100], to: [500, 100], unsure: true }], notes: ["The number on the left is hard to read."] });
    expect(plan.notes).toMatchObject([{ item: "o1", kind: "guess" }, { item: null, text: "The number on the left is hard to read." }]);
  });
});
