import {
  acrossOf, CABINET_CORNERS, cornerRadiusRange, isLeft, isTop, setCorner,
  type CabinetCorner, type CompanyProfile, type Design, type ResolvedCabinet,
} from "@timbr/engine";

/**
 * The corner handles of the selected cabinet (Figma's corner radius): one dot inside each outer corner of the carcass,
 * on the diagonal, dragged in to round the corner and out to square it again. Everything is in mm, in the cabinet's
 * frame (x from its left outer face, z up from the floor). Pure: the view draws them and applies `dragRadius`.
 */

export interface CornerGrip {
  corner: CabinetCorner;
  /** The radius now (0: square). */
  radius: number;
  min: number;
  max: number;
  /** The outer corner of the carcass. */
  at: { x: number; z: number };
  /** Towards the inside of the cabinet along each axis: +1 or −1. */
  inward: { x: 1 | -1; z: 1 | -1 };
}

/** Below this share of the smallest radius, a drag squares the corner. */
const SQUARE_BELOW = 0.5;

/** The corners of a cabinet that can be round, with their radius and range; a corner that cannot be round has none. */
export function cornerGrips(design: Design, cab: ResolvedCabinet, profile: CompanyProfile): CornerGrip[] {
  const out: CornerGrip[] = [];
  for (const corner of CABINET_CORNERS) {
    const range = cornerRadiusRange(design, cab.id, corner, profile);
    if (!range) continue;
    out.push({
      corner,
      radius: cab.corners?.[corner]?.radius ?? 0,
      min: range.min,
      max: range.max,
      at: { x: isLeft(corner) ? 0 : cab.width, z: isTop(corner) ? cab.height : cab.baseHeight },
      inward: { x: isLeft(corner) ? 1 : -1, z: isTop(corner) ? -1 : 1 },
    });
  }
  return out;
}

/** Where a grip's dot stands: on the diagonal, as far in as its radius but never closer to the corner than `least` mm. */
export function gripPoint(g: CornerGrip, radius: number, least: number): { x: number; z: number } {
  const d = Math.max(radius, least);
  return { x: g.at.x + g.inward.x * d, z: g.at.z + g.inward.z * d };
}

/**
 * The radius a drag sets: the grip's start moved by (dx, dz) mm, along the diagonal. Below half the smallest radius the
 * corner is square (0); otherwise it is kept within the range, rounded to the mm, and caught by `snaps` within
 * `tolerance` mm (unless `free`, Alt…).
 */
export function dragRadius(g: CornerGrip, start: number, dx: number, dz: number, snaps: readonly number[], tolerance: number, free = false): number {
  const raw = start + (dx * g.inward.x + dz * g.inward.z) / 2;
  if (raw < g.min * SQUARE_BELOW) return 0;
  let r = Math.min(g.max, Math.max(g.min, raw));
  if (!free) {
    const near = snaps.filter((v) => v >= g.min && v <= g.max).sort((a, b) => Math.abs(a - r) - Math.abs(b - r))[0];
    if (near !== undefined && Math.abs(near - r) <= tolerance) return near;
  }
  r = Math.round(r);
  return Math.min(g.max, Math.max(g.min, r));
}

/** The radii a drag is caught by: the smallest radius (the board's thickness) and the other corners' radii. */
export function cornerSnaps(grips: readonly CornerGrip[], g: CornerGrip): number[] {
  return [...new Set([g.min, ...grips.filter((o) => o.corner !== g.corner && o.radius > 0).map((o) => o.radius)])];
}

/** A step by key: ±5 mm (Shift: ±50); stepping down from the smallest radius squares the corner. */
export function stepRadius(g: CornerGrip, dir: 1 | -1, big: boolean): number {
  const by = big ? 50 : 5;
  if (g.radius === 0) return dir > 0 ? g.min : 0;
  const next = g.radius + dir * by;
  if (next < g.min) return dir < 0 && g.radius === g.min ? 0 : g.min;
  return Math.min(g.max, next);
}

/** The design with a corner set to `radius` (0: square), and with `both`, the corner across the cabinet too (Alt). */
export function withCornerRadius(design: Design, cabinetId: string, corner: CabinetCorner, radius: number, profile: CompanyProfile, both = false): Design {
  const set = (d: Design, k: CabinetCorner) => setCorner(d, cabinetId, k, radius > 0 ? { radius } : null, profile);
  const one = set(design, corner);
  return both ? set(one, acrossOf(corner)) : one;
}
