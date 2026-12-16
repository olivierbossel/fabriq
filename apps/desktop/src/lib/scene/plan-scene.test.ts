import { defaultPlacement, defaultScene, RoomPlanSchema, sceneSettings, type MeublePlacement, type SceneSettings } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import { planFromLayout, planToEdit, withPlan } from "./plan-scene";
import { roomLayout, windowsOf, type Box3 } from "./room";
import { planProblems } from "./room-plan";

const base = (over: Partial<SceneSettings> = {}): SceneSettings => ({ ...sceneSettings(defaultScene()), ...over });
const unit = { id: "m_1", name: "Cupboard", width: 1800, height: 2200, depth: 600 };
const bounds: Box3 = { min: [0, 0, -600], max: [1800, 2200, 0] };
const layout = (s: SceneSettings) => roomLayout(s.room, [{ id: "m_1", bounds, placement: s.placements.m_1 ?? defaultPlacement() }]);
const at = (p: Partial<MeublePlacement>) => ({ m_1: { ...defaultPlacement(), ...p } });
const plan = RoomPlanSchema.parse({
  walls: [{ id: "n", x: 0, y: 0 }, { id: "e", x: 4000, y: 0 }, { id: "s", x: 4000, y: 3000 }, { id: "w", x: 0, y: 3000 }],
  spots: [{ id: "f1", x: 1500, y: 315, width: 2000, depth: 600, meuble: "m_1" }],
});

describe("starting a plan from the room on screen", () => {
  it("draws the same room: size, window and the unit's place", () => {
    const s = base({ placements: at({ x: 400, y: 500, rotation: 90 }) });
    const r = layout(s);
    const p = planFromLayout(r);
    expect(planProblems(p)).toEqual([]);
    const q = layout(withPlan(s, p));
    expect(q).toMatchObject({ width: r.width, depth: r.depth, height: r.height });
    expect(q.meubles[0]).toMatchObject({ rotation: 90 });
    expect(q.meubles[0]!.position[0]).toBeCloseTo(r.meubles[0]!.position[0], 0);
    expect(q.meubles[0]!.position[2]).toBeCloseTo(r.meubles[0]!.position[2], 0);
    const [w, was] = [windowsOf(q)[0]!, windowsOf(r)[0]!];
    expect(w.out).toEqual(was.out);
    expect(w.opening.from).toBeCloseTo(was.opening.from, 0);
  });
});

describe("opening a plan again", () => {
  it("has the cross of a unit moved in 3D where the unit is, at the cross's own size", () => {
    const s = base({ room: { ...defaultScene().room, plan }, placements: at({ x: 600, y: 900 }) });
    const p = planToEdit(plan, s, layout(s).meubles, [unit]);
    expect(p.spots[0]).toMatchObject({ x: 2600, y: 1200, width: 2000, depth: 600, rotation: 0 });
    const still = base({ room: { ...defaultScene().room, plan }, placements: at({}) });
    expect(planToEdit(plan, still, layout(still).meubles, [unit]).spots[0]).toMatchObject({ x: 1500, y: 315 });
  });

  it("gives a cross without a unit the project's", () => {
    const p = planToEdit({ ...plan, spots: [{ ...plan.spots[0]!, meuble: null }] }, base(), [], [unit]);
    expect(p.spots[0]!.meuble).toBe("m_1");
  });
});

describe("using a plan", () => {
  const free = { ...defaultScene().camera, preset: "free" as const, free: { position: [0, 1200, 2500] as [number, number, number], target: [0, 800, 300] as [number, number, number] } };

  it("puts the units on their crosses and starts the objects and a free camera again", () => {
    const s = withPlan(base({ placements: at({ x: 900, y: 100, rotation: 20, doorsOpen: true }), camera: free, objects: [{ id: "x", kind: "plant", position: [1, 0, 1], rotation: 0, visible: true }] }), plan, 2450);
    expect(s.placements.m_1).toMatchObject({ x: null, y: null, rotation: 0, doorsOpen: true });
    expect(s).toMatchObject({ objects: null, camera: { preset: "left", free: null }, room: { height: 2450 } });
  });

  it("keeps the objects and the views where they are in the room when another wall goes to the back", () => {
    const on = { ...base({ room: { ...defaultScene().room, plan }, camera: free }), objects: [{ id: "x", kind: "plant", position: [-1500, 0, 500] as [number, number, number], rotation: 10, visible: true }] };
    const s = withPlan(on, { ...plan, back: "w" });
    // The left wall of the page is now at the back: what was 500 from the left is 500 from the back.
    expect(s.objects![0]!.position[2]).toBeCloseTo(500, 0);
    expect(s.objects![0]!.position[0]).toBeCloseTo(1000, 0);
    expect(s.objects![0]!.rotation).toBe(-80);
    expect(s.camera.free!.position).toEqual([-1000, 1200, 2000]);
    expect(withPlan(on, { ...plan }).camera).toBe(on.camera);
  });

  it("goes back to the standard room with the plan kept", () => {
    const s = withPlan(base({ room: { ...defaultScene().room, plan } }), { ...plan, active: false });
    expect(s.room.plan!.walls).toHaveLength(4);
    expect(layout(s).plan).toBeNull();
  });
});
