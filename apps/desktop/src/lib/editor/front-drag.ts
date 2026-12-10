import { openPoint, type Vec3 } from "../preview3d";
import type { FrontMotion } from "./motion";
import { scaleMotion } from "./open-fronts";

/**
 * Dragging a front open or shut. The point grabbed on the front is followed on screen: the opening chosen is the one
 * that brings that point closest to the pointer, within the range the front can reach (from the resolver, as the user's last action). A door turns about
 * its hinge, a flap about its edge, a drawer or pull-out slides along its runners. Pure: the 3D view gives the
 * projection (scene mm to screen px).
 */

/** Below this many pixels of travel, a press on a front is a click (it toggles), not a drag. */
export const DRAG_THRESHOLD_PX = 4;

/** A point of a front (scene mm) at opening `k` (0–1), from where it is when the front is closed. */
export function pointAt(full: FrontMotion, closed: Vec3, k: number): Vec3 {
  return k <= 0 ? closed : openPoint(closed, scaleMotion(full, k));
}

/** Where a point seen on a front open by `k` sits when the front is closed. */
export function closedPoint(full: FrontMotion, seen: Vec3, k: number): Vec3 {
  return k <= 0 ? seen : openPoint(seen, scaleMotion(full, -k));
}

export interface DragInput {
  full: FrontMotion;
  /** The grabbed point, front closed (scene mm). */
  grab: Vec3;
  /** Scene mm to screen px. */
  project: (p: Vec3) => [number, number];
  pointer: [number, number];
  /** Reachable range (0–1) and the opening now (ties go to the nearest). */
  range: readonly [number, number];
  prev: number;
}

/**
 * The opening (0–1, within `range`) that brings the grabbed point closest to the pointer on screen. The path of the
 * point can pass near the same screen spot twice (a door seen from the side), so among the near-best openings the one
 * nearest the opening now wins: the front follows the pointer continuously instead of jumping between them.
 */
export function dragAmount({ full, grab, project, pointer, range, prev }: DragInput): number {
  const [lo, hi] = range;
  if (hi - lo < 1e-6) return lo;
  const cost = (k: number) => {
    const [x, y] = project(pointAt(full, grab, k));
    return (x - pointer[0]) ** 2 + (y - pointer[1]) ** 2;
  };
  const n = 192;
  const ks = Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n);
  const cs = ks.map(cost);
  // Every local minimum, refined between its neighbouring samples (golden section).
  const minima: Array<{ k: number; c: number }> = [];
  const g = (Math.sqrt(5) - 1) / 2;
  for (let i = 0; i <= n; i++) {
    if ((i > 0 && cs[i - 1]! < cs[i]!) || (i < n && cs[i + 1]! < cs[i]!)) continue;
    let a = ks[Math.max(0, i - 1)]!;
    let b = ks[Math.min(n, i + 1)]!;
    for (let j = 0; j < 20; j++) {
      const x = b - g * (b - a);
      const y = a + g * (b - a);
      if (cost(x) < cost(y)) b = y;
      else a = x;
    }
    const k = (a + b) / 2;
    const c = cost(k);
    minima.push(c < cs[i]! ? { k, c } : { k: ks[i]!, c: cs[i]! });
  }
  const best = Math.min(...minima.map((m) => m.c));
  // Near-best: within half again of the best, or 20 px of it.
  const near = minima.filter((m) => m.c <= best * 1.5 + 400);
  return near.reduce((x, y) => (Math.abs(y.k - prev) < Math.abs(x.k - prev) ? y : x)).k;
}
