import { createBuild, parseDesign, parseProfile, sampleSwissWorkshop } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { alongLine, cabinetGrip, pieceGrip, snapCabinet, snapDepth } from "./depth-grip";

const profile = parseProfile(sampleSwissWorkshop);
const layout = (rotation: 0 | 90 | 180 | 270) => createBuild(parseDesign({
  schemaVersion: 2, trims: [{ id: "f", kind: "fascia", from: "a", height: 100, depth: 0 }],
  cabinets: [{ id: "a", width: 600, height: 870, depth: 560, placement: { x: 1000, y: 0, rotation }, columns: [{ id: "c", root: { id: "s" } }] }],
}), profile, { nesting: false }).layout;

describe("the handle that moves a piece of the unit in depth", () => {
  it("stands on the front face, and goes towards the back of its cabinet, however turned", () => {
    expect([0, 90, 180, 270].map((r) => pieceGrip(layout(r as 0), "@unit/f"))).toEqual([
      { at: [1300, 920, -0], back: [0, 0, -1] },
      { at: [1000, 920, -300], back: [-1, 0, 0] },
      { at: [700, 920, -0], back: [0, 0, 1] },
      { at: [1000, 920, 300], back: [1, 0, 0] },
    ]);
    expect(pieceGrip(layout(0), "@unit/x")).toBeNull();
  });

  it("follows the pointer along the depth, from any side but straight ahead", () => {
    // From above, over a point 80 mm behind.
    expect(alongLine([0, 2000, -80], [0, -1, 0], [0, 0, 0], [0, 0, -1])).toBeCloseTo(80);
    // From the right side, with a ray that is not of length 1.
    expect(alongLine([3000, 0, 40], [-2, 0, 0], [0, 0, 0], [0, 0, -1])).toBeCloseTo(-40);
    // Aslant: the ray crosses the line 50 mm behind.
    expect(alongLine([1000, 1000, 950], [-1, -1, -1], [0, 0, 0], [0, 0, -1])).toBeCloseTo(50);
    expect(alongLine([0, 0, 3000], [0, 0, -1], [10, 0, 0], [0, 0, -1])).toBeNull();
  });

  it("snaps to the fronts and the carcass, not with Alt, and stops at both ends", () => {
    const s = { fronts: -19, max: 200 };
    expect(snapDepth(-14, s, 8, false)).toBe("fronts");
    expect(snapDepth(6, s, 8, false)).toBe(0);
    expect(snapDepth(-11, s, 30, false)).toBe("fronts");
    expect(snapDepth(-5, s, 30, false)).toBe(0);
    expect(snapDepth(6.2, s, 8, true)).toBe(6);
    expect(snapDepth(-14, s, 8, true)).toBe(-14);
    expect(snapDepth(-300, s, 8, true)).toBe("fronts");
    expect(snapDepth(900, s, 8, false)).toBe(200);
    // Every front inset: the fronts are the carcass.
    expect(snapDepth(-30, { fronts: 0, max: 200 }, 8, false)).toBe(0);
  });
});

describe("the handle that moves a cabinet in depth", () => {
  it("stands on its front top edge, and not on a turned one", () => {
    expect(cabinetGrip(layout(0), "a")).toEqual({ at: [1300, 870, -0], back: [0, 0, -1] });
    expect(cabinetGrip(layout(90), "a")).toBeNull();
    expect(cabinetGrip(layout(0), "x")).toBeNull();
  });

  it("snaps to the closest stop, not with Alt, and stops at both ends", () => {
    const s = { min: 0, max: 500, stops: [0, 210, 240.5] };
    expect(snapCabinet(6, s, 8, false)).toBe(0);
    expect(snapCabinet(228, s, 30, false)).toBe(240.5);
    expect(snapCabinet(206.3, s, 8, true)).toBe(206);
    expect(snapCabinet(100.4, s, 8, false)).toBe(100);
    expect(snapCabinet(-40, s, 8, true)).toBe(0);
    expect(snapCabinet(900, s, 8, false)).toBe(500);
  });
});
