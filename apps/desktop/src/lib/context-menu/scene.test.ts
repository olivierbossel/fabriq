import { RoomPlanSchema, type RoomPlan } from "@timbr/project-file";
import { describe, expect, it, vi } from "vitest";
import { en } from "../../i18n/en";
import { piecesOf } from "../scene/plan-pieces";
import { planProblems } from "../scene/room-plan";
import { planMenu, type PlanMenuContext } from "./plan";
import { sceneMenu, type SceneMenuContext } from "./scene";
import { tidy, type MenuEntry, type MenuItem, type MenuSpec } from "./types";

const ids = (entries: readonly MenuEntry[]) => tidy(entries).flatMap((x) => (x === "-" ? [] : [x.id]));
const at = (spec: MenuSpec, ...path: string[]): MenuItem | undefined => {
  let list: readonly MenuEntry[] = spec.items;
  let found: MenuItem | undefined;
  for (const p of path) {
    found = tidy(list).find((x): x is MenuItem => x !== "-" && x.id === p);
    list = found?.children ?? [];
  }
  return found;
};

describe("the menus of Scene and Render", () => {
  const ctx = (over: Partial<SceneMenuContext> = {}): SceneMenuContext => ({
    t: en, mode: "scene", busy: false, command: (id) => ({ id, label: id, run: () => id }),
    units: [{ id: "u1", name: "Wall unit", visible: true, fronts: "closed" }, { id: "u2", name: "Desk", visible: false, fronts: null }],
    objects: [{ id: "o1", name: "Sofa", visible: true, kind: "sofa" }, { id: "o2", name: "Mirror", visible: false, kind: "mirror" }],
    kinds: [{ kind: "sofa", name: "Sofa" }], views: [], onFronts: vi.fn(), onAdd: vi.fn(), onShowUnit: vi.fn(), onShowObject: vi.fn(), onEdit: vi.fn(), onSaveView: vi.fn(), ...over,
  });
  it("turns, frames, edits and hides a unit; a hidden one is only edited or shown", () => {
    const c = ctx();
    const m = sceneMenu(c, { kind: "unit", id: "u1" });
    expect(m.label).toBe("Wall unit");
    expect(ids(m.items)).toEqual(["fronts", "meuble.turn", "meuble.turnBack", "meuble.wall", "meuble.focus", "edit", "meuble.toggle"]);
    expect(at(m, "meuble.toggle")!.label).toBe("Hide");
    at(m, "fronts")!.run!();
    expect(c.onFronts).toHaveBeenCalledWith("u1", true);
    at(m, "edit")!.run!();
    expect(c.onEdit).toHaveBeenCalledWith("u1");
    const hidden = sceneMenu(c, { kind: "unit", id: "u2" });
    expect(ids(hidden.items)).toEqual(["edit", "meuble.toggle"]);
    expect(at(hidden, "meuble.toggle")!.label).toBe("Show");
  });
  it("turns an object, but not a mirror", () => {
    expect(ids(sceneMenu(ctx(), { kind: "object", id: "o1" }).items)).toEqual(["object.turn", "object.turnBack", "object.toggle", "object.remove"]);
    expect(ids(sceneMenu(ctx(), { kind: "object", id: "o2" }).items)).toEqual(["object.toggle", "object.remove"]);
  });
  it("adds objects and shows again what is hidden, from the empty room", () => {
    const c = ctx();
    const m = sceneMenu(c, { kind: "empty" });
    at(m, "add", "add.sofa")!.run!();
    expect(c.onAdd).toHaveBeenCalledWith("sofa");
    at(m, "show", "show.u2")!.run!();
    at(m, "show", "show.o2")!.run!();
    expect([c.onShowUnit, c.onShowObject].map((f) => vi.mocked(f).mock.calls)).toEqual([[["u2"]], [["o2"]]]);
    expect(at(sceneMenu(ctx({ units: [], objects: [] }), { kind: "empty" }), "show")).toBeUndefined();
  });
  it("leaves only Stop while a render is under way", () => {
    for (const hit of [{ kind: "empty" }, { kind: "unit", id: "u1" }] as const) expect(ids(sceneMenu(ctx({ busy: true }), hit).items)).toEqual(["stop"]);
  });
  it("renders and goes to a saved view in Render, where nothing is added", () => {
    const m = sceneMenu(ctx({ mode: "render", views: [{ id: "v1", name: "Front" }] }), { kind: "empty" });
    expect(ids(m.items)).toEqual(["render", "render.all", "view.save", "views", "decor", "step.scene"]);
    expect(at(m, "views", "view.v1")!.label).toBe("Front");
  });
});

describe("the menus of the room plan", () => {
  const plan: RoomPlan = RoomPlanSchema.parse({
    walls: [{ id: "n", x: 0, y: 0 }, { id: "e", x: 4000, y: 0 }, { id: "s", x: 4000, y: 3000 }, { id: "w", x: 0, y: 3000 }],
    openings: [{ id: "o2", kind: "door", wall: "s", at: 200, width: 830, sill: 0, height: 2050 }],
    obstacles: [{ id: "b1", kind: "pillar", x: 2000, y: 1500, width: 300, depth: 300, rotation: 0 }],
    spots: [{ id: "f1", x: 1500, y: 315, width: 600, depth: 600, meuble: "u1" }],
  });
  const open = (id: string | null, point: readonly [number, number] | null, over: Partial<PlanMenuContext> = {}) => {
    const onChange = vi.fn<PlanMenuContext["onChange"]>();
    const p = over.plan ?? plan;
    const m = planMenu({ t: en, plan: p, unplaced: [], name: (x) => `${x.kind} ${x.n}`, canUndo: false, canRedo: true, onChange, onUndo: vi.fn(), onRedo: vi.fn(), onRemove: vi.fn(), ...over }, piecesOf(p).find((x) => x.id === id) ?? null, point);
    return { m, changed: () => onChange.mock.calls[0]![0] };
  };
  it("adds a window in the wall where it was clicked", () => {
    const { m, changed } = open("e", [4000, 900]);
    at(m, "add", "add.window")!.run!();
    const { plan: p, id } = changed();
    expect(p.openings.find((o) => o.id === id)).toMatchObject({ kind: "window", wall: "e", at: 300, width: 1200 });
    expect(planProblems(p)).toEqual([]);
  });
  it("adds a pillar where it was clicked, and a corner in the wall", () => {
    const a = open(null, [900, 2000]);
    at(a.m, "add", "add.pillar")!.run!();
    expect(a.changed().plan.obstacles[1]).toMatchObject({ x: 900, y: 2000 });
    const b = open("n", [1000, 0]);
    at(b.m, "corner")!.run!();
    expect(b.changed().plan.walls[1]).toMatchObject({ x: 1000, y: 0 });
  });
  it("turns a door's hinges and its way; a wall of three stays, with the reason", () => {
    const { m, changed } = open("o2", [3000, 3000]);
    expect(ids(m.items)).toEqual(["hinge", "swing", "duplicate", "remove"]);
    at(m, "swing")!.run!();
    expect(changed().plan.openings[0]).toMatchObject({ swing: "out" });
    const three = { ...plan, openings: [], walls: plan.walls.slice(0, 3) };
    expect(at(open("n", null, { plan: three }).m, "remove")!.reason).toBe(en.cm.plan.threeWalls);
  });
  it("does not duplicate a unit's place; undo is greyed when there is nothing to undo", () => {
    expect(ids(open("f1", null).m.items)).toEqual(["turn", "remove"]);
    const { m } = open(null, null);
    expect([at(m, "undo")!.disabled, at(m, "redo")!.disabled]).toEqual([true, false]);
  });
});
