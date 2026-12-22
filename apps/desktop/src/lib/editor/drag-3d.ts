import { turnedBox, type CabinetPlacement, type DragAxis } from "@timbr/engine";
import type { Vec3 } from "../preview3d";

/**
 * A cabinet dragged in the 3D view (mod-drag). Pure geometry: scene coordinates are the layout's x, z (up) and -y, in mm
 * (as `sceneBox`). A floor cabinet is dragged on a level plane through the point taken; one off the floor on an upright
 * plane facing the front, through that point.
 */

export interface Plane { normal: Vec3; point: Vec3 }

/** The plane a cabinet moving along `axes` is dragged on, through the scene point `grab`. */
export function dragPlane(axes: readonly DragAxis[], grab: Vec3): Plane {
  return { normal: axes.includes("z") ? [0, 0, 1] : [0, 1, 0], point: grab };
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Where the ray from `origin` along `dir` meets `plane`; null when it runs along it or away from it. */
export function hitPlane(origin: Vec3, dir: Vec3, plane: Plane): Vec3 | null {
  const d = dot(dir, plane.normal);
  if (Math.abs(d) < 1e-6) return null;
  const t = (dot(plane.point, plane.normal) - dot(origin, plane.normal)) / d;
  if (t < 0) return null;
  return [origin[0] + dir[0] * t, origin[1] + dir[1] * t, origin[2] + dir[2] * t];
}

/** The move from scene point `a` to `b` in the design's axes (x right, y towards the wall, z up), along `axes` only. */
export function designDelta(a: Vec3, b: Vec3, axes: readonly DragAxis[]): Partial<Record<DragAxis, number>> {
  const all = { x: b[0] - a[0], y: -(b[2] - a[2]), z: b[1] - a[1] };
  return Object.fromEntries(axes.map((k) => [k, Math.round(all[k] * 10) / 10]));
}

/** How many mm `px` screen pixels cover at `distance` mm from a perspective camera of vertical field `fovDeg`. */
export function mmPerPx(px: number, distance: number, fovDeg: number, heightPx: number): number {
  return (px * 2 * distance * Math.tan((fovDeg * Math.PI) / 360)) / Math.max(1, heightPx);
}

/** A cabinet's box in the design's axes (its carcass, turned where it is turned). */
export interface CaseBox { id: string; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }

export function caseBoxes(cabinets: readonly CabinetPlacement[]): CaseBox[] {
  return cabinets.map((c) => {
    const b = turnedBox({ x: c.x, y: c.y, dx: c.width, dy: c.depth }, c.x, c.y, c.rotation);
    return { id: c.cabinetId, x0: b.x, x1: b.x + b.dx, y0: b.y, y1: b.y + b.dy, z0: c.z, z1: c.z + c.height };
  });
}

const crosses = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0) > 1;

/**
 * The free space on each side of a cabinet along the row, to the nearest cabinet at its height and depth (mm); null on a
 * side with none.
 */
export function gapsBeside(boxes: readonly CaseBox[], id: string): { left: number | null; right: number | null } {
  const me = boxes.find((b) => b.id === id);
  if (!me) return { left: null, right: null };
  const near = boxes.filter((b) => b.id !== id && crosses(me.y0, me.y1, b.y0, b.y1) && crosses(me.z0, me.z1, b.z0, b.z1));
  const left = near.filter((b) => b.x1 <= me.x0 + 1).map((b) => me.x0 - b.x1);
  const right = near.filter((b) => b.x0 >= me.x1 - 1).map((b) => b.x0 - me.x1);
  const round = (v: number) => Math.max(0, Math.round(v * 10) / 10);
  return { left: left.length ? round(Math.min(...left)) : null, right: right.length ? round(Math.min(...right)) : null };
}

/**
 * The line a guide is drawn along, in scene coordinates: on the plane where the dragged cabinet's edge meets the other
 * one's (`axis` at `at`), across both of them, at the front.
 */
export function guideLine(axis: DragAxis, at: number, a: CaseBox, b: CaseBox): [Vec3, Vec3] {
  const front = -Math.min(a.y0, b.y0);
  const lo = (k: "x" | "z") => Math.min(a[`${k}0`], b[`${k}0`]);
  const hi = (k: "x" | "z") => Math.max(a[`${k}1`], b[`${k}1`]);
  if (axis === "x") return [[at, lo("z"), front], [at, hi("z"), front]];
  if (axis === "z") return [[lo("x"), at, front], [hi("x"), at, front]];
  // A front or back line: on the floor (or under the higher one), across both.
  const z = Math.max(a.z0, b.z0);
  return [[lo("x"), z, -at], [hi("x"), z, -at]];
}
