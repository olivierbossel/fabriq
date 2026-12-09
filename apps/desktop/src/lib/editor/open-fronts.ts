import type { PartLayout, ResolvedCabinet } from "@timbr/engine";
import { elevationGeometry } from "../elevation-geometry";
import { openPoint, sceneBox, type Vec3 } from "../preview3d";
import { frontMotions, sceneHandles, type FrontMotion, type SceneHandle } from "./motion";

/**
 * Collision-free open fronts. Every moving front (door, flap, drawer, pull-out shelf) is a set of oriented boxes: its
 * parts and its handle, turned about its hinge or slid out. The resolver gives each requested front the pose its
 * hardware allows, then brings poses back until no two open fronts overlap and no open front meets a still part, a
 * closed front, the floor or an obstacle of the room (walls, ceiling, room objects), along its whole opening:
 *
 * 1. a door or flap opens less, 5° at a time down to 60°;
 * 2. then a drawer or pull-out comes out less, 5 % of its runner at a time down to 40 %;
 * 3. then the front of lower priority stays closed.
 *
 * Priority: the fronts the user opened explicitly (the last one first), then doors and flaps, then drawers and
 * pull-outs, then the source path. Pure and deterministic; scene coordinates in mm (see `lib/preview3d.ts`).
 */

/** An oriented box: centre, unit axes and half extents along them. */
export interface OBB {
  c: Vec3;
  u: readonly [Vec3, Vec3, Vec3];
  e: Vec3;
}

export type FrontKind = "door" | "flap" | "drawer" | "pullout";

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
}

export type FrontStatus = "open" | "limited" | "closed";

export interface ResolvedFronts {
  /** Every moving front with its resolved pose (a closed front turns or slides by 0). */
  motions: Map<string, FrontMotion>;
  /** Requested fronts: fully open, opened less, or kept closed. */
  status: Map<string, FrontStatus>;
}

export interface ResolveInput {
  layout: PartLayout;
  cabinets: readonly ResolvedCabinet[];
  /** Fully open motions (default: `frontMotions`). */
  motions?: ReadonlyMap<string, FrontMotion>;
  handles?: readonly SceneHandle[];
  /** "all", or the fronts to open in the order the user opened them (the last one wins). */
  open: "all" | readonly string[];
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
  return m.kind === "slide" ? { kind: "slide", distance: m.distance * k } : { ...m, angle: m.angle * k };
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
  const mid: Vec3 = [(h.a[0] + h.b[0]) / 2, (h.a[1] + h.b[1]) / 2, h.a[2]];
  const len = Math.hypot(h.b[0] - h.a[0], h.b[1] - h.a[1]);
  const vertical = Math.abs(h.a[1] - h.b[1]) > Math.abs(h.a[0] - h.b[0]);
  if (h.style === "knob" || len < 1) return { c: [mid[0], mid[1], mid[2] + 21.5], u: IDENTITY, e: [15, 15, 21.5] };
  if (h.style === "edge") return { c: [mid[0], mid[1], mid[2] + 6], u: IDENTITY, e: vertical ? [3, len / 2, 6] : [len / 2, 3, 6] };
  const half = (len + 24) / 2;
  return { c: [mid[0], mid[1], mid[2] + HANDLE_DEPTH / 2], u: IDENTITY, e: vertical ? [6, half, HANDLE_DEPTH / 2] : [half, 6, HANDLE_DEPTH / 2] };
}

/** Closed boxes of every moving front (its parts and handles), and the still parts. */
export function furnitureBoxes(layout: PartLayout, motions: ReadonlyMap<string, FrontMotion>, handles: readonly SceneHandle[]): { fronts: Map<string, OBB[]>; still: OBB[] } {
  const fronts = new Map<string, OBB[]>();
  const still: OBB[] = [];
  const add = (source: string, o: OBB) => {
    const list = fronts.get(source);
    if (list) list.push(o);
    else fronts.set(source, [o]);
  };
  for (const p of layout.parts) {
    const { center, size } = sceneBox(p);
    const o: OBB = { c: center, u: IDENTITY, e: [size[0] / 2, size[1] / 2, size[2] / 2] };
    if (motions.has(p.source)) add(p.source, o);
    else still.push(o);
  }
  for (const h of handles) {
    if (motions.has(h.source)) add(h.source, handleOBB(h));
    else still.push(handleOBB(h));
  }
  return { fronts, still };
}

/** The moving fronts of the design, with their kind, column and place, for lists and priorities. */
export function frontList(cabinets: readonly ResolvedCabinet[], layout: PartLayout, motions: ReadonlyMap<string, FrontMotion> = frontMotions(cabinets, layout)): FrontInfo[] {
  const out: Array<FrontInfo & { top: number; x: number }> = [];
  for (const cab of cabinets) {
    const column = (source: string) => Math.max(0, cab.columns.findIndex((c) => source.startsWith(`${c.path}/`)));
    const g = elevationGeometry(cab);
    for (const f of g.fronts) {
      if (!motions.has(f.source) || f.kind === "panel") continue;
      const leaf = /\/doorL$/.test(f.source) ? "left" : /\/doorR$/.test(f.source) ? "right" : null;
      const info: FrontInfo & { top: number; x: number } = { source: f.source, cabinetId: cab.id, column: column(f.source), kind: f.kind === "drawer" ? "drawer" : f.kind, leaf, ordinal: 0, top: f.z + f.h, x: f.x };
      if (cab.name !== undefined) info.cabinetName = cab.name;
      out.push(info);
    }
    for (const s of g.shelves) {
      if (s.kind !== "pullout" || !motions.has(s.source)) continue;
      const info: FrontInfo & { top: number; x: number } = { source: s.source, cabinetId: cab.id, column: column(s.source), kind: "pullout", leaf: null, ordinal: 0, top: s.z, x: s.x1 };
      if (cab.name !== undefined) info.cabinetName = cab.name;
      out.push(info);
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
    return { ...f, ordinal: counts.get(key(f))! > 1 || f.kind === "drawer" || f.kind === "pullout" ? n : 0 };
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

const apart = (a: Placed, b: Placed) => {
  for (let i = 0; i < 3; i++) if (a.max[i]! - TOLERANCE <= b.min[i]! + TOLERANCE || b.max[i]! - TOLERANCE <= a.min[i]! + TOLERANCE) return true;
  return false;
};

const hits = (a: readonly Placed[], b: readonly Placed[]) => a.some((x) => b.some((y) => !apart(x, y) && obbOverlap(x.o, y.o)));

/** The front's boxes at a fraction `k` of its opening. */
const posed = (m: Mover, k: number): Placed[] => m.boxes.map((o) => place(poseOBB(o, scaleMotion(m.full, k))));

/** A floor slab under `y`, wide enough for any furniture. */
const floorBox = (y: number): OBB => boxOBB([-1e6, y - 1000, -1e6], [1e6, y, 1e6]);

export function resolveOpenFronts(input: ResolveInput): ResolvedFronts {
  const { layout, cabinets } = input;
  const full = input.motions ?? frontMotions(cabinets, layout);
  const handles = input.handles ?? sceneHandles(cabinets, layout);
  const { fronts, still } = furnitureBoxes(layout, full, handles);
  const kinds = new Map(frontList(cabinets, layout, full).map((f) => [f.source, f.kind]));

  const explicit = input.open === "all" ? [] : [...input.open].filter((s) => full.has(s));
  const requested = input.open === "all" ? [...full.keys()] : [...new Set(explicit)];
  const lastIndex = new Map<string, number>();
  explicit.forEach((s, i) => lastIndex.set(s, i));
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
      rank: lastIndex.has(source) ? 1000 + lastIndex.get(source)! : kind === "door" || kind === "flap" ? 1 : 0,
    };
  });
  // Highest priority first; ties by source path.
  movers.sort((a, b) => b.rank - a.rank || a.source.localeCompare(b.source));

  const stillPlaced = [...still, ...(input.obstacles ?? []), ...(input.floor === null ? [] : [floorBox(input.floor ?? 0)])].map(place);
  const closedOf = new Map([...fronts].map(([s, list]) => [s, list.map(place)]));
  const room = (m: Mover, v: number) => v - m.step >= m.min - 1e-9;
  // Fronts kept closed only grow: each time one is added, the others start again from fully open, so a door that gave
  // way to a drawer now closed opens fully again. Within a round every step reduces an opening, so both loops end.
  const closed = new Set<string>();
  let k = new Map<string, number>();
  for (let round = 0; round <= movers.length; round++) {
    k = new Map(movers.map((m) => [m.source, closed.has(m.source) ? 0 : 1]));
    let closedOne = false;
    for (let guard = 0; guard < 10000 && !closedOne; guard++) {
      const open = movers.filter((m) => k.get(m.source)! > 0);
      const openSet = new Set(open.map((m) => m.source));
      const obstacles = [...stillPlaced, ...[...closedOf].filter(([s]) => !openSet.has(s)).flatMap(([, list]) => list)];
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
          if (hits(at.get(open[i]!.source)!, at.get(open[j]!.source)!)) {
            pair = [open[i]!, open[j]!];
            break outer;
          }
        }
      }
      if (!pair) break;
      const [hi, lo] = pair;
      // A door opens less, then a drawer comes out less, then the lower one stays closed, unless the higher one
      // could not stay open in front of it (a pull-out behind its door): then the higher one does.
      const pick = [lo, hi].find((m) => m.turn && room(m, k.get(m.source)!)) ?? [lo, hi].find((m) => !m.turn && room(m, k.get(m.source)!));
      if (pick) k.set(pick.source, k.get(pick.source)! - pick.step);
      else {
        closed.add(hits(at.get(hi.source)!, closedOf.get(lo.source) ?? []) ? hi.source : lo.source);
        closedOne = true;
      }
    }
    if (!closedOne) break;
  }

  const motions = new Map<string, FrontMotion>();
  for (const [source, m] of full) motions.set(source, scaleMotion(m, k.get(source) ?? 0));
  const status = new Map<string, FrontStatus>();
  for (const m of movers) {
    const v = k.get(m.source)!;
    status.set(m.source, v <= 0 ? "closed" : v >= 1 - 1e-9 ? "open" : "limited");
  }
  return { motions, status };
}

/** How the fronts of the presented furniture are set: all closed, all open, or a chosen list. */
export type FrontsMode = "closed" | "open" | "custom";

export function frontsMode(p: { doorsOpen: boolean; openFronts: readonly string[] | null }): FrontsMode {
  return !p.doorsOpen ? "closed" : p.openFronts === null ? "open" : "custom";
}

/** The fronts to open for a placement (`[]`: none). */
export function openRequest(p: { doorsOpen: boolean; openFronts: readonly string[] | null }): "all" | readonly string[] {
  return !p.doorsOpen ? [] : p.openFronts ?? "all";
}

/**
 * The list after the user toggles a front: one shown open closes; one shown closed (never opened, or kept closed by
 * the resolver) opens and goes last, so it wins over the others.
 */
export function toggleFront(list: readonly string[], source: string, shownOpen: boolean): string[] {
  const rest = list.filter((s) => s !== source);
  return shownOpen ? rest : [...rest, source];
}
