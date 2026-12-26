import { describe, expect, it } from "vitest";
import { cabinetDepth, cabinetYs, depthPositionOf, parseDesign, parseProfile, sampleSwissWorkshop, setDepthPosition, slideCabinet, type Design } from "../src/index.ts";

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
