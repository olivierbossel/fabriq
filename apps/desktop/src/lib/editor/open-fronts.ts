import type { PartLayout, PlacedPart, ResolvedCabinet } from "@timbr/engine";
import { elevationGeometry } from "../elevation-geometry";
import { openPoint, type Vec3, turnedPoint } from "../preview3d";
import { frontMotions, isRailMotion, sceneHandles, type FrontMotion, type SceneHandle } from "./motion";

/**
 * Collision-free open fronts. Every moving front (door, flap, drawer, inner drawer, pull-out shelf, fold-down or pull-out clothes rail) is a set of oriented boxes: its
 * parts and its handle, turned about its hinge or slid out. The resolver gives each requested front the pose its
 * hardware allows, then brings poses back until no two open fronts overlap and no open front meets a still part, a
 * closed front, the floor or an obstacle of the room (walls, ceiling, room objects), along its whole opening:
 *
 * 1. a door or flap opens less, 5° at a time down to 60° (a hinged door before a flap it meets);
 * 2. then a drawer or pull-out comes out less, 5 % of its runner at a time down to 40 %;
 * 3. then the front of lower priority stays closed.
 *
 * Priority: the fronts the user opened explicitly (the last one first), then doors and flaps, then drawers and
 * pull-outs, then the source path. A drawer or pull-out behind a door (an inner drawer) needs that door open: asked for,
 * it opens the door too, just above itself in priority; when the two meet, the drawer comes out less or stays in. Pure and deterministic; scene coordinates in mm (see `lib/preview3d.ts`).
 */

/** An oriented box: centre, unit axes and half extents along them. */
export interface OBB {
  c: Vec3;
  u: readonly [Vec3, Vec3, Vec3];
  e: Vec3;
}

export type FrontKind = "door" | "flap" | "drawer" | "inner" | "pullout" | "rail";

/** A moving front as listed for the user. */
export interface FrontInfo {
  source: string;
  cabinetId: string;
  cabinetName?: string;
  /** Column index in its cabinet (0-based). */
  column: number;
  kind: FrontKind;
  /** Leaf of a pair of doors. */
  leaf: "left" | "right" | null;
  /** 1-based among the fronts of the same kind (and leaf) in the column, from the top; 0 when it is the only one. */
  ordinal: number;
  /** Doors or flaps in front of it (an inner drawer, pull-out or rail behind its door): they must open for it to come out. */
  behind: string[];
}

export type FrontStatus = "open" | "limited" | "closed";

/** A front asked open, by how much of its full opening (0–1). */
export interface OpenEntry {
  source: string;
  amount: number;
}

export interface ResolvedFronts {
  /** Every moving front with its resolved pose (a closed front turns or slides by 0). */
  motions: Map<string, FrontMotion>;
  /** Every moving front's resolved opening, as a fraction of its full opening (0 closed). */
  amounts: Map<string, number>;
  /** Requested fronts: fully open, opened less, or kept closed. */
  status: Map<string, FrontStatus>;
  /** Doors and flaps opened only so that a requested drawer or pull-out behind them can slide out. */
  auto: Set<string>;
  /** Requested drawers and pull-outs kept in because a door in front of them cannot open far enough. */
  byDoor: Set<string>;
}

export interface ResolveInput {
  layout: PartLayout;
  cabinets: readonly ResolvedCabinet[];
  /** Fully open motions (default: `frontMotions`). */
  motions?: ReadonlyMap<string, FrontMotion>;
  handles?: readonly SceneHandle[];
  /**
   * "all", or the fronts to open in the order the user opened them (the last one wins), each fully (a path) or by an
   * amount (0–1 of its full opening).
   */
  open: "all" | readonly (string | OpenEntry)[];
  /** Still obstacles around the furniture (walls, room objects), in the furniture's scene coordinates. */
  obstacles?: readonly OBB[];
  /** Height of the floor (scene Y); null: none. Default 0. */
  floor?: number | null;
}

/** Gap allowed between touching parts: boxes shrink by this much per side before they are tested. */
export const TOLERANCE = 0.5;
/** Progress steps of the opening checked against still obstacles. */
export const SWEEP_STEPS = 6;
export const MIN_ANGLE_DEG = 60;
export const ANGLE_STEP_DEG = 5;
export const MIN_EXTENSION = 0.4;
export const EXTENSION_STEP = 0.05;

const DEG = Math.PI / 180;
const IDENTITY: readonly [Vec3, Vec3, Vec3] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

/** An axis-aligned box as an OBB. */
export function boxOBB(min: Vec3, max: Vec3): OBB {
  return { c: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2], u: IDENTITY, e: [(max[0] - min[0]) / 2, (max[1] - min[1]) / 2, (max[2] - min[2]) / 2] };
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Half extents of an OBB along the scene axes. */
function reach(o: OBB): Vec3 {
  const r: Vec3 = [0, 0, 0];
  for (let i = 0; i < 3; i++) r[i] = Math.abs(o.u[0][i]!) * o.e[0] + Math.abs(o.u[1][i]!) * o.e[1] + Math.abs(o.u[2][i]!) * o.e[2];
  return r;
}

/** Whether two boxes overlap by more than `tol` per side (separating-axis test over the 15 axes). */
export function obbOverlap(a: OBB, b: OBB, tol = TOLERANCE): boolean {
  const ea: Vec3 = [Math.max(0, a.e[0] - tol), Math.max(0, a.e[1] - tol), Math.max(0, a.e[2] - tol)];
  const eb: Vec3 = [Math.max(0, b.e[0] - tol), Math.max(0, b.e[1] - tol), Math.max(0, b.e[2] - tol)];
  const t: Vec3 = [b.c[0] - a.c[0], b.c[1] - a.c[1], b.c[2] - a.c[2]];
  const axes: Vec3[] = [...a.u, ...b.u];
  for (const x of a.u) for (const y of b.u) {
    const c = cross(x, y);
    if (Math.hypot(...c) > 1e-6) axes.push(c);
  }
  for (const n of axes) {
    const ra = ea[0] * Math.abs(dot(a.u[0], n)) + ea[1] * Math.abs(dot(a.u[1], n)) + ea[2] * Math.abs(dot(a.u[2], n));
    const rb = eb[0] * Math.abs(dot(b.u[0], n)) + eb[1] * Math.abs(dot(b.u[1], n)) + eb[2] * Math.abs(dot(b.u[2], n));
    if (Math.abs(dot(t, n)) >= ra + rb - 1e-9 * (ra + rb)) return false;
  }
  return true;
}

/** The motion scaled to a fraction of its full opening (0: closed). */
export function scaleMotion(m: FrontMotion, k: number): FrontMotion {
  return m.kind === "slide" ? { ...m, distance: m.distance * k } : { ...m, angle: m.angle * k };
}

/** A box of a front moved by its motion (scaled to the pose). */
export function poseOBB(o: OBB, m: FrontMotion): OBB {
  if (m.kind === "slide") return { c: [o.c[0], o.c[1], o.c[2] + m.distance], u: o.u, e: o.e };
  const turn = { ...m, pivot: [0, 0, 0] as Vec3 };
  return { c: openPoint(o.c, m), u: [openPoint(o.u[0], turn), openPoint(o.u[1], turn), openPoint(o.u[2], turn)], e: o.e };
}

/** Handle stand-off and sizes, as drawn by `HandleMesh`. */
const HANDLE_DEPTH = 34;

/** The boxes of a handle (closed), on the face of its front. */
export function handleOBB(h: SceneHandle): OBB {
  const mid: Vec3 = [(h.a[0] + h.b[0]) / 2, (h.a[1] + h.b[1]) / 2, (h.a[2] + h.b[2]) / 2];
  const wide = Math.hypot(h.b[0] - h.a[0], h.b[2] - h.a[2]);
  const len = Math.hypot(wide, h.b[1] - h.a[1]);
  const vertical = Math.abs(h.a[1] - h.b[1]) > wide;
  // Where it stands off its front, turned with the cabinet.
  const [sin, cos] = [Math.round(Math.sin((h.turn ?? 0) * DEG)), Math.round(Math.cos((h.turn ?? 0) * DEG))];
  const u: OBB["u"] = h.turn ? [[cos, 0, -sin], [0, 1, 0], [sin, 0, cos]] : IDENTITY;
  const boxed = (depth: number, w: number, tall: number): OBB => ({ c: [mid[0] + u[2][0] * depth, mid[1], mid[2] + u[2][2] * depth], u, e: [w, tall, depth] });
  if (h.style === "knob" || len < 1) return boxed(21.5, 15, 15);
  if (h.style === "edge") return vertical ? boxed(6, 3, len / 2) : boxed(6, len / 2, 3);
  const half = (len + 24) / 2;
  return vertical ? boxed(HANDLE_DEPTH / 2, 6, half) : boxed(HANDLE_DEPTH / 2, half, 6);
}

/** Closed boxes of every moving front (its parts and handles), and the still parts (`stillOf`: the cabinet of each). */
export function furnitureBoxes(layout: PartLayout, motions: ReadonlyMap<string, FrontMotion>, handles: readonly SceneHandle[]): { fronts: Map<string, OBB[]>; still: OBB[]; stillOf: string[] } {
  const fronts = new Map<string, OBB[]>();
  const still: OBB[] = [];
  const stillOf: string[] = [];
  const keep = (o: OBB, cabinetId: string) => {
    still.push(o);
    stillOf.push(cabinetId);
  };
  const add = (source: string, o: OBB) => {
    const list = fronts.get(source);
    if (list) list.push(o);
    else fronts.set(source, [o]);
  };
  const turned = new Set(layout.cabinets.filter((c) => c.rotation !== 0).map((c) => c.cabinetId));
  for (const p of layout.parts) {
    for (const o of turned.has(p.cabinetId) ? partOBBs({ ...p, outline: undefined }) : partOBBs(p)) {
      if (motions.has(p.source)) add(p.source, o);
      else keep(o, p.cabinetId);
    }
  }
  for (const [source, m] of motions) for (const b of m.boxes ?? []) add(source, { c: b.center, u: IDENTITY, e: [b.size[0] / 2, b.size[1] / 2, b.size[2] / 2] });
  for (const h of handles) {
    if (h.flat) continue;
    if (motions.has(h.source)) add(h.source, handleOBB(h));
    else keep(handleOBB(h), cabinetOf(h.source));
  }
  return { fronts, still, stillOf };
}

const cabinetOf = (source: string) => source.split("/")[0]!;

/**
 * The boxes a piece is checked with: its box, or for a shaped piece (a curved block, shell or
 * kerf-bent strip, a door that follows a curve, a piece under a sloped top) one thin box along each edge of its outline,
 * through its extent across it. Its bounding box would take the whole corner square: an inset door, inside it already, could not
 * move. Whatever crosses the piece crosses one of its faces.
 */
export function partOBBs(p: Pick<PlacedPart, "x" | "y" | "z" | "dx" | "dy" | "dz" | "outline">): OBB[] {
  const center: Vec3 = [p.x + p.dx / 2, p.z + p.dz / 2, -(p.y + p.dy / 2)];
  const size: Vec3 = [p.dx, p.dz, p.dy];
  if (!p.outline || p.outline.points.length < 3) return [{ c: center, u: IDENTITY, e: [size[0] / 2, size[1] / 2, size[2] / 2] }];
  const pts = p.outline.points;
  const out: OBB[] = [];
  const along = p.outline.along;
  if (along !== "y") {
    // Seen from above (x and y) or from the side (y and z): the depth runs away from the viewer (scene z = −y).
    for (let i = 0; i < pts.length; i++) {
      const [a1, b1] = pts[i]!;
      const [a2, b2] = pts[(i + 1) % pts.length]!;
      const len = Math.hypot(a2 - a1, b2 - b1);
      if (len < 1e-6) continue;
      const [ua, ub] = [(a2 - a1) / len, (b2 - b1) / len];
      const [a, b] = [(a1 + a2) / 2, (b1 + b2) / 2];
      out.push(along === "z"
        ? { c: [a, center[1], -b], u: [[ua, 0, -ub], [0, 1, 0], [ub, 0, ua]], e: [len / 2, size[1] / 2, EDGE_HALF] }
        : { c: [center[0], b, -a], u: [[1, 0, 0], [0, ub, -ua], [0, ua, ub]], e: [size[0] / 2, len / 2, EDGE_HALF] });
    }
    return out;
  }
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i]!;
    const [x2, z2] = pts[(i + 1) % pts.length]!;
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 1e-6) continue;
    const [ux, uy] = [(x2 - x1) / len, (z2 - z1) / len];
    out.push({ c: [(x1 + x2) / 2, (z1 + z2) / 2, center[2]], u: [[ux, uy, 0], [-uy, ux, 0], [0, 0, 1]], e: [len / 2, EDGE_HALF, size[2] / 2] });
  }
  return out;
}
/** Half thickness of the box along an edge of a shaped piece, mm. */
const EDGE_HALF = 0.5;

/**
 * What a front passes through: a cabinet that is in the same place as its own, and anything of another cabinet its
 * closed boxes are already in. Such a design has a mistake (the editor says so), but it holds no front shut: what is
 * already inside a closed door says nothing about where the door can go.
 */
function passesThrough(layout: PartLayout, fronts: ReadonlyMap<string, readonly Placed[]>) {
  const boxes = new Map(layout.cabinets.map((c) => [c.cabinetId, {
    min: turnedPoint([c.x, c.z, -c.y], c), max: turnedPoint([c.x + c.width, c.z + c.height, -(c.y + c.depth)], c),
  }]));
  const cabinets = new Map<string, boolean>();
  const together = (a: string, b: string) => {
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    let v = cabinets.get(key);
    if (v === undefined) {
      const [p, q] = [boxes.get(a), boxes.get(b)];
      v = a !== b && !!p && !!q && [0, 1, 2].every((i) =>
        Math.min(Math.max(p.min[i]!, p.max[i]!), Math.max(q.min[i]!, q.max[i]!)) - Math.max(Math.min(p.min[i]!, p.max[i]!), Math.min(q.min[i]!, q.max[i]!)) > 5);
      cabinets.set(key, v);
    }
    return v;
  };
  const pairs = new Map<string, boolean>();
  return {
    /** The front `source` passes through this still part of `cabinetId`. */
    still: (source: string, o: Placed, cabinetId: string) => cabinetOf(source) !== cabinetId && (together(cabinetOf(source), cabinetId) || hits(fronts.get(source) ?? [], [o])),
    /** Two fronts pass through each other. */
    front: (a: string, b: string) => {
      const [ca, cb] = [cabinetOf(a), cabinetOf(b)];
      if (ca === cb) return false;
      if (together(ca, cb)) return true;
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      let v = pairs.get(key);
      if (v === undefined) pairs.set(key, v = hits(fronts.get(a) ?? [], fronts.get(b) ?? []));
      return v;
    },
  };
}

/**
 * For each drawer, pull-out or rail, the doors and flaps in front of it: those whose closed boxes lie in its path (from
 * closed to fully out).
 */
export function frontCovers(layout: PartLayout, motions: ReadonlyMap<string, FrontMotion>, handles: readonly SceneHandle[]): Map<string, string[]> {
  const { fronts } = furnitureBoxes(layout, motions, handles);
  const through = passesThrough(layout, new Map([...fronts].map(([s, list]) => [s, list.map(place)])));
  const turns = [...fronts].filter(([s]) => motions.get(s)!.kind === "turn" && !isRailMotion(motions.get(s))).map(([s, list]) => [s, list.map(place)] as const);
  const out = new Map<string, string[]>();
  for (const [source, list] of fronts) {
    const m = motions.get(source)!;
    if (m.kind === "turn" ? !isRailMotion(m) : m.distance <= 0) continue;
    const path = m.kind === "turn" ? Array.from({ length: 2 * SWEEP_STEPS }, (_, i) => list.map((o) => place(poseOBB(o, scaleMotion(m, (i + 1) / (2 * SWEEP_STEPS)))))).flat() : list.map((o) => place({ c: [o.c[0], o.c[1], o.c[2] + m.distance / 2], u: o.u, e: [o.e[0], o.e[1], o.e[2] + m.distance / 2] }));
    const by = turns.filter(([s, boxes]) => !through.front(source, s) && hits(path, boxes)).map(([s]) => s);
    if (by.length) out.set(source, by);
  }
  return out;
}

/** The moving fronts of the design, with their kind, column and place, for lists and priorities. */
export function frontList(
  cabinets: readonly ResolvedCabinet[], layout: PartLayout, motions: ReadonlyMap<string, FrontMotion> = frontMotions(cabinets, layout),
  handles: readonly SceneHandle[] = sceneHandles(cabinets, layout),
): FrontInfo[] {
  const out: Array<FrontInfo & { top: number; x: number }> = [];
  const covers = frontCovers(layout, motions, handles);
  for (const cab of cabinets) {
    const column = (source: string) => Math.max(0, cab.columns.findIndex((c) => source.startsWith(`${c.path}/`)));
    const add = (source: string, kind: FrontKind, leaf: FrontInfo["leaf"], top: number, x: number) => {
      const info: FrontInfo & { top: number; x: number } = { source, cabinetId: cab.id, column: column(source), kind, leaf, ordinal: 0, behind: covers.get(source) ?? [], top, x };
      if (cab.name !== undefined) info.cabinetName = cab.name;
      out.push(info);
    };
    const g = elevationGeometry(cab);
    const listed = new Set<string>();
    for (const f of g.fronts) {
      if (!motions.has(f.source) || f.kind === "panel") continue;
      const leaf = /\/doorL$/.test(f.source) ? "left" : /\/doorR$/.test(f.source) ? "right" : null;
      add(f.source, f.kind, leaf, f.z + f.h, f.x);
      listed.add(f.source);
    }
    for (const s of g.shelves) {
      if ((s.kind !== "pullout" && s.kind !== "rail") || !motions.has(s.source)) continue;
      add(s.source, s.kind, null, s.z, s.x1);
      listed.add(s.source);
    }
    // Inner drawers are not on the elevation (their door is): their fronts come from the layout.
    const ox = layout.cabinets.find((c) => c.cabinetId === cab.id)?.x ?? 0;
    for (const p of layout.parts) {
      if (p.cabinetId !== cab.id || p.role !== "drawer_front" || listed.has(p.source) || !motions.has(p.source)) continue;
      add(p.source, "inner", null, p.z + p.dz, p.x - ox);
      listed.add(p.source);
    }
  }
  const cabIndex = new Map(cabinets.map((c, i) => [c.id, i]));
  out.sort((a, b) => cabIndex.get(a.cabinetId)! - cabIndex.get(b.cabinetId)! || a.column - b.column || b.top - a.top || a.x - b.x || a.source.localeCompare(b.source));
  // Number fronts of the same kind and leaf in a column from the top, when there are several.
  const key = (f: FrontInfo) => `${f.cabinetId}|${f.column}|${f.kind}|${f.leaf ?? ""}`;
  const counts = new Map<string, number>();
  for (const f of out) counts.set(key(f), (counts.get(key(f)) ?? 0) + 1);
  const seen = new Map<string, number>();
  return out.map(({ top: _t, x: _x, ...f }) => {
    const n = (seen.get(key(f)) ?? 0) + 1;
    seen.set(key(f), n);
    return { ...f, ordinal: counts.get(key(f))! > 1 || f.kind === "drawer" || f.kind === "inner" || f.kind === "pullout" || f.kind === "rail" ? n : 0 };
  });
}

interface Mover {
  source: string;
  full: FrontMotion;
  turn: boolean;
  boxes: OBB[];
  /** Fraction of the full opening: step and minimum. */
  step: number;
  min: number;
  rank: number;
}

interface Placed {
  o: OBB;
  min: Vec3;
  max: Vec3;
}

function place(o: OBB): Placed {
  const r = reach(o);
  return { o, min: [o.c[0] - r[0], o.c[1] - r[1], o.c[2] - r[2]], max: [o.c[0] + r[0], o.c[1] + r[1], o.c[2] + r[2]] };
}

const apart = (a: Placed, b: Placed, tol = TOLERANCE) => {
  for (let i = 0; i < 3; i++) if (a.max[i]! - tol <= b.min[i]! + tol || b.max[i]! - tol <= a.min[i]! + tol) return true;
  return false;
};

const hits = (a: readonly Placed[], b: readonly Placed[], tol = TOLERANCE) => a.some((x) => b.some((y) => !apart(x, y, tol) && obbOverlap(x.o, y.o, tol)));

/** The front's boxes at a fraction `k` of its opening. */
const posed = (m: Mover, k: number): Placed[] => m.boxes.map((o) => place(poseOBB(o, scaleMotion(m.full, k))));

/** A floor slab under `y`, wide enough for any furniture. */
const floorBox = (y: number): OBB => boxOBB([-1e6, y - 1000, -1e6], [1e6, y, 1e6]);

export function resolveOpenFronts(input: ResolveInput): ResolvedFronts {
  // A door the user set ajar before asking for a drawer behind it opens fully for that drawer. If the drawer stays in
  // anyway, the door goes back to what the user asked (bounded: one lift dropped per pass).
  const dropped = new Set<string>();
  for (;;) {
    const r = resolveWith(input, dropped);
    if (!r.idleLift) return r.out;
    dropped.add(r.idleLift);
  }
}

function resolveWith(input: ResolveInput, dropped: ReadonlySet<string>): { out: ResolvedFronts; idleLift: string | null } {
  const { layout, cabinets } = input;
  const full = input.motions ?? frontMotions(cabinets, layout);
  const handles = input.handles ?? sceneHandles(cabinets, layout);
  const { fronts, still, stillOf } = furnitureBoxes(layout, full, handles);
  const list = frontList(cabinets, layout, full, handles);
  const kinds = new Map(list.map((f) => [f.source, f.kind]));
  const behind = new Map(list.filter((f) => f.behind.length).map((f) => [f.source, f.behind]));

  const entries = input.open === "all" ? [] : input.open.map((e) => (typeof e === "string" ? { source: e, amount: 1 } : e))
    .filter((e) => full.has(e.source) && e.amount > 0);
  const explicit = entries.map((e) => e.source);
  const lastIndex = new Map<string, number>();
  // How far each front may open at most: what the user asked for (the last entry wins); fully otherwise.
  const cap = new Map<string, number>();
  entries.forEach((e, i) => {
    lastIndex.set(e.source, i);
    cap.set(e.source, Math.min(1, e.amount));
  });
  // A drawer or pull-out asked for opens the doors in front of it, just above it in priority. A door the user set
  // before asking for the drawer opens as far as its hinge allows (its cap is lifted).
  const auto = new Set<string>();
  const lifted = new Map<string, number>();
  const liftedBy = new Map<string, string[]>();
  for (const s of new Set(explicit)) {
    for (const d of behind.get(s) ?? []) {
      if (!lastIndex.has(d)) auto.add(d);
      else if (lastIndex.get(d)! < lastIndex.get(s)! && !dropped.has(d)) liftedBy.set(d, [...(liftedBy.get(d) ?? []), s]);
      lifted.set(d, Math.max(lifted.get(d) ?? -Infinity, 1000 + lastIndex.get(s)! + 0.5));
    }
  }
  const capOf = (source: string) => (liftedBy.has(source) ? 1 : cap.get(source) ?? 1);
  // The user's last action (the last entry) is firm: it is never undone for another front. The fronts in its way give
  // way to it (the doors in front of a drawer asked for open with it), down to closed; only a still obstacle (the
  // carcass, a closed front, the room) or its own door turning no further limits it.
  const top = entries.length ? entries[entries.length - 1]!.source : null;
  const firm = new Set(top ? [top, ...(behind.get(top) ?? [])] : []);
  const requested = input.open === "all" ? [...full.keys()] : [...new Set([...explicit, ...auto])];
  const covering = (door: string, slide: string) => behind.get(slide)?.includes(door) ?? false;
  const movers: Mover[] = requested.map((source) => {
    const m = full.get(source)!;
    const turn = m.kind === "turn";
    const fullDeg = turn ? Math.abs(m.angle) / DEG : 0;
    const kind = kinds.get(source) ?? (turn ? "door" : "drawer");
    return {
      source, full: m, turn, boxes: fronts.get(source) ?? [],
      step: turn ? ANGLE_STEP_DEG / fullDeg : EXTENSION_STEP,
      min: turn ? Math.min(1, MIN_ANGLE_DEG / fullDeg) : MIN_EXTENSION,
      // Explicit fronts first (the last opened highest), then doors and flaps, then drawers and pull-outs.
      rank: Math.max(lastIndex.has(source) ? 1000 + lastIndex.get(source)! : kind === "door" || kind === "flap" ? 1 : 0, lifted.get(source) ?? -Infinity),
    };
  });
  // Highest priority first; ties by source path.
  movers.sort((a, b) => b.rank - a.rank || a.source.localeCompare(b.source));

  const closedOf = new Map([...fronts].map(([s, list]) => [s, list.map(place)]));
  const through = passesThrough(layout, closedOf);
  // What stands still around each front: the furniture's parts (but what it passes through), the room and the floor.
  const parts = still.map(place);
  const around = [...(input.obstacles ?? []), ...(input.floor === null ? [] : [floorBox(input.floor ?? 0)])].map(place);
  const stillOfMover = new Map(requested.map((s) => [s, [...parts.filter((o, i) => !through.still(s, o, stillOf[i]!)), ...around]]));
  const room = (m: Mover, v: number) => v - m.step >= m.min - 1e-9;
  // The doors in front of the drawer the user asked for last turn less for another front, but only as far as that
  // drawer still slides out past them (checked along its whole travel).
  const need = new Map<string, number>();
  const topMover = movers.find((m) => m.source === top);
  if (topMover && behind.has(topMover.source)) {
    for (const d of behind.get(topMover.source) ?? []) {
      const door = movers.find((m) => m.source === d);
      if (!door) continue;
      const clear = (v: number) => {
        const at = posed(door, v);
        for (let s = 1; s <= SWEEP_STEPS; s++) if (hits(posed(topMover, (capOf(topMover.source) * s) / SWEEP_STEPS), at)) return false;
        return true;
      };
      let v = capOf(d);
      if (!clear(v)) continue;
      while (v - door.step >= door.min - 1e-9 && clear(v - door.step)) v -= door.step;
      need.set(d, v);
    }
  }
  // Fronts kept closed only grow: each time one is added, the others start again from fully open, so a door that gave
  // way to a drawer now closed opens fully again. Within a round every step reduces an opening, so both loops end.
  const closed = new Set<string>();
  let k = new Map<string, number>();
  for (let round = 0; round <= 2 * movers.length; round++) {
    k = new Map(movers.map((m) => [m.source, closed.has(m.source) ? 0 : capOf(m.source)]));
    let closedOne = false;
    for (let guard = 0; guard < 10000 && !closedOne; guard++) {
      const open = movers.filter((m) => k.get(m.source)! > 0);
      const openSet = new Set(open.map((m) => m.source));
      const shut = [...closedOf].filter(([s]) => !openSet.has(s));
      const lower = (m: Mover) => {
        const v = k.get(m.source)!;
        if (room(m, v)) k.set(m.source, v - m.step);
        else {
          closed.add(m.source);
          closedOne = true;
        }
      };
      // A front that meets a still obstacle anywhere along its opening opens less, or stays closed.
      const blocked = [...open].reverse().find((m) => {
        const v = k.get(m.source)!;
        const obstacles = [...stillOfMover.get(m.source)!, ...shut.filter(([s]) => !through.front(m.source, s)).flatMap(([, list]) => list)];
        for (let s = 1; s <= SWEEP_STEPS; s++) if (hits(posed(m, (v * s) / SWEEP_STEPS), obstacles)) return true;
        return false;
      });
      if (blocked) {
        lower(blocked);
        continue;
      }
      // Two open fronts that overlap (`open` is in priority order: [higher, lower]).
      let pair: [Mover, Mover] | null = null;
      const at = new Map(open.map((m) => [m.source, posed(m, k.get(m.source)!)]));
      outer: for (let i = 0; i < open.length; i++) {
        for (let j = i + 1; j < open.length; j++) {
          if (!through.front(open[i]!.source, open[j]!.source) && hits(at.get(open[i]!.source)!, at.get(open[j]!.source)!)) {
            pair = [open[i]!, open[j]!];
            break outer;
          }
        }
      }
      if (!pair) break;
      const [hi, lo] = pair;
      // A drawer or pull-out that meets the door in front of it comes out less, or stays in: the door does not close
      // on it.
      const inner = covering(hi.source, lo.source) ? lo : covering(lo.source, hi.source) ? hi : null;
      if (inner) {
        if (room(inner, k.get(inner.source)!)) k.set(inner.source, k.get(inner.source)! - inner.step);
        else {
          closed.add(inner.source);
          closedOne = true;
        }
        continue;
      }
      // The user's last action meets another front: that one gives way, whatever its kind (a door holding drawers out
      // turns less too; the drawers then come in as far as it needs).
      const other = firm.has(hi.source) && !firm.has(lo.source) ? lo : firm.has(lo.source) && !firm.has(hi.source) ? hi : null;
      const leaf = other === lo ? hi : lo;
      if (other && need.has(leaf.source) && k.get(leaf.source)! - leaf.step >= need.get(leaf.source)! - 1e-9) {
        k.set(leaf.source, k.get(leaf.source)! - leaf.step);
        continue;
      }
      if (other) {
        if (room(other, k.get(other.source)!)) k.set(other.source, k.get(other.source)! - other.step);
        else {
          closed.add(other.source);
          closedOne = true;
        }
        continue;
      }
      // A door opens less, then a drawer comes out less, then the lower one stays closed, unless the higher one
      // could not stay open in front of it (a pull-out behind its door): then the higher one does. A door with a
      // drawer out behind it does not open less (the drawer would meet it): the other front gives way.
      const holding = (m: Mover) => m.turn && open.some((x) => covering(m.source, x.source));
      // Between a hinged door and a flap, the door turns less first: a door at 90° looks right, a flap half up does not.
      const side = (m: Mover) => m.full.kind === "turn" && m.full.axis === "y";
      const turning = [lo, hi].filter((m) => m.turn && !holding(m) && room(m, k.get(m.source)!));
      const pick = turning.find(side) ?? turning[0] ?? [lo, hi].find((m) => !m.turn && room(m, k.get(m.source)!));
      if (pick) k.set(pick.source, k.get(pick.source)! - pick.step);
      else {
        closed.add(hits(at.get(hi.source)!, closedOf.get(lo.source) ?? []) ? hi.source : lo.source);
        closedOne = true;
      }
    }
    // A door opened only for drawers that all stayed in closes again.
    if (!closedOne) {
      const idle = [...auto].filter((d) => !closed.has(d) && !explicit.some((s) => (k.get(s) ?? 0) > 0 && covering(d, s)));
      idle.forEach((d) => closed.add(d));
      closedOne = idle.length > 0;
    }
    if (!closedOne) break;
  }

  const motions = new Map<string, FrontMotion>();
  for (const [source, m] of full) motions.set(source, scaleMotion(m, k.get(source) ?? 0));
  const status = new Map<string, FrontStatus>();
  for (const m of movers) {
    const v = k.get(m.source)!;
    status.set(m.source, v <= 0 ? "closed" : v >= capOf(m.source) - 1e-9 ? "open" : "limited");
  }
  const byDoor = new Set([...status].filter(([s, st]) => st === "closed" && (behind.get(s) ?? []).some((d) => (k.get(d) ?? 0) < 1 - 1e-9)).map(([s]) => s));
  const amounts = new Map([...full.keys()].map((s) => [s, k.get(s) ?? 0] as const));
  const idleLift = [...liftedBy].find(([, slides]) => slides.every((s) => (k.get(s) ?? 0) <= 0))?.[0] ?? null;
  return { out: { motions, amounts, status, auto: new Set([...auto].filter((s) => k.get(s)! > 0)), byDoor }, idleLift };
}

/**
 * Every front, in the order that gives a list the same poses as "all": drawers and pull-outs first, then those behind
 * a door, then doors and flaps (the last ones win).
 */
export function allFrontsOrder(list: readonly FrontInfo[]): string[] {
  const rank = (f: FrontInfo) => (f.kind === "door" || f.kind === "flap" ? 2 : f.behind.length ? 1 : 0);
  return [...list].sort((a, b) => rank(a) - rank(b)).map((f) => f.source);
}

/** Every front fully open, in the order of `allFrontsOrder`. */
export function openAllEntries(list: readonly FrontInfo[]): OpenEntry[] {
  return allFrontsOrder(list).map((source) => ({ source, amount: 1 }));
}

/** How the fronts of the presented furniture are set: all closed, all open, or a chosen list. */
export type FrontsMode = "closed" | "open" | "custom";

type Placement = { doorsOpen: boolean; openFronts: readonly OpenEntry[] | null };

export function frontsMode(p: Placement): FrontsMode {
  return !p.doorsOpen ? "closed" : p.openFronts === null ? "open" : "custom";
}

/** The fronts to open for a placement (`[]`: none). */
export function openRequest(p: Placement): "all" | readonly OpenEntry[] {
  return !p.doorsOpen ? [] : p.openFronts ?? "all";
}

/** The explicit list that gives the poses shown now: none when closed, every front when all are open. */
export function customBase(p: Placement, list: readonly FrontInfo[], shown?: ReadonlyMap<string, number>): OpenEntry[] {
  const mode = frontsMode(p);
  return mode === "closed" ? [] : mode === "open" ? (shown ? shownEntries(list, shown) : openAllEntries(list)) : [...p.openFronts!];
}

/**
 * The fronts as they are shown (`ResolvedFronts.amounts`), as a list: a front the resolver keeps shut or holds ajar
 * stays so. Toggling or dragging one front from "all open" then changes that front (and those behind it) only, instead
 * of letting the fronts kept shut open into the room it frees.
 */
export function shownEntries(list: readonly FrontInfo[], shown: ReadonlyMap<string, number>): OpenEntry[] {
  return allFrontsOrder(list).flatMap((source) => {
    const k = shown.get(source) ?? 0;
    if (k <= 0.005) return [];
    return [{ source, amount: k >= 0.995 ? 1 : Math.round(k * 1000) / 1000 }];
  });
}

/**
 * The list after the user toggles a front: one shown open closes, and so do the drawers and pull-outs behind it; one
 * shown closed (never opened, or kept closed by the resolver) opens fully and goes last, so it wins over the others
 * (the doors in front of a drawer open with it, see `resolveOpenFronts`).
 */
export function toggleFront(list: readonly OpenEntry[], source: string, shownOpen: boolean, fronts: readonly FrontInfo[] = []): OpenEntry[] {
  const rest = list.filter((e) => e.source !== source);
  if (!shownOpen) return [...rest, { source, amount: 1 }];
  const inside = new Set(fronts.filter((f) => f.behind.includes(source)).map((f) => f.source));
  return rest.filter((e) => !inside.has(e.source));
}

/** The list after the user drags a front to `amount` (0–1): it goes last, so it wins; dragged shut, it leaves the list. */
export function setFrontAmount(list: readonly OpenEntry[], source: string, amount: number): OpenEntry[] {
  const rest = list.filter((e) => e.source !== source);
  const a = Math.round(Math.min(1, Math.max(0, amount)) * 1000) / 1000;
  return a <= 0.005 ? rest : [...rest, { source, amount: a >= 0.995 ? 1 : a }];
}

/**
 * What the user's request gives: the list with `source` set to `k` (0–1) as the last action, resolved. A drag and its
 * release, a click and the switch of a list row all go through it, so what is shown while dragging is what stays.
 */
export function requestFront(resolve: (open: readonly OpenEntry[]) => ResolvedFronts, base: readonly OpenEntry[], source: string, k: number): ResolvedFronts {
  return resolve(setFrontAmount(base, source, k));
}

/** Why a front asked open stays shut even as the last action (every other front gives way to it): null when it opens. */
export type Refusal = "door" | "blocked";
export function refusalOf(r: ResolvedFronts, source: string): Refusal | null {
  if ((r.amounts.get(source) ?? 0) > 0) return null;
  return r.byDoor.has(source) ? "door" : "blocked";
}

/**
 * The scene of the moving fronts for live checks (a drag, a transition): every front's closed boxes, the full
 * motions and the still obstacles (parts, room, floor).
 */
export interface FrontScene {
  full: ReadonlyMap<string, FrontMotion>;
  boxes: ReadonlyMap<string, readonly OBB[]>;
  still: readonly Placed[];
  /** Fronts that pass through each other (their cabinets are in the same place). */
  through: (a: string, b: string) => boolean;
}

export function frontScene(input: Omit<ResolveInput, "open">): FrontScene {
  const full = input.motions ?? frontMotions(input.cabinets, input.layout);
  const handles = input.handles ?? sceneHandles(input.cabinets, input.layout);
  const { fronts, still } = furnitureBoxes(input.layout, full, handles);
  const stillPlaced = [...still, ...(input.obstacles ?? []), ...(input.floor === null ? [] : [floorBox(input.floor ?? 0)])].map(place);
  const { front: through } = passesThrough(input.layout, new Map([...fronts].map(([s, list]) => [s, list.map(place)])));
  return { full, boxes: fronts, still: stillPlaced, through };
}

const posedAt = (scene: FrontScene, source: string, k: number): Placed[] => {
  const m = scene.full.get(source);
  const boxes = scene.boxes.get(source) ?? [];
  return !m || k <= 0 ? boxes.map(place) : boxes.map((o) => place(poseOBB(o, scaleMotion(m, k))));
};

/**
 * Whether a front at opening `k` meets another front where it is now (`values`: every front's opening). A dragged front
 * waits while the fronts making way for it are still in its way.
 */
export function meetsOthers(scene: FrontScene, source: string, k: number, values: ReadonlyMap<string, number>): boolean {
  if (!scene.full.has(source)) return false;
  const at = posedAt(scene, source, k);
  for (const s of scene.boxes.keys()) {
    if (s !== source && !scene.through(source, s) && hits(at, posedAt(scene, s, values.get(s) ?? 0))) return true;
  }
  return false;
}

/** Two open fronts that overlap at these openings (0–1), or null. Closed fronts are left out (they only move out). */
export function overlapAt(scene: FrontScene, amounts: ReadonlyMap<string, number>): [string, string] | null {
  const open = [...amounts].filter(([s, k]) => k > 1e-4 && scene.full.has(s)).map(([s, k]) => [s, posedAt(scene, s, k)] as const);
  for (let i = 0; i < open.length; i++) {
    for (let j = i + 1; j < open.length; j++) {
      if (!scene.through(open[i]![0], open[j]![0]) && hits(open[i]![1], open[j]![1])) return [open[i]![0], open[j]![0]];
    }
  }
  return null;
}
