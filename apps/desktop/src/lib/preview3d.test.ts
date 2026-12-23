import { createQuote, layoutParts, parseProfile, sampleSwissWorkshop } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../sample-project";
import { boardColor, clickOutcome, explodeOffset, fitCamera, FALLBACK_BOARD_COLOR, FRONT_ROLES, mixColor, sceneBounds, sceneBox, shouldRefit, stepProgress } from "./preview3d";

const profile = parseProfile(sampleSwissWorkshop);
const quote = createQuote(sampleDesign, profile, { market: "CH", channel: "b2c", now: "2026-12-04T00:00:00Z" });
const layout = layoutParts(quote, profile);

describe("3D preview helpers", () => {
  it("maps layout boxes to scene coordinates (Y up, front towards +Z)", () => {
    const door = layout.parts.find((p) => p.role === "door")!;
    const { center, size } = sceneBox(door);
    expect(size).toEqual([door.dx, door.dz, door.dy]);
    // Fronts sit at negative layout y, so in front (positive scene Z).
    expect(center[2]).toBeGreaterThan(0);
    expect(center[1]).toBe(door.z + door.dz / 2);
  });

  it("takes every piece that closes a niche for a front, and no board of the unit", () => {
    for (const role of ["door", "flap", "front_panel", "drawer_front"]) expect(FRONT_ROLES.has(role)).toBe(true);
    for (const role of ["filler", "fascia", "plinth", "side", "back"]) expect(FRONT_ROLES.has(role)).toBe(false);
  });

  it("takes board colours from the profile, with the neutral fallback", () => {
    expect(boardColor(profile.boards, "H1145-19")).toBe("#b8895a");
    expect(boardColor(profile.boards, "missing")).toBe(FALLBACK_BOARD_COLOR);
    expect(mixColor("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mixColor("#3d82f0", "#b8895a", 0)).toBe("#3d82f0");
  });

  it("fits the camera in front of the whole layout", () => {
    const { min, max } = sceneBounds(layout);
    expect([min[0], min[1], max[0], max[1]]).toEqual([0, 0, 2400, 2000]);
    const cam = fitCamera(layout, 30, 0.8);
    expect(cam.target[0]).toBe(1200);
    expect(cam.position[2]).toBeGreaterThan(max[2]);
    expect(cam.position[0]).toBeGreaterThan(cam.target[0]);
    // A narrower view moves the camera back.
    expect(fitCamera(layout, 30, 0.5).position[2]).toBeGreaterThan(cam.position[2]);
    // The exploded view is wider and needs more room.
    const wide = sceneBounds(layout, true);
    expect(wide.min[0]).toBeLessThan(0);
    expect(wide.max[2]).toBeGreaterThan(max[2]);
    expect(fitCamera(layout, 30, 0.8, true).position[2]).toBeGreaterThan(cam.position[2]);
  });

  it("counts a cabinet's feet: its bounds reach down to its floor, so the scene stands it on them", () => {
    const d = { schemaVersion: 2, cabinets: [{ id: "c1", width: 600, height: 800, depth: 350, base: { kind: "feet", height: 100 }, columns: [{ id: "col0", root: { id: "sec0" } }] }] };
    const onFeet = layoutParts(createQuote(d, profile, { market: "CH", channel: "b2c", now: "2026-12-04T00:00:00Z" }), profile);
    expect(Math.min(...onFeet.parts.map((p) => p.z))).toBe(100);
    expect(sceneBounds(onFeet).min[1]).toBe(0);
  });

  it("a click that opens or shuts a front does not pick it (no grain arrow left on it); other clicks pick and select", () => {
    expect(clickOutcome(true)).toEqual({ pick: false, select: false });
    expect(clickOutcome(false)).toEqual({ pick: true, select: true });
  });

  it("explodes parts away from the carcass, fronts furthest forward", () => {
    const off = (role: string) => explodeOffset(layout.parts.find((p) => p.role === role)!, layout);
    const sides = layout.parts.filter((p) => p.role === "side").map((p) => explodeOffset(p, layout)[0]).sort((a, b) => a - b);
    expect(sides[0]).toBeLessThan(0);
    expect(sides[1]).toBeGreaterThan(0);
    expect(off("top")[1]).toBeGreaterThan(0);
    expect(off("back")[2]).toBeLessThan(0);
    expect(off("door")[2]).toBeGreaterThan(off("drawer_side")[2]);
    expect(off("upright")).toEqual([0, 0, 0]);
  });

  it("animates the exploded view unless reduced motion is asked", () => {
    expect(stepProgress(0, 1, 0.05, false)).toBeCloseTo(0.2);
    expect(stepProgress(0.9, 1, 0.5, false)).toBe(1);
    expect(stepProgress(1, 0, 0.05, false)).toBeCloseTo(0.8);
    expect(stepProgress(0, 1, 0.01, true)).toBe(1);
  });
});

describe("shouldRefit", () => {
  it("refits on its own only while the camera has not been moved by hand", () => {
    expect(shouldRefit(false, false)).toBe(true);
    expect(shouldRefit(false, true)).toBe(false);
  });
  it("Fit, a preset or another cabinet always refit", () => {
    expect(shouldRefit(true, true)).toBe(true);
    expect(shouldRefit(true, false)).toBe(true);
  });
});
