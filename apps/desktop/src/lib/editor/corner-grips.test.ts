import { createBuild, parseProfile, sampleSwissWorkshop, type Cabinet, type Design } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { cornerGrips, cornerSnaps, dragRadius, gripPoint, stepRadius, withCornerRadius, type CornerGrip } from "./corner-grips";

const profile = parseProfile(sampleSwissWorkshop);
const T = 19;
const consoleTable = (more: Partial<Cabinet> = {}): Design => ({
  schemaVersion: 2,
  cabinets: [{ id: "c1", width: 1000, height: 800, depth: 350, base: { kind: "none" }, back: { kind: "none" }, columns: [{ id: "col0", root: { id: "sec0" } }], ...more }],
});
const resolved = (d: Design) => createBuild(d, profile, { nesting: false }).cabinets[0]!;
const grips = (d: Design) => cornerGrips(d, resolved(d), profile);
const grip = (d: Design, corner: CornerGrip["corner"]) => grips(d).find((g) => g.corner === corner)!;

describe("corner handles", () => {
  it("offers the four corners of a console, on a plinth too (the bottom ones over it), none under a top laid on with an overhang", () => {
    expect(grips(consoleTable()).map((g) => g.corner)).toEqual(["topLeft", "topRight", "bottomLeft", "bottomRight"]);
    const plinth = grips(consoleTable({ base: { kind: "plinth", height: 100 } }));
    expect(plinth.map((g) => g.corner)).toEqual(["topLeft", "topRight", "bottomLeft", "bottomRight"]);
    expect(plinth.find((g) => g.corner === "bottomLeft")!.at).toEqual({ x: 0, z: 100 });
    expect(grips(consoleTable({ top: { kind: "board", overhang: { front: 20 } } })).map((g) => g.corner)).toEqual(["bottomLeft", "bottomRight"]);
  });

  it("stands on the diagonal, inside the corner, never closer to it than the least distance", () => {
    const g = grip(consoleTable(), "topRight");
    expect(g.at).toEqual({ x: 1000, z: 800 });
    expect(gripPoint(g, 0, 12)).toEqual({ x: 988, z: 788 });
    expect(gripPoint(g, 60, 12)).toEqual({ x: 940, z: 740 });
  });

  it("rounds a corner by a drag along the diagonal, squares it near the corner, and keeps the radius in range", () => {
    const g = grip(consoleTable(), "topLeft");
    expect(g.min).toBe(T);
    // In along both axes by 60 mm: the radius is 60.
    expect(dragRadius(g, 0, 60, -60, [], 0)).toBe(60);
    // Only one axis counts half.
    expect(dragRadius(g, 0, 120, 0, [], 0)).toBe(60);
    expect(dragRadius(g, 60, -55, 55, [], 0)).toBe(0);
    expect(dragRadius(g, 0, 10_000, -10_000, [], 0)).toBe(g.max);
    expect(dragRadius(g, 0, 15, -15, [], 0)).toBe(T);
  });

  it("is caught by the board's thickness and the other corners' radii, unless free", () => {
    const d = withCornerRadius(consoleTable(), "c1", "topRight", 120, profile);
    const all = grips(d);
    const g = all.find((x) => x.corner === "topLeft")!;
    const snaps = cornerSnaps(all, g);
    expect(snaps).toEqual([T, 120]);
    expect(dragRadius(g, 0, 116, -116, snaps, 6)).toBe(120);
    expect(dragRadius(g, 0, 116, -116, snaps, 6, true)).toBe(116);
  });

  it("steps by 5 mm (50 with Shift), and squares the corner below its smallest radius", () => {
    const d = consoleTable();
    expect(stepRadius(grip(d, "topLeft"), 1, false)).toBe(T);
    const r = withCornerRadius(d, "c1", "topLeft", 60, profile);
    expect(stepRadius(grip(r, "topLeft"), 1, false)).toBe(65);
    expect(stepRadius(grip(r, "topLeft"), 1, true)).toBe(110);
    const small = withCornerRadius(d, "c1", "topLeft", T, profile);
    expect(stepRadius(grip(small, "topLeft"), -1, false)).toBe(0);
  });

  it("sets the corner across the cabinet too with Alt, and squares both again with 0", () => {
    const both = withCornerRadius(consoleTable(), "c1", "topLeft", 80, profile, true);
    expect(both.cabinets[0]!.corners).toEqual({ topLeft: { radius: 80 }, topRight: { radius: 80 } });
    expect(withCornerRadius(both, "c1", "topLeft", 0, profile, true).cabinets[0]!.corners).toBeUndefined();
  });

  it("draws the corners seen from above with the front at the bottom, those from the side with the front on the left", () => {
    const d = consoleTable({ base: { kind: "feet", height: 100 } });
    const at = (view: "plan" | "side") => Object.fromEntries(cornerGrips(d, resolved(d), profile, view).map((g) => [g.corner, g.at]));
    expect(at("plan")).toEqual({ frontLeft: { x: 0, z: 0 }, frontRight: { x: 1000, z: 0 }, backLeft: { x: 0, z: 350 }, backRight: { x: 1000, z: 350 } });
    expect(at("side")).toEqual({ topFront: { x: 0, z: 800 }, topBack: { x: 350, z: 800 }, bottomFront: { x: 0, z: 100 }, bottomBack: { x: 350, z: 100 } });
  });

  it("rounds the corner across in the same view with Alt, and drops the dots a curve of another view meets", () => {
    const d = withCornerRadius(consoleTable(), "c1", "frontLeft", 80, profile, true);
    expect(d.cabinets[0]!.planCorners).toEqual({ frontLeft: { radius: 80 }, frontRight: { radius: 80 } });
    expect(cornerGrips(d, resolved(d), profile, "side").map((g) => g.corner)).toEqual(["topBack", "bottomBack"]);
    expect(withCornerRadius(consoleTable(), "c1", "topFront", 60, profile, true).cabinets[0]!.sideCorners).toEqual({ topFront: { radius: 60 }, bottomFront: { radius: 60 } });
  });
});
