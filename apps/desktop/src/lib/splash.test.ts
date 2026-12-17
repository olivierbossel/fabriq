import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pickSplash, SPLASH_IMAGES, SPLASH_SHOWN } from "./splash";

describe("splash screen", () => {
  it("draws different F's, from the first to the last", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      const picked = pickSplash();
      expect(new Set(picked).size).toBe(SPLASH_SHOWN);
      picked.forEach((n) => seen.add(n));
    }
    expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: SPLASH_IMAGES }, (_, i) => i + 1));
    expect(pickSplash(() => 0)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(pickSplash(() => 0.9999)).toEqual([80, 79, 78, 77, 76, 75, 74, 73, 72, 71, 70, 69]);
  });

  it("has an image for each", () => {
    for (let n = 1; n <= SPLASH_IMAGES; n++) expect(existsSync(new URL(`../../public/splash/${String(n).padStart(2, "0")}.webp`, import.meta.url))).toBe(true);
  });
});
