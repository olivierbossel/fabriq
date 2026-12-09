import { describe, expect, it } from "vitest";
import { HARDBOARD_ALBEDO, HARDBOARD_SATURATION, linearRgb, luminance, plausibleAlbedo } from "./albedo";

const hue = (hex: string) => {
  const [r, g, b] = linearRgb(hex);
  const max = Math.max(r, g, b);
  return [r / max, g / max, b / max];
};

describe("plausibleAlbedo", () => {
  it("lifts the sample's raw hardboard into range and keeps it brown", () => {
    expect(luminance(linearRgb("#8a6a4c"))).toBeLessThan(0.2);
    const out = plausibleAlbedo("#8a6a4c", HARDBOARD_ALBEDO);
    const l = luminance(linearRgb(out));
    expect(l).toBeGreaterThanOrEqual(0.345);
    expect(l).toBeLessThanOrEqual(0.455);
    const [r, g, b] = linearRgb(out);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
    hue(out).forEach((c, i) => expect(c).toBeCloseTo(hue("#8a6a4c")[i]!, 1));
  });

  it("a calmer hardboard keeps its hue and its luminance", () => {
    const out = plausibleAlbedo("#8a6a4c", HARDBOARD_ALBEDO, HARDBOARD_SATURATION);
    const l = luminance(linearRgb(out));
    expect(l).toBeGreaterThanOrEqual(0.345);
    expect(l).toBeLessThanOrEqual(0.455);
    const [r, g, b] = linearRgb(out);
    const [r0, , b0] = linearRgb(plausibleAlbedo("#8a6a4c", HARDBOARD_ALBEDO));
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
    // Less spread between channels than the plain lift.
    expect(r - b).toBeLessThan(r0 - b0);
  });

  it("leaves a colour in range alone and brings a bright one down", () => {
    expect(plausibleAlbedo("#b0a08c", [0.3, 0.6])).toBe("#b0a08c");
    expect(luminance(linearRgb(plausibleAlbedo("#ffffff", HARDBOARD_ALBEDO)))).toBeCloseTo(0.45, 2);
  });

  it("handles black and saturated colours", () => {
    expect(luminance(linearRgb(plausibleAlbedo("#000000", HARDBOARD_ALBEDO)))).toBeCloseTo(0.35, 2);
    const red = linearRgb(plausibleAlbedo("#c00000", HARDBOARD_ALBEDO));
    expect(Math.max(...red)).toBeLessThanOrEqual(0.9 + 1e-3);
    expect(luminance(red)).toBeGreaterThan(0.3);
    expect(plausibleAlbedo("tomato", HARDBOARD_ALBEDO)).toBe("tomato");
  });
});
