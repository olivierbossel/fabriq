import { describe, expect, it } from "vitest";
import {
  alignDepths, backLine, cabinetY, deriveParts, downgradeDesign, layoutParts, parseDesign, parseProfile, sampleSwissWorkshop, setCabinetSize, setDepthPosition,
  type Design,
} from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const cab = (id: string, depth: number, more: object = {}) => ({ id, width: 600, height: 870, depth, columns: [{ id: "col0", root: { id: "sec0" } }], ...more });
const two = (...more: object[]): Design => parseDesign({ schemaVersion: 2, cabinets: [cab("a", 560), cab("b", 350), ...more] });
const y = (d: Design, id: string) => cabinetY(d, d.cabinets.find((c) => c.id === id)!);
/** Where a cabinet's left side stands front to back in the layout. */
const sideY = (d: Design, id: string) => {
  const r = deriveParts(d, profile);
  return layoutParts(r, profile).parts.find((p) => p.source === `${id}/sideL`)!.y;
};

describe("depth position", () => {
  it("puts fronts on one line by default, as before", () => {
    const d = two();
    expect([y(d, "a"), y(d, "b")]).toEqual([0, 0]);
    expect(backLine(d.cabinets)).toBe(560);
  });

  it("puts a cabinet's back on the deepest one's, or sets it back, and the pieces follow", () => {
    const front = sideY(two(), "b");
    const back = setDepthPosition(two(), "b", "back");
    expect(y(back, "b")).toBe(210);
    expect(sideY(back, "b") - front).toBeCloseTo(210);
    const set = setDepthPosition(two(), "b", { setBack: 100 });
    expect(y(set, "b")).toBe(100);
    expect(sideY(set, "b") - front).toBeCloseTo(100);
    expect(setDepthPosition(set, "b", "front")).toEqual(two());
  });

  it("keeps the choice when a depth changes", () => {
    let d = setDepthPosition(two(), "b", "back");
    d = setCabinetSize(d, "b", "depth", 300);
    expect(y(d, "b")).toBe(260);
    d = setCabinetSize(d, "a", "depth", 600);
    expect(y(d, "b")).toBe(300);
    // A deeper cabinet set back moves the back line.
    d = setDepthPosition(d, "a", { setBack: 50 });
    expect(y(d, "b")).toBe(350);
    d = setDepthPosition(setDepthPosition(two(), "b", { setBack: 80 }), "b", { setBack: 80 });
    expect(y(setCabinetSize(d, "b", "depth", 200), "b")).toBe(80);
  });

  it("leaves turned cabinets out of the back line, and alone", () => {
    const d = two(cab("t", 900, { placement: { x: 3000, y: 0, rotation: 90 } }));
    expect(backLine(d.cabinets)).toBe(560);
    expect(setDepthPosition(d, "t", "back")).toBe(d);
  });

  it("aligns every floor cabinet, and leaves wall units where they are", () => {
    const d = two(cab("w", 320, { placement: { x: 0, y: 240, z: 1500 } }));
    const back = alignDepths(d, "back");
    expect([y(back, "a"), y(back, "b"), y(back, "w")]).toEqual([0, 210, 240]);
    const front = alignDepths(back, "front");
    expect([y(front, "a"), y(front, "b"), y(front, "w")]).toEqual([0, 0, 240]);
  });

  it("splits the plinth front board where the fronts are not on one line", () => {
    const shared = deriveParts(two(), profile).cabinets;
    expect(shared[1]!.plinthId).toBe(shared[0]!.plinthFront?.id);
    const apart = deriveParts(setDepthPosition(two(), "b", "back"), profile).cabinets;
    expect(apart[1]!.plinthFront).toBeDefined();
  });

  it("gives a worktop the depth from the frontmost front to the deepest back", () => {
    const withTop = (d: Design): Design => ({ ...d, trims: [{ kind: "worktop", id: "wt", cabinets: ["a", "b"] }] });
    const top = (d: Design) => deriveParts(withTop(d), profile).cabinets[0]!.worktop!;
    expect(top(two())).toMatchObject({ y: 0, depth: 560 });
    expect(top(setDepthPosition(two(), "b", "back"))).toMatchObject({ y: 0, depth: 560 });
    expect(top(setDepthPosition(two(), "b", { setBack: 300 }))).toMatchObject({ y: 0, depth: 650 });
    // Carried by a cabinet set back: it still starts at the frontmost front.
    const behind = setDepthPosition(two(), "a", { setBack: 40 });
    expect(top(behind)).toMatchObject({ y: -40, depth: 600 });
  });

  it("is refused by a version 1 export", () => {
    expect(downgradeDesign(two())).not.toBeNull();
    expect(downgradeDesign(setDepthPosition(two(), "b", "back"))).toBeNull();
  });
});
