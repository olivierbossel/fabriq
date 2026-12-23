import { cutFaces } from "./cut-piece";
import { faceUv, type Axis, type PlacedPart, type TextureMapping } from "@timbr/engine";

/**
 * The solid of a shaped piece (shaped-units: a piece under a sloped top; rounded-corners: a corner block, a kerf-bent
 * strip, a board with rounded corners), for the 3D view, the renders and the glTF file. The engine's layout gives such a
 * piece an outline across one axis, any simple polygon (an L, a U, a rounded rectangle); the solid is that outline
 * extruded over the piece's box along it. Pure (no three.js) so it is tested and shared.
 *
 * Scene axes as everywhere in the app: X = x, Y = z (up), Z = −y. Positions are relative to the scene's lower corner of
 * the piece's box: (x, z, −(y + dy)), so X runs 0 to dx, Y 0 to dz and Z 0 to dy.
 */

export type Vec3 = [number, number, number];

export interface ShapedMesh {
  /** Triangles: three vertices each, counter-clockwise seen from outside; flat-shaded but along arcs, where they are smooth. */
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
  const pulled = o.points.map(([a, b]): [number, number] => {
    const d = Math.hypot(a - cu, b - cv) || 1;
    const k = shrink > 0 ? Math.max(0, 1 - shrink / d) : 1;
    return [cu + (a - cu) * k, cv + (b - cv) * k];
  });
  // Counter-clockwise in (u, v): each edge's outside is then on its right.
  const pts = signedArea(pulled) < 0 ? [...pulled].reverse() : pulled;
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
  /** A direction of the layout in the faces' coordinates. */
  const dir = (du: number, dv: number, dw: number): Vec3 => {
    const e = { x: 0, y: 0, z: 0 };
    e[u] = du;
    e[v] = dv;
    e[o.along] = dw;
    return engine ? [e.x, e.y, e.z] : [e.x, e.z, -e.y];
  };
  const faces: Vec3[][] = [capA, capB];
  const outward: Vec3[] = [dir(0, 0, -1), dir(0, 0, 1)];
  pts.forEach((a, i) => {
    const j = (i + 1) % pts.length;
    const b = pts[j]!;
    faces.push([capA[i]!, capA[j]!, capB[j]!, capB[i]!]);
    // The outside of a counter-clockwise outline is right of each edge.
    outward.push(dir(b[1] - a[1], a[0] - b[0], 0));
  });
  // Every face counter-clockwise seen from outside: its normal points the way its side of the solid faces.
  return faces.map((f, i) => (dot(normalOf(f), outward[i]!) < 0 ? [...f].reverse() : f));
}

/** Twice the signed area of a polygon in the plane (positive counter-clockwise). */
function signedArea(pts: Array<[number, number]>): number {
  let a = 0;
  pts.forEach(([x0, y0], i) => {
    const [x1, y1] = pts[(i + 1) % pts.length]!;
    a += x0 * y1 - x1 * y0;
  });
  return a;
}

/**
 * Triangles of a simple polygon (convex or not) given in the plane, as index triples in the polygon's own turning
 * direction: ear clipping, enough for the outlines of furniture pieces (a few hundred points at most).
 */
export function triangulate(pts: Array<[number, number]>): Array<[number, number, number]> {
  const n = pts.length;
  if (n < 3) return [];
  const ccw = signedArea(pts) >= 0;
  const idx = Array.from({ length: n }, (_, i) => (ccw ? i : n - 1 - i));
  const cross = (a: number, b: number, c: number) => {
    const [ax, ay] = pts[a]!;
    const [bx, by] = pts[b]!;
    const [cx, cy] = pts[c]!;
    return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  };
  // A point on the ear's two outline edges (a straight run) does not stop it; one on its new edge (c to a) does.
  const inside = (p: number, a: number, b: number, c: number) => cross(a, b, p) > 1e-9 && cross(b, c, p) > 1e-9 && cross(c, a, p) >= -1e-9;
  const out: Array<[number, number, number]> = [];
  let guard = 0;
  while (idx.length > 3 && guard++ < n * n) {
    let clipped = false;
    for (let k = 0; k < idx.length; k++) {
      const a = idx[(k + idx.length - 1) % idx.length]!;
      const b = idx[k]!;
      const c = idx[(k + 1) % idx.length]!;
      if (cross(a, b, c) <= 1e-9) continue;
      if (idx.some((q) => q !== a && q !== b && q !== c && inside(q, a, b, c))) continue;
      out.push(ccw ? [a, b, c] : [c, b, a]);
      idx.splice(k, 1);
      clipped = true;
      break;
    }
    if (clipped) continue;
    // No ear: a point on a straight run is dropped (it adds no area); without one, the outline is not simple.
    const flat = idx.findIndex((b, k) => Math.abs(cross(idx[(k + idx.length - 1) % idx.length]!, b, idx[(k + 1) % idx.length]!)) <= 1e-9);
    if (flat < 0) break;
    idx.splice(flat, 1);
  }
  if (idx.length === 3 && cross(idx[0]!, idx[1]!, idx[2]!) > 1e-9) out.push(ccw ? [idx[0]!, idx[1]!, idx[2]!] : [idx[2]!, idx[1]!, idx[0]!]);
  return out;
}

/** Arcs are drawn smooth: two side faces whose normals are this close (degrees) share the normal at their common edge. */
export const SMOOTH_ANGLE = 20;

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
  // Smooth along arcs (outlines only): at each point, the normals of the narrow faces there that bend by less than
  // SMOOTH_ANGLE from the face's own.
  const faceNormals = faces.map(normalOf);
  const key = (q: Vec3) => q.map((c) => Math.round(c * 1000)).join(",");
  const around = new Map<string, number[]>();
  if (!cut) faces.forEach((f, i) => {
    if (big!.has(i)) return;
    for (const q of f) around.set(key(q), [...(around.get(key(q)) ?? []), i]);
  });
  const cosSmooth = Math.cos((SMOOTH_ANGLE * Math.PI) / 180);
  const normalAt = (i: number, q: Vec3): Vec3 => {
    const own = faceNormals[i]!;
    const near = (around.get(key(q)) ?? []).map((j) => faceNormals[j]!).filter((m) => dot(m, own) >= cosSmooth);
    if (near.length < 2) return own;
    const s: Vec3 = [0, 0, 0];
    for (const m of near) for (let k = 0; k < 3; k++) s[k]! += m[k]!;
    const l = Math.hypot(...s) || 1;
    return [s[0] / l, s[1] / l, s[2] / l];
  };
  for (const face of [true, false]) {
    const start = positions.length / 3;
    faces.forEach((f, i) => {
      if (big!.has(i) !== face) return;
      const n = faceNormals[i]!;
      const axis = [0, 1, 2].reduce((best, k) => (Math.abs(n[k]!) > Math.abs(n[best]!) ? k : best), 0);
      const others = [0, 1, 2].filter((k) => k !== axis);
      const ua = others.includes(grain) ? grain : size[others[0]!]! >= size[others[1]!]! ? others[0]! : others[1]!;
      const va = others.find((k) => k !== ua)!;
      // A triangle fan for convex faces; any other face (the cap of an L or a U) is clipped into ears.
      const flat = f.map((q): [number, number] => [q[others[0]!]!, q[others[1]!]!]);
      const tris = f.length <= 4 ? Array.from({ length: f.length - 2 }, (_, k): [number, number, number] => [0, k + 1, k + 2]) : triangulate(flat);
      // The ears turn like the face itself, so they face the same way.
      for (const t of tris) {
        for (const vi of t) {
          const q = f[vi]!;
          positions.push(...q);
          normals.push(...(face ? n : normalAt(i, q)));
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
