import { cabinetNodes, type PartLayout, type ResolvedCabinet } from "@timbr/engine";
import { drawerHandle, elevationGeometry } from "../elevation-geometry";
import { sceneBox, turnedPoint, type Vec3 } from "../preview3d";
import { railOpening, railParts } from "./rail";

/**
 * How fronts open in the 3D view (scene coordinates, see `lib/preview3d.ts`): doors turn about their hinge edge,
 * flaps about their top or bottom edge, drawers and pull-out shelves slide out. Keyed by part source, so every piece of
 * a drawer (front, sides, ends, bottom) moves together. Only cabinets standing square (no rotation) open.
 *
 * These are the fully open poses the hardware allows: the design's hinge angle (standard 110°, wide 165°), a lift-up
 * 95°, a drop-down 88°, a drawer or pull-out out by its runner length, a clothes rail down or out (`rail.ts`). `resolveOpenFronts` (open-fronts.ts) brings them
 * back so that nothing collides.
 */
export type FrontMotion = (
  | { kind: "turn"; axis: "x" | "y"; pivot: Vec3; angle: number }
  | { kind: "slide"; distance: number }
) & {
  /** Only for a clothes rail, which is inside the cabinet and has no board: what of it meets other things on its way. */
  boxes?: ReadonlyArray<{ center: Vec3; size: Vec3 }>;
};

/** A piece inside the cabinet that opens by itself (a clothes rail), not one that closes it. */
export const isRailMotion = (m: FrontMotion | undefined): boolean => m?.boxes !== undefined;

/** How a piece takes its turn when several move: what is inside waits for the doors, like a drawer. */
export const moveKindOf = (m: FrontMotion): "turn" | "slide" => (isRailMotion(m) ? "slide" : m.kind);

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
    const place = layout.cabinets.find((c) => c.cabinetId === cab.id);
    if (!place) continue;
    for (const node of cabinetNodes(cab)) {
      for (const e of node.elements) {
        const motion = e.type === "rail" ? railParts(e, railOpening(node, e, place), place.z + e.z).motion : null;
        if (motion) out.set((e as { path: string }).path, motion);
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
  /** Turn about the vertical of a handle in a cabinet turned in the room, degrees: which way it stands off its front. */
  turn?: 90 | 180 | 270;
  /**
   * A drawer behind a door has no room for a handle that stands off: it is drawn as a flat pull on the front, and takes
   * no part in what a front runs into.
   */
  flat?: boolean;
}

/** Every handle of the design in scene coordinates, from the same geometry as the 2D drawing; inner drawers' too. */
export function sceneHandles(cabinets: readonly ResolvedCabinet[], layout: PartLayout): SceneHandle[] {
  const out: SceneHandle[] = [];
  for (const cab of cabinets) {
    const place = layout.cabinets.find((c) => c.cabinetId === cab.id);
    if (!place) continue;
    const { rotation } = place;
    // Scene: X = x, Y = z, Z = −y; the handle stands on the front face (a wall unit's at its height).
    const add = (source: string, at: { x1: number; z1: number; x2: number; z2: number }, y: number, look: Pick<SceneHandle, "style" | "flat"> & { finish?: string | undefined }) => {
      const point = (x: number, z: number) => turnedPoint([place.x + x, place.z + z, -(place.y + y)], place);
      const h: SceneHandle = { source, style: look.style, a: point(at.x1, at.z1), b: point(at.x2, at.z2) };
      if (look.finish) h.finish = look.finish;
      if (look.flat) h.flat = true;
      if (rotation) h.turn = rotation;
      out.push(h);
    };
    for (const f of elevationGeometry(cab).fronts) {
      if (f.handle) add(f.source, f.handle, f.y, { style: f.handleStyle ?? "bar", finish: f.handleFinish });
    }
    for (const node of cabinetNodes(cab)) {
      for (const e of node.elements) {
        if (e.type !== "drawers" || !e.inner) continue;
        e.fronts.forEach((f, k) => {
          const at = drawerHandle(f, e.handle);
          if (at) add(`${e.path}/drawer${k}`, at, e.frontY, { style: e.handle.style ?? "bar", finish: e.handle.finish, flat: !!(node.front ?? node.coveredBy) });
        });
      }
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
