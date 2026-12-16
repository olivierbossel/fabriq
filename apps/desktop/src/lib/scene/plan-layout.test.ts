import { defaultPlacement, defaultScene, RoomPlanSchema, type MeublePlacement, type Room, type RoomPlan, type RoomPlanInput } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import { obbOverlap } from "../editor/open-fronts";
import { cameraPose, framePose, hiddenFrom, WALL_CLEARANCE } from "./camera";
import { blockedBy, footprint, insideShape, moveTowards, placeExactly, turn, WALL_GAP } from "./placement";
import { planFrame } from "./plan-layout";
import { frontObstacles, limitsOf, roomLayout, windowsOf, type Box3 } from "./room";
import { insidePolygon, type Pt } from "./room-plan";
import { azimuth, environmentTurn, SUN_AZIMUTH, sunAzimuth, turnAzimuth } from "./sun";

const plan = (p: Partial<RoomPlanInput> = {}): RoomPlan => RoomPlanSchema.parse({
  walls: [{ id: "n", x: 0, y: 0 }, { id: "e", x: 4000, y: 0 }, { id: "s", x: 4000, y: 3000 }, { id: "w", x: 0, y: 3000 }],
  ...p,
});
const room = (p: RoomPlan): Room => ({ ...defaultScene().room, plan: p });
const unit = (id: string, w: number, h: number, d: number, p: Partial<MeublePlacement> = {}) => ({ id, bounds: { min: [0, 0, -d], max: [w, h, 0] } as Box3, placement: { ...defaultPlacement(), ...p } });
const spot = (over: object) => ({ id: "f1", x: 2000, y: 300, width: 1800, depth: 600, meuble: "m_1", ...over });
const layout = (p: RoomPlan, ...units: ReturnType<typeof unit>[]) => roomLayout(room(p), units);

describe("the room of a plan", () => {
  it("turns the plan so that the first unit's wall is at the back", () => {
    // Against the left wall of the page, facing right: the page is turned a quarter.
    const p = plan({ spots: [spot({ x: 300, y: 1000, rotation: 90 })], openings: [{ id: "o", kind: "window", wall: "n", at: 1000, width: 1200, sill: 900, height: 1300 }] });
    const f = planFrame(p);
    expect(f.turn).toBe(-90);
    expect(f.toRoom([0, 3000])).toEqual([-1500, 0]);
    expect(f.toRoom([4000, 0])).toEqual([1500, 4000]);
    expect(f.toPlan(f.toRoom([1234, 567]))).toEqual([1234, 567]);
    const r = layout(p, unit("m_1", 1800, 2200, 600));
    expect(r).toMatchObject({ width: 3000, depth: 4000, height: 2600, studio: false });
    expect(r.meubles[0]).toMatchObject({ x: 500, y: WALL_GAP, rotation: 0, atWall: true, auto: true });
    // The window at the top of the page is in the right wall, 1 m from its far end.
    const [w] = windowsOf(r);
    expect(w!.out).toEqual([1, 0, 0]);
    expect(w!.wall.a).toEqual([1500, 0]);
    expect(w!.opening).toMatchObject({ from: 1000, to: 2200, y0: 900, y1: 2200 });
  });

  it("keeps the standard room while the plan is put aside", () => {
    const r = layout({ ...plan(), active: false }, unit("m_1", 1800, 800, 450));
    expect(r).toMatchObject({ width: 5200, depth: 4800, plan: null });
    expect(r.walls.map((w) => w.id)).toEqual(["back", "right", "front", "left"]);
    expect(windowsOf(r)[0]!.opening).toMatchObject({ from: r.window!.z0, to: r.window!.z1 });
  });

  it("stands units on their crosses along any wall, their own size kept", () => {
    const p = plan({ spots: [spot({}), spot({ id: "f2", x: 3700, y: 1800, width: 1000, rotation: 270, meuble: "m_2" })] });
    const r = layout(p, unit("m_1", 1700, 2200, 600), unit("m_2", 1000, 900, 580));
    expect(r.meubles[0]).toMatchObject({ x: 0, atWall: true, size: [1700, 2200, 600] });
    expect(r.meubles[1]!.rotation).toBe(-90);
    expect(r.meubles[1]!.box.max[0]).toBeCloseTo(2000 - WALL_GAP, 1);
    expect(r.meubles[1]!.position[2]).toBeCloseTo(1800, 1);
    for (const m of r.meubles) expect(blockedBy(m, r.meubles, limitsOf(r))).toBeNull();
    // The views frame the units that face the camera.
    expect(r.focus.max[0]).toBe(850);
    expect(r.furniture.max[0]).toBeGreaterThan(1900);
  });

  it("finds a free stretch of wall for a unit without a cross, clear of the doors", () => {
    const p = plan({ spots: [spot({ x: 1500, width: 3000 })], openings: [{ id: "d", kind: "door", wall: "s", at: 1500, width: 900, height: 2050 }] });
    const r = layout(p, unit("m_1", 3000, 2200, 600), unit("m_2", 1200, 900, 400));
    const m = r.meubles[1]!;
    expect(blockedBy(m, r.meubles, limitsOf(r))).toBeNull();
    const door = r.walls.find((w) => w.id === "s")!;
    const at: Pt[] = [0, 0].map((_, i) => [door.a[0] + door.dir[0] * (1500 + i * 900), door.a[1] + door.dir[1] * (1500 + i * 900)]);
    const b = m.box;
    expect(at.some(([x, z]) => x > b.min[0] && x < b.max[0] && Math.abs(z - b.max[2]) < 60)).toBe(false);
  });

  it("makes slopes, pillars, beams and radiators solid, at their heights", () => {
    const p = plan({ obstacles: [
      { kind: "slope", id: "sl", wall: "w", low: 1000, depth: 1600 },
      { kind: "pillar", id: "pi", x: 3000, y: 1500, width: 300, depth: 300 },
      { kind: "beam", id: "be", x: 2000, y: 2500, width: 4000, depth: 200 },
      { kind: "radiator", id: "ra", x: 2000, y: 2900, width: 1000, depth: 100, rotation: 180 },
    ] });
    const r = roomLayout({ ...room(p), props: false }, []);
    const of = (id: string) => r.obstacles.find((o) => o.id === id)!.obb;
    const at = (x: number, y: number, z: number, e = 20) => ({ c: [x, y, z] as [number, number, number], u: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as const as never, e: [e, e, e] as [number, number, number] });
    // Under the slope near the wall there is room up to 1 m only; 1.6 m away, up to the ceiling.
    expect(obbOverlap(at(-1900, 900, 1500), of("sl"))).toBe(false);
    expect(obbOverlap(at(-1900, 1150, 1500), of("sl"))).toBe(true);
    expect(obbOverlap(at(-1200, 1700, 1500), of("sl"))).toBe(false);
    expect(obbOverlap(at(-350, 2550, 1500), of("sl"))).toBe(false);
    expect(of("pi").e[1]).toBe(1300);
    expect(of("be").c[1]).toBe(2600 - 125);
    expect(of("ra").c[1]).toBe(120 + 300);
    expect(frontObstacles(r).length).toBe(4 + 4 + 1);
  });
});

describe("moving units in the room of a plan", () => {
  const L: RoomPlanInput["walls"] = [{ id: "a", x: 0, y: 0 }, { id: "b", x: 5000, y: 0 }, { id: "c", x: 5000, y: 2500 }, { id: "d", x: 3000, y: 2500 }, { id: "e", x: 3000, y: 4500 }, { id: "f", x: 0, y: 4500 }];
  const p = plan({ walls: L, back: "a", obstacles: [{ kind: "pillar", id: "pi", x: 1000, y: 2000, width: 300, depth: 300 }] });
  const m = unit("m_1", 1000, 900, 400, { x: 0, y: null });
  const r = layout(p, m);
  const from = r.meubles[0]!;
  const lim = limitsOf(r);

  it("knows the shape of the room", () => {
    expect(insideShape(from.obb, r.outline)).toBe(true);
    // In the notch of the L, though inside its width and depth.
    expect(placeExactly(from, m.bounds, { x: 1800, y: 3500, rotation: 0 }, [], lim).blocked).toEqual({ by: "wall" });
    expect(placeExactly(from, m.bounds, { x: -1500, y: 1800, rotation: 0 }, [], lim).blocked).toEqual({ by: "built" });
    expect(footprint(from.obb)).toHaveLength(4);
  });

  it("snaps to the walls it runs along and slides along what is in the way", () => {
    const s = moveTowards(from, m.bounds, { x: 1970, y: 40 }, [], lim);
    expect(s).toEqual({ x: 2000, y: null, rotation: 0, blocked: null });
    expect(moveTowards(from, m.bounds, { x: 3000, y: 900 }, [], lim)).toMatchObject({ x: 0, y: 900, blocked: { by: "wall" } });
    const side = turn(moved({ x: 1500, y: 800 }), m.bounds, -90, [], lim);
    expect(side.rotation).toBe(-90);
    const turned = moved({ x: side.x, y: side.y, rotation: -90 });
    const t = moveTowards(turned, m.bounds, { x: 2270, y: 600 }, [], lim);
    expect(t.x).toBe(2500 - WALL_GAP - 200);
  });

  const moved = (pl: Partial<MeublePlacement>) => layout(p, unit("m_1", 1000, 900, 400, pl)).meubles[0]!;

  it("never holds a unit where the plan put it through something", () => {
    const stuck = layout(plan({ spots: [spot({ width: 1800 })], obstacles: [{ kind: "pillar", id: "pi", x: 2000, y: 300, width: 300, depth: 300 }] }), unit("m_1", 1800, 900, 600));
    const at = stuck.meubles[0]!;
    expect(blockedBy(at, [], limitsOf(stuck))).toEqual({ by: "built" });
    const out = moveTowards(at, { min: [0, 0, -600], max: [1800, 900, 0] }, { x: 0, y: 1200 }, [], limitsOf(stuck));
    expect(out).toMatchObject({ y: 1200, blocked: null });
  });
});

describe("the camera in the room of a plan", () => {
  const cam = { focalLength: 50, aspect: "16:9" as const, free: null };
  const p = plan({ spots: [spot({})] });
  const r = layout(p, unit("m_1", 1800, 2200, 600));

  it("stands back as far as the view asks, the walls in front of it hidden", () => {
    const pose = cameraPose("front", cam, r.focus, r);
    expect(pose.position[2]).toBeGreaterThan(r.depth);
    expect(hiddenFrom(pose.position, r)).toEqual(["s"]);
    expect(hiddenFrom([0, 1200, 2000], r)).toEqual([]);
    expect(hiddenFrom([0, 5000, 2000], r)).toEqual(["ceiling"]);
  });

  it("turns less in a narrow room, so the outside does not show past a side wall", () => {
    for (const preset of ["left", "right"] as const) {
      const pose = cameraPose(preset, cam, r.focus, r);
      expect(hiddenFrom(pose.position, r)).toEqual(["s"]);
      expect(Math.sign(pose.position[0] - pose.target[0])).toBe(preset === "left" ? -1 : 1);
    }
  });

  it("stays inside the shape when the walls are kept", () => {
    const L = plan({ cutaway: false, back: "a", walls: [{ id: "a", x: 0, y: 0 }, { id: "b", x: 5000, y: 0 }, { id: "c", x: 5000, y: 2500 }, { id: "d", x: 3000, y: 2500 }, { id: "e", x: 3000, y: 4500 }, { id: "f", x: 0, y: 4500 }], spots: [spot({ x: 3800 })] });
    const q = layout(L, unit("m_1", 1800, 2200, 600));
    for (const preset of ["front", "left", "right", "closeUp"] as const) {
      const { position } = cameraPose(preset, cam, q.focus, q);
      const at: Pt = [position[0], position[2]];
      expect(insidePolygon(at, q.outline), preset).toBe(true);
      for (const w of q.walls) {
        const along = (at[0] - w.a[0]) * w.dir[0] + (at[1] - w.a[1]) * w.dir[1];
        if (along > 0 && along < w.length) expect(Math.abs((at[0] - w.a[0]) * w.normal[0] + (at[1] - w.a[1]) * w.normal[1])).toBeGreaterThan(WALL_CLEARANCE - 1);
      }
      expect(hiddenFrom(position, q)).toEqual([]);
    }
    const f = framePose(q.meubles[0]!, cam, q);
    expect(insidePolygon([f.position[0], f.position[2]], q.outline)).toBe(true);
  });

  it("hides an inner wall between the camera and the furniture", () => {
    const q = layout(plan({ spots: [spot({})], inner: [{ id: "i", x1: 1000, y1: 2000, x2: 3000, y2: 2000 }] }), unit("m_1", 1800, 2200, 600));
    expect(hiddenFrom([0, 1250, 2900], q)).toEqual(["i"]);
    expect(hiddenFrom([0, 1250, 1500], q)).toEqual([]);
  });
});

describe("the sun of a room", () => {
  it("comes through the main window wherever it is, towards the camera side", () => {
    expect(sunAzimuth([1, 0, 0])).toBeCloseTo(SUN_AZIMUTH, 9);
    const left = sunAzimuth([-1, 0, 0]);
    expect(Math.cos(left)).toBeLessThan(0);
    expect(Math.sin(left)).toBeCloseTo(Math.sin(SUN_AZIMUTH), 9);
    const sun = { direction: [0, 0.5, 1] as [number, number, number], color: [1, 1, 1] as [number, number, number], irradiance: 1 };
    const d = turnAzimuth(sun.direction, environmentTurn(sun, 0, [0, 0, -1]));
    expect(d[2]).toBeLessThan(0);
    expect(Math.abs(azimuth(d) - -Math.PI / 2)).toBeCloseTo(SUN_AZIMUTH, 6);
  });
});
