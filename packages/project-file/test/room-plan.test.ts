import { describe, expect, it } from "vitest";
import { defaultScene, parseScene, RoomPlanSchema, sceneSettings, type RoomPlanInput } from "../src/index.ts";

const plan: RoomPlanInput = {
  walls: [{ id: "w1", x: 0, y: 0 }, { id: "w2", x: 4000, y: 0 }, { id: "w3", x: 4000, y: 3000, origin: "added" }, { id: "w4", x: 0, y: 3000 }],
  openings: [{ id: "o1", kind: "window", wall: "w2", at: 800, width: 1200, sill: 900, height: 1300 }],
  obstacles: [{ kind: "slope", id: "s1", wall: "w4", low: 1200, depth: 1500 }, { kind: "pillar", id: "p1", x: 2000, y: 1500, width: 300, depth: 300 }],
  spots: [{ id: "f1", x: 1500, y: 300, width: 1800, depth: 600, meuble: "m_1" }],
};

describe("the plan of a room in the scene", () => {
  it("takes the defaults and reads back unchanged", () => {
    const s = parseScene({ schemaVersion: 2, room: { plan } });
    expect(s.room.plan).toMatchObject({ active: true, cutaway: true, back: null, sourceSha: null, inner: [], notes: [] });
    expect(s.room.plan!.walls[0]).toEqual({ id: "w1", x: 0, y: 0, thickness: 160, origin: "drawn" });
    expect(s.room.plan!.obstacles[1]).toMatchObject({ kind: "pillar", base: null, height: null, rotation: 0 });
    expect(parseScene(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it("leaves scenes without one as they were", () => {
    const s = parseScene({ schemaVersion: 2, room: { preset: "office", props: false }, placements: { m_1: { x: 100 } } });
    expect(s.room).toMatchObject({ preset: "office", props: false, plan: null });
    expect(s).toMatchObject({ decor: true, objects: null, views: [] });
    expect(s.placements.m_1).toMatchObject({ x: 100, y: null });
  });

  it("drops a plan, objects or views it cannot read, and keeps the rest of the scene", () => {
    const s = parseScene({ schemaVersion: 2, room: { preset: "office", plan: { walls: [] } }, objects: [{ kind: 3 }], views: "no", camera: { preset: "front" } });
    expect(s.room.plan).toBeNull();
    expect(s.objects).toBeNull();
    expect(s.views).toEqual([]);
    expect(s.room.preset).toBe("office");
    expect(s.camera.preset).toBe("front");
  });

  it("needs a closed shape", () => {
    expect(RoomPlanSchema.safeParse({ walls: plan.walls.slice(0, 2) }).success).toBe(false);
  });

  it("keeps the objects, the switch and the saved views among the settings", () => {
    const s = parseScene({
      schemaVersion: 2, decor: false,
      objects: [{ id: "x1", kind: "plant", position: [100, 0, 400] }],
      views: [{ id: "v1", name: "Entrance", camera: { preset: "right", focalLength: 28 } }],
    });
    expect(sceneSettings(s)).toMatchObject({ decor: false, objects: [{ kind: "plant", visible: true, rotation: 0 }], views: [{ name: "Entrance", camera: { preset: "right", focalLength: 28, aspect: "16:9" } }] });
    expect(sceneSettings(defaultScene())).toMatchObject({ decor: true, objects: null, views: [] });
  });
});
