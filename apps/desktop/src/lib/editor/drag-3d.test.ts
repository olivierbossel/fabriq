import { describe, expect, it } from "vitest";
import { caseBoxes, designDelta, dragPlane, gapsBeside, guideLine, hitPlane, mmPerPx } from "./drag-3d";

const place = (cabinetId: string, x: number, more: object = {}) => ({ cabinetId, x, y: 0, z: 0, rotation: 0 as const, width: 600, depth: 560, height: 870, ...more });

describe("a cabinet dragged in the 3D view", () => {
  it("is dragged on the floor, or on an upright plane facing the front when it hangs on the wall", () => {
    expect(dragPlane(["x", "y"], [10, 400, -20]).normal).toEqual([0, 1, 0]);
    expect(dragPlane(["x", "z"], [10, 400, -20]).normal).toEqual([0, 0, 1]);
  });

  it("follows the pointer's ray on that plane, in the design's axes", () => {
    const floor = dragPlane(["x", "y"], [0, 500, 0]);
    // From above, looking down and a little forward.
    const hit = hitPlane([100, 2500, 1000], [0, -1, -0.5], floor)!;
    expect(hit.map((v) => Math.round(v))).toEqual([100, 500, 0]);
    expect(hitPlane([0, 2500, 0], [1, 0, 0], floor)).toBeNull();
    expect(hitPlane([0, 2500, 0], [0, 1, 0], floor)).toBeNull();
    // Scene z towards the camera is the design's y towards the front.
    expect(designDelta([0, 0, 0], [120, 30, -200], ["x", "y"])).toEqual({ x: 120, y: 200 });
    expect(designDelta([0, 0, 0], [120, 30, -200], ["x", "z"])).toEqual({ x: 120, z: 30 });
  });

  it("snaps within as many mm as 8 px cover where the cabinet is", () => {
    expect(mmPerPx(8, 4000, 30, 800)).toBeCloseTo((8 * 2 * 4000 * Math.tan(Math.PI / 12)) / 800);
  });

  it("shows the free space on each side, to the nearest cabinet at its height and depth", () => {
    const boxes = caseBoxes([place("a", 0), place("b", 750), place("c", 1500), place("w", 750, { z: 1400, height: 700 })]);
    expect(gapsBeside(boxes, "b")).toEqual({ left: 150, right: 150 });
    expect(gapsBeside(boxes, "a")).toEqual({ left: null, right: 150 });
    expect(gapsBeside(boxes, "w")).toEqual({ left: null, right: null });
  });

  it("draws a guide where the edges meet, across both cabinets, at the front", () => {
    const [a, b] = caseBoxes([place("a", 0), place("b", 600, { y: 30 })]);
    expect(guideLine("x", 600, a!, b!)).toEqual([[600, 0, -0], [600, 870, -0]]);
    expect(guideLine("y", 0, a!, b!)).toEqual([[0, 0, -0], [1200, 0, -0]]);
  });
});
