/**
 * Snapping of dragged lengths in the 2D editor. Values are in mm. By default a value snaps to a whole mm; adjustable
 * shelves snap to the hole pitch (32 mm); and any value close to one of the `targets` (equal shares) snaps to it.
 * Holding Alt turns snapping off (a tenth of a mm).
 */
export type SnapKind = "equal" | "pitch" | "mm" | "free";

export interface SnapOptions {
  /** Hole pitch of adjustable shelves, measured from `pitchOrigin`. */
  pitch?: number | undefined;
  pitchOrigin?: number | undefined;
  /** Values that attract the drag (equal shares), within `tolerance` mm. */
  targets?: readonly number[] | undefined;
  tolerance?: number | undefined;
  /** Smallest and largest allowed value. */
  min?: number | undefined;
  max?: number | undefined;
  /** No snapping (Alt held). */
  free?: boolean | undefined;
}

export interface Snapped {
  value: number;
  kind: SnapKind;
}

const tenth = (v: number) => Math.round(v * 10) / 10;

export function clamp(v: number, min = -Infinity, max = Infinity): number {
  return Math.min(max, Math.max(min, v));
}

/** Snap a raw dragged value. The result always lies within min and max. */
export function snapValue(raw: number, o: SnapOptions = {}): Snapped {
  const min = o.min ?? -Infinity;
  const max = o.max ?? Infinity;
  if (o.free) return { value: tenth(clamp(raw, min, max)), kind: "free" };
  const tol = o.tolerance ?? 0;
  let best: number | undefined;
  for (const t of o.targets ?? []) {
    if (t < min || t > max) continue;
    if (Math.abs(t - raw) <= tol && (best === undefined || Math.abs(t - raw) < Math.abs(best - raw))) best = t;
  }
  if (best !== undefined) return { value: tenth(best), kind: "equal" };
  if (o.pitch && o.pitch > 0) {
    const origin = o.pitchOrigin ?? 0;
    let v = origin + Math.round((raw - origin) / o.pitch) * o.pitch;
    // Stay inside the range on whole pitches.
    while (v > max) v -= o.pitch;
    while (v < min) v += o.pitch;
    if (v <= max) return { value: tenth(v), kind: "pitch" };
  }
  return { value: clamp(Math.round(raw), Math.ceil(min), Math.floor(max)), kind: "mm" };
}

/** Positions that share `total` into `n` equal parts with boards of `thickness` between them: the centre of each board. */
export function equalBoardCentres(total: number, n: number, thickness: number): number[] {
  if (n < 2) return [];
  const size = (total - (n - 1) * thickness) / n;
  return Array.from({ length: n - 1 }, (_, k) => (k + 1) * size + k * thickness + thickness / 2);
}

/** Heights (above an opening's bottom) that space `count` loose shelves evenly over an opening of `height`. */
export function evenShelfHeights(height: number, count: number): number[] {
  return Array.from({ length: count }, (_, k) => ((k + 1) * height) / (count + 1));
}

/**
 * The size two neighbours `a` and `b` (sharing `a + b`) get when the board between them is dragged by `delta`, with each
 * keeping at least `minSize` (`b` at least `minSizeB` when given); the equal share and every other share among `others`
 * (the siblings' sizes) attract it.
 */
export function snapPair(a: number, b: number, delta: number, opts: { minSize?: number; minSizeB?: number; tolerance?: number; free?: boolean; others?: readonly number[] } = {}): { a: number; b: number; kind: SnapKind } {
  const total = a + b;
  const minSize = opts.minSize ?? 1;
  const minB = opts.minSizeB ?? minSize;
  const targets = [total / 2, ...(opts.others ?? []).filter((s) => s > 0 && s < total)];
  const s = snapValue(a + delta, { min: Math.min(minSize, a), max: Math.max(total - minB, a), targets, tolerance: opts.tolerance ?? 0, free: opts.free });
  return { a: s.value, b: tenth(total - s.value), kind: s.kind };
}
