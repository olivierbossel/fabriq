import { describe, expect, it } from "vitest";
import type { Design } from "../src/design.ts";
import {
  addCabinetBeside, addFascia, addWorktop, createBuild, frontEdges, lookup, moveCabinet, parseDesign, parseProfile, placeBeside, sampleSwissWorkshop, setFiller, TEMPLATE_IDS, WALL_TEMPLATE_IDS, BELOW_TEMPLATE_IDS, templatesAt,
  copyCabinet, copyNiche, pasteCabinet, pasteNiche, type CabinetSide, type Clip,
} from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const build = (d: Design) => createBuild(d, profile, { nesting: false } as never);
const cabs = (d: Design) => build(d).cabinets;
const cab = (id: string, width: number, height: number, at?: { x: number; y?: number; z?: number; rotation?: 90 }) =>
  ({ id, width, height, depth: 560, columns: [{ id: "col0", root: { id: "sec0" } }], ...(at ? { placement: { y: 0, ...at } } : {}) });
/** A tall unit, two base units, and a wall unit over the second one. */
const kitchen = (): Design => parseDesign({ schemaVersion: 2, cabinets: [cab("tall", 600, 2200), cab("b1", 900, 870), cab("b2", 600, 870), cab("w", 600, 700, { x: 1500, z: 1400 })] });
const order = (d: Design) => {
  const e = frontEdges(d);
  return d.cabinets.map((c, i) => [c.id, e[i]!.left] as const).sort((a, b) => a[1] - b[1]);
};
const add = (d: Design, id: string, side: CabinetSide, kind: Parameters<typeof addCabinetBeside>[5] = "free_form") => addCabinetBeside(d, cabs(d), profile, id, side, kind);
const place = (d: Design, id: string, side: CabinetSide) => placeBeside(d, cabs(d), profile, id, side);

describe("a cabinet added beside another", () => {
  it("takes its place in the floor row; the next ones and the wall units over them move along", () => {
    expect(order(add(kitchen(), "b1", "left").design)).toEqual([["tall", 0], ["c1", 600], ["b1", 1500], ["b2", 2400], ["w", 2400]]);
    expect(order(add(kitchen(), "b1", "right").design)).toEqual([["tall", 0], ["b1", 600], ["c1", 1500], ["b2", 2400], ["w", 2400]]);
    expect(order(add(kitchen(), "tall", "left").design)[0]).toEqual(["c1", 0]);
  });
  it("is as big as its neighbour when it is empty, and keeps its own size otherwise", () => {
    expect(lookup(add(kitchen(), "b1", "right").design, { cabinetId: "c1" }).cabinet).toMatchObject({ width: 900, height: 870, depth: 560 });
    expect(lookup(add(kitchen(), "b1", "right", "wardrobe").design, { cabinetId: "c1" }).cabinet).toMatchObject({ width: 1600, height: 2300 });
  });
  it("goes between placed cabinets and past fillers", () => {
    const placed = parseDesign({ schemaVersion: 2, cabinets: [cab("a", 600, 870, { x: 100 }), cab("b", 600, 870, { x: 700 })] });
    expect(order(add(placed, "a", "right").design)).toEqual([["a", 100], ["c1", 700], ["b", 1300]]);
    expect(order(add(placed, "a", "left").design)).toEqual([["c1", 100], ["a", 700], ["b", 1300]]);
    const filled = setFiller(kitchen(), "b1", "right", 50);
    expect(order(add(filled, "b1", "right").design).filter(([id]) => id !== "w").map(([, x]) => x)).toEqual([0, 600, 1550, 2450]);
  });
  it("builds without a problem, whatever the kind and the side", () => {
    const d = addWorktop(kitchen(), "b1", { thickness: 40 }).design;
    for (const side of ["left", "right"] as const) for (const kind of TEMPLATE_IDS) expect(() => build(add(d, "b1", side, kind).design)).not.toThrow();
    for (const kind of WALL_TEMPLATE_IDS) expect(() => build(add(d, "b1", "above", kind).design)).not.toThrow();
  });
});

describe("a cabinet added above another", () => {
  const above = (d: Design, id: string, kind: (typeof WALL_TEMPLATE_IDS)[number] = "doors") => lookup(add(d, id, "above", kind).design, { cabinetId: "c1" }).cabinet;
  it("hangs over a low one at the workshop's gap above its worktop, its back on the wall", () => {
    const bare = above(kitchen(), "b1")!;
    const top = addWorktop(kitchen(), "b1", { thickness: 40 }).design;
    const over = above(top, "b1")!;
    expect(bare).toMatchObject({ width: 900, placement: { x: 600 } });
    expect(bare.placement!.y + bare.depth).toBe(560);
    expect(over.placement!.z! - bare.placement!.z!).toBe(40);
    expect(bare.columns[0]!.root.front?.kind).toBe("double");
    expect(above(kitchen(), "b1", "open")!.columns[0]!.root.front).toBeUndefined();
  });
  it("stands on a tall one and on a wall unit", () => {
    expect(above(kitchen(), "tall")).toMatchObject({ width: 600, depth: 560, placement: { x: 0, y: 0, z: 2200 } });
    expect(above(kitchen(), "w")).toMatchObject({ placement: { x: 1500, z: 2100 } });
  });
  it("says why it cannot: the place is taken, a fascia is there, the cabinet is turned", () => {
    expect(place(kitchen(), "b2", "above")).toEqual({ refused: "taken" });
    expect(place(addFascia(kitchen(), "tall", 100).design, "tall", "above")).toEqual({ refused: "taken" });
    const turned = parseDesign({ schemaVersion: 2, cabinets: [cab("a", 600, 870, { x: 0, rotation: 90 })] });
    expect(place(turned, "a", "above")).toEqual({ refused: "turned" });
    const d = kitchen();
    expect(add(d, "b2", "above", "doors").design).toBe(d);
  });
  it("goes beside a wall unit at the same height, when there is room", () => {
    const next = add(kitchen(), "w", "left", "doors").design;
    expect(lookup(next, { cabinetId: "c1" }).cabinet).toMatchObject({ width: 600, height: 700, placement: { x: 900, z: 1400 } });
    expect(place(next, "w", "left")).toEqual({ refused: "taken" });
  });
});

describe("moving a cabinet in its row", () => {
  it("swaps it with its neighbour; the wall unit stays over its own", () => {
    const d = moveCabinet(kitchen(), "b2", -1);
    expect(order(d)).toEqual([["tall", 0], ["b2", 600], ["w", 600], ["b1", 1200]]);
    expect(order(moveCabinet(d, "b2", 1))).toEqual(order(kitchen()));
  });
  it("works with placed cabinets of different widths", () => {
    const placed = parseDesign({ schemaVersion: 2, cabinets: [cab("a", 600, 870, { x: 100 }), cab("b", 900, 870, { x: 700 })] });
    expect(order(moveCabinet(placed, "a", 1))).toEqual([["b", 100], ["a", 1000]]);
  });
  it("does nothing at an end, nor to a wall unit", () => {
    const d = kitchen();
    expect(moveCabinet(d, "tall", -1)).toBe(d);
    expect(moveCabinet(d, "b2", 1)).toBe(d);
    expect(moveCabinet(d, "w", -1)).toBe(d);
  });
});

describe("copying and pasting", () => {
  const ref = (cabinetId: string) => ({ cabinetId, columnId: "col0", nodeId: "sec0" });
  const cabinet = (c: Clip | null) => c as Extract<Clip, { kind: "cabinet" }>;
  const niche = (c: Clip | null) => c as Extract<Clip, { kind: "niche" }>;
  const filled = (): Design => parseDesign({ schemaVersion: 2, cabinets: [
    { ...cab("a", 600, 2000), columns: [{ id: "col0", root: { id: "sec0", front: { kind: "hinged_left" }, split: { along: "height", children: [
      { id: "low", size: 500, elements: [{ id: "drawers", type: "drawers", count: 2, inner: true }] },
      { id: "high", elements: [{ id: "shelf0", type: "shelf", at: 300 }, { id: "shelf1", type: "shelf", at: 1100 }] },
    ] } } }] },
    cab("b", 900, 2000), cab("small", 600, 700),
  ] });
  const content = (d: Design, id: string) => lookup(d, ref(id)).hit!.node;

  it("pastes a niche's divisions, contents and door in another one, twice over, with ids of their own", () => {
    const clip = niche(copyNiche(filled(), ref("a"), profile));
    let d = pasteNiche(filled(), ref("b"), clip, profile);
    d = pasteNiche(d, ref("b"), clip, profile);
    const b = content(d, "b");
    expect(b.front?.kind).toBe("hinged_left");
    expect(b.split?.children).toHaveLength(2);
    expect(b.split!.children[1]!.elements).toHaveLength(2);
    expect(() => build(d)).not.toThrow();
  });
  it("fits a smaller niche: proportions kept, shelves spread evenly", () => {
    const d = pasteNiche(filled(), ref("small"), niche(copyNiche(filled(), ref("a"), profile)), profile);
    const s = content(d, "small");
    expect(s.split!.children[0]!.size).toBeLessThan(200);
    expect(s.split!.children[1]!.elements!.every((e) => !("at" in e))).toBe(true);
    expect(() => build(d)).not.toThrow();
  });
  it("keeps the door of the niche it goes behind, and takes none", () => {
    const behind = { ...ref("a"), nodeId: "high" };
    const d = pasteNiche(filled(), behind, niche(copyNiche(filled(), ref("a"), profile)), profile);
    expect(lookup(d, behind).hit!.node.front).toBeUndefined();
    expect(lookup(d, behind).hit!.node.split?.children).toHaveLength(2);
    expect(() => build(d)).not.toThrow();
  });
  it("copies nothing from an empty niche", () => {
    expect(copyNiche(filled(), ref("b"), profile)).toBeNull();
  });
  it("pastes a cabinet after another, also in another design", () => {
    const clip = cabinet(copyCabinet(filled(), "a"));
    const r = pasteCabinet(kitchen(), cabs(kitchen()), profile, "tall", clip);
    expect(order(r.design)).toEqual([["tall", 0], ["c1", 600], ["b1", 1200], ["b2", 2100], ["w", 2100]]);
    expect(lookup(r.design, { cabinetId: "c1" }).cabinet!.columns).toEqual(filled().cabinets[0]!.columns);
  });
  it("pastes a wall unit above a free cabinet, beside another wall unit, or says the place is taken", () => {
    const d = kitchen();
    const clip = cabinet(copyCabinet(d, "w"));
    const over = pasteCabinet(d, cabs(d), profile, "b1", clip);
    expect(lookup(over.design, { cabinetId: "c1" }).cabinet!.placement).toMatchObject({ x: 600, y: 0 });
    const beside = pasteCabinet(d, cabs(d), profile, "w", clip);
    expect(lookup(beside.design, { cabinetId: "c1" }).cabinet!.placement).toMatchObject({ x: 2100, z: 1400 });
    expect(pasteCabinet(d, cabs(d), profile, "b2", clip)).toEqual({ design: d, refused: "taken" });
  });
});

describe("a cabinet added below another", () => {
  const plinth = { kind: "plinth" as const, height: 80, setback: 30 };
  /** A wardrobe on a plinth with a box on it, and a cabinet beside it. */
  const room = (): Design => parseDesign({ schemaVersion: 2, cabinets: [
    { ...cab("ward", 1000, 2300), base: plinth }, cab("next", 600, 870), cab("box", 1000, 400, { x: 0, z: 2300 }),
  ] });
  const top = (d: Design, id: string) => {
    const c = lookup(d, { cabinetId: id }).cabinet!;
    return (c.placement?.z ?? 0) + c.height;
  };
  it("under a floor cabinet: takes its place in the row with its base, and the cabinet stands on it, lifted by the box", () => {
    const d = room();
    const r = add(d, "ward", "below", "drawers");
    expect(r.ref).toEqual({ cabinetId: "c1" });
    const under = lookup(r.design, { cabinetId: "c1" }).cabinet!;
    expect(under).toMatchObject({ width: 1000, depth: 560, height: 480, base: { kind: "plinth", height: 80 } });
    expect(under.placement).toBeUndefined();
    expect(under.columns[0]!.root.elements?.[0]).toMatchObject({ type: "drawers", count: 2 });
    const ward = lookup(r.design, { cabinetId: "ward" }).cabinet!;
    expect(ward.base).toBeUndefined();
    expect(ward).toMatchObject({ height: 2220, placement: { x: 0, z: 480 } });
    // The carcass is 400 higher: its top, and the box on it.
    expect(top(r.design, "ward")).toBe(top(d, "ward") + 400);
    expect(lookup(r.design, { cabinetId: "box" }).cabinet!.placement!.z).toBe(2700);
    // The cabinet beside it stays where it was.
    expect(order(r.design).find(([id]) => id === "next")).toEqual(order(d).find(([id]) => id === "next"));
    expect(() => build(r.design)).not.toThrow();
  });
  it("under a wall unit: fills the space down to what is under it, or the floor", () => {
    const over = lookup(add(kitchen(), "w", "below", "doors").design, { cabinetId: "c1" }).cabinet!;
    expect(over).toMatchObject({ width: 600, height: 530, placement: { x: 1500, z: 870 } });
    const alone = parseDesign({ schemaVersion: 2, cabinets: [cab("w", 600, 700, { x: 0, z: 1400 })] });
    expect(lookup(add(alone, "w", "below", "open").design, { cabinetId: "c1" }).cabinet).toMatchObject({ height: 1400, placement: { z: 0 } });
  });
  it("says why it cannot: resting on another, too little space, turned; only the kinds that go under", () => {
    expect(place(room(), "box", "below")).toEqual({ refused: "taken" });
    const low = parseDesign({ schemaVersion: 2, cabinets: [cab("b", 600, 870), cab("w", 600, 700, { x: 0, z: 970 })] });
    expect(place(low, "w", "below")).toEqual({ refused: "taken" });
    const turned = parseDesign({ schemaVersion: 2, cabinets: [cab("a", 600, 870, { x: 0, rotation: 90 })] });
    expect(place(turned, "a", "below")).toEqual({ refused: "turned" });
    expect(templatesAt(place(room(), "ward", "below"), "below")).toEqual(BELOW_TEMPLATE_IDS);
    const d = room();
    expect(add(d, "ward", "below", "wardrobe").design).toBe(d);
  });
});
