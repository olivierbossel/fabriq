import type { PlacedCut, PlacedPart } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { cutFaces } from "./cut-piece";
import { shapedMesh, type Vec3 } from "./shaped-piece";

/** A back panel 600 × 800, 8 thick. */
const panel = (cuts: PlacedCut[]): PlacedPart => ({
  partId: "P01", role: "back", cabinetId: "c1", boardId: "b", source: "c1/back", x: 100, y: 400, z: 50, dx: 600, dy: 8, dz: 800,
  axes: { length: "x", width: "z", thickness: "y" }, cuts,
});
const hole = (shape: PlacedCut["shape"], x: number, z: number, dx: number, dz: number): PlacedCut => ({ shape, purpose: "cutout", x, y: 400, z, dx, dy: 8, dz });
/** Signed volume: right only when the faces are closed and all seen from outside. */
const volume = (faces: Vec3[][]) => faces.reduce((sum, f) => {
  for (let k = 1; k + 1 < f.length; k++) {
    const [a, b, c] = [f[0]!, f[k]!, f[k + 1]!];
    sum += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return sum;
}, 0);
const area = (cuts: PlacedCut[]) => volume(cutFaces(panel(cuts))!.faces) / 8;

describe("pieces with holes", () => {
  it("leaves pieces without holes alone", () => {
    expect(cutFaces({ ...panel([]), cuts: undefined } as unknown as PlacedPart)).toBeNull();
    expect(cutFaces(panel([]))).toBeNull();
  });

  it("takes the hole out of the solid: square, round, two overlapping, a notch at the edge", () => {
    const full = 600 * 800;
    expect(area([hole("rect", 200, 200, 100, 60)])).toBeCloseTo(full - 6000, 0);
    const disc = full - area([hole("round", 300, 300, 80, 80)]);
    expect(Math.abs(disc - Math.PI * 1600)).toBeLessThan(20);
    expect(area([hole("rect", 200, 200, 100, 100), hole("rect", 250, 250, 100, 100)])).toBeCloseTo(full - 17500, 0);
    expect(area([hole("rect", 660, 50, 40, 60)])).toBeCloseTo(full - 2400, 0);
  });

  it("draws the outline of the hole, not the strips its faces are made of", () => {
    const { edges } = shapedMesh(panel([hole("rect", 200, 200, 100, 60)]))!;
    // Both faces: the panel's and the hole's outline; and eight lines through the thickness.
    let length = 0;
    for (let i = 0; i < edges!.length; i += 6) length += Math.hypot(edges![i]! - edges![i + 3]!, edges![i + 1]! - edges![i + 4]!, edges![i + 2]! - edges![i + 5]!);
    expect(length).toBeCloseTo(2 * (2800 + 320) + 8 * 8, 0);
  });

  it("cuts a side standing under a slope, whose outline shows its thickness", () => {
    const side: PlacedPart = {
      partId: "P02", role: "side", cabinetId: "c1", boardId: "b", source: "c1/sideL", x: 0, y: 0, z: 0, dx: 18, dy: 500, dz: 1018,
      axes: { length: "z", width: "y", thickness: "x" }, outline: { along: "y", points: [[0, 0], [18, 0], [18, 1018], [0, 1000]] },
      cuts: [{ shape: "rect", purpose: "cutout", x: 0, y: 100, z: 300, dx: 18, dy: 50, dz: 50 }],
    };
    expect(volume(cutFaces(side)!.faces)).toBeCloseTo((18 * 1009 * 500) - 18 * 2500, -1);
  });
});
