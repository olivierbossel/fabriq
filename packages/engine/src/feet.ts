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
export function plinthFeet(width: number, depth: number, front: number, count?: number): { at: FootAt[]; rule: number } {
  const xs = footRow(FOOT_INSET, width - FOOT_INSET);
  const y0 = Math.min(front + FOOT_INSET, depth / 2);
  const ys = footRow(y0, Math.max(y0, depth - FOOT_INSET));
  const grid = ys.flatMap((y) => xs.map((x) => ({ x, y })));
  if (count === undefined || count === grid.length) return { at: grid, rule: grid.length };
  const n = Math.max(1, count);
  const rows = n === 1 ? [[(y0 + depth - FOOT_INSET) / 2, 1]] : [[y0, Math.ceil(n / 2)], [Math.max(y0, depth - FOOT_INSET), Math.floor(n / 2)]];
  const at = rows.flatMap(([y, k]) => {
    const step = k === 1 ? [width / 2] : Array.from({ length: k! }, (_, i) => FOOT_INSET + ((width - 2 * FOOT_INSET) * i) / (k! - 1));
    return step.map((x) => ({ x: Math.round(x * 10) / 10, y: Math.round(y! * 10) / 10 }));
  });
  return { at, rule: grid.length };
}
