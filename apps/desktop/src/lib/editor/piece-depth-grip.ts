import type { PartLayout, PieceDepth, PieceDepthState } from "@timbr/engine";
import type { Vec3 } from "../preview3d";

/**
 * The handle that moves a fascia, a filler or a plinth front in depth in the 3D view. Pure geometry, in scene coordinates
 * (the layout's x, z up and -y, in mm).
 */

/** Where the handle stands (the middle of the piece's front face) and the way towards the back of its cabinet. */
export interface PieceGrip { at: Vec3; back: Vec3 }

/** The handle of the piece of source `source`, along the depth of the cabinet that carries it. Null when it is not there. */
export function pieceGrip(layout: PartLayout, source: string): PieceGrip | null {
  const parts = layout.parts.filter((p) => p.source === source);
  const cab = layout.cabinets.find((c) => c.cabinetId === parts[0]?.cabinetId);
  if (!parts.length || !cab) return null;
  const [x0, y0, z0] = [Math.min(...parts.map((p) => p.x)), Math.min(...parts.map((p) => p.y)), Math.min(...parts.map((p) => p.z))];
  const [x1, y1, z1] = [Math.max(...parts.map((p) => p.x + p.dx)), Math.max(...parts.map((p) => p.y + p.dy)), Math.max(...parts.map((p) => p.z + p.dz))];
  const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const y = (y0 + y1) / 2;
  // A cabinet turned counter-clockwise from above: its back is on the left at 90°.
  switch (cab.rotation) {
    case 90: return { at: [x1, z, -y], back: [-1, 0, 0] };
    case 180: return { at: [x, z, -y1], back: [0, 0, 1] };
    case 270: return { at: [x0, z, -y], back: [1, 0, 0] };
    default: return { at: [x, z, -y0], back: [0, 0, -1] };
  }
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * How far along the line through `at` (direction `along`, of length 1) the ray from `origin` passes closest to it, mm.
 * Null when the view looks almost straight along the line: a small move of the pointer would be a very long one.
 */
export function alongLine(origin: Vec3, dir: Vec3, at: Vec3, along: Vec3): number | null {
  const w: Vec3 = [at[0] - origin[0], at[1] - origin[1], at[2] - origin[2]];
  const dd = dot(dir, dir);
  const da = dot(dir, along);
  const off = dd - da * da;
  if (off < dd * 0.004) return null;
  return (da * dot(dir, w) - dd * dot(along, w)) / off;
}

/** The place `at` mm behind the carcass front, held to where the piece can go, snapped to the fronts and the carcass unless `free`. */
export function snapDepth(at: number, { fronts, max }: Pick<PieceDepthState, "fronts" | "max">, tolerance: number, free: boolean): PieceDepth {
  const v = Math.min(max, Math.max(fronts, at));
  const near = free ? [] : [fronts, 0].filter((s) => Math.abs(v - s) <= tolerance).sort((a, b) => Math.abs(v - a) - Math.abs(v - b));
  const to = near[0] ?? Math.round(v);
  return fronts < 0 && to <= fronts ? "fronts" : Math.max(fronts, to);
}
