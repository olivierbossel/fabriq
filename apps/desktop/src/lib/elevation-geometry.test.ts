import { deriveParts, sampleSwissWorkshop } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { sampleProject } from "../sample-project";
import { elevationGeometry } from "./elevation-geometry";

describe("elevation geometry", () => {
  const cab = deriveParts(sampleProject.design, sampleSwissWorkshop).cabinets[0]!;
  const g = elevationGeometry(cab, 3);

  it("has the carcass, the fixed and adjustable shelves and every front of the sample", () => {
    expect(g.carcass.map((r) => r.source)).toEqual(["c1/sideL", "c1/sideR", "c1/top", "c1/bottom", "c1/upright1", "c1/upright2", "c1/plinthFront"]);
    expect(g.inner).toHaveLength(3);
    expect(g.shelves).toHaveLength(2 * 3 + 2);
    expect(g.fronts.filter((f) => f.kind === "door")).toHaveLength(4);
    expect(g.fronts.filter((f) => f.kind === "drawer")).toHaveLength(3);
    expect(g.openings).toHaveLength(6);
  });

  it("keeps the door gap between fronts and swings doors towards their hinges", () => {
    const [l, r] = g.fronts.filter((f) => f.source.startsWith("c1/col0/sec0/door"));
    expect(r!.x - (l!.x + l!.w)).toBeCloseTo(3);
    expect(l!.swing![1]![0]).toBeCloseTo(l!.x);
    expect(r!.swing![1]![0]).toBeCloseTo(r!.x + r!.w);
    const drawers = g.fronts.filter((f) => f.kind === "drawer");
    expect(drawers[1]!.z - (drawers[0]!.z + drawers[0]!.h)).toBeCloseTo(3);
  });
});
