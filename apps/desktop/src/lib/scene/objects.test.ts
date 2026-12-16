import { defaultPlacement, defaultScene, RoomPlanSchema, sceneSettings, type MeublePlacement, type Room, type RoomPlanInput } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import { obbOverlap } from "../editor/open-fronts";
import { addObject, hiddenByUnit, moveObject, placedObject, placeObject, removeObject, roomObjects, sceneObjects, shownObjects, turnObject } from "./objects";
import { insideShape } from "./placement";
import { PROP_KINDS } from "./presets";
import { roomLayout, solidsOf, type Box3, type RoomLayout } from "./room";

const unit = (w = 2400, h = 2200, d = 440, p: Partial<MeublePlacement> = {}) => ({ id: "m_1", bounds: { min: [0, 0, -d], max: [w, h, 0] } as Box3, placement: { ...defaultPlacement(), ...p } });
const plan = (p: Partial<RoomPlanInput> = {}) => RoomPlanSchema.parse({
  walls: [{ id: "n", x: 0, y: 0 }, { id: "e", x: 5200, y: 0 }, { id: "s", x: 5200, y: 4600 }, { id: "w", x: 0, y: 4600 }],
  openings: [{ id: "o1", kind: "window", wall: "e", at: 1500, width: 1400, sill: 850, height: 1300 }, { id: "o2", kind: "door", wall: "w", at: 300, width: 830, sill: 0, height: 2050 }],
  obstacles: [{ kind: "radiator", id: "ra", x: 5150, y: 2200, width: 1000, depth: 100, rotation: 270 }],
  spots: [{ id: "f1", x: 2600, y: 235, width: 2400, depth: 440, meuble: "m_1" }],
  ...p,
});
const room = (over: Partial<Room> = {}): Room => ({ ...defaultScene().room, ...over });
const settings = (over = {}) => ({ ...sceneSettings(defaultScene()), ...over });
const PRESETS = ["living", "kitchen", "bedroom", "office", "entrance"] as const;

const L: RoomPlanInput["walls"] = [{ id: "a", x: 0, y: 0 }, { id: "b", x: 5000, y: 0 }, { id: "c", x: 5000, y: 2600 }, { id: "d", x: 3000, y: 2600 }, { id: "e", x: 3000, y: 4800 }, { id: "f", x: 0, y: 4800 }];
const rooms: Record<string, ReturnType<typeof plan>> = {
  rectangle: plan(),
  ell: plan({ walls: L, openings: [], obstacles: [], back: "a" }),
  small: plan({ walls: [{ id: "n", x: 0, y: 0 }, { id: "e", x: 2600, y: 0 }, { id: "s", x: 2600, y: 2200 }, { id: "w", x: 0, y: 2200 }], openings: [], obstacles: [], spots: [] }),
};

describe("objects placed automatically in the room of a plan", () => {
  for (const [name, p] of Object.entries(rooms)) {
    for (const preset of PRESETS) {
      it(`${preset}, ${name}: inside, clear of the furniture, the doors and what is built in`, () => {
        const r = roomLayout(room({ plan: p, preset }), [unit()]);
        const floor = roomObjects({ objects: null }, r).filter((o) => !["rug", "runner", "bowl", "tableLamp", "mirror", "pendant"].includes(o.kind));
        for (const o of floor) {
          const b = placedObject(o).obb;
          // The back of a bed or a mirror's frame may touch the wall it stands at.
          expect(insideShape(b, r.outline), o.id).toBe(true);
          for (const s of [...r.meubles.map((m) => m.obb), ...solidsOf(r), ...floor.filter((q) => q !== o).map((q) => placedObject(q).obb)]) expect(obbOverlap(b, s), o.id).toBe(false);
        }
        for (const w of r.walls) {
          for (const d of w.openings.filter((x) => x.kind === "door")) {
            const t = (d.from + d.to) / 2;
            const c = [w.a[0] + w.dir[0] * t + w.normal[0] * 450, 500, w.a[1] + w.dir[1] * t + w.normal[1] * 450] as [number, number, number];
            const way = { c, u: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as never, e: [400, 400, 400] as [number, number, number] };
            for (const o of floor) expect(obbOverlap(placedObject(o).obb, way), `${o.id} at the door`).toBe(false);
          }
        }
      });
    }
  }

  it("dresses a real-sized living room", () => {
    const r = roomLayout(room({ plan: plan() }), [unit()]);
    expect(r.props.map((p) => p.kind)).toEqual(expect.arrayContaining(["sofa", "plant"]));
  });
});

describe("the switches", () => {
  const r = roomLayout(room(), [unit()]);
  it("keeps the objects hidden in scenes saved with room objects off", () => {
    expect(shownObjects(settings(), roomLayout(room({ props: false }), [unit()]))).toEqual([]);
  });
  it("hides every object at once, and shows the same again", () => {
    expect(shownObjects(settings({ decor: false }), r)).toEqual([]);
    expect(shownObjects(settings(), r)).toHaveLength(r.props.length);
  });
  it("shows the chosen list, without those hidden or unknown to this version", () => {
    const list = sceneObjects({ objects: null }, r).map((o, i) => ({ ...o, visible: i > 0 }));
    const shown = shownObjects(settings({ objects: [...list, { ...list[0]!, id: "x", kind: "piano" }] }), r);
    expect(shown.map((p) => p.id)).toEqual(list.slice(1).map((o) => o.id));
  });
  it("hides an object a unit was put on", () => {
    const sofa = sceneObjects({ objects: null }, r).find((o) => o.kind === "sofa")!;
    const on = roomLayout(room({ width: r.width, depth: r.depth }), [unit(1000, 900, 400, { x: sofa.position[0] + 300, y: sofa.position[2] })]);
    expect(hiddenByUnit(sofa, on)).toBe(true);
    expect(shownObjects(settings({ objects: [sofa] }), on)).toEqual([]);
  });
});

describe("moving and turning an object", () => {
  const of = (r: RoomLayout, preset = "x") => ({ list: sceneObjects({ objects: null }, r), preset });
  it("stops at the furniture and the walls", () => {
    for (const p of [null, plan()]) {
      const r = roomLayout(room({ plan: p }), [unit()]);
      const { objects, id } = addObject([], "stool", r);
      const out = moveObject(objects, id, [0, 250], r);
      expect(hiddenByUnit(out.objects[0]!, r)).toBe(false);
      expect(out.blocked).toEqual({ by: "meuble", id: "m_1" });
      const far = moveObject(objects, id, [90000, 2000], r);
      expect(far.blocked).toEqual({ by: "wall" });
      expect(placeObject(objects, id, { x: 0, y: 100, rotation: 0 }, r).objects).toEqual(objects);
    }
  });

  it("takes along what stands on it, and sets it down when it goes", () => {
    const r = roomLayout(room({ preset: "office" }), [unit()]);
    const { list } = of(r);
    const [desk, lamp] = [list.find((o) => o.kind === "desk")!, list.find((o) => o.kind === "tableLamp")!];
    expect(lamp.position[1]).toBeGreaterThan(700);
    const m = moveObject(list, desk.id, [desk.position[0] + 900, desk.position[2]], r);
    const after = (id: string, l = m.objects) => l.find((o) => o.id === id)!;
    expect(after(lamp.id).position[0] - lamp.position[0]).toBeCloseTo(after(desk.id).position[0] - desk.position[0], 0);
    const turned = turnObject(m.objects, desk.id, 90, r).objects;
    expect(after(lamp.id, turned).rotation).toBeCloseTo(90, 0);
    expect(Math.hypot(after(lamp.id, turned).position[0] - after(desk.id, turned).position[0], after(lamp.id, turned).position[2] - after(desk.id, turned).position[2]))
      .toBeCloseTo(Math.hypot(lamp.position[0] - desk.position[0], lamp.position[2] - desk.position[2]), 0);
    expect(after(lamp.id, removeObject(list, desk.id)).position[1]).toBe(0);
  });

  it("puts a small thing on the table under it", () => {
    const r = roomLayout(room({ preset: "kitchen" }), [unit()]);
    const counter = sceneObjects({ objects: null }, r).find((o) => o.kind === "counter")!;
    const { objects, id } = addObject([counter], "tableLamp", r);
    expect(objects[1]!.position[1]).toBe(0);
    expect(moveObject(objects, id, [counter.position[0] + 50, counter.position[2]], r).objects[1]!.position[1]).toBe(900);
  });

  it("keeps a mirror flat on a wall, clear of the window", () => {
    const r = roomLayout(room({ plan: plan() }), [unit()]);
    const { objects, id } = addObject([], "mirror", r);
    const at = moveObject(objects, id, [2500, 2200], r).objects[0]!;
    expect(at.position[0]).toBeCloseTo(2598, 0);
    expect(at.rotation).toBe(-90);
    expect(Math.abs(at.position[2] - 2200)).toBeGreaterThanOrEqual(1000);
  });
});

describe("adding", () => {
  it("finds a place inside for every kind, twice, with a name of its own", () => {
    for (const p of [null, rooms.rectangle!, rooms.ell!]) {
      const r = roomLayout(room({ plan: p, props: false }), [unit()]);
      let list = sceneObjects({ objects: null }, r);
      for (const kind of [...PROP_KINDS, ...PROP_KINDS]) list = addObject(list, kind, r).objects;
      expect(new Set(list.map((o) => o.id)).size).toBe(2 * PROP_KINDS.length);
      for (const o of list) {
        expect(o.position.every(Number.isFinite), o.id).toBe(true);
        expect(Math.abs(o.position[0]), o.id).toBeLessThanOrEqual(r.width / 2);
        expect(o.position[2], o.id).toBeLessThanOrEqual(r.depth);
      }
    }
  });
});
