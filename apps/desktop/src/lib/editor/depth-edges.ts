import { cabinetEdges, setCabinetEdge, type CompanyProfile, type Design, type PartLayout } from "@timbr/engine";
import type { SectionViewKind } from "../section-geometry";
import type { GuideRect } from "./guides";
import type { Grip } from "./whole-grips";

/**
 * The grips on the front and back edges of the selected cabinet in the views from the side and from above, which change
 * its depth. In the views' mm (lib/section-geometry.ts): the depth runs along x from the side, along z from above.
 */

/** The cabinets as they stand in the view, for the guides: also those the section does not meet. */
export function depthRects(layout: Pick<PartLayout, "cabinets">, view: SectionViewKind): GuideRect[] {
  return layout.cabinets.filter((c) => !c.rotation).map((c) => ({
    id: c.cabinetId, family: "cabinet",
    ...(view === "side" ? { x: c.y, z: c.z, w: c.depth, h: c.height } : { x: c.x, z: c.y, w: c.width, h: c.depth }),
  }));
}

export function depthEdges(design: Design, profile: CompanyProfile, cabinetId: string, rects: readonly GuideRect[], view: SectionViewKind): Grip[] {
  const c = rects.find((x) => x.id === cabinetId);
  if (!c) return [];
  const edges = cabinetEdges(design, cabinetId, profile);
  const side = view === "side";
  const depth = side ? c.w : c.h;
  const grip = (which: "front" | "back"): Grip[] => {
    const e = edges[which];
    if (!e) return [];
    const sign = which === "back" ? 1 : -1;
    // Its sizes at both ends of the way the edge goes.
    const [a, b] = [depth + sign * (e.min - e.at), depth + sign * (e.max - e.at)];
    return [{
      id: `${cabinetId}:${which}`, target: cabinetId, kind: "cabinet", what: which === "back" ? "depthBack" : "depthFront",
      side: side ? (which === "back" ? "right" : "left") : which === "back" ? "top" : "bottom",
      edge: { id: cabinetId, family: "cabinet", axis: side ? "x" : "z", at: e.at, size: depth, sign, min: Math.min(a, b), max: Math.max(a, b) },
      span: side ? [c.z, c.z + c.h] : [c.x, c.x + c.w],
    }];
  };
  return [...grip("front"), ...grip("back")];
}

export const dragDepthEdge = (design: Design, g: Grip, at: number): Design => setCabinetEdge(design, g.target, g.what === "depthFront" ? "front" : "back", at);
