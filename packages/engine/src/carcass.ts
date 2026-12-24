import type { ResolvedCabinet, ResolvedColumn } from "./normalize.ts";
import { round1 } from "./units.ts";
import { carcassThickness } from "./board-thickness.ts";
import { wallRadii } from "./depth-corners.ts";

/**
 * Columns of their own height or depth (design.md of `column-sizes`): the carcass in runs.
 *
 * A run is a group of neighbouring columns of the same outside height and depth. A cabinet whose columns all have its
 * size is one run and is built exactly as before: sides, a top and a bottom between them, uprights between top and
 * bottom, one back. With several runs, each run is built like a cabinet of its own, sharing the board between two runs:
 * - every run has its own top (`<cabinet>/top<i>`), bottom (`/bottom<i>`) and back (`/back<i>`), `i` being the index of
 *   its first column, between the boards left and right of it;
 * - the upright between two runs (a step upright, still `/upright<i>`) stands on the base like a side and rises to the
 *   taller run's top, as deep as the deeper run's uprights (in front of its back);
 * - a back passes behind a step upright when its run is deeper (behind all of it) or as deep (to its middle, where the
 *   two backs meet); the back of the shallower run goes into a groove of the step upright (inset back) or butts against
 *   it (overlay back).
 * Fronts stay aligned at the carcass front. Lengths in mm, x from the cabinet's left outer face, z from the floor.
 */

export interface ColumnRun {
  /** Index of the first and the last column of the run. */
  first: number;
  last: number;
  /** Outside height from the floor and outside depth of its columns. */
  height: number;
  depth: number;
  /** Height above the base, depth of its top and bottom, and depth in front of its back. */
  carcassHeight: number;
  sideDepth: number;
  innerDepth: number;
  /** Clear span between the boards left and right of the run. */
  x: number;
  width: number;
  /** Part sources: its top (null without one), bottom and back (null without one), and the boards left and right. */
  top: string | null;
  bottom: string;
  back: string | null;
  left: string;
  right: string;
}

/**
 * Size of a resolved column. Snapshots stored by engines before column sizes have none: their columns have the
 * cabinet's.
 */
export function columnSize(cab: ResolvedCabinet, col: ResolvedColumn): { height: number; depth: number; carcassHeight: number; sideDepth: number; innerDepth: number } {
  const c = col as Partial<ResolvedColumn>;
  const height = c.height ?? cab.height;
  return {
    height,
    depth: c.depth ?? cab.depth,
    carcassHeight: c.height === undefined ? cab.carcassHeight : round1(height - cab.baseHeight),
    sideDepth: c.sideDepth ?? cab.sideDepth,
    innerDepth: c.innerDepth ?? cab.innerDepth,
  };
}

/** The runs of a resolved cabinet, left to right (one run when every column has the cabinet's size). */
export function columnRuns(cab: ResolvedCabinet): ColumnRun[] {
  const t = cab.thickness;
  const id = cab.id;
  const n = cab.columns.length;
  const groups: Array<{ first: number; last: number }> = [];
  cab.columns.forEach((col, i) => {
    const s = columnSize(cab, col);
    const prev = groups[groups.length - 1];
    const p = prev ? columnSize(cab, cab.columns[prev.last]!) : undefined;
    if (prev && p && p.height === s.height && p.depth === s.depth) prev.last = i;
    else groups.push({ first: i, last: i });
  });
  const single = groups.length === 1;
  return groups.map(({ first, last }) => {
    const s = columnSize(cab, cab.columns[first]!);
    const a = cab.columns[first]!;
    const b = cab.columns[last]!;
    const suffix = single ? "" : String(first);
    return {
      first, last, ...s,
      // One run spans the cabinet between its sides, whatever the columns' widths add up to.
      x: single ? t : a.x,
      width: single ? cab.width - 2 * t : round1(b.x + b.width - a.x),
      top: cab.top.kind === "none" ? null : `${id}/top${suffix}`,
      bottom: `${id}/bottom${suffix}`,
      back: cab.back.kind === "none" ? null : `${id}/back${suffix}`,
      left: first === 0 ? `${id}/sideL` : `${id}/upright${first}`,
      right: last === n - 1 ? `${id}/sideR` : `${id}/upright${last + 1}`,
    };
  });
}

/** The run holding column `index`. */
export const runOf = (runs: readonly ColumnRun[], index: number): ColumnRun => runs.find((r) => index >= r.first && index <= r.last)!;

/**
 * The upright left of column `index` (1 to columns − 1): between two columns of a run (from the run's bottom to its
 * top, as deep as its uprights), or a step upright between two runs (from the base to the taller run's top, as deep
 * as the deeper run's uprights). `groove`: the side of a step upright grooved for the shallower run's inset back.
 */
export function uprightOf(cab: ResolvedCabinet, runs: readonly ColumnRun[], index: number): { step: boolean; z: number; length: number; depth: number; groove: "left" | "right" | null } {
  const tt = carcassThickness(cab, "top");
  const tb = carcassThickness(cab, "bottom");
  const a = runOf(runs, index - 1);
  const b = runOf(runs, index);
  if (a === b) {
    return { step: false, z: cab.baseHeight + tb, length: a.top === null ? a.carcassHeight - tb : a.carcassHeight - (tb + tt), depth: a.innerDepth, groove: null };
  }
  const groove = cab.back.kind !== "inset" || a.depth === b.depth ? null : a.depth < b.depth ? "left" : "right";
  return { step: true, z: cab.baseHeight, length: Math.max(a.carcassHeight, b.carcassHeight), depth: Math.max(a.innerDepth, b.innerDepth), groove };
}

/**
 * The back of a run as built: its left edge x, width, bottom z, height, and y of its front face. Null without a back.
 * Inset backs reach into the grooves of the sides, top and bottom; overlay backs cover the rear edges. Between two runs
 * a back reaches behind the step upright as described above.
 */
export function runBack(cab: ResolvedCabinet, runs: readonly ColumnRun[], k: number, c: { grooveDepth: number; insetFromRear: number }): { x: number; width: number; z: number; height: number; y: number } | null {
  if (cab.back.kind === "none") return null;
  const r = runs[k]!;
  const t = cab.thickness;
  const tu = carcassThickness(cab, "upright");
  const tt = carcassThickness(cab, "top");
  const tb = carcassThickness(cab, "bottom");
  const gd = c.grooveDepth;
  const inset = cab.back.kind === "inset";
  const edge = (side: "left" | "right"): number => {
    const left = side === "left";
    const next = runs[left ? k - 1 : k + 1];
    if (!next) return inset ? (left ? t - gd : cab.width - t + gd) : left ? 0 : cab.width;
    // Face of the step upright towards this run, and the direction into it.
    const face = left ? r.x : r.x + r.width;
    const into = left ? -1 : 1;
    if (r.depth < next.depth) return inset ? face + into * gd : face;
    if (r.depth === next.depth) return face + (into * tu) / 2;
    return face + into * tu;
  };
  // Beside a curve into the back, the back starts where the curve ends.
  const bl = wallRadii(cab, "left").back, br = wallRadii(cab, "right").back;
  const rt = wallRadii(cab, "top").back, rb = wallRadii(cab, "bottom").back;
  const x = bl || edge("left");
  const width = (br ? cab.width - br : edge("right")) - x;
  if (rt || rb) {
    const z0 = cab.baseHeight + (rb || (inset ? tb - gd : 0));
    const z1 = cab.baseHeight + r.carcassHeight - (rt || (inset && r.top !== null ? tt - gd : 0));
    return { x, width, z: z0, height: z1 - z0, y: inset ? r.depth - c.insetFromRear - cab.back.thickness : r.sideDepth };
  }
  if (inset) {
    const height = r.top === null ? r.carcassHeight - tb + gd : r.carcassHeight - (tb + tt) + 2 * gd;
    return { x, width, z: cab.baseHeight + tb - gd, height, y: r.depth - c.insetFromRear - cab.back.thickness };
  }
  return { x, width, z: cab.baseHeight, height: r.carcassHeight, y: r.sideDepth };
}
