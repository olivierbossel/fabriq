import { describe, expect, it } from "vitest";
import {
  addElementAt, boardRoom, elementRange, merge, moveElement, nudge, nudgeUpright, parseDesign, parseProfile, remove, resolvedCabinetOf, sampleSwissWorkshop,
  setNodeSize, splitAt, type Design, type DesignRef,
} from "../src/index.ts";
import { resolvedNodes } from "../src/normalize.ts";

const profile = parseProfile(sampleSwissWorkshop);
const ref = (nodeId: string, elementId?: string): DesignRef => ({ cabinetId: "c1", columnId: "a", nodeId, ...(elementId ? { elementId } : {}) });
const cabinet = (root: object, more: object[] = []): Design =>
  parseDesign({ schemaVersion: 2, cabinets: [{ id: "c1", width: 1200, height: 2300, depth: 600, columns: [{ id: "a", root }, ...more] }] } as never);

/** Where everything is: heights from the floor of loose elements and holes, and the boards between compartments. */
function places(d: Design): Record<string, number> {
  const out: Record<string, number> = {};
  for (const col of resolvedCabinetOf(d, "c1", profile)!.columns) {
    for (const n of resolvedNodes(col.root)) {
      for (const e of n.elements) {
        if (e.type === "cutout") { out[`${e.id}.x`] = n.x + e.u; out[`${e.id}.z`] = n.z + e.v; }
        else if ("z" in e) out[e.id] = e.z;
      }
      n.split?.children.slice(0, -1).forEach((k) => { out[`|${k.id}`] = n.split!.along === "height" ? k.z + k.height : k.x + k.width; });
    }
  }
  return out;
}
/** Every place of `before` but the `moved` ones, unchanged in `after`. */
function same(after: Design, before: Design, moved: string[] = []) {
  const [a, b] = [places(after), places(before)];
  for (const k of Object.keys(b)) if (!moved.includes(k)) expect(Math.abs((a[k] ?? NaN) - b[k]!), k).toBeLessThan(0.2);
  expect(parseDesign(after)).toEqual(after);
}

/** A wardrobe: two fixed shelves low down, a rail and a hole above them. */
const wardrobe = (rail: object = { at: 1300 }) => cabinet({ id: "r", split: { along: "height", children: [
  { id: "lo", size: 200 },
  { id: "mid", size: 360, elements: [{ id: "low", type: "shelf", at: 100 }] },
  { id: "up", elements: [{ id: "rail", type: "rail", ...rail }, { id: "hole", type: "cutout", panel: "back", shape: "round", width: 60, u: 300, v: 500 }] },
] } });

describe("a board that moves", () => {
  it("leaves the rail, the shelf and the hole beside it where they are, both ways", () => {
    for (const by of [150, -150]) {
      const d = nudge(wardrobe(), ref("mid"), by, profile);
      same(d, wardrobe(), ["|mid"]);
      expect(places(d)["|mid"]! - places(wardrobe())["|mid"]!).toBeCloseTo(by, 1);
    }
    same(setNodeSize(wardrobe(), ref("mid"), 500, profile), wardrobe(), ["|mid"]);
  });

  it("keeps a rail without a height under the top, above the board or below it", () => {
    same(nudge(wardrobe({}), ref("mid"), 150, profile), wardrobe({}), ["|mid"]);
    const below = cabinet({ id: "r", split: { along: "height", children: [{ id: "lo", size: 1500, elements: [{ id: "rail", type: "rail" }] }, { id: "up" }] } });
    same(nudge(below, ref("lo"), 200, profile), below, ["|lo"]);
  });

  it("pushes the rail once it reaches it, and stops when nothing can give way", () => {
    const start = places(wardrobe());
    const gap = start["rail"]! - start["|mid"]!;
    const d = nudge(wardrobe(), ref("mid"), gap + 100, profile);
    const p = places(d);
    expect(p["rail"]).toBeGreaterThan(p["|mid"]!);
    expect(p["rail"]).toBeGreaterThan(start["rail"]! + 100);
    const far = places(nudge(wardrobe(), ref("mid"), boardSize("up") - 5, profile));
    expect(far["rail"]).toBeGreaterThan(far["|mid"]!);
    expect(boardRoom(wardrobe(), ref("mid"), profile)!.after).toBeCloseTo(30, 1);
  });
  const boardSize = (id: string) => resolvedNodes(resolvedCabinetOf(wardrobe(), "c1", profile)!.columns[0]!.root).find((n) => n.id === id)!.height;

  it("leaves the boards of a group of compartments beside it", () => {
    const d = cabinet({ id: "r", split: { along: "height", children: [
      { id: "lo", size: 500 },
      { id: "door", front: { kind: "double" }, split: { along: "height", children: [{ id: "x", size: 400 }, { id: "y", elements: [{ id: "s", type: "shelf" }] }, { id: "z" }] } },
    ] } });
    same(nudge(d, ref("lo"), 120, profile), d, ["|lo"]);
    same(nudge(d, ref("lo"), -120, profile), d, ["|lo"]);
    // It stops at the next board.
    const p = places(nudge(d, ref("lo"), 900, profile));
    expect(p["|lo"]).toBeLessThan(p["|x"]!);
    expect(p["|x"]).toBeCloseTo(places(d)["|x"]!, 1);
  });

  it("an upright leaves the dividers and holes of its columns", () => {
    const inner = (k: string) => ({ id: `n${k}`, split: { along: "width", children: [{ id: `l${k}`, size: 200, elements: [{ id: `h${k}`, type: "cutout", panel: "back", shape: "round", width: 60, u: 150, v: 500 }] }, { id: `r${k}` }] } });
    const d = cabinet(inner("1"), [{ id: "b", root: inner("2") }]);
    same(nudgeUpright(d, "c1", 1, 60, profile), d);
    same(nudgeUpright(d, "c1", 1, -60, profile), d);
  });
});

describe("a board added or removed", () => {
  it("leaves shelves and rails where they are", () => {
    const d = cabinet({ id: "r", elements: [{ id: "a1", type: "shelf" }, { id: "a2", type: "shelf" }, { id: "rail", type: "rail" }] });
    const s = splitAt(d, ref("r"), "height", 1000, profile);
    same(s.design, d);
    const f = addElementAt(d, ref("r"), { type: "shelf", mount: "fixed" }, 300, profile);
    same(f.design, d);
    same(merge(s.design, ref("r"), profile), d);
  });
});

describe("a shelf or rail that moves", () => {
  const three = () => cabinet({ id: "r", elements: [{ id: "a1", type: "shelf" }, { id: "a2", type: "shelf" }, { id: "a3", type: "shelf" }, { id: "rail", type: "rail" }] });

  it("leaves the evenly spread ones where they are, and so does removing it", () => {
    same(moveElement(three(), ref("r", "a2"), 900, profile), three(), ["a2"]);
    same(nudge(three(), ref("r", "a2"), 32, profile), three(), ["a2"]);
    const gone = remove(three(), ref("r", "a2"), profile);
    const p = places(gone);
    expect(p["a1"]).toBeCloseTo(places(three())["a1"]!, 1);
    expect(p["a3"]).toBeCloseTo(places(three())["a3"]!, 1);
  });

  it("pushes those in its way, up to the top", () => {
    const top = elementRange(three(), ref("r", "a2"), profile)!.max;
    const p = places(moveElement(three(), ref("r", "a2"), 5000, profile));
    expect(p["a2"]).toBeLessThan(p["a3"]!);
    expect(p["a3"]).toBeLessThan(p["rail"]!);
    expect(p["a2"]! - places(three())["a2"]!).toBeGreaterThan(400);
    expect(top).toBeLessThan(2262);
    expect(p["a1"]).toBeCloseTo(places(three())["a1"]!, 1);
  });
});
