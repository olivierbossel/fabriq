import { describe, expect, it } from "vitest";
import { CompanyProfileSchema, DIMENSION_SYSTEMS, dimensionStandard, gridHeights, gridWidths, nearestGridSize, parseProfile, sampleSwissWorkshop } from "../src/index.ts";

describe("dimension systems", () => {
  it("SMS: 550 module, heights in sixths of 127 (base 762, tall 2032 / 2286)", () => {
    const s = dimensionStandard("sms");
    expect(s.widths.main).toContain(550);
    expect(s.baseUnit.height).toBe(762);
    expect(s.tallUnit.heights).toEqual([2032, 2286]);
    expect(gridHeights("sms").slice(0, 6)).toEqual([127, 254, 381, 508, 635, 762]);
  });

  it("SMS+: the base unit is 797 (6/6 + 35), worktop 650 deep", () => {
    expect(dimensionStandard("sms_plus").baseUnit.height).toBe(797);
    expect(dimensionStandard("sms_plus").worktop.depth).toBe(650);
    expect(gridHeights("sms_plus")).toContain(797);
  });

  it("EURO: 600 module, no height step", () => {
    expect(gridWidths("euro")).toEqual([300, 400, 450, 500, 600, 900, 1200]);
    expect(dimensionStandard("euro").heightStep).toBeNull();
  });

  it("every system's grid is sorted and unique", () => {
    for (const sys of DIMENSION_SYSTEMS) {
      for (const g of [gridWidths(sys), gridHeights(sys)]) expect(g).toEqual([...new Set(g)].sort((a, b) => a - b));
    }
  });

  it("nearestGridSize snaps within 1 % (at least 5 mm) and leaves the rest", () => {
    expect(nearestGridSize(548, gridWidths("sms"))).toBe(550);
    expect(nearestGridSize(1016 + 9, gridHeights("sms"))).toBe(1016);
    expect(nearestGridSize(700, gridWidths("sms"))).toBeNull();
    expect(nearestGridSize(640, gridWidths("sms"), 60)).toBe(600);
  });

  it("the profile takes an optional system", () => {
    expect(parseProfile(sampleSwissWorkshop).dimensionSystem).toBeUndefined();
    expect(parseProfile({ ...sampleSwissWorkshop, dimensionSystem: "sms" }).dimensionSystem).toBe("sms");
    expect(CompanyProfileSchema.safeParse({ ...sampleSwissWorkshop, dimensionSystem: "imperial" }).success).toBe(false);
  });
});
