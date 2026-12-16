import type { ObstacleKind, OpeningKind, RoomPlan } from "@timbr/project-file";
import {
  backToWall, changePiece, clamp, DEFAULT_DOOR, DEFAULT_SILL, DEFAULT_WINDOW_HEIGHT, freeStretches, freshId, moveCorner, moveWall, outlineWalls, turnFacing, wallLine, type Pt, type WallLine,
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
const step = (v: number) => Math.round(v / STEP) * STEP || 0;

/** Adds an opening in a wall (the chosen one, else the longest), in the middle of its longest free stretch. */
export function addOpening(plan: RoomPlan, kind: OpeningKind, on: string | null): { plan: RoomPlan; id: string } {
  const chosen = on ? wallLine(plan, on) : null;
  const longest = outlineWalls(plan).reduce((m, l) => (l.length > m.length ? l : m));
  const w = chosen ?? longest;
  const free = freeStretches(plan, w, 1).sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0] ?? [0, w.length];
  const want = kind === "window" ? 1200 : kind === "door" ? DEFAULT_DOOR.width : 1000;
  const width = round(Math.max(100, Math.min(want, free[1] - free[0] - 2 * STEP)));
  const id = freshId(plan, "o");
  const opening = {
    id, kind, wall: w.id, at: round(clamp((free[0] + free[1] - width) / 2, 0, w.length - width)), width,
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

/** Adds something built in: in the middle of the room, or against the chosen wall (a slope is always at a wall). */
export function addObstacle(plan: RoomPlan, kind: ObstacleKind, on: string | null): { plan: RoomPlan; id: string } {
  const lines = outlineWalls(plan);
  const w = lines.find((l) => l.id === on) ?? null;
  if (kind === "slope") {
    const id = freshId(plan, "s");
    const taken = new Set(plan.obstacles.flatMap((o) => (o.kind === "slope" ? [o.wall] : [])));
    const at = w ?? lines.find((l) => !taken.has(l.id)) ?? lines[0]!;
    return { plan: { ...plan, obstacles: [...plan.obstacles, { kind, id, wall: at.id, low: 1200, depth: 1500, origin: "edited" }] }, id };
  }
  const id = freshId(plan, "b");
  const size = BOX_SIZE[kind];
  const middle = centre(plan);
  const wallWanted = w ?? (kind === "radiator" || kind === "chimney" ? lines.reduce((m, l) => (l.length > m.length ? l : m)) : null);
  const width = kind === "beam" && wallWanted ? Math.round(wallWanted.length) : size.width;
  const at: Pt = wallWanted && kind !== "beam"
    ? [(wallWanted.a[0] + wallWanted.b[0]) / 2 + (wallWanted.normal[0] * size.depth) / 2, (wallWanted.a[1] + wallWanted.b[1]) / 2 + (wallWanted.normal[1] * size.depth) / 2]
    : middle;
  const obstacle = {
    kind, id, x: round(at[0]), y: round(at[1]), width, depth: size.depth, rotation: wallWanted ? turnFacing(wallWanted.normal) : 0,
    base: null, height: size.height, origin: "edited" as const,
  };
  return { plan: { ...plan, obstacles: [...plan.obstacles, obstacle] }, id };
}

/** Adds a wall inside the room: across it from the middle of the chosen wall (else the longest), halfway in. */
export function addInner(plan: RoomPlan, on: string | null): { plan: RoomPlan; id: string } {
  const lines = outlineWalls(plan);
  const w = lines.find((l) => l.id === on) ?? lines.reduce((m, l) => (l.length > m.length ? l : m));
  const id = freshId(plan, "i");
  const from: Pt = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2];
  const wall = { id, x1: round(from[0]), y1: round(from[1]), x2: round(from[0] + w.normal[0] * 1500), y2: round(from[1] + w.normal[1] * 1500), thickness: 100, height: null, origin: "edited" as const };
  return { plan: { ...plan, inner: [...plan.inner, wall] }, id };
}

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

