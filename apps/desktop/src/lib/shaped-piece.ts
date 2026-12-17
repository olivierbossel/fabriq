import { cutFaces } from "./cut-piece";
import { faceUv, type Axis, type PlacedPart, type TextureMapping } from "@timbr/engine";

/**
 * The solid of a shaped piece (shaped-units: a piece under a sloped top), for the 3D view, the renders and the glTF
 * file. The engine's layout gives such a piece an outline across one axis; the solid is that outline extruded over the
 * piece's box along it. Pure (no three.js) so it is tested and shared.
 *
 * Scene axes as everywhere in the app: X = x, Y = z (up), Z = −y. Positions are relative to the scene's lower corner of
 * the piece's box: (x, z, −(y + dy)), so X runs 0 to dx, Y 0 to dz and Z 0 to dy.
 */

export type Vec3 = [number, number, number];

export interface ShapedMesh {
  /** Flat-shaded triangles: three vertices each, counter-clockwise seen from outside. */
  positions: Float32Array;
  normals: Float32Array;
  /** Texture coordinates (only with a mapping). */
  uvs?: Float32Array;
  /** Two vertex ranges: the piece's two large faces (decor), then its narrow faces (edges). */
  groups: Array<{ start: number; count: number; face: boolean }>;
  /** A piece with holes: the lines of its edges, two points each (its faces are made of strips whose sides are no edges). */
  edges?: Float32Array;
}

const SCENE: Record<Axis, number> = { x: 0, z: 1, y: 2 };

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Newell normal of a planar polygon (unit). */
export function normalOf(poly: Vec3[]): Vec3 {
  const n: Vec3 = [0, 0, 0];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    n[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  });
  const l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}

function areaOf(poly: Vec3[]): number {
  const n: Vec3 = [0, 0, 0];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    n[0] += a[1] * b[2] - a[2] * b[1];
    n[1] += a[2] * b[0] - a[0] * b[2];
    n[2] += a[0] * b[1] - a[1] * b[0];
  });
  return Math.hypot(...n) / 2;
}

/**
 * The faces of a shaped piece in scene coordinates relative to its box's lower corner (or, with `engine`, in the
 * layout's own coordinates), each one counter-clockwise seen from outside. `shrink` pulls every face in by that many mm
 * (touching pieces never share a plane). Null for a rectangular piece.
 */
export function shapedFaces(p: PlacedPart, shrink = 0, engine = false): Vec3[][] | null {
  const o = p.outline;
  if (!o || o.points.length < 3) return null;
  const [u, v]: [Axis, Axis] = o.along === "y" ? ["x", "z"] : o.along === "x" ? ["y", "z"] : ["x", "y"];
  const lo = { x: p.x, y: p.y, z: p.z }[o.along];
  const ext = { x: p.dx, y: p.dy, z: p.dz }[o.along];
  // The outline pulled towards its centroid by `shrink`.
  const cu = o.points.reduce((s, q) => s + q[0], 0) / o.points.length;
  const cv = o.points.reduce((s, q) => s + q[1], 0) / o.points.length;
  const pts = o.points.map(([a, b]): [number, number] => {
    const d = Math.hypot(a - cu, b - cv) || 1;
    const k = shrink > 0 ? Math.max(0, 1 - shrink / d) : 1;
    return [cu + (a - cu) * k, cv + (b - cv) * k];
  });
  const scene = (a: number, b: number, w: number): Vec3 => {
    const e = { x: 0, y: 0, z: 0 };
    e[u] = a;
    e[v] = b;
    e[o.along] = w;
    return engine ? [e.x, e.y, e.z] : [e.x - p.x, e.z - p.z, -e.y + p.y + p.dy];
  };
  const w0 = lo + Math.min(shrink, ext / 4);
  const w1 = lo + ext - Math.min(shrink, ext / 4);
  const capA = pts.map(([a, b]) => scene(a, b, w0));
  const capB = pts.map(([a, b]) => scene(a, b, w1));
  const faces: Vec3[][] = [capA, capB];
  pts.forEach((_, i) => {
    const j = (i + 1) % pts.length;
    faces.push([capA[i]!, capA[j]!, capB[j]!, capB[i]!]);
  });
  // Every face counter-clockwise seen from outside: its normal points away from the solid's centre (it is convex).
  const all = faces.flat();
  const c: Vec3 = [0, 1, 2].map((k) => all.reduce((s, q) => s + q[k]!, 0) / all.length) as Vec3;
  return faces.map((f) => {
    const fc: Vec3 = [0, 1, 2].map((k) => f.reduce((s, q) => s + q[k]!, 0) / f.length) as Vec3;
    return dot(normalOf(f), sub(fc, c)) < 0 ? [...f].reverse() : f;
  });
}

/**
 * The triangles of a shaped piece (see `shapedFaces`) or of a piece with holes (cut-piece.ts), with texture coordinates in mm when a mapping is given: on each
 * face the grain axis (or the longer side) runs along u, as on boxes. `seed` moves the texture's start like on boxes.
 */
export function shapedMesh(p: PlacedPart, opts: { shrink?: number; mapping?: TextureMapping | undefined; seed?: number } = {}): ShapedMesh | null {
  const cut = cutFaces(p, opts.shrink ?? 0);
  const faces = cut?.faces ?? shapedFaces(p, opts.shrink ?? 0);
  if (!faces) return null;
  // The two largest faces carry the decor; the others are edges.
  let big = cut?.large;
  if (!big) {
    const order = faces.map(areaOf).map((a, i) => [a, i] as const).sort((a, b) => b[0] - a[0]);
    big = new Set([order[0]![1], order[1]![1]]);
  }
  const grain = SCENE[p.axes.length];
  const size: Vec3 = [p.dx, p.dz, p.dy];
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const groups: ShapedMesh["groups"] = [];
  const du = (opts.seed ?? 0) * 7.31;
  const dv = (opts.seed ?? 0) * 3.17;
  for (const face of [true, false]) {
    const start = positions.length / 3;
    faces.forEach((f, i) => {
      if (big!.has(i) !== face) return;
      const n = normalOf(f);
      const axis = [0, 1, 2].reduce((best, k) => (Math.abs(n[k]!) > Math.abs(n[best]!) ? k : best), 0);
      const others = [0, 1, 2].filter((k) => k !== axis);
      const ua = others.includes(grain) ? grain : size[others[0]!]! >= size[others[1]!]! ? others[0]! : others[1]!;
      const va = others.find((k) => k !== ua)!;
      for (let k = 1; k + 1 < f.length; k++) {
        for (const q of [f[0]!, f[k]!, f[k + 1]!]) {
          positions.push(...q);
          normals.push(...n);
          if (opts.mapping) {
            const [a, b] = faceUv(q[ua]! + 50000, q[va]! + 50000, opts.mapping);
            uvs.push(a + du, b + dv);
          }
        }
      }
    });
    groups.push({ start, count: positions.length / 3 - start, face });
  }
  const out: ShapedMesh = { positions: new Float32Array(positions), normals: new Float32Array(normals), groups };
  if (opts.mapping) out.uvs = new Float32Array(uvs);
  if (cut) out.edges = new Float32Array(cut.lines.flat());
  return out;
}

/** The outline's points as 3D points of the furniture (engine mm), at both ends of the extrusion: for bounds. */
export function shapedCorners(p: PlacedPart): Array<[number, number, number]> | null {
  const o = p.outline;
  if (!o) return null;
  const lo = { x: p.x, y: p.y, z: p.z }[o.along];
  const ext = { x: p.dx, y: p.dy, z: p.dz }[o.along];
  return [lo, lo + ext].flatMap((w) => o.points.map(([a, b]): [number, number, number] => (o.along === "y" ? [a, w, b] : o.along === "x" ? [w, a, b] : [a, b, w])));
}
