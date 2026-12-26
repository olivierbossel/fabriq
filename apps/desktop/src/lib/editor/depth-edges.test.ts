import { createBuild, parseDesign, parseProfile, sampleSwissWorkshop } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { depthEdges, depthRects, dragDepthEdge } from "./depth-edges";
import { snapEdge } from "./guides";

const profile = parseProfile(sampleSwissWorkshop);
const cab = (id: string, depth: number) => ({ id, width: 600, height: 870, depth, columns: [{ id: "col0", root: { id: "sec0" } }] });
const design = parseDesign({ schemaVersion: 2, cabinets: [cab("a", 560), cab("b", 350)] });
const { layout } = createBuild(design, profile, { nesting: false });

describe("the grips on a cabinet's front and back", () => {
  it("run along the depth, from the side and from above", () => {
    const of = (view: "side" | "top") => depthEdges(design, profile, "b", depthRects(layout, view), view).map((g) => ({ side: g.side, axis: g.edge.axis, at: g.edge.at, size: g.edge.size, sign: g.edge.sign, span: g.span }));
    expect(of("side")).toEqual([
      { side: "left", axis: "x", at: 0, size: 350, sign: -1, span: [0, 870] },
      { side: "right", axis: "x", at: 350, size: 350, sign: 1, span: [0, 870] },
    ]);
    expect(of("top")).toEqual([
      { side: "bottom", axis: "z", at: 0, size: 350, sign: -1, span: [600, 1200] },
      { side: "top", axis: "z", at: 350, size: 350, sign: 1, span: [600, 1200] },
    ]);
  });

  it("snap to the other cabinet's back, and change the depth alone", () => {
    const rects = depthRects(layout, "side");
    const [, back] = depthEdges(design, profile, "b", rects, "side");
    const at = snapEdge(rects, back!.edge, 553, 10);
    expect(at).toMatchObject({ at: 560, size: 560 });
    const next = dragDepthEdge(design, back!, at.at);
    expect(next.cabinets.map((c) => c.depth)).toEqual([560, 560]);
    expect(snapEdge(rects, back!.edge, 9000, 10).size).toBe(1200);
  });
});
