import { describe, expect, it } from "vitest";
import { fitView, MAX_SCALE, zoomAt } from "./viewport";

describe("scan viewport", () => {
  it("fits and centres the image", () => {
    expect(fitView(1000, 500, 2000, 1000, 0)).toEqual({ scale: 0.5, x: 0, y: 0 });
    const v = fitView(1000, 1000, 2000, 1000, 0);
    expect(v).toEqual({ scale: 0.5, x: 0, y: 250 });
  });

  it("zooms around the pointer", () => {
    const v = zoomAt({ scale: 1, x: 0, y: 0 }, 2, 100, 50, 0.1);
    expect(v).toEqual({ scale: 2, x: -100, y: -50 });
    // The image point under the pointer stays under it.
    expect((100 - v.x) / v.scale).toBe(100);
  });

  it("keeps the scale within bounds", () => {
    expect(zoomAt({ scale: 1, x: 0, y: 0 }, 100, 0, 0, 0.5).scale).toBe(MAX_SCALE);
    expect(zoomAt({ scale: 1, x: 0, y: 0 }, 0.01, 0, 0, 0.5).scale).toBe(0.5);
  });
});
