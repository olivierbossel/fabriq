import { createBuild, parseDesign, parseProfile, resolvedCabinetOf, sampleSwissWorkshop, type Design } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { boardsForSlot, handleRef, hasGlassBoard, pushRecent, slotsOf, slotValue } from "./finish";
import { selectionColumn } from "./column-size";
import { editorTargets, frontSlots, nearestSlot, openingAt } from "./hits";
import { frontMotions, motionAt, sceneHandles } from "./motion";
import { openPoint, sceneBounds } from "../preview3d";
import { cabinetSelection, childSelection, parentSelection, siblingSelection, selectionExists, selectionKey, selectionMatcher, selectionMemory, selectionOfPath, type Selection } from "./selection";
import { initHistory, record, redo, undo } from "../history";
import { equalBoardCentres, evenShelfHeights, snapPair, snapValue } from "./snap";

const profile = parseProfile(sampleSwissWorkshop);

/** Column a: a door over the two lower slots (wrapped), an open top slot; column b: two shelves and drawers below. */
function design(): Design {
  return parseDesign({
    schemaVersion: 2,
    cabinets: [{
      id: "c1", width: 1000, height: 2000, depth: 500,
      columns: [
        { id: "a", root: { id: "r", split: { along: "height", children: [
          { id: "w", size: 1200, front: { kind: "hinged_left" }, split: { along: "height", children: [{ id: "lo", size: 600 }, { id: "mid" }] } },
          { id: "up", elements: [{ id: "shelf0", type: "shelf", at: 200 }] },
        ] } } },
        { id: "b", root: { id: "r", split: { along: "height", children: [
          { id: "d", size: 500, elements: [{ id: "drawers", type: "drawers", count: 3 }] },
          { id: "s", elements: [{ id: "shelf0", type: "shelf" }, { id: "rail0", type: "rail", at: 900 }] },
        ] } } },
      ],
    }],
  });
}
const cab = () => resolvedCabinetOf(design(), "c1", profile)!;

describe("selection", () => {
  it("reads part sources at every level", () => {
    const d = design();
    expect(selectionOfPath(d, "c1/sideL")).toEqual(cabinetSelection("c1"));
    expect(selectionOfPath(d, "c1/upright1")).toEqual({ kind: "upright", ref: { cabinetId: "c1" }, index: 1 });
    expect(selectionOfPath(d, "c1/a")?.kind).toBe("column");
    expect(selectionOfPath(d, "c1/a/up")?.kind).toBe("compartment");
    expect(selectionOfPath(d, "c1/a/w/top")?.kind).toBe("board");
    expect(selectionOfPath(d, "c1/a/w/doorL")?.kind).toBe("front");
    expect(selectionOfPath(d, "c1/b/d/drawer1")).toEqual({ kind: "element", ref: { cabinetId: "c1", columnId: "b", nodeId: "d", elementId: "drawers" } });
    expect(selectionOfPath(d, "c1/a/up/shelf0")?.kind).toBe("element");
    expect(selectionOfPath(d, "zz/a")).toBeNull();
  });

  it("goes up one level at a time", () => {
    const d = design();
    let s = selectionOfPath(d, "c1/a/lo")!;
    const kinds: string[] = [s.kind];
    for (let p = parentSelection(d, s); p; p = parentSelection(d, p)) kinds.push(`${p.kind}:${p.ref.nodeId ?? p.ref.columnId ?? p.ref.cabinetId}`);
    expect(kinds).toEqual(["compartment", "compartment:w", "compartment:r", "column:a", "cabinet:c1"]);
    s = selectionOfPath(d, "c1/a/up/shelf0")!;
    expect(parentSelection(d, s)).toEqual({ kind: "compartment", ref: { cabinetId: "c1", columnId: "a", nodeId: "up" } });
  });

  it("goes down and sideways by key", () => {
    const d = design();
    const path = (x: Selection | null) => x && `${x.kind}:${x.ref.elementId ?? x.ref.nodeId ?? x.ref.columnId ?? x.ref.cabinetId}${x.ref.front ? "#front" : ""}`;
    const downs: Array<string | null> = [];
    for (let s: Selection | null = cabinetSelection("c1"); s; s = childSelection(d, s)) downs.push(path(s));
    expect(downs).toEqual(["cabinet:c1", "column:a", "compartment:r", "compartment:w", "compartment:lo"]);
    expect(path(childSelection(d, selectionOfPath(d, "c1/b/s")!))).toBe("element:shelf0");
    expect(path(childSelection(d, { kind: "compartment", ref: { cabinetId: "c1", columnId: "a", nodeId: "w" } }))).toBe("compartment:lo");
    expect(path(siblingSelection(d, { kind: "column", ref: { cabinetId: "c1", columnId: "a" } }, 1))).toBe("column:b");
    expect(siblingSelection(d, { kind: "column", ref: { cabinetId: "c1", columnId: "b" } }, 1)).toBeNull();
    expect(path(siblingSelection(d, selectionOfPath(d, "c1/a/up")!, -1))).toBe("compartment:w");
    expect(path(siblingSelection(d, selectionOfPath(d, "c1/b/s/shelf0")!, 1))).toBe("element:rail0");
    expect(siblingSelection(d, cabinetSelection("c1"), -1)).toBeNull();
  });

  it("knows when the selection is gone", () => {
    const d = design();
    expect(selectionExists(d, selectionOfPath(d, "c1/a/w/doorL")!)).toBe(true);
    expect(selectionExists(d, { kind: "upright", ref: { cabinetId: "c1" }, index: 2 })).toBe(false);
    expect(selectionExists(d, { kind: "element", ref: { cabinetId: "c1", columnId: "a", nodeId: "up", elementId: "nope" } })).toBe(false);
  });

  it("lights the pieces of the selection", () => {
    const d = design();
    const front = selectionMatcher(d, selectionOfPath(d, "c1/a/w/doorL"));
    expect(front("c1/a/w/doorL")).toBe(true);
    expect(front("c1/a/lo/top")).toBe(false);
    const drawers = selectionMatcher(d, selectionOfPath(d, "c1/b/d/drawer0"));
    expect(["c1/b/d/drawer0", "c1/b/d/drawer2", "c1/b/s/shelf0"].map(drawers)).toEqual([true, true, false]);
    const niche = selectionMatcher(d, selectionOfPath(d, "c1/a/w"));
    expect(["c1/a/lo/top", "c1/a/w/top", "c1/a/w/doorL", "c1/a/up/shelf0"].map(niche)).toEqual([true, false, true, false]);
    expect(selectionMatcher(d, cabinetSelection("c1"))("c1/sideL")).toBe(false);
    expect(selectionKey(selectionOfPath(d, "c1/a/w/doorL")!)).toBe("c1/a/w#front");
  });
});

describe("selection memory", () => {
  it("undo and redo bring back the selection of each step", () => {
    const memory = selectionMemory();
    const d0 = { step: 0 };
    const d1 = { step: 1 };
    const drawer: Selection = { kind: "element", ref: { cabinetId: "c1", columnId: "a", nodeId: "lo", elementId: "drawers0" } };
    const shelf: Selection = { kind: "element", ref: { cabinetId: "c1", columnId: "b", nodeId: "r", elementId: "shelf2" } };
    let h = initHistory<object>(d0);
    memory.remember(h.present, drawer);
    h = record(h, d1, null, 0);
    memory.remember(h.present, shelf);
    h = undo(h);
    expect(memory.recall(h.present)).toEqual(drawer);
    h = redo(h);
    expect(memory.recall(h.present)).toEqual(shelf);
    expect(memory.recall({ step: 2 })).toBeUndefined();
  });
});

describe("snapping", () => {
  it("each side of a dragged board keeps its own minimum", () => {
    expect(snapPair(400, 400, 500, { minSize: 44, minSizeB: 165 }).b).toBe(165);
    expect(snapPair(400, 400, -500, { minSize: 84, minSizeB: 44 }).a).toBe(84);
    // A column already under its minimum is not pushed out by the drag.
    expect(snapPair(60, 400, 0, { minSize: 84 }).a).toBe(60);
  });

  it("snaps to whole mm, to the pitch and to equal shares", () => {
    expect(snapValue(412.4)).toEqual({ value: 412, kind: "mm" });
    expect(snapValue(412.4, { free: true })).toEqual({ value: 412.4, kind: "free" });
    expect(snapValue(410, { pitch: 32 })).toEqual({ value: 416, kind: "pitch" });
    expect(snapValue(410, { pitch: 32, targets: [405], tolerance: 6 })).toEqual({ value: 405, kind: "equal" });
    expect(snapValue(410, { targets: [420], tolerance: 6 }).kind).toBe("mm");
  });
  it("stays in range, on the pitch when it can", () => {
    expect(snapValue(-50, { min: 0, max: 100 }).value).toBe(0);
    expect(snapValue(99, { pitch: 32, max: 90 }).value).toBe(64);
    expect(snapValue(1000, { min: 1, max: 500 }).value).toBe(500);
  });
  it("shares a pair and attracts the equal share", () => {
    expect(snapPair(300, 500, 98, { tolerance: 5 })).toEqual({ a: 400, b: 400, kind: "equal" });
    expect(snapPair(300, 500, 50)).toEqual({ a: 350, b: 450, kind: "mm" });
    expect(snapPair(300, 500, 900, { minSize: 100 }).a).toBe(700);
  });
  it("gives equal positions", () => {
    expect(equalBoardCentres(1000, 2, 20)).toEqual([500]);
    expect(equalBoardCentres(980, 3, 19)).toEqual([323.5, 656.5]);
    expect(evenShelfHeights(900, 2)).toEqual([300, 600]);
  });
});

describe("hit areas", () => {
  it("lists openings, uprights, boards and placed elements", () => {
    const g = editorTargets(cab());
    expect(g.openings.map((o) => o.path)).toEqual(["c1/a/lo", "c1/a/mid", "c1/a/up", "c1/b/d", "c1/b/s"]);
    expect(g.openings.find((o) => o.path === "c1/a/lo")!.coveredBy).toBe("c1/a/w");
    expect(g.uprights).toHaveLength(1);
    expect(g.uprights[0]!.left + g.uprights[0]!.right).toBeCloseTo(1000 - 3 * 19, 5);
    expect(g.boards.map((b) => b.source)).toEqual(["c1/a/w/top", "c1/a/lo/top", "c1/b/d/top"]);
    expect(g.boards.find((b) => b.source === "c1/a/lo/top")!.before).toBe(600);
    const shelf = g.positioned.find((p) => p.path === "c1/a/up/shelf0")!;
    expect(shelf.z - shelf.bottom).toBe(200);
    expect(shelf.adjustable).toBe(true);
    expect(g.positioned.find((p) => p.type === "rail")!.siblings).toHaveLength(1);
  });
  it("finds the innermost opening under a point", () => {
    const g = editorTargets(cab());
    const lo = g.openings.find((o) => o.path === "c1/a/lo")!;
    expect(openingAt(g.openings, lo.x + 5, lo.z + 5)?.path).toBe("c1/a/lo");
    expect(openingAt(g.openings, -10, 10)).toBeNull();
  });
  it("gives the slots a door can span", () => {
    const d = design();
    const s = frontSlots(d, cab(), { cabinetId: "c1", columnId: "a", nodeId: "w", front: true })!;
    expect(s.slots).toHaveLength(3);
    expect([s.first, s.last]).toEqual([0, 1]);
    expect(nearestSlot(s.slots, s.slots[2]!.z1 - 10, "top")).toBe(2);
    expect(nearestSlot(s.slots, 0, "bottom")).toBe(0);
  });
});

describe("3D fronts", () => {
  it("turns doors about their hinge and slides drawers out", () => {
    const d = design();
    const build = createBuild(d, profile, { nesting: false });
    const m = frontMotions(build.cabinets, build.layout);
    const door = m.get("c1/a/w/door")!;
    expect(door.kind).toBe("turn");
    expect(door.kind === "turn" && door.angle).toBeLessThan(0);
    expect(m.get("c1/b/d/drawer0")?.kind).toBe("slide");
    expect(motionAt(door, 0)).toEqual({ offset: [0, 0, 0], rotation: [0, 0, 0] });
    expect(motionAt(m.get("c1/b/d/drawer0"), 1).offset[2]).toBeGreaterThan(0);
  });
  it("frames the fronts fully open: a door turned about its hinge reaches out in front and past its side", () => {
    const build = createBuild(design(), profile, { nesting: false });
    const m = frontMotions(build.cabinets, build.layout);
    const closed = sceneBounds(build.layout);
    const open = sceneBounds(build.layout, false, m);
    // A left-hinged door turned ~100° stands out in front by about its width and a little past the left side.
    const door = build.layout.parts.find((p) => p.source === "c1/a/w/door" && p.role === "door")!;
    expect(open.max[2] - closed.max[2]).toBeGreaterThan(0.9 * door.dx);
    expect(open.min[0]).toBeLessThan(closed.min[0]);
    // Heights do not change; a point on the hinge axis stays put; a quarter turn about Y takes +X to −Z.
    expect(open.min[1]).toBeCloseTo(closed.min[1]);
    expect(open.max[1]).toBeCloseTo(closed.max[1]);
    const p = openPoint([10, 20, 30], { kind: "turn", axis: "y", pivot: [0, 0, 0], angle: Math.PI / 2 });
    expect(p.map((v) => Math.round(v))).toEqual([30, 20, -10]);
    expect(openPoint([1, 2, 3], { kind: "slide", distance: 100 })).toEqual([1, 2, 103]);
  });
  it("puts a handle on every front that has one", () => {
    const build = createBuild(design(), profile, { nesting: false });
    const h = sceneHandles(build.cabinets, build.layout);
    expect(h.map((x) => x.source).sort()).toEqual(["c1/a/w/door", "c1/b/d/drawer0", "c1/b/d/drawer1", "c1/b/d/drawer2"]);
    expect(h.every((x) => x.a[2] > 0)).toBe(true);
  });
});

describe("colours and handles", () => {
  it("shows the slots of each selection with their source", () => {
    const d = design();
    const drawers = selectionOfPath(d, "c1/b/d/drawer0")!;
    expect(slotsOf(d, drawers)).toEqual(["front", "drawerBox"]);
    const v = slotValue(d, drawers, "front", profile);
    expect(v.boardId).toBe(profile.construction.frontBoardId);
    expect(v.inherited).toBe(true);
    const withOak = { ...d, cabinets: [{ ...d.cabinets[0]!, materials: { front: { boardId: "H1145-19" } } }] };
    expect(slotValue(withOak, cabinetSelection("c1"), "front", profile)).toMatchObject({ boardId: "H1145-19", inherited: false });
    expect(slotValue(withOak, drawers, "front", profile)).toMatchObject({ boardId: "H1145-19", inherited: true });
  });
  it("offers glass boards for glass only", () => {
    expect(boardsForSlot(profile.boards, "glass").every((b) => b.kind === "glass")).toBe(true);
    expect(boardsForSlot(profile.boards, "front").some((b) => b.kind === "glass")).toBe(false);
    expect(hasGlassBoard(profile)).toBe(true);
    expect(hasGlassBoard({ ...profile, boards: profile.boards.filter((b) => b.kind !== "glass"), construction: { ...profile.construction, glassBoardId: undefined } })).toBe(false);
  });
  it("finds the handle owner", () => {
    const d = design();
    expect(handleRef(d, selectionOfPath(d, "c1/a/w/doorL")!)).not.toBeNull();
    expect(handleRef(d, selectionOfPath(d, "c1/a/up/shelf0")!)).toBeNull();
  });
  it("keeps recent choices unique and short", () => {
    expect(pushRecent(["a", "b", "c"], "b", 3)).toEqual(["b", "a", "c"]);
    expect(pushRecent(["a", "b", "c"], "d", 3)).toEqual(["d", "a", "b"]);
  });
});

describe("hit areas of columns of their own size", () => {
  it("a step upright stands on the base and rises to the taller column's top, like a side", () => {
    const d = design();
    d.cabinets[0]!.columns[1]!.height = d.cabinets[0]!.height - 300;
    const c = resolvedCabinetOf(d, "c1", profile)!;
    const u = editorTargets(c).uprights[0]!;
    expect(u.z0).toBeCloseTo(c.baseHeight);
    expect(u.z1).toBeCloseTo(c.height);
  });
});

describe("column of a selection", () => {
  it("finds the column of a niche, an element or a front; none for the cabinet or an upright", () => {
    expect(selectionColumn({ kind: "compartment", ref: { cabinetId: "c1", columnId: "a", nodeId: "lo" } } as Selection)).toEqual({ cabinetId: "c1", columnId: "a" });
    expect(selectionColumn({ kind: "cabinet", ref: { cabinetId: "c1" } } as Selection)).toBeNull();
  });
});
