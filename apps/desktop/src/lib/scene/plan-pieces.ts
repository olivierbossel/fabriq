import type { ObstacleKind, OpeningKind, RoomPlan } from "@timbr/project-file";
import {
  axes, backToWall, boxCorners, changePiece, clamp, DEFAULT_DOOR, DEFAULT_SILL, DEFAULT_WINDOW_HEIGHT, freeStretches, freshId, insidePolygon, moveCorner, moveWall, outlineWalls, turnFacing, wallLine, type Pt, type WallLine,
} from "./room-plan";

/**
 * The pieces of a plan as the plan window names, adds and moves them. Pure.
 */

export type PieceKind = "wall" | "inner" | OpeningKind | ObstacleKind | "spot";
export interface Piece { id: string; kind: PieceKind; n: number; origin: "drawn" | "added" | "edited" }

/** Every piece with its number among those of its kind (walls clockwise from the first). */
export function piecesOf(plan: RoomPlan): Piece[] {
  const seen = new Map<PieceKind, number>();
  const piece = (kind: PieceKind, x: { id: string; origin: Piece["origin"] }): Piece => {
    const n = (seen.get(kind) ?? 0) + 1;
    seen.set(kind, n);
    return { id: x.id, kind, n, origin: x.origin };
  };
  return [
    ...plan.walls.map((w) => piece("wall", w)), ...plan.inner.map((w) => piece("inner", w)), ...plan.openings.map((o) => piece(o.kind, o)),
    ...plan.obstacles.map((o) => piece(o.kind, o)), ...plan.spots.map((s) => piece("spot", s)),
  ];
}

const round = (v: number) => Math.round(v) || 0;
export const STEP = 10;
const MIN_OPENING = 100;
const step = (v: number) => Math.round(v / STEP) * STEP || 0;

/** How far along a wall a point is, and how far in front of it. */
const along = (w: WallLine, p: Pt) => (p[0] - w.a[0]) * w.dir[0] + (p[1] - w.a[1]) * w.dir[1];
const before = (w: WallLine, p: Pt) => (p[0] - w.a[0]) * w.normal[0] + (p[1] - w.a[1]) * w.normal[1];

/** The wall asked for, else the one nearest to the point, else the longest. */
function wallFor(lines: readonly WallLine[], on: string | null, at: Pt | null): WallLine {
  const far = (w: WallLine) => Math.hypot(before(w, at!), along(w, at!) - clamp(along(w, at!), 0, w.length));
  return lines.find((l) => l.id === on) ?? lines.reduce((m, l) => ((at ? far(l) < far(m) : l.length > m.length) ? l : m));
}

/**
 * Adds an opening in a wall (the chosen one, else the nearest to `at`, else the longest): around the point `at` when
 * there is one, else in the middle of the longest free stretch.
 */
export function addOpening(plan: RoomPlan, kind: OpeningKind, on: string | null, near: Pt | null = null): { plan: RoomPlan; id: string } {
  const w = (on && wallLine(plan, on)) || wallFor(outlineWalls(plan), on, near);
  const p = near && along(w, near);
  const out = ([a, b]: readonly [number, number]) => Math.max(a - p!, p! - b, 0);
  const stretches = freeStretches(plan, w, 1);
  const free = (p === null ? null : stretches.filter(([a, b]) => b - a >= MIN_OPENING + 2 * STEP).sort((a, b) => out(a) - out(b))[0])
    ?? stretches.sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0] ?? [0, w.length];
  const want = kind === "window" ? 1200 : kind === "door" ? DEFAULT_DOOR.width : 1000;
  const width = round(Math.max(MIN_OPENING, Math.min(want, free[1] - free[0] - 2 * STEP)));
  const id = freshId(plan, "o");
  const opening = {
    id, kind, wall: w.id, at: round(clamp(p === null ? (free[0] + free[1] - width) / 2 : clamp(p - width / 2, free[0] + STEP, free[1] - STEP - width), 0, w.length - width)), width,
    sill: kind === "window" ? DEFAULT_SILL : 0, height: kind === "window" ? DEFAULT_WINDOW_HEIGHT : DEFAULT_DOOR.height, hinge: "start" as const, swing: "in" as const, origin: "edited" as const,
  };
  return { plan: { ...plan, openings: [...plan.openings, opening] }, id };
}

const BOX_SIZE: Record<Exclude<ObstacleKind, "slope">, { width: number; depth: number; height: number | null }> = {
  pillar: { width: 300, depth: 300, height: null },
  beam: { width: 3000, depth: 200, height: 250 },
  radiator: { width: 1000, depth: 100, height: 600 },
  chimney: { width: 900, depth: 400, height: null },
};

/**
 * Adds something built in: in the middle of the room, or against the chosen wall (a slope is always at a wall). With a
 * point, it goes there: along the wall, or in the room for a pillar or a beam.
 */
export function addObstacle(plan: RoomPlan, kind: ObstacleKind, on: string | null, near: Pt | null = null): { plan: RoomPlan; id: string } {
  const lines = outlineWalls(plan);
  const w = lines.find((l) => l.id === on) ?? null;
  if (kind === "slope") {
    const id = freshId(plan, "s");
    const taken = new Set(plan.obstacles.flatMap((o) => (o.kind === "slope" ? [o.wall] : [])));
    const open = lines.filter((l) => !taken.has(l.id));
    const at = w ?? (near && open.length ? wallFor(open, null, near) : open[0] ?? lines[0]!);
    return { plan: { ...plan, obstacles: [...plan.obstacles, { kind, id, wall: at.id, low: 1200, depth: 1500, origin: "edited" }] }, id };
  }
  const id = freshId(plan, "b");
  const size = BOX_SIZE[kind];
  const middle = near ?? centre(plan);
  const wallWanted = w ?? (kind === "radiator" || kind === "chimney" ? wallFor(lines, null, near) : null);
  const width = kind === "beam" && wallWanted ? Math.round(wallWanted.length) : size.width;
  const on1 = wallWanted && (near ? clamp(along(wallWanted, near), width / 2, wallWanted.length - width / 2) : wallWanted.length / 2);
  const at: Pt = wallWanted && on1 !== null && kind !== "beam"
    ? [wallWanted.a[0] + wallWanted.dir[0] * on1 + (wallWanted.normal[0] * size.depth) / 2, wallWanted.a[1] + wallWanted.dir[1] * on1 + (wallWanted.normal[1] * size.depth) / 2]
    : middle;
  const obstacle = {
    kind, id, x: round(at[0]), y: round(at[1]), width, depth: size.depth, rotation: wallWanted ? turnFacing(wallWanted.normal) : 0,
    base: null, height: size.height, origin: "edited" as const,
  };
  return { plan: { ...plan, obstacles: [...plan.obstacles, obstacle] }, id };
}

/** Adds a wall inside the room: across it from the chosen wall (else the nearest to `near`, else the longest), halfway in. */
export function addInner(plan: RoomPlan, on: string | null, near: Pt | null = null): { plan: RoomPlan; id: string } {
  const lines = outlineWalls(plan);
  const w = wallFor(lines, on, near);
  const id = freshId(plan, "i");
  const start = near ? clamp(step(along(w, near)), 0, w.length) : w.length / 2;
  const from: Pt = [w.a[0] + w.dir[0] * start, w.a[1] + w.dir[1] * start];
  const wall = { id, x1: round(from[0]), y1: round(from[1]), x2: round(from[0] + w.normal[0] * 1500), y2: round(from[1] + w.normal[1] * 1500), thickness: 100, height: null, origin: "edited" as const };
  return { plan: { ...plan, inner: [...plan.inner, wall] }, id };
}

/**
 * A second piece like this one, beside it: an opening further along its wall, a box or an inner wall next to it in the
 * room. Null: no room for it, or a piece there is only one of (a wall of the room, a slope, a unit's own place).
 */
export function duplicatePiece(plan: RoomPlan, id: string): { plan: RoomPlan; id: string } | null {
  const o = plan.openings.find((x) => x.id === id);
  if (o) {
    const w = wallLine(plan, o.wall);
    const far = ([a, b]: readonly [number, number]) => Math.max(a - o.at, o.at - b);
    const free = w && freeStretches(plan, w, 1).filter(([a, b]) => b - a >= o.width + 2 * STEP).sort((a, b) => far(a) - far(b))[0];
    if (!free) return null;
    const copy = { ...o, id: freshId(plan, "o"), at: round(free[0] >= o.at ? Math.min(free[0] + 10 * STEP, free[1] - STEP - o.width) : Math.max(free[1] - 10 * STEP - o.width, free[0] + STEP)), origin: "edited" as const };
    return { plan: { ...plan, openings: [...plan.openings, copy] }, id: copy.id };
  }
  const inner = plan.inner.find((x) => x.id === id);
  if (inner) {
    const n = wallLine(plan, id)!.normal;
    const at = [10, -10].map((k) => k * inner.thickness).map((by) => ({ ...inner, id: freshId(plan, "i"), x1: round(inner.x1 + n[0] * by), y1: round(inner.y1 + n[1] * by), x2: round(inner.x2 + n[0] * by), y2: round(inner.y2 + n[1] * by), origin: "edited" as const }))
      .find((c) => inRoom(plan, [(c.x1 + c.x2) / 2, (c.y1 + c.y2) / 2]));
    return at ? { plan: { ...plan, inner: [...plan.inner, at] }, id: at.id } : null;
  }
  const obstacle = plan.obstacles.find((x) => x.id === id);
  const spot = plan.spots.find((x) => x.id === id);
  const box = obstacle && obstacle.kind !== "slope" ? obstacle : spot && !spot.meuble ? spot : null;
  if (!box) return null;
  const { across, facing } = axes(box.rotation);
  const beside = [[across, box.width], [across, -box.width], [facing, box.depth], [facing, -box.depth]] as const;
  for (const [way, size] of beside) {
    const by = size + Math.sign(size) * 10 * STEP;
    const moved = { x: round(box.x + way[0] * by), y: round(box.y + way[1] * by), origin: "edited" as const };
    if (!boxCorners({ ...box, ...moved }).every((p) => inRoom(plan, [p[0] + (box.x + way[0] * by - p[0]) * 0.02, p[1] + (box.y + way[1] * by - p[1]) * 0.02]))) continue;
    if (obstacle && obstacle.kind !== "slope") {
      const copy = { ...obstacle, ...moved, id: freshId(plan, "b") };
      return { plan: { ...plan, obstacles: [...plan.obstacles, copy] }, id: copy.id };
    }
    const copy = { ...spot!, ...moved, id: freshId(plan, "f") };
    return { plan: { ...plan, spots: [...plan.spots, copy] }, id: copy.id };
  }
  return null;
}
const inRoom = (plan: RoomPlan, p: Pt) => insidePolygon(p, plan.walls.map((w): Pt => [w.x, w.y]));

/** The middle of the room, inside it for an L (the middle of its longest wall, a little in). */
export function centre(plan: RoomPlan): Pt {
  const xs = plan.walls.map((w) => w.x);
  const ys = plan.walls.map((w) => w.y);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

/**
 * A piece dragged by `by` mm on the page from where it was in `from`: walls move across themselves, openings along their
 * wall (or to another wall under the pointer), boxes freely, with their back sticking to a wall behind them.
 */
export function dragPiece(from: RoomPlan, piece: Piece, by: Pt, at: Pt | null = null): RoomPlan {
  const moved = by[0] !== 0 || by[1] !== 0;
  if (!moved) return from;
  switch (piece.kind) {
    case "wall":
    case "inner": {
      const w = wallLine(from, piece.id);
      if (!w) return from;
      const d = step(by[0] * w.normal[0] + by[1] * w.normal[1]);
      return d ? moveWall(from, piece.id, d) : from;
    }
    case "window":
    case "door":
    case "opening": {
      const o = from.openings.find((x) => x.id === piece.id);
      const w = o && wallLine(from, o.wall);
      if (!o || !w) return from;
      const other = at ? nearestWall(from, at, o.width) : null;
      if (other && other.w.id !== o.wall) return changePiece(from, o.id, { wall: other.w.id, at: step(clamp(other.along - o.width / 2, 0, other.w.length - o.width)) });
      return changePiece(from, o.id, { at: round(clamp(step(o.at + by[0] * w.dir[0] + by[1] * w.dir[1]), 0, w.length - o.width)) });
    }
    case "slope": {
      const other = at ? nearestWall(from, at, 1) : null;
      const s = from.obstacles.find((o) => o.id === piece.id);
      return other && !other.w.inner && s?.kind === "slope" && s.wall !== other.w.id ? changePiece(from, piece.id, { wall: other.w.id }) : from;
    }
    default: {
      const b = [...from.spots, ...from.obstacles].find((x) => x.id === piece.id);
      if (!b || !("x" in b)) return from;
      const next = { ...b, x: step(b.x + by[0]), y: step(b.y + by[1]) };
      const at = piece.kind === "beam" || piece.kind === "pillar" ? next : backToWall(from, next);
      return changePiece(from, b.id, { x: at.x, y: at.y });
    }
  }
}

/** The wall under a point (within half its length of `reach`), long enough for `width`. */
function nearestWall(plan: RoomPlan, p: Pt, width: number, reach = 300): { w: WallLine; along: number } | null {
  let best: { w: WallLine; along: number; d: number } | null = null;
  for (const l of plan.walls.concat().map((w) => wallLine(plan, w.id)!).concat(plan.inner.map((w) => wallLine(plan, w.id)!))) {
    if (l.length < width) continue;
    const along = (p[0] - l.a[0]) * l.dir[0] + (p[1] - l.a[1]) * l.dir[1];
    const d = Math.abs((p[0] - l.a[0]) * l.normal[0] + (p[1] - l.a[1]) * l.normal[1]);
    if (along < 0 || along > l.length || d > reach || (best && best.d <= d)) continue;
    best = { w: l, along, d };
  }
  return best;
}

/** A corner dragged to a point: it lines up with the other corners near it (`near` mm), else on the 10 mm grid. */
export function dragCorner(from: RoomPlan, id: string, to: Pt, near = 60): RoomPlan {
  const others = from.walls.filter((w) => w.id !== id);
  const line = (v: number, all: number[]) => all.reduce((m, o) => (Math.abs(o - v) < Math.abs(m - v) ? o : m), Infinity);
  const x = line(to[0], others.map((w) => w.x));
  const y = line(to[1], others.map((w) => w.y));
  return moveCorner(from, id, Math.abs(x - to[0]) < near ? x : step(to[0]), Math.abs(y - to[1]) < near ? y : step(to[1]));
}

/** Turns a box of the plan by a quarter, or an opening's hinges to the other side. */
export function turnPiece(plan: RoomPlan, id: string): RoomPlan {
  const b = [...plan.spots, ...plan.obstacles].find((x) => x.id === id);
  if (b && "rotation" in b) {
    const r = b.rotation + 90;
    return changePiece(plan, id, { rotation: r > 180 ? r - 360 : r });
  }
  const o = plan.openings.find((x) => x.id === id);
  return o?.kind === "door" ? changePiece(plan, id, { hinge: o.hinge === "start" ? "end" : "start" }) : plan;
}

/** The area a door's leaf sweeps, as points on the page: from its hinge along the wall, then open at a right angle. */
export function doorSwing(plan: RoomPlan, id: string): { hinge: Pt; shut: Pt; open: Pt; width: number } | null {
  const o = plan.openings.find((x) => x.id === id);
  const w = o && wallLine(plan, o.wall);
  if (!o || !w || o.kind !== "door") return null;
  const p = (t: number): Pt => [w.a[0] + w.dir[0] * t, w.a[1] + w.dir[1] * t];
  const hinge = p(o.hinge === "start" ? o.at : o.at + o.width);
  const shut = p(o.hinge === "start" ? o.at + o.width : o.at);
  const side = o.swing === "in" ? 1 : -1;
  return { hinge, shut, open: [hinge[0] + w.normal[0] * side * o.width, hinge[1] + w.normal[1] * side * o.width], width: o.width };
}

