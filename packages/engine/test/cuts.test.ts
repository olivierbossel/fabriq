import { describe, expect, it } from "vitest";
import { createBuild, parseDesign, parseProfile, sampleSwissWorkshop, type DesignInput } from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const layout = (rotation: 0 | 90) => createBuild(parseDesign({
  schemaVersion: 2,
  cabinets: [{
    id: "c1", width: 800, height: 2000, depth: 500, base: { kind: "none", height: 0, skirting: { height: 60, depth: 15 } },
    placement: { x: 0, y: 0, rotation },
    columns: [{ id: "a", root: { id: "n", elements: [
      { id: "h1", type: "cutout", panel: "back", shape: "round", width: 60, height: 60, u: 200, v: 300 },
      { id: "h2", type: "cutout", panel: "left", shape: "rect", width: 80, height: 40, u: 100, v: 500 },
    ] } }],
  }],
} as unknown as DesignInput), profile, { nesting: false }).layout;

describe("holes in the layout", () => {
  it("places each hole in its board, right through it", () => {
    const parts = layout(0).parts;
    const back = parts.find((p) => p.role === "back")!;
    // 200 from the opening's left and 300 from its bottom, behind the side and the bottom (both as thick as the board).
    const t = parts.find((p) => p.role === "bottom")!.dz;
    expect(back.cuts).toEqual([{ shape: "round", purpose: "cutout", x: t + 170, y: back.y, z: t + 270, dx: 60, dy: back.dy, dz: 60 }]);
    const left = parts.find((p) => p.source === "c1/sideL")!;
    expect(left.cuts!.map((c) => c.purpose).sort()).toEqual(["cutout", "skirting"]);
    expect(left.cuts!.every((c) => c.x === left.x && c.dx === left.dx)).toBe(true);
    const notch = left.cuts!.find((c) => c.purpose === "skirting")!;
    expect([notch.y + notch.dy, notch.z]).toEqual([left.y + left.dy, left.z]);
    expect(parts.filter((p) => p.cuts).length).toBe(3);
  });

  it("turns the holes with their cabinet", () => {
    for (const p of layout(90).parts) {
      for (const c of p.cuts ?? []) {
        for (const [a, d] of [["x", "dx"], ["y", "dy"], ["z", "dz"]] as const) {
          expect(c[a]).toBeGreaterThanOrEqual(p[a] - 0.01);
          expect(c[a] + c[d]).toBeLessThanOrEqual(p[a] + p[d] + 0.01);
        }
      }
    }
  });
});
