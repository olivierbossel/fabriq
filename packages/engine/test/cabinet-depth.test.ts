import { describe, expect, it } from "vitest";
import { cabinetDepth, cabinetEdges, cabinetYs, depthPositionOf, parseDesign, parseProfile, sampleSwissWorkshop, setCabinetEdge, setDepthPosition, slideCabinet, type Design } from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const cab = (id: string, depth: number, more: object = {}) => ({ id, width: 600, height: 870, depth, columns: [{ id: "col0", root: { id: "sec0" } }], ...more });
const design = (...cabinets: object[]): Design => parseDesign({ schemaVersion: 2, cabinets });
const two = (...more: object[]) => design(cab("a", 560), cab("b", 350), ...more);
const ys = (d: Design) => Object.fromEntries(cabinetYs(d));
const pos = (d: Design, id: string) => depthPositionOf(d.cabinets.find((c) => c.id === id)!);

describe("sliding a cabinet in depth", () => {
  it("stops in line with the others' fronts and backs", () => {
    expect(cabinetDepth(two(), "b", profile)).toEqual({ choice: "front", at: 0, min: 0, max: 2000, stops: [0, 210] });
    const d = setDepthPosition(two(cab("c", 400)), "c", { setBack: 100 });
    expect(cabinetDepth(d, "b", profile)!.stops).toEqual([0, 100, 150, 210]);
  });

  it("has nothing to line up with alone, and a turned one keeps its place", () => {
    expect(cabinetDepth(design(cab("a", 560)), "a", profile)).toBeNull();
    const d = two(cab("t", 560, { placement: { x: 3000, y: 0, rotation: 90 } }));
    expect(cabinetDepth(d, "t", profile)).toBeNull();
    expect(slideCabinet(d, "t", 100)).toBe(d);
  });

  it("keeps the choice where it lines up, else the distance", () => {
    expect(pos(slideCabinet(two(), "b", 210), "b")).toBe("back");
    expect(pos(slideCabinet(two(), "b", 120), "b")).toEqual({ setBack: 120 });
    expect(slideCabinet(slideCabinet(two(), "b", 120), "b", 0)).toEqual(two());
    expect(slideCabinet(two(), "b", 0)).toEqual(two());
  });

  it("moves no other cabinet: a back-flush one stays when the deepest slides", () => {
    const d = setDepthPosition(two(), "b", "back");
    const back = slideCabinet(d, "a", 100);
    expect(ys(back)).toEqual({ a: 100, b: 210 });
    expect(pos(back, "b")).toEqual({ setBack: 210 });
    // Forward again, the line it is on goes too.
    const far = setDepthPosition(setDepthPosition(two(), "a", { setBack: 100 }), "b", "back");
    expect(ys(slideCabinet(far, "a", 40))).toEqual({ a: 40, b: 310 });
  });

  it("stops against a cabinet in its way", () => {
    const d = design(cab("a", 560), cab("behind", 300, { placement: { x: 0, y: 700 } }));
    expect(cabinetDepth(d, "a", profile)).toMatchObject({ min: 0, max: 140 });
    expect(cabinetDepth(d, "behind", profile)).toMatchObject({ min: 560, max: 2000 });
  });

  it("keeps a cabinet dragged in front of the line where it can go back to", () => {
    const d = two(cab("c", 560, { placement: { x: 1300, y: -80 } }));
    expect(cabinetDepth(d, "c", profile)).toMatchObject({ at: -80, min: -80 });
    expect(ys(slideCabinet(d, "c", -30)).c).toBe(-30);
    expect(ys(slideCabinet(d, "a", -30)).a).toBe(0);
  });
});

describe("dragging an edge of a cabinet", () => {
  const depthOf = (d: Design, id: string) => d.cabinets.find((c) => c.id === id)!.depth;

  it("back: the front stays, and so do the others", () => {
    const d = setCabinetEdge(two(), "b", "back", 420);
    expect([depthOf(d, "b"), ys(d)]).toEqual([420, { a: 0, b: 0 }]);
    const set = setCabinetEdge(setDepthPosition(two(), "b", { setBack: 50 }), "b", "back", 500);
    expect([depthOf(set, "b"), ys(set).b, pos(set, "b")]).toEqual([450, 50, { setBack: 50 }]);
  });

  it("front: the back stays", () => {
    const d = setCabinetEdge(two(), "b", "front", 100);
    expect([depthOf(d, "b"), ys(d), pos(d, "b")]).toEqual([250, { a: 0, b: 100 }, { setBack: 100 }]);
    // To the front line again: front flush.
    expect(setCabinetEdge(d, "b", "front", 0)).toEqual(two());
  });

  it("a back-flush one stays back flush by its front, and its back is the wall's", () => {
    const d = setDepthPosition(two(), "b", "back");
    const next = setCabinetEdge(d, "b", "front", 160);
    expect([depthOf(next, "b"), ys(next), pos(next, "b")]).toEqual([400, { a: 0, b: 160 }, "back"]);
    expect(cabinetEdges(d, "b", profile).back).toBeNull();
    expect(cabinetEdges(setDepthPosition(two(), "a", "back"), "a", profile).back).toMatchObject({ at: 560 });
  });

  it("the deepest, back flush: its other edge stays although it was the line", () => {
    const d = setDepthPosition(two(), "a", "back");
    const front = setCabinetEdge(d, "a", "front", 60);
    expect([depthOf(front, "a"), ys(front)]).toEqual([500, { a: 60, b: 0 }]);
    const shallow = setCabinetEdge(d, "a", "back", 300);
    expect([depthOf(shallow, "a"), ys(shallow)]).toEqual([300, { a: 0, b: 0 }]);
  });

  it("keeps the depth from 100 to 1200, stops at a cabinet behind", () => {
    expect(cabinetEdges(two(), "b", profile)).toEqual({ front: { at: 0, min: 0, max: 250 }, back: { at: 350, min: 100, max: 1200 } });
    const d = design(cab("a", 560), cab("behind", 300, { placement: { x: 0, y: 700 } }));
    expect(cabinetEdges(d, "a", profile).back).toEqual({ at: 560, min: 100, max: 700 });
    expect(cabinetEdges(design(cab("a", 560)), "a", profile)).toMatchObject({ front: null, back: { max: 1200 } });
  });

  it("leaves a turned cabinet alone", () => {
    const d = two(cab("t", 560, { placement: { x: 3000, y: 0, rotation: 90 } }));
    expect(cabinetEdges(d, "t", profile)).toEqual({ front: null, back: null });
    expect(setCabinetEdge(d, "t", "back", 300)).toBe(d);
  });
});
