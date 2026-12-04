import { describe, expect, it } from "vitest";
import { fromMinor, roundToStep, toMinor } from "../src/money.ts";

describe("money", () => {
  it("converts to minor units half up without float noise", () => {
    expect(toMinor(0.285)).toBe(29);
    expect(toMinor(1.005)).toBe(101);
    expect(toMinor(742.266)).toBe(74227);
    expect(fromMinor(74227)).toBe(742.27);
  });

  it("rounds to 0.05 steps half up", () => {
    expect(roundToStep(80239, 0.05)).toBe(80240);
    expect(roundToStep(80237, 0.05)).toBe(80235);
    expect(roundToStep(80232, 0.05)).toBe(80230);
    expect(roundToStep(80242, 0.05)).toBe(80240);
    expect(roundToStep(80243, 0.05)).toBe(80245);
    expect(roundToStep(80243, 0.01)).toBe(80243);
  });
});
