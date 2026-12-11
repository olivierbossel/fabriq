import type { PartLayout, ResolvedCabinet } from "@timbr/engine";
import { elevationGeometry } from "../elevation-geometry";
import { sceneBox, type Vec3 } from "../preview3d";

/**
 * How fronts open in the 3D view (scene coordinates, see `lib/preview3d.ts`): doors turn about their hinge edge,
 * flaps about their top or bottom edge, drawers and pull-out shelves slide out. Keyed by part source, so every piece of
 * a drawer (front, sides, ends, bottom) moves together. Only cabinets standing square (no rotation) open.
 *
 * These are the fully open poses the hardware allows: the design's hinge angle (standard 110°, wide 165°), a lift-up
 * 95°, a drop-down 88°, a drawer or pull-out out by its runner length. `resolveOpenFronts` (open-fronts.ts) brings them
 * back so that nothing collides.
 */
export type FrontMotion =
  | { kind: "turn"; axis: "x" | "y"; pivot: Vec3; angle: number }
  | { kind: "slide"; distance: number };

const DEG = Math.PI / 180;
/** Opening angle of hinges, degrees. */
export const HINGE_ANGLE = { standard: 110, wide: 165, liftUp: 95, dropDown: 88 } as const;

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
        // The drawer sides are as long as the runners, which extend fully.
        const side = bySource.get(f.source)?.find((p) => p.role === "drawer_side");
        out.set(f.source, { kind: "slide", distance: Math.round(side?.dy ?? 300) });
        continue;
      }
      const { center, size } = sceneBox(part);
      const front = center[2] + size[2] / 2;
      const door = (f.opening === "wide" ? HINGE_ANGLE.wide : HINGE_ANGLE.standard) * DEG;
      switch (f.hinge) {
        case "left":
          out.set(f.source, { kind: "turn", axis: "y", pivot: [center[0] - size[0] / 2, center[1], front], angle: -door });
          break;
        case "right":
          out.set(f.source, { kind: "turn", axis: "y", pivot: [center[0] + size[0] / 2, center[1], front], angle: door });
          break;
        case "top":
          out.set(f.source, { kind: "turn", axis: "x", pivot: [center[0], center[1] + size[1] / 2, front], angle: -HINGE_ANGLE.liftUp * DEG });
          break;
        case "bottom":
          out.set(f.source, { kind: "turn", axis: "x", pivot: [center[0], center[1] - size[1] / 2, front], angle: HINGE_ANGLE.dropDown * DEG });
          break;
        default:
          break;
      }
    }
    // Pull-out shelves slide with the drawers; the shelf is as deep as its runners. Inner drawers (behind a door, not on
    // the elevation) slide by their runner length too.
    for (const p of layout.parts) {
      if (p.cabinetId !== cab.id || out.has(p.source)) continue;
      if (p.role === "pullout_shelf") out.set(p.source, { kind: "slide", distance: Math.round(p.dy) });
      else if (p.role === "drawer_front") {
        const side = bySource.get(p.source)?.find((x) => x.role === "drawer_side");
        out.set(p.source, { kind: "slide", distance: Math.round(side?.dy ?? 300) });
      }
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
      // Scene: X = x, Y = z, Z = −y; the handle stands on the front face (a wall unit's at its height).
      const z = -(place.y + f.y);
      const h: SceneHandle = {
        source: f.source, style: f.handleStyle ?? "bar",
        a: [place.x + f.handle.x1, place.z + f.handle.z1, z], b: [place.x + f.handle.x2, place.z + f.handle.z2, z],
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
