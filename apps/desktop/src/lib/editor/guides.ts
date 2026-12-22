/**
 * Guides of a drag in the view of the whole unit: the edge being dragged snaps to the edges of the other pieces (aligned
 * edges), to the sizes of the pieces of its family (same size) and to the gaps between the wall units of its row (equal
 * spacing). Everything is in mm, in the frame of the drawing at the start of the drag: x from left to right, z up from
 * the floor.
 */

export interface GuideRect {
  id: string;
  /** Pieces of one family are compared by size: cabinets, plinth fronts, fillers, fascias, worktops. */
  family: string;
  x: number;
  z: number;
  w: number;
  h: number;
  /** A wall unit or a cabinet standing on another: the equal spacing is measured between these. */
  raised?: boolean;
}

/** The edge being dragged: of rectangle `id`, on its `side`, with the size it gives and how the size follows it. */
export interface MovingEdge {
  id: string;
  family: string;
  axis: "x" | "z";
  /** Where the edge is at the start, mm. */
  at: number;
  /** The size the grip changes at the start, mm. */
  size: number;
  /** +1: the size grows as the edge goes right or up; -1: as it goes left or down. */
  sign: 1 | -1;
  /** Smallest and largest size. */
  min: number;
  max: number;
  /** Only these edge positions can be reached (a plinth or a fascia ends on a cabinet side). */
  stops?: readonly number[] | undefined;
  /** Rectangles that move along with the edge (the cabinets after a floor cabinet): never lined up with. */
  carried?: ReadonlySet<string> | undefined;
  /** Rectangles whose size changes with the edge (a worktop or plinth front that stretches): never compared by size. */
  resized?: ReadonlySet<string> | undefined;
  /** The size measured on the other rectangles of the family: their width on x, their height on z. Default: by axis. */
  compare?: "w" | "h" | undefined;
}

export type Guide =
  /** An edge at `at` on `axis` shared with other rectangles: a line across them, from `from` to `to` on the other axis. */
  | { kind: "align"; axis: "x" | "z"; at: number; from: number; to: number; ids: string[] }
  /** The dragged size, equal to the size of `ids`. */
  | { kind: "same"; axis: "x" | "z"; size: number; ids: string[] }
  /** Equal gaps between raised units: each `[start, end]` on x, at height `z`. */
  | { kind: "spacing"; gap: number; spans: Array<{ a: number; b: number; z: number }> };

export interface SnappedEdge {
  /** Where the edge goes, mm. */
  at: number;
  /** The size it gives, mm. */
  size: number;
  guides: Guide[];
}

type Candidate = { at: number; rank: number };
const EPS = 0.5;
const tenth = (v: number) => Math.round(v * 10) / 10;

const lo = (r: GuideRect, axis: "x" | "z") => (axis === "x" ? r.x : r.z);
const hi = (r: GuideRect, axis: "x" | "z") => (axis === "x" ? r.x + r.w : r.z + r.h);
const sizeOf = (r: GuideRect, m: MovingEdge) => ((m.compare ?? (m.axis === "x" ? "w" : "h")) === "w" ? r.w : r.h);

/** The gaps between the raised rectangles side by side at the height of `r`, left to right, without `r` itself. */
function rowGaps(rects: readonly GuideRect[], r: GuideRect): Array<{ a: number; b: number; z: number }> {
  const row = rects.filter((o) => o.raised && o.id !== r.id && o.z < r.z + r.h && r.z < o.z + o.h).sort((a, b) => a.x - b.x);
  const out: Array<{ a: number; b: number; z: number }> = [];
  for (let k = 1; k < row.length; k++) {
    const a = row[k - 1]!.x + row[k - 1]!.w;
    const b = row[k]!.x;
    if (b - a > EPS) out.push({ a, b, z: Math.max(row[k - 1]!.z, row[k]!.z) + Math.min(row[k - 1]!.h, row[k]!.h) / 2 });
  }
  return out;
}

/** The raised neighbours of `r` on its row, on the left and on the right of its edge. */
function neighbours(rects: readonly GuideRect[], r: GuideRect, carried: ReadonlySet<string> | undefined) {
  const row = rects.filter((o) => o.raised && o.id !== r.id && !carried?.has(o.id) && o.z < r.z + r.h && r.z < o.z + o.h);
  const left = row.filter((o) => o.x + o.w <= r.x + EPS).sort((a, b) => b.x + b.w - (a.x + a.w))[0];
  const right = row.filter((o) => o.x >= r.x + r.w - EPS).sort((a, b) => a.x - b.x)[0];
  return { left, right };
}

/** Every guide met with the edge at `at` (all of them are drawn, not only the one it snapped to). */
export function guidesAt(rects: readonly GuideRect[], m: MovingEdge, at: number): Guide[] {
  const self = rects.find((r) => r.id === m.id);
  const others = rects.filter((r) => r.id !== m.id && !m.carried?.has(r.id));
  const size = tenth(m.size + m.sign * (at - m.at));
  const out: Guide[] = [];
  const other = m.axis === "x" ? "z" : "x";
  const lined = others.filter((r) => Math.abs(lo(r, m.axis) - at) < EPS || Math.abs(hi(r, m.axis) - at) < EPS);
  if (lined.length) {
    const all = self ? [self, ...lined] : lined;
    out.push({ kind: "align", axis: m.axis, at, from: Math.min(...all.map((r) => lo(r, other))), to: Math.max(...all.map((r) => hi(r, other))), ids: lined.map((r) => r.id) });
  }
  // A piece that only moves along keeps its size: it is still compared by size.
  const same = rects.filter((r) => r.id !== m.id && !m.resized?.has(r.id) && r.family === m.family && Math.abs(sizeOf(r, m) - size) < EPS);
  if (same.length) out.push({ kind: "same", axis: m.axis, size, ids: same.map((r) => r.id) });
  if (self?.raised && m.axis === "x") {
    const moved = m.sign > 0 ? { ...self, w: size } : { ...self, x: at, w: size };
    const { left, right } = neighbours(rects, moved, m.carried);
    const gap = m.sign > 0 ? right && right.x - (moved.x + moved.w) : left && moved.x - (left.x + left.w);
    if (gap !== undefined && gap > EPS) {
      const equal = rowGaps(rects, self).filter((g) => Math.abs(g.b - g.a - gap) < EPS && !(m.sign > 0 ? g.a >= moved.x + moved.w - EPS && g.b <= right!.x + EPS : g.b <= moved.x + EPS && g.a >= left!.x + left!.w - EPS));
      if (equal.length) {
        const z = moved.z + moved.h / 2;
        const mine = m.sign > 0 ? { a: moved.x + moved.w, b: right!.x, z } : { a: left!.x + left!.w, b: moved.x, z };
        out.push({ kind: "spacing", gap: tenth(gap), spans: [mine, ...equal] });
      }
    }
  }
  return out;
}

/**
 * Where the dragged edge goes for a raw pointer position `raw` (mm): within `tolerance` of a guide it snaps to the
 * closest one (on a tie: aligned edges, then same sizes, then equal spacing); otherwise the size is a whole mm. With
 * `free` (Alt held) nothing snaps. With stops the edge goes to the closest stop.
 */
export function snapEdge(rects: readonly GuideRect[], m: MovingEdge, raw: number, tolerance: number, free = false): SnappedEdge {
  const edgeOf = (size: number) => m.at + m.sign * (size - m.size);
  const [eMin, eMax] = [edgeOf(m.min), edgeOf(m.max)].sort((a, b) => a - b) as [number, number];
  const clampAt = (v: number) => Math.min(eMax, Math.max(eMin, v));
  const done = (at: number): SnappedEdge => {
    const size = tenth(m.size + m.sign * (at - m.at));
    return { at, size, guides: free ? [] : guidesAt(rects, m, at) };
  };
  if (m.stops?.length) {
    const reach = m.stops.filter((s) => s >= eMin - EPS && s <= eMax + EPS);
    const best = (reach.length ? reach : m.stops).reduce((a, b) => (Math.abs(b - raw) < Math.abs(a - raw) ? b : a));
    return done(best);
  }
  if (free) return done(clampAt(edgeOf(tenth(m.size + m.sign * (raw - m.at)))));

  const self = rects.find((r) => r.id === m.id);
  const others = rects.filter((r) => r.id !== m.id && !m.carried?.has(r.id));
  const candidates: Candidate[] = [];
  for (const r of others) candidates.push({ at: lo(r, m.axis), rank: 0 }, { at: hi(r, m.axis), rank: 0 });
  for (const r of rects) if (r.id !== m.id && !m.resized?.has(r.id) && r.family === m.family) candidates.push({ at: edgeOf(sizeOf(r, m)), rank: 1 });
  if (self?.raised && m.axis === "x") {
    const gaps = rowGaps(rects, self).map((g) => g.b - g.a);
    const { left, right } = neighbours(rects, self, m.carried);
    for (const gap of gaps) {
      if (m.sign > 0 && right) candidates.push({ at: right.x - gap, rank: 2 });
      if (m.sign < 0 && left) candidates.push({ at: left.x + left.w + gap, rank: 2 });
    }
  }
  const near = candidates
    .filter((c) => c.at >= eMin - EPS && c.at <= eMax + EPS && Math.abs(c.at - raw) <= tolerance)
    .sort((a, b) => Math.abs(a.at - raw) - Math.abs(b.at - raw) || a.rank - b.rank)[0];
  if (near) return done(clampAt(near.at));
  // A whole mm of size.
  return done(clampAt(edgeOf(Math.round(m.size + m.sign * (raw - m.at)))));
}
