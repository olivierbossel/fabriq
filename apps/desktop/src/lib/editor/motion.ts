import type { PartLayout, ResolvedCabinet } from "@timbr/engine";
import { elevationGeometry } from "../elevation-geometry";
import { sceneBox, type Vec3 } from "../preview3d";

/**
 * How fronts open in the 3D view (scene coordinates, see `lib/preview3d.ts`): doors turn about their hinge edge,
 * flaps about their top or bottom edge, drawers and pull-out shelves slide out. Keyed by part source, so every piece of
 * a drawer (front, sides, ends, bottom) moves together. Only cabinets standing square (no rotation) open.
 */
export type FrontMotion =
  | { kind: "turn"; axis: "x" | "y"; pivot: Vec3; angle: number }
  | { kind: "slide"; distance: number };

const DEG = Math.PI / 180;

export function frontMotions(cabinets: readonly ResolvedCabinet[], layout: PartLayout): Map<string, FrontMotion> {
  const out = new Map<string, FrontMotion>();
  const turned = new Set(layout.cabinets.filter((c) => c.rotation !== 0).map((c) => c.cabinetId));
  const bySource = new Map<string, PartLayout["parts"]>();
  for (const p of layout.parts) {
    const list = bySource.get(p.source);
    if (list) list.push(p);
    else bySource.set(p.source, [p]);
  }
  for (const cab of cabinets) {
    if (turned.has(cab.id)) continue;
    for (const f of elevationGeometry(cab).fronts) {
      const part = bySource.get(f.source)?.find((p) => p.role === "door" || p.role === "flap" || p.role === "drawer_front");
      if (!part) continue;
      if (f.kind === "drawer") {
        const side = bySource.get(f.source)?.find((p) => p.role === "drawer_side");
        out.set(f.source, { kind: "slide", distance: Math.round(0.8 * (side?.dy ?? 300)) });
        continue;
      }
      const { center, size } = sceneBox(part);
      const front = center[2] + size[2] / 2;
      switch (f.hinge) {
        case "left":
          out.set(f.source, { kind: "turn", axis: "y", pivot: [center[0] - size[0] / 2, center[1], front], angle: -100 * DEG });
          break;
        case "right":
          out.set(f.source, { kind: "turn", axis: "y", pivot: [center[0] + size[0] / 2, center[1], front], angle: 100 * DEG });
          break;
        case "top":
          out.set(f.source, { kind: "turn", axis: "x", pivot: [center[0], center[1] + size[1] / 2, front], angle: -95 * DEG });
          break;
        case "bottom":
          out.set(f.source, { kind: "turn", axis: "x", pivot: [center[0], center[1] - size[1] / 2, front], angle: 88 * DEG });
          break;
        default:
          break;
      }
    }
    // Pull-out shelves slide with the drawers.
    for (const p of layout.parts) {
      if (p.cabinetId === cab.id && p.role === "pullout_shelf") out.set(p.source, { kind: "slide", distance: Math.round(0.7 * p.dy) });
    }
  }
  return out;
}

/** A handle in the scene: a segment (a point for a knob) on the face of a front, and what it looks like. */
export interface SceneHandle {
  /** Source of the front it is fixed to (it moves with it). */
  source: string;
  a: Vec3;
  b: Vec3;
  style: "bar" | "knob" | "edge";
  finish?: string;
}

/** Every handle of the design in scene coordinates, from the same geometry as the 2D drawing. */
export function sceneHandles(cabinets: readonly ResolvedCabinet[], layout: PartLayout): SceneHandle[] {
  const out: SceneHandle[] = [];
  for (const cab of cabinets) {
    const place = layout.cabinets.find((c) => c.cabinetId === cab.id);
    if (!place || place.rotation !== 0) continue;
    for (const f of elevationGeometry(cab).fronts) {
      if (!f.handle) continue;
      // Scene: X = x, Y = z, Z = −y; the handle stands on the front face.
      const z = -(place.y + f.y);
      const h: SceneHandle = {
        source: f.source, style: f.handleStyle ?? "bar",
        a: [place.x + f.handle.x1, f.handle.z1, z], b: [place.x + f.handle.x2, f.handle.z2, z],
      };
      if (f.handleFinish) h.finish = f.handleFinish;
      out.push(h);
    }
  }
  return out;
}

/** Position and rotation of a moving front's group at `progress` (0 closed, 1 open). */
export function motionAt(m: FrontMotion | undefined, progress: number): { offset: Vec3; rotation: Vec3 } {
  if (!m || progress <= 0) return { offset: [0, 0, 0], rotation: [0, 0, 0] };
  if (m.kind === "slide") return { offset: [0, 0, m.distance * progress], rotation: [0, 0, 0] };
  const a = m.angle * progress;
  return { offset: [0, 0, 0], rotation: m.axis === "y" ? [0, a, 0] : [a, 0, 0] };
}
