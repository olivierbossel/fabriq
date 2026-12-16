import { RoomPlanSchema, type PlanInnerWall, type PlanObstacle, type PlanOpening, type PlanOrigin, type PlanSpot, type PlanWall, type RoomPlan, type RoomPreset } from "@timbr/project-file";
import { ROOM_SPECS } from "./presets";

/**
 * The plan of a real room (DESIGN.md: Render, Room plan): its geometry, what is wrong with it, the edits of the plan
 * window, and the completion of a room the sketch shows in part. Pure. Plan coordinates in mm, X to the right and Y down
 * the page. The outline runs clockwise as seen on the page, so the room is on the right-hand side of every wall.
 */

export type Pt = readonly [number, number];

export const DEFAULT_HEIGHT = 2600;
export const DEFAULT_SILL = 850;
export const DEFAULT_WINDOW_HEIGHT = 1300;
export const DEFAULT_DOOR = { width: 830, height: 2050 } as const;
/** Shortest wall, and closest an opening comes to the next one. */
export const MIN_WALL = 50;

const rad = (deg: number) => (deg * Math.PI) / 180;
const round = (v: number) => Math.round(v) || 0;
export const clamp = (v: number, lo: number, hi: number) => (hi < lo ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));

export interface WallLine {
  id: string;
  a: Pt;
  b: Pt;
  length: number;
  /** Along the wall, from its start. */
  dir: Pt;
  /** Into the room (for an inner wall: to the right of its direction). */
  normal: Pt;
  thickness: number;
  inner: boolean;
}

const line = (id: string, a: Pt, b: Pt, thickness: number, inner: boolean): WallLine => {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dir: Pt = length ? [(b[0] - a[0]) / length, (b[1] - a[1]) / length] : [1, 0];
  return { id, a, b, length, dir, normal: [-dir[1], dir[0]], thickness, inner };
};

/** The walls of the outline, each from its corner to the next. */
export function outlineWalls(plan: Pick<RoomPlan, "walls">): WallLine[] {
  return plan.walls.map((w, i) => {
    const n = plan.walls[(i + 1) % plan.walls.length]!;
    return line(w.id, [w.x, w.y], [n.x, n.y], w.thickness, false);
  });
}

export function innerWalls(plan: Pick<RoomPlan, "inner">): WallLine[] {
  return plan.inner.map((w) => line(w.id, [w.x1, w.y1], [w.x2, w.y2], w.thickness, true));
}

export const allWalls = (plan: Pick<RoomPlan, "walls" | "inner">): WallLine[] => [...outlineWalls(plan), ...innerWalls(plan)];
export const wallLine = (plan: Pick<RoomPlan, "walls" | "inner">, id: string): WallLine | null => allWalls(plan).find((w) => w.id === id) ?? null;

/** Twice the signed area: above 0 when the points run clockwise as seen on the page. */
export function signedArea(pts: readonly Pt[]): number {
  let s = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]!;
    s += p[0] * q[1] - q[0] * p[1];
  });
  return s;
}

const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

/** Whether two segments cross (touching at an end does not count). */
export function segmentsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const e = 1e-6;
  const s1 = cross(a, b, c);
  const s2 = cross(a, b, d);
  const s3 = cross(c, d, a);
  const s4 = cross(c, d, b);
  return ((s1 > e && s2 < -e) || (s1 < -e && s2 > e)) && ((s3 > e && s4 < -e) || (s3 < -e && s4 > e));
}

/** Whether a point is inside a closed shape (a point on its edge may go either way). */
export function insidePolygon(p: Pt, shape: readonly Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [xi, yi] = shape[i]!;
    const [xj, yj] = shape[j]!;
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The corners of a box lying on the plan, turned counter-clockwise as seen on the page. */
export function boxCorners(b: { x: number; y: number; width: number; depth: number; rotation: number }): Pt[] {
  const { across, facing } = axes(b.rotation);
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => [
    b.x + (across[0] * i * b.width) / 2 + (facing[0] * j * b.depth) / 2,
    b.y + (across[1] * i * b.width) / 2 + (facing[1] * j * b.depth) / 2,
  ]);
}

/** The two directions of a box turned by `rotation`: along its width, and where its front faces (0: down the page). */
export function axes(rotation: number): { across: Pt; facing: Pt } {
  const a = rad(rotation);
  return { across: [Math.cos(a), -Math.sin(a)], facing: [Math.sin(a), Math.cos(a)] };
}

/** The turn (degrees) that makes a box face `d`. */
export const turnFacing = (d: Pt): number => {
  const t = (Math.atan2(d[0], d[1]) * 180) / Math.PI;
  return Math.round(t * 1000) / 1000 || 0;
};

/** The outline run clockwise (a drawing may go either way round); openings keep their place. */
export function normalisePlan(plan: RoomPlan): RoomPlan {
  if (signedArea(plan.walls.map((w) => [w.x, w.y])) >= 0) return plan;
  const lines = new Map(outlineWalls(plan).map((l) => [l.id, l]));
  const n = plan.walls.length;
  // Wall i went from corner i to i + 1; run backwards it starts at corner i + 1.
  const walls = plan.walls.map((_, k) => {
    const i = n - 1 - k;
    const start = plan.walls[(i + 1) % n]!;
    return { ...plan.walls[i]!, x: start.x, y: start.y };
  });
  const openings = plan.openings.map((o) => {
    const l = lines.get(o.wall);
    return l ? { ...o, at: round(l.length - o.at - o.width), hinge: o.hinge === "start" ? ("end" as const) : ("start" as const) } : o;
  });
  return { ...plan, walls, openings };
}

export type PlanProblem = { kind: "crossing" | "short" | "outside" | "overlap"; item: string };

/** What keeps a plan from being a room: walls that cross or vanish, openings outside their wall or on one another. */
export function planProblems(plan: RoomPlan): PlanProblem[] {
  const out: PlanProblem[] = [];
  const outline = outlineWalls(plan);
  for (const w of [...outline, ...innerWalls(plan)]) if (w.length < MIN_WALL) out.push({ kind: "short", item: w.id });
  for (let i = 0; i < outline.length; i++) {
    for (let j = i + 1; j < outline.length; j++) {
      if (segmentsCross(outline[i]!.a, outline[i]!.b, outline[j]!.a, outline[j]!.b)) out.push({ kind: "crossing", item: outline[j]!.id });
    }
  }
  const byWall = new Map<string, PlanOpening[]>();
  for (const o of plan.openings) {
    const w = wallLine(plan, o.wall);
    if (!w || o.at < -1 || o.at + o.width > w.length + 1) out.push({ kind: "outside", item: o.id });
    const list = byWall.get(o.wall) ?? [];
    if (list.some((q) => o.at < q.at + q.width - 1 && q.at < o.at + o.width - 1)) out.push({ kind: "overlap", item: o.id });
    byWall.set(o.wall, [...list, o]);
  }
  return out;
}

/** A name no piece of the plan has yet. */
export function freshId(plan: Pick<RoomPlan, "walls" | "inner" | "openings" | "obstacles" | "spots">, prefix: string): string {
  const used = new Set([...plan.walls, ...plan.inner, ...plan.openings, ...plan.obstacles, ...plan.spots].map((x) => x.id));
  let n = 1;
  while (used.has(`${prefix}${n}`)) n += 1;
  return `${prefix}${n}`;
}

// ---- Edits (each returns a new plan; the piece changed is marked as edited) ----

const edited: { origin: PlanOrigin } = { origin: "edited" };

/** Openings stay where they are in the room when the corners of their wall move, and inside it. */
function keepOpenings(before: RoomPlan, after: RoomPlan): RoomPlan {
  const old = new Map(outlineWalls(before).map((l) => [l.id, l]));
  const now = new Map(outlineWalls(after).map((l) => [l.id, l]));
  return {
    ...after,
    openings: after.openings.map((o) => {
      const p = old.get(o.wall);
      const q = now.get(o.wall);
      if (!p || !q || (p.a[0] === q.a[0] && p.a[1] === q.a[1] && p.length === q.length)) return o;
      const x = p.a[0] + p.dir[0] * o.at;
      const y = p.a[1] + p.dir[1] * o.at;
      const width = Math.min(o.width, Math.max(1, round(q.length)));
      return { ...o, width, at: round(clamp((x - q.a[0]) * q.dir[0] + (y - q.a[1]) * q.dir[1], 0, q.length - width)) };
    }),
  };
}

/** Where the line through `p` along `d` meets the line through `q` along `e` (null: parallel). */
function meet(p: Pt, d: Pt, q: Pt, e: Pt): Pt | null {
  const k = d[0] * e[1] - d[1] * e[0];
  if (Math.abs(k) < 1e-3) return null;
  const t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / k;
  return [p[0] + d[0] * t, p[1] + d[1] * t];
}

/** Moves a wall across itself by `by` mm into the room (negative: outwards); its neighbours stretch, at their angle. */
export function moveWall(plan: RoomPlan, id: string, by: number): RoomPlan {
  const lines = outlineWalls(plan);
  const i = lines.findIndex((l) => l.id === id);
  if (i < 0) return moveInner(plan, id, by);
  const n = lines.length;
  const w = lines[i]!;
  const prev = lines[(i + n - 1) % n]!;
  const next = lines[(i + 1) % n]!;
  const shift = (p: Pt): Pt => [p[0] + w.normal[0] * by, p[1] + w.normal[1] * by];
  const from = shift(w.a);
  const a = meet(from, w.dir, prev.a, prev.dir) ?? from;
  const b = meet(from, w.dir, next.a, next.dir) ?? shift(w.b);
  const walls = plan.walls.map((c, k) => (
    k === i ? { ...c, x: round(a[0]), y: round(a[1]), ...edited } : k === (i + 1) % n ? { ...c, x: round(b[0]), y: round(b[1]) } : c
  ));
  return keepOpenings(plan, { ...plan, walls });
}

function moveInner(plan: RoomPlan, id: string, by: number): RoomPlan {
  const w = innerWalls(plan).find((l) => l.id === id);
  if (!w) return plan;
  const [dx, dy] = [w.normal[0] * by, w.normal[1] * by];
  return { ...plan, inner: plan.inner.map((c) => (c.id === id ? { ...c, x1: round(c.x1 + dx), y1: round(c.y1 + dy), x2: round(c.x2 + dx), y2: round(c.y2 + dy), ...edited } : c)) };
}

/** Moves the corner a wall starts at. */
export function moveCorner(plan: RoomPlan, id: string, x: number, y: number): RoomPlan {
  return keepOpenings(plan, { ...plan, walls: plan.walls.map((w) => (w.id === id ? { ...w, x: round(x), y: round(y), ...edited } : w)) });
}

/** Gives a wall a length: the next wall moves with its far end, so the angles stay (an inner wall grows from its start). */
export function setWallLength(plan: RoomPlan, id: string, length: number): RoomPlan {
  const lines = outlineWalls(plan);
  const i = lines.findIndex((l) => l.id === id);
  if (i < 0) {
    const w = innerWalls(plan).find((l) => l.id === id);
    if (!w) return plan;
    return { ...plan, inner: plan.inner.map((c) => (c.id === id ? { ...c, x2: round(w.a[0] + w.dir[0] * length), y2: round(w.a[1] + w.dir[1] * length), ...edited } : c)) };
  }
  const w = lines[i]!;
  const next = lines[(i + 1) % lines.length]!;
  const grow = length - w.length;
  const k = w.dir[0] * next.normal[0] + w.dir[1] * next.normal[1];
  // A next wall in line with this one cannot move across itself: its corner slides along instead.
  const moved = Math.abs(k) < 0.05 ? moveCorner(plan, next.id, w.a[0] + w.dir[0] * length, w.a[1] + w.dir[1] * length) : moveWall(plan, next.id, grow * k);
  const origin = plan.walls.find((c) => c.id === next.id)!.origin;
  return { ...moved, walls: moved.walls.map((c) => (c.id === id ? { ...c, ...edited } : c.id === next.id ? { ...c, origin } : c)) };
}

/** Adds a corner in a wall, `at` mm from its start (default: its middle): the new wall runs from there to the old end. */
export function splitWall(plan: RoomPlan, id: string, at?: number): { plan: RoomPlan; id: string } | null {
  const i = plan.walls.findIndex((w) => w.id === id);
  const l = outlineWalls(plan)[i];
  if (!l || l.length < 2 * MIN_WALL) return null;
  const t = clamp(at ?? l.length / 2, MIN_WALL, l.length - MIN_WALL);
  const fresh = freshId(plan, "w");
  const corner: PlanWall = { ...plan.walls[i]!, id: fresh, x: round(l.a[0] + l.dir[0] * t), y: round(l.a[1] + l.dir[1] * t), origin: "edited" };
  const openings = plan.openings.map((o) => {
    if (o.wall !== id) return o;
    return o.at + o.width / 2 < t
      ? { ...o, at: round(clamp(o.at, 0, t - o.width)) }
      : { ...o, wall: fresh, at: round(clamp(o.at - t, 0, l.length - t - o.width)) };
  });
  return { plan: { ...plan, walls: [...plan.walls.slice(0, i + 1), corner, ...plan.walls.slice(i + 1)], openings }, id: fresh };
}

type Piece = PlanInnerWall | PlanOpening | PlanObstacle | PlanSpot;

/** Takes a piece away. A wall of the outline goes with its openings, the wall before it reaching the next corner. */
export function removePiece(plan: RoomPlan, id: string): RoomPlan {
  const notes = plan.notes.filter((n) => n.item !== id);
  if (plan.walls.some((w) => w.id === id)) {
    if (plan.walls.length <= 3) return plan;
    const left = {
      ...plan, notes, walls: plan.walls.filter((w) => w.id !== id), openings: plan.openings.filter((o) => o.wall !== id),
      obstacles: plan.obstacles.filter((o) => o.kind !== "slope" || o.wall !== id), back: plan.back === id ? null : plan.back,
    };
    return keepOpenings(plan, left);
  }
  return {
    ...plan, notes,
    inner: plan.inner.filter((w) => w.id !== id),
    openings: plan.openings.filter((o) => o.id !== id && o.wall !== id),
    obstacles: plan.obstacles.filter((o) => o.id !== id),
    spots: plan.spots.filter((s) => s.id !== id),
  };
}

/** Changes a piece (any but its id) and marks it as edited; what the reading said of it is settled. */
export function changePiece<T extends Piece | PlanWall>(plan: RoomPlan, id: string, patch: Partial<T>): RoomPlan {
  const set = <U extends { id: string }>(list: U[]): U[] => list.map((x) => (x.id === id ? { ...x, ...patch, id, ...edited } : x));
  return {
    ...plan, walls: set(plan.walls), inner: set(plan.inner), openings: set(plan.openings), obstacles: set(plan.obstacles), spots: set(plan.spots),
    notes: plan.notes.filter((n) => n.item !== id),
  };
}

/** Gives a unit to a spot (a unit stands in one place: it leaves any other spot). */
export function assignSpot(plan: RoomPlan, id: string, meuble: string | null): RoomPlan {
  return { ...plan, spots: plan.spots.map((s) => (s.id === id ? { ...s, meuble, ...edited } : meuble && s.meuble === meuble ? { ...s, meuble: null } : s)) };
}

/** A box of the plan put against the nearest wall it faces away from, within `reach` mm; else as it is. */
export function backToWall<T extends { x: number; y: number; width: number; depth: number; rotation: number }>(plan: RoomPlan, b: T, reach = 80): T {
  let best: { gap: number; w: WallLine } | null = null;
  const { facing } = axes(b.rotation);
  for (const w of outlineWalls(plan)) {
    if (w.normal[0] * facing[0] + w.normal[1] * facing[1] < 0.999) continue;
    const along = (b.x - w.a[0]) * w.dir[0] + (b.y - w.a[1]) * w.dir[1];
    if (along < 0 || along > w.length) continue;
    const gap = (b.x - w.a[0]) * w.normal[0] + (b.y - w.a[1]) * w.normal[1] - b.depth / 2;
    if (Math.abs(gap) <= reach && (!best || Math.abs(gap) < Math.abs(best.gap))) best = { gap, w };
  }
  return best ? { ...b, x: round(b.x - best.w.normal[0] * best.gap), y: round(b.y - best.w.normal[1] * best.gap) } : b;
}

// ---- A room to start from, and the completion of one drawn in part ----

/** An empty rectangular room of a type, with a window and a door, to start a plan by hand. */
export function newPlan(preset: RoomPreset, size: { width?: number | null; depth?: number | null } = {}): RoomPlan {
  const spec = ROOM_SPECS[preset];
  const w = size.width ?? spec.width;
  const d = size.depth ?? spec.depth;
  const plan = RoomPlanSchema.parse({
    walls: [{ id: "w1", x: 0, y: 0 }, { id: "w2", x: w, y: 0 }, { id: "w3", x: w, y: d }, { id: "w4", x: 0, y: d }].map((c) => ({ ...c, origin: "edited" })),
  });
  return { ...completeWindow(plan), openings: completeWindow(plan).openings.map((o) => ({ ...o, ...edited })) };
}

/** The walls a sketch shows, in order, joined corner to corner; `closed` when the last one comes back to the first. */
export interface DraftRoom extends Omit<RoomPlan, "walls" | "active" | "back" | "cutaway" | "notes"> {
  /** Corners in order: n walls have n + 1 points when open, n when closed. */
  points: Pt[];
  walls: Array<Pick<PlanWall, "id" | "thickness" | "origin">>;
  closed: boolean;
  /** Open ends the drawing cuts: the wall goes on past them. */
  cut: { start: boolean; end: boolean };
}

/** Shortest believable side of a room. */
const MIN_SIDE = 2400;

/**
 * A closed room from what the sketch shows: an open outline is continued and closed with walls marked `added`, at a
 * believable size for the type of room, and a window is added when none is drawn. Nothing drawn is moved.
 */
export function completeRoom(draft: DraftRoom, preset: RoomPreset): RoomPlan {
  const { points, walls, closed, cut, ...rest } = draft;
  const spec = ROOM_SPECS[preset];
  const base = { ...rest, active: true, back: null, cutaway: true, notes: [] } satisfies Omit<RoomPlan, "walls">;
  const thickness = walls[0]?.thickness ?? 160;
  const drawn = walls.map((w, i): PlanWall => ({ id: w.id, x: round(points[i]![0]), y: round(points[i]![1]), thickness: w.thickness, origin: w.origin }));
  if (closed) return completeWindow(normalisePlan({ ...base, walls: drawn }));

  const p0 = points[0]!;
  const p1 = points[1]!;
  const pn = points[points.length - 1]!;
  const pm = points[points.length - 2]!;
  const out0 = line("", p1, p0, 0, false).dir; // past the start
  const outN = line("", pm, pn, 0, false).dir; // past the end
  const things: Pt[] = [...draft.spots, ...draft.obstacles.filter((o) => o.kind !== "slope")].flatMap((b) => boxCorners(b as PlanSpot));
  const move = (p: Pt, d: Pt, t: number): Pt => [p[0] + d[0] * t, p[1] + d[1] * t];
  /** How far past `from` along `d` the things on the sketch reach. */
  const reach = (from: Pt, d: Pt) => Math.max(0, ...things.map((q) => (q[0] - from[0]) * d[0] + (q[1] - from[1]) * d[1]));

  // The corners after the last drawn one, in order.
  let extra: Pt[];
  if (walls.length === 1) {
    const length = Math.hypot(pn[0] - p0[0], pn[1] - p0[1]);
    const missing = Math.max(0, (cut.start || cut.end ? spec.width : MIN_SIDE) - length);
    const both = cut.start === cut.end;
    const start = both ? missing / 2 : cut.start ? missing : 0;
    const a = start > 1 ? move(p0, out0, start) : p0;
    const b = missing - start > 1 ? move(pn, outN, missing - start) : pn;
    // The room is on the side of the things drawn, else below the wall (to its right when it stands up the page).
    const side = line("", p0, pn, 0, false).normal;
    const seen = things.reduce((s, q) => s + (q[0] - p0[0]) * side[0] + (q[1] - p0[1]) * side[1], 0);
    const down = Math.abs(side[1]) > 0.1 ? side[1] > 0 : side[0] > 0;
    const n: Pt = (Math.abs(seen) > 1 ? seen > 0 : down) ? side : [-side[0], -side[1]];
    const depth = Math.max(spec.depth, reach(p0, n) + spec.front);
    extra = [...(b === pn ? [] : [b]), move(b, n, depth), move(a, n, depth), ...(a === p0 ? [] : [a])];
  } else {
    const parallel = out0[0] * outN[0] + out0[1] * outN[1];
    if (parallel > 0.95) {
      // Two sides going the same way: both run to the same depth.
      const from = line("", p0, p1, 0, false);
      const l0 = from.length;
      const lN = Math.hypot(pn[0] - pm[0], pn[1] - pm[1]);
      const wanted = Math.max(l0, lN, cut.start || cut.end ? spec.depth : MIN_SIDE, reach(p1, out0) + (cut.start || cut.end ? spec.front : 0));
      const base1 = (p1[0] * out0[0] + p1[1] * out0[1]);
      const depthOf = (p: Pt) => p[0] * out0[0] + p[1] * out0[1] - base1;
      const t0 = wanted - depthOf(p0);
      const tN = wanted - depthOf(pn);
      extra = [...(tN > 1 ? [move(pn, outN, tN)] : []), ...(t0 > 1 ? [move(p0, out0, t0)] : [])];
    } else {
      // A corner: each side is continued to a believable length, then closed parallel to the other.
      const grow = (p: Pt, d: Pt, length: number, isCut: boolean, want: number) => Math.max(0, (isCut || length < 1200 ? Math.max(want, reach(p, d) + length) : length) - length);
      const l0 = Math.hypot(p0[0] - p1[0], p0[1] - p1[1]);
      const lN = Math.hypot(pn[0] - pm[0], pn[1] - pm[1]);
      const a = move(p0, out0, grow(p0, out0, l0, cut.start, Math.min(spec.width, spec.depth)));
      const b = move(pn, outN, grow(pn, outN, lN, cut.end, Math.min(spec.width, spec.depth)));
      const q = meet(b, out0, a, outN);
      const ends = [...(b[0] === pn[0] && b[1] === pn[1] ? [] : [b])];
      const tail = [...(a[0] === p0[0] && a[1] === p0[1] ? [] : [a])];
      const simple = (pts: Pt[]) => {
        const all = [...points, ...pts];
        return !all.some((s, i) => all.some((u, j) => j > i && segmentsCross(s, all[(i + 1) % all.length]!, u, all[(j + 1) % all.length]!)));
      };
      extra = q && simple([...ends, q, ...tail]) ? [...ends, q, ...tail] : [];
    }
  }
  // Wall n starts at the last drawn corner: the added ones start there and at each extra corner.
  const starts = [pn, ...extra];
  const used = { ...base, walls: drawn };
  const added: PlanWall[] = [];
  for (const p of starts) added.push({ id: freshId({ ...used, walls: [...drawn, ...added] }, "w"), x: round(p[0]), y: round(p[1]), thickness, origin: "added" });
  return completeWindow(normalisePlan({ ...base, walls: [...drawn, ...added] }));
}

/** Free stretches of a wall: without openings, furniture or something built against it. */
export function freeStretches(plan: RoomPlan, w: WallLine, reach = 700): Array<[number, number]> {
  const taken: Array<[number, number]> = plan.openings.filter((o) => o.wall === w.id).map((o) => [o.at, o.at + o.width]);
  for (const b of [...plan.spots, ...plan.obstacles.filter((o) => o.kind !== "slope" && o.kind !== "beam")] as PlanSpot[]) {
    const c = boxCorners(b).map((p) => ({ t: (p[0] - w.a[0]) * w.dir[0] + (p[1] - w.a[1]) * w.dir[1], d: (p[0] - w.a[0]) * w.normal[0] + (p[1] - w.a[1]) * w.normal[1] }));
    if (Math.min(...c.map((q) => q.d)) < reach && Math.max(...c.map((q) => q.d)) > 0) taken.push([Math.min(...c.map((q) => q.t)), Math.max(...c.map((q) => q.t))]);
  }
  taken.sort((a, b) => a[0] - b[0]);
  const out: Array<[number, number]> = [];
  let from = 0;
  for (const [a, b] of taken) {
    if (a > from) out.push([from, Math.min(a, w.length)]);
    from = Math.max(from, b);
  }
  if (from < w.length) out.push([from, w.length]);
  return out.filter(([a, b]) => b - a > 1);
}

/**
 * Adds a window when the plan has none, for the light: on a wall Fabriq added rather than one drawn without a window,
 * beside the main furniture rather than behind or facing it, in the longest free stretch.
 */
export function completeWindow(plan: RoomPlan): RoomPlan {
  if (plan.openings.some((o) => o.kind === "window")) return plan;
  const back = backWall(plan);
  let best: { score: number; w: WallLine; a: number; b: number } | null = null;
  for (const w of outlineWalls(plan)) {
    if (w.id === back.id) continue;
    if (plan.obstacles.some((o) => o.kind === "slope" && o.wall === w.id)) continue;
    const added = plan.walls.find((x) => x.id === w.id)!.origin === "added";
    const side = 1 - Math.abs(w.dir[0] * back.dir[0] + w.dir[1] * back.dir[1]);
    for (const [a, b] of freeStretches(plan, w)) {
      if (b - a < 900) continue;
      // To the right as seen from the camera when both sides do, like the standard rooms.
      const right = w.dir[0] * back.normal[0] + w.dir[1] * back.normal[1] > 0.5 ? 0.1 : 0;
      const score = (added ? 2 : 0) + side * 3 + right + Math.min(1, (b - a) / 4000);
      if (!best || score > best.score) best = { score, w, a, b };
    }
  }
  if (!best) return plan;
  const free = best.b - best.a;
  const width = round(Math.min(1600, Math.max(700, free * 0.4)));
  const at = round((best.a + best.b) / 2 - width / 2);
  return { ...plan, openings: [...plan.openings, { id: freshId(plan, "o"), kind: "window", wall: best.w.id, at, width, sill: DEFAULT_SILL, height: DEFAULT_WINDOW_HEIGHT, hinge: "start", swing: "in", origin: "added" }] };
}

/** The wall seen at the back in 3D: the chosen one, else the one behind the first unit, else the longest. */
export function backWall(plan: Pick<RoomPlan, "walls" | "spots" | "back">): WallLine {
  const lines = outlineWalls(plan);
  const chosen = lines.find((l) => l.id === plan.back);
  if (chosen) return chosen;
  const spot = plan.spots.find((s) => s.meuble) ?? plan.spots[0];
  if (spot) {
    const { facing } = axes(spot.rotation);
    const behind = lines
      .filter((l) => l.normal[0] * facing[0] + l.normal[1] * facing[1] > 0.9)
      .map((l) => {
        const along = (spot.x - l.a[0]) * l.dir[0] + (spot.y - l.a[1]) * l.dir[1];
        const off = along < 0 ? -along : along > l.length ? along - l.length : 0;
        return { l, d: (spot.x - l.a[0]) * l.normal[0] + (spot.y - l.a[1]) * l.normal[1] + off };
      })
      .filter((q) => q.d > 0)
      .sort((a, b) => a.d - b.d)[0];
    if (behind) return behind.l;
  }
  return lines.reduce((m, l) => (l.length > m.length + 1 ? l : m));
}

/**
 * Gives the units to the spots that have none, each to the spot of the closest width (within `far` mm); the spots' own
 * units stay. Units the project no longer has leave their spot.
 */
export function matchSpots(plan: RoomPlan, units: ReadonlyArray<{ id: string; width: number }>, far = 600): RoomPlan {
  const known = new Set(units.map((u) => u.id));
  const spots = plan.spots.map((s) => (s.meuble && !known.has(s.meuble) ? { ...s, meuble: null } : s));
  const free = units.filter((u) => !spots.some((s) => s.meuble === u.id));
  const pairs = spots.flatMap((s, i) => (s.meuble ? [] : free.map((u) => ({ i, u: u.id, d: Math.abs(u.width - s.width) })))).sort((a, b) => a.d - b.d);
  const given = new Set<string>();
  for (const p of pairs) {
    // A single cross for a single unit is that unit, whatever its width.
    const only = plan.spots.length === 1 && units.length === 1;
    if (spots[p.i]!.meuble || given.has(p.u) || (p.d > far && !only)) continue;
    spots[p.i] = { ...spots[p.i]!, meuble: p.u };
    given.add(p.u);
  }
  return { ...plan, spots };
}
