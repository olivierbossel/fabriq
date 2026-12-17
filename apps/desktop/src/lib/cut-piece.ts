import type { Axis, PlacedPart } from "@timbr/engine";
import type { Vec3 } from "./shaped-piece";

/**
 * A piece with holes or notches (cut-outs, the skirting notch of a side) as faces, for the 3D view and the renders.
 *
 * The piece is a plate: a convex region across its thickness (its rectangle, or its outline under a sloped top) between
 * two large faces. The region is cut into strips at every height where an edge starts, ends or crosses another one;
 * in a strip each hole is a plain interval, so what is left is a few trapezoids, and their ends are the walls of the
 * holes. Holes may overlap, or reach over the piece's edge (a notch).
 */
export interface CutFaces {
  /** Scene coordinates from the box's lower corner, counter-clockwise seen from outside (as `shapedFaces`). */
  faces: Vec3[][];
  /** Indices of the faces that make up the two large faces. */
  large: Set<number>;
  /** The visible edges: pairs of points. */
  lines: Vec3[];
}

type P2 = [number, number];
/** The plate: its region in (a, b), and the point of the piece at (a, b) on its first (0) or second (1) large face. */
interface Plate {
  region: P2[];
  axes: [Axis, Axis];
  at: (a: number, b: number, side: 0 | 1) => Record<Axis, number>;
}

const EPS = 1e-3;
const ROUND_SIDES = 48;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

function plateOf(p: PlacedPart, shrink: number): Plate {
  const lo: Record<Axis, number> = { x: p.x, y: p.y, z: p.z };
  const ext: Record<Axis, number> = { x: p.dx, y: p.dy, z: p.dz };
  const t = p.axes.thickness;
  const o = p.outline;
  const inset = (a: Axis) => Math.min(shrink, ext[a] / 4);
  const rect = (a0: number, a1: number, b0: number, b1: number): P2[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
  if (!o || o.along === t) {
    const axes = (["x", "y", "z"] as const).filter((a) => a !== t) as [Axis, Axis];
    const [a, b] = axes;
    let region = rect(lo[a] + inset(a), lo[a] + ext[a] - inset(a), lo[b] + inset(b), lo[b] + ext[b] - inset(b));
    if (o) {
      // Pulled towards its centre, as a shaped piece without holes.
      const ca = o.points.reduce((s, q) => s + q[0], 0) / o.points.length;
      const cb = o.points.reduce((s, q) => s + q[1], 0) / o.points.length;
      region = o.points.map(([u, v]) => {
        const k = Math.max(0, 1 - shrink / (Math.hypot(u - ca, v - cb) || 1));
        return [lerp(ca, u, k), lerp(cb, v, k)];
      });
    }
    const face = [lo[t] + inset(t), lo[t] + ext[t] - inset(t)] as const;
    return { region, axes, at: (u, v, side) => ({ [a]: u, [b]: v, [t]: face[side] }) as Record<Axis, number> };
  }
  // The outline shows the thickness: a board standing under the slope, or the sloped top itself. Its large faces are two
  // opposite sides of the outline, each with its own ends along `m`.
  const u: Axis = o.along === "y" ? "x" : "y";
  const standing = t === u;
  const m: Axis = standing ? "z" : u;
  const [q0, q1, q2, q3] = o.points as [P2, P2, P2, P2];
  const side = (from: P2, to: P2) => {
    const [s, e] = (standing ? from[1] <= to[1] : from[0] <= to[0]) ? [from, to] : [to, from];
    return standing ? { m0: s[1], m1: e[1], o0: s[0], o1: e[0] } : { m0: s[0], m1: e[0], o0: s[1], o1: e[1] };
  };
  const A = standing ? side(q0, q3) : side(q0, q1);
  const B = standing ? side(q1, q2) : side(q3, q2);
  const [m0, m1] = [A.m0 + inset(m), A.m1 - inset(m)];
  const point = (s: typeof A, a: number) => {
    const at = a >= m1 - EPS ? s.m1 - inset(m) : Math.min(Math.max(a, s.m0), s.m1);
    return { m: at, o: lerp(s.o0, s.o1, (at - s.m0) / (s.m1 - s.m0 || 1)) };
  };
  const other: Axis = standing ? u : "z";
  // Each large face pulled in by `shrink`, as a share of a board's usual thickness.
  const k = Math.min(0.25, shrink / 18);
  const across = o.along;
  return {
    region: rect(m0, m1, lo[across] + inset(across), lo[across] + ext[across] - inset(across)),
    axes: [m, across],
    at: (a, b, sideNo) => {
      const [f, g] = [point(A, a), point(B, a)];
      const w = sideNo ? 1 - k : k;
      return { [m]: lerp(f.m, g.m, w), [other]: lerp(f.o, g.o, w), [across]: b } as Record<Axis, number>;
    },
  };
}

/** Where a convex polygon is at height `b` (seen from the strip around `mid`): its left and right ends, or null. */
function interval(poly: P2[], mid: number): ((b: number) => P2) | null {
  const cross = poly.flatMap((p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    if ((p[1] < mid) === (q[1] < mid)) return [];
    return [(b: number) => lerp(p[0], q[0], (b - p[1]) / (q[1] - p[1]))];
  });
  if (cross.length < 2) return null;
  const [l, r] = cross[0]!(mid) <= cross[1]!(mid) ? [cross[0]!, cross[1]!] : [cross[1]!, cross[0]!];
  return (b) => [l(b), r(b)];
}

/** The heights where edges of two polygons cross. */
function crossings(p: P2[], q: P2[]): P2[] {
  const out: P2[] = [];
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length]!;
    q.forEach((c, j) => {
      const d = q[(j + 1) % q.length]!;
      const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
      if (Math.abs(den) < 1e-9) return;
      const s = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den;
      const r = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den;
      if (s >= 0 && s <= 1 && r >= 0 && r <= 1) out.push([lerp(a[0], b[0], s), lerp(a[1], b[1], s)]);
    });
  });
  return out;
}

/** The parts of the intervals `a` outside the intervals `b` (both sorted, apart). */
function minus(a: P2[], b: P2[]): P2[] {
  return a.flatMap(([l, r]) => {
    const out: P2[] = [];
    let x = l;
    for (const [p, q] of b) {
      if (q <= x || p >= r) continue;
      if (p > x) out.push([x, p]);
      x = Math.max(x, q);
    }
    if (x < r) out.push([x, r]);
    return out;
  }).filter(([l, r]) => r - l > EPS);
}

/** The faces of a piece with holes; null for a piece without any. */
export function cutFaces(p: PlacedPart, shrink = 0): CutFaces | null {
  if (!p.cuts?.length) return null;
  const { region, axes: [A, B], at } = plateOf(p, shrink);
  const round = new Set<P2[]>();
  const holes = p.cuts.map((c) => {
    const size: Record<Axis, number> = { x: c.dx, y: c.dy, z: c.dz };
    const [a, b, w, h] = [c[A], c[B], size[A], size[B]];
    if (c.shape === "rect") return [[a, b], [a + w, b], [a + w, b + h], [a, b + h]] as P2[];
    const poly = Array.from({ length: ROUND_SIDES }, (_, i): P2 => {
      const k = (i * 2 * Math.PI) / ROUND_SIDES;
      return [a + (w / 2) * (1 + Math.cos(k)), b + (h / 2) * (1 + Math.sin(k))];
    });
    round.add(poly);
    return poly;
  });

  const faces: Vec3[][] = [];
  const large = new Set<number>();
  const lines: Vec3[] = [];
  const scene = (a: number, b: number, side: 0 | 1): Vec3 => {
    const e = at(a, b, side);
    return [e.x - p.x, e.z - p.z, p.y + p.dy - e.y];
  };
  const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  /** Adds a face turned so that it is counter-clockwise seen from where `out` points. */
  const add = (poly: Vec3[], out: Vec3, isLarge: boolean) => {
    const [u, v] = [sub(poly[2]!, poly[0]!), sub(poly[3]!, poly[1]!)];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (isLarge) large.add(faces.length);
    faces.push(n[0]! * out[0] + n[1]! * out[1] + n[2]! * out[2] < 0 ? [...poly].reverse() : poly);
  };
  const wall = (p0: P2, p1: P2, da: number, db: number) => {
    const ends = [scene(...p0, 0), scene(...p1, 0), scene(...p1, 1), scene(...p0, 1)] as [Vec3, Vec3, Vec3, Vec3];
    const axis: Record<Axis, Vec3> = { x: [1, 0, 0], z: [0, 1, 0], y: [0, 0, -1] };
    add(ends, [0, 1, 2].map((i) => axis[A][i]! * da + axis[B][i]! * db) as Vec3, false);
    lines.push(ends[0], ends[1], ends[2], ends[3]);
  };

  const all = [region, ...holes];
  const meet = all.flatMap((q, i) => all.slice(i + 1).flatMap((r) => crossings(q, r)));
  const bottom = Math.min(...region.map((q) => q[1]));
  const top = Math.max(...region.map((q) => q[1]));
  const levels = [...all.flat(), ...meet].map((q) => q[1]).filter((b) => b >= bottom && b <= top).sort((a, b) => a - b)
    .filter((b, i, list) => i === 0 || b - list[i - 1]! > EPS);
  let below: P2[] = [];
  const level = (b: number, under: P2[], over: P2[]) => {
    for (const [l, r] of minus(under, over)) wall([l, b], [r, b], 0, 1);
    for (const [l, r] of minus(over, under)) wall([l, b], [r, b], 0, -1);
  };
  for (let i = 0; i + 1 < levels.length; i++) {
    const [b0, b1] = [levels[i]!, levels[i + 1]!];
    const mid = (b0 + b1) / 2;
    const own = interval(region, mid);
    if (!own) continue;
    const cuts = holes.flatMap((h) => interval(h, mid) ?? []).sort((x, y) => x(mid)[0] - y(mid)[0]);
    // What is left of the strip: each side of a trapezoid is an end of the region or of a hole.
    const parts: Array<[(b: number) => number, (b: number) => number]> = [];
    let left = (b: number) => own(b)[0];
    for (const c of cuts) {
      if (c(mid)[1] <= left(mid) || c(mid)[0] >= own(mid)[1]) continue;
      if (c(mid)[0] - left(mid) > EPS) parts.push([left, (b) => c(b)[0]]);
      left = (b) => c(b)[1];
    }
    if (own(mid)[1] - left(mid) > EPS) parts.push([left, (b) => own(b)[1]]);
    const thick = sub(scene(...region[0]!, 1), scene(...region[0]!, 0));
    for (const [l, r] of parts) {
      const quad: P2[] = [[l(b0), b0], [r(b0), b0], [r(b1), b1], [l(b1), b1]];
      add(quad.map((q) => scene(...q, 0)), thick.map((v) => -v) as Vec3, true);
      add(quad.map((q) => scene(...q, 1)), thick, true);
      wall(quad[3]!, quad[0]!, -1, 0);
      wall(quad[1]!, quad[2]!, 1, 0);
    }
    level(b0, below, parts.map(([l, r]) => [l(b0), r(b0)]));
    below = parts.map(([l, r]) => [l(b1), r(b1)]);
    if (i + 2 === levels.length) level(b1, below, []);
  }

  // Lines through the thickness, at the corners that are left (a round hole has none).
  const inside = (q: P2, poly: P2[], edge = false) => poly.every((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    const d = ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    return edge ? d > -EPS : d > EPS;
  });
  const ccw = (poly: P2[]) => (poly.reduce((s, a, i) => s + a[0] * poly[(i + 1) % poly.length]![1] - poly[(i + 1) % poly.length]![0] * a[1], 0) < 0 ? [...poly].reverse() : poly);
  const body = ccw(region);
  const free = (q: P2) => !holes.some((h) => inside(q, h));
  // A corner of the piece that a notch takes away, even when the notch ends right on it.
  const gone = region.filter((q) => holes.some((h) => inside(q, h, true)));
  const kept = (q: P2) => free(q) && !gone.some((g) => Math.hypot(g[0] - q[0], g[1] - q[1]) < EPS);
  const corners = [...region.filter(kept), ...holes.filter((h) => !round.has(h)).flat().filter((q) => inside(q, body) && free(q)), ...meet.filter(kept)];
  for (const q of corners) lines.push(scene(...q, 0), scene(...q, 1));
  return { faces, large, lines };
}
