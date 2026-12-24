/**
 * The adjustable feet behind the plinth front: one in each corner of the cabinet, and another row wherever two would be
 * more than `FOOT_SPACING` apart, across the width and the depth, at equal steps. They replace the rear plinth board
 * when the workshop chooses them (profile `construction.base.rearPlinth: "feet"`).
 */

/** The most two feet may be apart, mm: past it, another row is added between them. */
export const FOOT_SPACING = 500;
/** Feet stand this far in from the cabinet's sides and back, and behind the plinth front, mm (to their centre). */
export const FOOT_INSET = 50;

/** Points from `from` to `to`, no two more than `FOOT_SPACING` apart, at equal steps; the ends always. */
export function footRow(from: number, to: number): number[] {
  if (to - from < 1) return [Math.round(((from + to) / 2) * 10) / 10];
  const gaps = Math.max(1, Math.ceil((to - from) / FOOT_SPACING - 1e-9));
  return Array.from({ length: gaps + 1 }, (_, i) => Math.round((from + ((to - from) * i) / gaps) * 10) / 10);
}

/** A foot under the cabinet, in its frame: `x` from its left outer face, `y` from its carcass front. */
export interface FootAt { x: number; y: number }

/**
 * Where the feet of a cabinet on a plinth stand: a grid from the corners (the front row behind the plinth front board,
 * `front` mm from the carcass front), `rule` of them. With a `count` of its own the design overrides the rule: that
 * many feet, in a front and a back row spread over the width.
 */
export function plinthFeet(width: number, depth: number, front: number, count?: number, inset: { left: number; right: number } = { left: 0, right: 0 }): { at: FootAt[]; rule: number } {
  // Past a rounded bottom corner of radius r, a foot stands FOOT_INSET in from where the bottom is flat.
  const [x0, x1] = [FOOT_INSET + inset.left, width - FOOT_INSET - inset.right];
  const xs = footRow(x0, Math.max(x0, x1));
  const y0 = Math.min(front + FOOT_INSET, depth / 2);
  const ys = footRow(y0, Math.max(y0, depth - FOOT_INSET));
  const grid = ys.flatMap((y) => xs.map((x) => ({ x, y })));
  if (count === undefined || count === grid.length) return { at: grid, rule: grid.length };
  const n = Math.max(1, count);
  const rows = n === 1 ? [[(y0 + depth - FOOT_INSET) / 2, 1]] : [[y0, Math.ceil(n / 2)], [Math.max(y0, depth - FOOT_INSET), Math.floor(n / 2)]];
  const at = rows.flatMap(([y, k]) => {
    const step = k === 1 ? [(x0 + x1) / 2] : Array.from({ length: k! }, (_, i) => x0 + ((x1 - x0) * i) / (k! - 1));
    return step.map((x) => ({ x: Math.round(x * 10) / 10, y: Math.round(y! * 10) / 10 }));
  });
  return { at, rule: grid.length };
}

/**
 * Where the `count` feet of a cabinet on feet stand (base "feet"): a front and a back row spread over the width,
 * FOOT_INSET in from the sides, front and back, and clear of rounded bottom corners (`inset`, their radii).
 */
export function baseFeet(width: number, depth: number, count: number, inset: { left: number; right: number } = { left: 0, right: 0 }): FootAt[] {
  const perRow = Math.max(2, Math.ceil(count / 2));
  const [x0, x1] = [FOOT_INSET + inset.left, Math.max(FOOT_INSET + inset.left, width - FOOT_INSET - inset.right)];
  return ([[0, FOOT_INSET], [1, depth - FOOT_INSET]] as const).flatMap(([row, y]) => {
    const inRow = row === 0 ? perRow : count - perRow;
    return Array.from({ length: Math.max(0, inRow) }, (_, i) => ({ x: Math.round((inRow === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (inRow - 1)) * 10) / 10, y }));
  });
}
