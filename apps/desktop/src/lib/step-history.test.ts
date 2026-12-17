import { describe, expect, it } from "vitest";
import { add, changedValues, goTo, isLast, MAX_STEPS, MERGE_MS, redoStep, same, undoOne, undoStep, viewOf, withValues, type Change, type Entry, type HistoryStep, type Moved } from "./step-history";

const set = (path: string, before: unknown, after: unknown): Change => ({ path: path.split("/"), before, after });
let id = 0;
const after = (list: readonly Entry[], step: HistoryStep, changes: Change[], o: { key?: string; at?: number } = {}) => add(list, { id: ++id, step, changes, key: o.key ?? null, at: o.at ?? 0 });
const ids = (list: readonly Entry[]) => list.map((e) => e.id);
const value = (m: Moved) => m.values.map((v) => [v.path.join("/"), v.value]);

describe("history of a step", () => {
  it("undoes and redoes its own changes, whatever the other steps did since", () => {
    let h = after([], "scene", [set("room/window", true, false)]);
    h = after(h, "render", [set("environment/id", "day", "dusk")]);
    const back = undoStep(h, "scene");
    expect(value(back)).toEqual([["room/window", true]]);
    expect(viewOf(back.entries, "render").done).toHaveLength(1);
    expect(value(redoStep(back.entries, "scene"))).toEqual([["room/window", false]]);
    expect(undoStep(back.entries, "scene")).toEqual({ entries: back.entries, values: [] });
  });

  it("Design goes through every change of the furniture; Build only its own, until another step changes it", () => {
    let h = after([], "build", [set("design", "a", "b")]);
    expect(viewOf(h, "build").done).toHaveLength(1);
    h = after(h, "design", [set("design", "b", "c")]);
    expect(viewOf(h, "build").done).toHaveLength(0);
    expect(viewOf(h, "design").done).toHaveLength(2);
    // Undone in Design: Build finds its change again.
    h = undoStep(h, "design").entries;
    expect(value(undoStep(h, "build"))).toEqual([["design", "a"]]);
  });

  it("never undoes a value changed since from another step, nor what came before it", () => {
    let h = after([], "scene", [set("decor", true, false)]);
    h = after(h, "scene", [set("room/window", true, false)]);
    h = after(h, "render", [set("decor", false, true)]);
    expect(viewOf(h, "scene").done.map((e) => e.changes[0]!.path.join("/"))).toEqual(["room/window"]);
  });

  it("a new change drops what was undone on the step, and only there", () => {
    let h = after([], "scene", [set("room/window", true, false)]);
    h = after(h, "render", [set("environment/id", "day", "dusk")]);
    h = undoStep(undoStep(h, "scene").entries, "render").entries;
    h = after(h, "scene", [set("room/door", true, false)]);
    expect(viewOf(h, "scene").undone).toHaveLength(0);
    expect(viewOf(h, "render").undone).toHaveLength(1);
  });

  it("merges changes of one key close in time, from the first value to the last", () => {
    let h = after([], "render", [set("environment/rotation", 0, 10)], { key: "r", at: 0 });
    h = after(h, "render", [set("environment/rotation", 10, 20)], { key: "r", at: 500 });
    expect(h).toHaveLength(1);
    expect(value(undoStep(h, "render"))).toEqual([["environment/rotation", 0]]);
    h = after(h, "render", [set("environment/rotation", 20, 30)], { key: "r", at: 500 + MERGE_MS });
    expect(h).toHaveLength(2);
  });

  it("goes to any point, back and forth, and to the start", () => {
    let h: readonly Entry[] = [];
    for (const n of [1, 2, 3, 4]) h = after(h, "design", [set("design", n - 1, n)]);
    const all = ids(h);
    const first = goTo(h, "design", all[0]!);
    expect(first.values.slice(-1)[0]!.value).toBe(1);
    const third = goTo(first.entries, "design", all[2]!);
    expect(third.values.slice(-1)[0]!.value).toBe(3);
    expect(viewOf(third.entries, "design").done[0]!.id).toBe(all[2]);
    expect(goTo(h, "design", null).values.slice(-1)[0]!.value).toBe(0);
    expect(goTo(h, "design", all[3]!).values).toEqual([]);
  });

  it("undoes one change by itself only while nothing it touched was changed since", () => {
    let h = after([], "scene", [set("room/window", true, false)]);
    const one = h[0]!.id;
    h = after(h, "scene", [set("room/door", true, false)]);
    expect(isLast(h, one)).toBe(true);
    expect(value(undoOne(h, one))).toEqual([["room/window", true]]);
    h = after(h, "render", [set("room", {}, {})]);
    expect(isLast(h, one)).toBe(false);
    expect(undoOne(h, one).values).toEqual([]);
  });

  it("keeps a limited number of changes per step", () => {
    let h = after([], "render", [set("render/size", 1, 2)]);
    for (let i = 0; i < MAX_STEPS + 5; i++) h = after(h, "design", [set("design", i, i + 1)]);
    expect(viewOf(h, "design").done).toHaveLength(MAX_STEPS);
    expect(viewOf(h, "render").done).toHaveLength(1);
  });
});

describe("values", () => {
  it("compares whatever the order of the keys; undefined is not there", () => {
    expect(same({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2, d: undefined }], a: 1 })).toBe(true);
    expect(same([1], [1, 2])).toBe(false);
    expect(same(null, undefined)).toBe(false);
  });
  it("finds the changed values one by one, and puts them back", () => {
    const a = { room: { window: true, width: 1 }, decor: true, placements: { A: { x: 1, y: 2 } }, objects: [{ id: "o" }] };
    const b = { room: { window: false, width: 1 }, decor: true, placements: { A: { x: 5, y: 2 } }, objects: [] };
    const changes = changedValues(a, b);
    expect(changes.map((c) => c.path.join("/"))).toEqual(["room/window", "placements/A/x", "objects"]);
    expect(withValues(b, changes.map((c) => ({ path: c.path, value: c.before })))).toEqual(a);
    expect(withValues({ a: { b: 1 } }, [{ path: ["a", "b"], value: undefined }])).toEqual({ a: {} });
  });
});
