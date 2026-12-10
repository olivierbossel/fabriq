import { parseProfile, sampleSwissWorkshop, type Design } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../../sample-project";
import { slopeBlocked, slopeTop } from "./slope";

const profile = parseProfile(sampleSwissWorkshop);
const id = sampleDesign.cabinets[0]!.id;
const slopeOf = (d: Design) => d.cabinets[0]!.top?.slope;

describe("sloping a unit's top from the editor", () => {
  it("starts 20 % of the width lower, toggles back to level and switches sides", () => {
    const a = slopeTop(sampleDesign, id, "left", profile, true);
    expect(slopeOf(a)).toEqual({ low: "left", height: 2000 - 480 });
    const b = slopeTop(a, id, "right", profile, true);
    expect(slopeOf(b)).toEqual({ low: "right", height: 1520 });
    expect(slopeOf(slopeTop(b, id, "right", profile, true))).toBeUndefined();
    expect(slopeOf(slopeTop(b, id, null, profile))).toBeUndefined();
  });

  it("is refused with column sizes or an overhang", () => {
    const cols = structuredClone(sampleDesign);
    cols.cabinets[0]!.columns[0]!.height = 1500;
    expect(slopeBlocked(cols, id)).toBe("columns");
    expect(slopeTop(cols, id, "left", profile)).toBe(cols);
    const over = structuredClone(sampleDesign);
    over.cabinets[0]!.top = { kind: "board", overhang: { front: 20 } };
    expect(slopeBlocked(over, id)).toBe("overhang");
    expect(slopeBlocked(sampleDesign, id)).toBeNull();
  });
});
