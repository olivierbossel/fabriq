import type { AngledCut } from "./parts.ts";
import type { ResolvedCabinet, ResolvedFront, ResolvedLeaf, ResolvedNode } from "./normalize.ts";
import { round1 } from "./units.ts";
import { carcassThickness } from "./board-thickness.ts";

/**
 * Sloped tops (design.md of `shaped-units`): the top of a cabinet falls from its height on one side to a lower height
 * on the other, as under a roof slope. Seen from the front, every board the slope reaches is cut along it:
 * - the top board lies between the sides along the slope; both its ends are bevelled (cut at the slope's angle through
 *   the thickness) so that they stand vertical against the sides;
 * - the sides, the uprights and the dividers that reach the top get a bevelled top end, flush with the top's faces;
 * - the backs, the doors and the panels under the slope are trapezoids: their top edge is cut at the slope's angle.
 * What stands inside a column (shelves, drawers behind a door, rails) stays under the column's lowest point: a
 * compartment under the slope is resolved as the rectangle below its lower corner, and `rise` gives how much higher the
 * slope is above it at its left and right edges.
 *
 * Lengths in mm, x from the cabinet's left outer face, z from the floor.
 */

export interface SlopeGeometry {
  low: "left" | "right";
  /** Outside heights at the left and right outer faces (the top line of the sides and the top's upper face). */
  left: number;
  right: number;
  /** Rise of the top per mm to the right (negative when it falls to the right). */
  grade: number;
  /** Angle of the top with the floor, in degrees (positive). */
  angle: number;
  /** Vertical thickness of the top board (its thickness over the cosine of the angle), 0 without a top board. */
  topThickness: number;
}

/** The maximum angle of a sloped top: a panel saw tilts its blade to 45°. */
export const MAX_SLOPE_ANGLE = 45;

export const radians = (deg: number) => (deg * Math.PI) / 180;
const degrees = (rad: number) => (rad * 180) / Math.PI;
/** Angles are given to 0.1°. */
export const roundAngle = (deg: number) => Math.round(deg * 10 + 1e-9) / 10;

/** The slope of a resolved cabinet, or null when its top is level (snapshots of engines before 0.7 have none). */
export function slopeOf(cab: ResolvedCabinet): SlopeGeometry | null {
  const s = (cab.top as Partial<ResolvedCabinet["top"]>).slope;
  if (!s) return null;
  const left = s.low === "left" ? s.height : cab.height;
  const right = s.low === "left" ? cab.height : s.height;
  const grade = (right - left) / cab.width;
  const a = Math.atan(Math.abs(grade));
  return { low: s.low, left, right, grade, angle: degrees(a), topThickness: cab.top.kind === "none" ? 0 : carcassThickness(cab, "top") / Math.cos(a) };
}

/** Outside height at `x`: the top line of the sides and the top board's upper face. */
export const topAt = (g: SlopeGeometry, x: number): number => g.left + g.grade * x;

/** Height of the top board's lower face at `x` (the top line itself without a top board): what boards inside reach. */
export const ceilingAt = (g: SlopeGeometry, x: number): number => topAt(g, x) - g.topThickness;

/** The rise of a compartment touching the slope, as a function of x: how far the slope is above its rectangle. */
export const nodeRiseAt = (g: SlopeGeometry, node: Pick<ResolvedNode, "z" | "height">, x: number): number => ceilingAt(g, x) - (node.z + node.height);

/** Height of a front's outline at `x` (its rectangle's height plus the rise there). */
export function frontHeightAt(f: Pick<ResolvedFront, "x" | "width" | "height" | "rise">, x: number): number {
  if (!f.rise) return f.height;
  const k = f.width > 0 ? (x - f.x) / f.width : 0;
  return f.height + f.rise.left + (f.rise.right - f.rise.left) * k;
}

/** Heights of a leaf's left and right edges (rounded to 0.1 mm). Both are the front's height when it is not sloped. */
export function leafEdges(f: Pick<ResolvedFront, "x" | "width" | "height" | "rise">, leaf: Pick<ResolvedLeaf, "x" | "width">): { left: number; right: number } {
  return { left: round1(frontHeightAt(f, leaf.x)), right: round1(frontHeightAt(f, leaf.x + leaf.width)) };
}

/** Height of a leaf's hinge edge: the edge its hinges are on (the left or right one), else its tallest. */
export function leafHingeHeight(f: Pick<ResolvedFront, "x" | "width" | "height" | "rise">, leaf: Pick<ResolvedLeaf, "x" | "width" | "hinge">): number {
  const e = leafEdges(f, leaf);
  return leaf.hinge === "left" ? e.left : leaf.hinge === "right" ? e.right : Math.max(e.left, e.right);
}

/**
 * The cut of a piece whose top is cut along the slope.
 * - `face`: the piece stands across the cabinet (a back, a door, a panel): its top edge runs at the angle across its face.
 * - `bevel`: the piece stands front to back (a side, an upright, a divider): its top end is tilted through its thickness.
 * `long` and `short`: its sizes at the tall and the low side of the cut. Null when they are the same (no cut).
 */
export function slopeCut(kind: AngledCut["kind"], at: AngledCut["at"], angle: number, long: number, short: number): AngledCut | null {
  const a = roundAngle(angle);
  if (a <= 0 || round1(long - short) <= 0) return null;
  return { at, kind, angle: a, short: round1(short) };
}

/**
 * Heights of a cabinet back's left and right edges under a sloped top: an inset back reaches into the top's groove (or
 * to the top of the sides without a top), an overlay back covers the sides' rear edges up to the slope.
 */
export function slopedBackEdges(cab: ResolvedCabinet, b: { x: number; width: number; z: number }, grooveDepth: number): { left: number; right: number } {
  const g = slopeOf(cab)!;
  const top = (x: number) => cab.back.kind === "inset" && g.topThickness > 0 ? ceilingAt(g, x) + grooveDepth / Math.cos(radians(g.angle)) : topAt(g, x);
  return { left: top(b.x) - b.z, right: top(b.x + b.width) - b.z };
}
