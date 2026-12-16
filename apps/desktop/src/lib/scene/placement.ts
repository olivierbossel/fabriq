import type { MeublePlacement } from "@timbr/project-file";
import { obbOverlap, type OBB } from "../editor/open-fronts";
import type { Vec3 } from "../preview3d";
import type { Box3 } from "./room";
import { insidePolygon, segmentsCross, type Pt } from "./room-plan";

/**
 * Where the meubles of a project stand in the room (DESIGN.md: Render, Units). Pure. Room coordinates in mm, as in
 * room.ts: X across the room (0 in the middle), Y up from the floor, Z from the back wall's face towards the camera.
 *
 * A meuble's footprint is the box of its build, turned by its rotation about its centre. Its placement says where that
 * turned footprint is: `x` its centre across the room (null: automatic, the next free stretch of the back wall), `y`
 * the distance from the back wall to its nearest side (null: against the back wall, over the skirting). Two meubles
 * never overlap, and none goes through a wall: moves and turns that would are refused or slide.
 */

/** Space left between a meuble's back and the back wall (over the skirting), as for the single furniture before. */
export const WALL_GAP = 15;
/** How close (mm) an edge must come to a wall or another meuble's edge to snap to it. */
export const SNAP = 60;
/** Gap between meubles placed automatically side by side along the back wall. */
export const AUTO_GAP = 50;
/** Room left between the side walls and a meuble at the very end when the room grows to fit. */
const MIN_SIDE = 300;

export interface MeubleBox {
  id: string;
  /** The meuble's scene bounds as built (any origin). */
  bounds: Box3;
}

export interface PlacedMeuble {
  id: string;
  /** Footprint centre across the room. */
  x: number;
  /** Nearest side of the turned footprint from the back wall. */
  y: number;
  /** Degrees, counter-clockwise seen from above. */
  rotation: number;
  /** Whether `x` was chosen automatically (the placement's x is null). */
  auto: boolean;
  /** Whether `y` is "against the back wall" (the placement's y is null). */
  atWall: boolean;
  /** Width, height and depth of the meuble before it is turned. */
  size: Vec3;
  /** Where the meuble's group stands in the room (it turns about Y by `rotation` there). */
  position: Vec3;
  /** The point of the build's own coordinates that lands on `position`: its footprint centre, on its floor. */
  pivot: Vec3;
  /** The turned footprint, full height, for collisions. */
  obb: OBB;
  /** Its axis-aligned bounds in the room. */
  box: Box3;
}

export type Blocked = { by: "wall" } | { by: "built" } | { by: "meuble"; id: string };

const rad = (deg: number) => (deg * Math.PI) / 180;

/** A turn in (−180, 180]. */
export function normalAngle(deg: number): number {
  const a = ((deg % 360) + 360) % 360;
  const b = a > 180 ? a - 360 : a;
  return Math.round(b * 1000) / 1000 || 0;
}

/** Half extents across (X) and along the depth (Z) of a w × d footprint turned by `rotation` degrees. */
export function turnedHalf(w: number, d: number, rotation: number): [number, number] {
  const c = Math.abs(Math.cos(rad(rotation)));
  const s = Math.abs(Math.sin(rad(rotation)));
  // Rounded to a tenth of a millimetre: a quarter turn must give exact sizes.
  const r = (v: number) => Math.round(v * 10) / 10;
  return [r(c * w / 2 + s * d / 2), r(s * w / 2 + c * d / 2)];
}

/** A meuble placed at a concrete position. */
export function placeAt(m: MeubleBox, at: { x: number; y: number | null; rotation: number }, auto = false): PlacedMeuble {
  const { min, max } = m.bounds;
  const size: Vec3 = [Math.max(0, max[0] - min[0]), Math.max(0, max[1] - min[1]), Math.max(0, max[2] - min[2])];
  const rotation = normalAngle(at.rotation);
  const [hx, hz] = turnedHalf(size[0], size[2], rotation);
  const y = at.y ?? WALL_GAP;
  const cz = y + hz;
  const a = rad(rotation);
  // three.js turn about +Y: local X goes to (cos, 0, −sin), local Z to (sin, 0, cos).
  const obb: OBB = {
    c: [at.x, size[1] / 2, cz],
    u: [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)]],
    e: [size[0] / 2, size[1] / 2, size[2] / 2],
  };
  return {
    id: m.id, x: at.x, y, rotation, auto, atWall: at.y === null, size,
    position: [at.x, 0, cz],
    pivot: [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2],
    obb,
    box: { min: [at.x - hx, 0, cz - hz], max: [at.x + hx, size[1], cz + hz] },
  };
}

/** A box in room coordinates seen in a placed meuble's own frame (its build's coordinates). */
export function toLocal(o: OBB, m: PlacedMeuble): OBB {
  const a = (m.rotation * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  // The meuble's turn undone (a turn about Y by −rotation).
  const inv = (v: Vec3): Vec3 => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c];
  const l = inv([o.c[0] - m.position[0], o.c[1] - m.position[1], o.c[2] - m.position[2]]);
  return { c: [l[0] + m.pivot[0], l[1] + m.pivot[1], l[2] + m.pivot[2]], u: [inv(o.u[0]), inv(o.u[1]), inv(o.u[2])], e: o.e };
}

/** The room's inner limits a meuble must stay in: the walls (with the skirting gap) and the open side's depth. */
export interface RoomLimits {
  width: number;
  depth: number;
  height: number;
  /** A room made from a plan: its shape ([X, Z], inside faces) and what is built in, instead of the rectangle. */
  outline?: readonly Pt[];
  solids?: readonly OBB[];
}

/** The corners of a turned box on the floor, `by` mm smaller on every side. */
export function footprint(o: OBB, by = 0): Pt[] {
  const ex = Math.max(0, o.e[0] - by);
  const ez = Math.max(0, o.e[2] - by);
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => [o.c[0] + o.u[0][0] * i * ex + o.u[2][0] * j * ez, o.c[2] + o.u[0][2] * i * ex + o.u[2][2] * j * ez]);
}

/** Whether a footprint stays inside a shape (2 mm of touch allowed). */
export function insideShape(o: OBB, shape: readonly Pt[]): boolean {
  const f = footprint(o, 2);
  return f.every((p) => insidePolygon(p, shape)) && !f.some((p, i) => shape.some((q, j) => segmentsCross(p, f[(i + 1) % 4]!, q, shape[(j + 1) % shape.length]!)));
}

/** The walls as boxes: left, right, back and the front limit (the room's depth). */
export function wallBoxes(r: RoomLimits): OBB[] {
  const half = r.width / 2;
  const big = 10000;
  const box = (min: Vec3, max: Vec3): OBB => ({
    c: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
    u: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    e: [(max[0] - min[0]) / 2, (max[1] - min[1]) / 2, (max[2] - min[2]) / 2],
  });
  return [
    box([-half - big, -big, -big], [-half, big, r.depth + big]),
    box([half, -big, -big], [half + big, big, r.depth + big]),
    box([-half - big, -big, -big], [half + big, big, WALL_GAP - 1]),
    box([-half - big, -big, r.depth], [half + big, big, r.depth + big]),
  ];
}

/**
 * What a meuble at this place would go through: a wall first, then what is built in, else the first meuble it overlaps.
 * In a room made from a plan, what it goes through already at `from` does not hold it there.
 */
export function blockedBy(m: PlacedMeuble, others: readonly PlacedMeuble[], room: RoomLimits, from: PlacedMeuble | null = null): Blocked | null {
  if (room.outline) {
    if (!insideShape(m.obb, room.outline) && !(from && !insideShape(from.obb, room.outline))) return { by: "wall" };
    if (room.solids?.some((s) => obbOverlap(m.obb, s) && !(from && obbOverlap(from.obb, s)))) return { by: "built" };
    others = from ? others.filter((o) => !obbOverlap(from.obb, o.obb)) : others;
  } else if (wallBoxes(room).some((w) => obbOverlap(m.obb, w))) return { by: "wall" };
  const hit = others.find((o) => o.id !== m.id && obbOverlap(m.obb, o.obb));
  return hit ? { by: "meuble", id: hit.id } : null;
}

/**
 * Places every meuble: those with an `x` where they say (kept inside a room of fixed width), then the automatic ones
 * along the back wall, the first in the middle, the next ones beside what is already there (right first, then left).
 */
export function layoutMeubles(items: ReadonlyArray<MeubleBox & { placement: MeublePlacement }>, roomWidth: number | null = null): PlacedMeuble[] {
  const placed: PlacedMeuble[] = [];
  const out = new Map<string, PlacedMeuble>();
  for (const m of items) {
    if (m.placement.x === null) continue;
    let x = m.placement.x;
    if (roomWidth !== null) {
      const probe = placeAt(m, { x: 0, y: m.placement.y, rotation: m.placement.rotation });
      const half = Math.max(0, roomWidth / 2 - (probe.box.max[0] - probe.box.min[0]) / 2 - 20);
      x = Math.min(half, Math.max(-half, x));
    }
    const p = placeAt(m, { x, y: m.placement.y, rotation: m.placement.rotation });
    placed.push(p);
    out.set(m.id, p);
  }
  for (const m of items) {
    if (m.placement.x !== null) continue;
    const probe = placeAt(m, { x: 0, y: m.placement.y, rotation: m.placement.rotation }, true);
    const hx = (probe.box.max[0] - probe.box.min[0]) / 2;
    const candidates = [0, ...placed.flatMap((o) => [o.box.max[0] + AUTO_GAP + hx, o.box.min[0] - AUTO_GAP - hx])]
      .sort((a, b) => Math.abs(a) - Math.abs(b) || b - a);
    const free = candidates.map((x) => placeAt(m, { x, y: m.placement.y, rotation: m.placement.rotation }, true))
      .find((c) => !placed.some((o) => obbOverlap(c.obb, o.obb)));
    // Nothing free next to the others (they surround the middle): past the rightmost one.
    const p = free ?? placeAt(m, { x: Math.max(0, ...placed.map((o) => o.box.max[0])) + AUTO_GAP + hx, y: m.placement.y, rotation: m.placement.rotation }, true);
    placed.push(p);
    out.set(m.id, p);
  }
  return items.map((m) => out.get(m.id)!);
}

/** The bounds of every placed meuble together (an empty room's middle when there is none). */
export function unionBox(placed: readonly PlacedMeuble[]): Box3 {
  if (placed.length === 0) return { min: [-500, 0, WALL_GAP], max: [500, 0, WALL_GAP] };
  const min: Vec3 = [Infinity, 0, Infinity];
  const max: Vec3 = [-Infinity, 0, -Infinity];
  for (const p of placed) {
    for (const i of [0, 1, 2] as const) {
      min[i] = Math.min(min[i], p.box.min[i]);
      max[i] = Math.max(max[i], p.box.max[i]);
    }
  }
  return { min, max };
}

/** The automatic room width for these meubles: the preset's, grown to hold them with the side margin. */
export function roomWidthFor(placed: readonly PlacedMeuble[], presetWidth: number, side: number): number {
  if (placed.length === 0) return presetWidth;
  const u = unionBox(placed);
  const span = u.max[0] - u.min[0];
  const reach = Math.max(Math.abs(u.min[0]), Math.abs(u.max[0]));
  return Math.max(presetWidth, Math.ceil((span + 2 * side) / 100) * 100, Math.ceil((2 * reach + 2 * MIN_SIDE) / 100) * 100);
}

/** Snaps a value to the nearest target within `SNAP`. */
function snap(v: number, targets: readonly number[]): number {
  let best = v;
  let gap = SNAP;
  for (const t of targets) {
    const d = Math.abs(t - v);
    if (d < gap) {
      gap = d;
      best = t;
    }
  }
  return best;
}

export interface Move {
  x: number;
  /** null: against the back wall. */
  y: number | null;
  rotation: number;
  /** What stopped the move (it slid or stayed). */
  blocked: Blocked | null;
}

/**
 * Moves a meuble towards (`x`, `y`): its edges snap to the side walls and to the other meubles' edges, its back to the
 * back wall (then it is "against the wall"); when that place overlaps a wall or a meuble, it slides along x or y alone,
 * or stays where it was. Returns the place taken and what was in the way.
 */
export function moveTowards(from: PlacedMeuble, bounds: Box3, want: { x: number; y: number }, others: readonly PlacedMeuble[], room: RoomLimits): Move {
  const m: MeubleBox = { id: from.id, bounds };
  if (room.outline) return moveInPlan(from, m, want, others, room, room.outline);
  const hx = (from.box.max[0] - from.box.min[0]) / 2;
  const hz = (from.box.max[2] - from.box.min[2]) / 2;
  const half = room.width / 2;
  // A pointer near the horizon is kilometres away: past the walls is enough.
  want = { x: Math.min(half + 2000, Math.max(-half - 2000, want.x)), y: Math.min(room.depth + 2000, want.y) };
  const xTargets = [-half + hx, half - hx, ...others.flatMap((o) => [o.box.max[0] + hx, o.box.min[0] - hx, o.box.min[0] + hx, o.box.max[0] - hx, o.x])];
  const zTargets = [WALL_GAP, ...others.flatMap((o) => [o.box.max[2], o.box.min[2] - 2 * hz, o.box.min[2]])];
  const x = Math.round(snap(want.x, xTargets));
  const yRaw = Math.max(WALL_GAP, snap(want.y, zTargets));
  const y = yRaw <= WALL_GAP + 0.5 ? null : Math.round(yRaw);
  const tries: Array<{ x: number; y: number | null }> = [{ x, y }, { x, y: from.atWall ? null : from.y }, { x: from.x, y }];
  let first: Blocked | null = null;
  for (const t of tries) {
    const p = placeAt(m, { ...t, rotation: from.rotation });
    const b = blockedBy(p, others, room);
    if (!b) return { x: t.x, y: t.y, rotation: from.rotation, blocked: first };
    first ??= b;
  }
  return { x: from.x, y: from.atWall ? null : from.y, rotation: from.rotation, blocked: first };
}

/** `moveTowards` in a room made from a plan: the edges snap to any wall they run along, at any angle. */
function moveInPlan(from: PlacedMeuble, m: MeubleBox, want: { x: number; y: number }, others: readonly PlacedMeuble[], room: RoomLimits, shape: readonly Pt[]): Move {
  const round = (v: number) => Math.round(v * 10) / 10 || 0;
  const hx = (from.box.max[0] - from.box.min[0]) / 2;
  const hz = (from.box.max[2] - from.box.min[2]) / 2;
  let x = snap(want.x, others.flatMap((o) => [o.box.max[0] + hx, o.box.min[0] - hx, o.box.min[0] + hx, o.box.max[0] - hx, o.x]));
  let y = snap(want.y, others.flatMap((o) => [o.box.max[2], o.box.min[2] - 2 * hz, o.box.min[2]]));
  const facing: Pt = [from.obb.u[2][0], from.obb.u[2][2]];
  const set = new Set<string>();
  shape.forEach((a, i) => {
    const b = shape[(i + 1) % shape.length]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1) return;
    const dir: Pt = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const n: Pt = [-dir[1], dir[0]];
    const front = n[0] * facing[0] + n[1] * facing[1];
    // Only a side that runs along the wall, and one wall per direction.
    if (Math.min(Math.abs(front), 1 - Math.abs(front)) > 0.001) return;
    const key = Math.abs(n[0]) > 0.7 ? "x" : "y";
    if (set.has(key)) return;
    const corners = footprint(placeAt(m, { x, y, rotation: from.rotation }).obb);
    const along = corners.map((c) => (c[0] - a[0]) * dir[0] + (c[1] - a[1]) * dir[1]);
    if (Math.max(...along) < 0 || Math.min(...along) > len) return;
    const gap = Math.min(...corners.map((c) => (c[0] - a[0]) * n[0] + (c[1] - a[1]) * n[1])) - (front > 0.5 ? WALL_GAP : 0);
    if (Math.abs(gap) >= SNAP) return;
    x -= n[0] * gap;
    y -= n[1] * gap;
    set.add(key);
  });
  x = round(x);
  y = round(y);
  let first: Blocked | null = null;
  for (const t of [{ x, y }, { x, y: from.y }, { x: from.x, y }]) {
    const b = blockedBy(placeAt(m, { ...t, rotation: from.rotation }), others, room, from);
    if (!b) return { x: t.x, y: atBack(t.y), rotation: from.rotation, blocked: first };
    first ??= b;
  }
  return { x: from.x, y: atBack(from.y), rotation: from.rotation, blocked: first };
}

/** A distance from the back wall as a placement keeps it (null: against the wall). */
const atBack = (y: number): number | null => (Math.abs(y - WALL_GAP) < 0.6 ? null : y);

/** Puts a meuble exactly at a typed place, or says what is in the way (nothing moves then). */
export function placeExactly(from: PlacedMeuble, bounds: Box3, at: { x: number; y: number | null; rotation: number }, others: readonly PlacedMeuble[], room: RoomLimits): Move {
  const p = placeAt({ id: from.id, bounds }, at);
  const blocked = blockedBy(p, others, room, from);
  return blocked
    ? { x: from.x, y: from.atWall ? null : from.y, rotation: from.rotation, blocked }
    : { x: at.x, y: at.y, rotation: p.rotation, blocked: null };
}

/** Turns a meuble by `by` degrees about its centre (a meuble against the wall stays against it), unless it would hit something. */
export function turn(from: PlacedMeuble, bounds: Box3, by: number, others: readonly PlacedMeuble[], room: RoomLimits): Move {
  const rotation = from.rotation + by;
  if (from.atWall && !room.outline) return placeExactly(from, bounds, { x: from.x, y: null, rotation }, others, room);
  // Away from the wall it turns about its centre: its nearest side moves by the change of its half depth.
  const [hxOld, hzOld] = turnedHalf(from.size[0], from.size[2], from.rotation);
  const [hxNew, hzNew] = turnedHalf(from.size[0], from.size[2], rotation);
  const y = Math.round(from.y + hzOld - hzNew);
  if (room.outline) {
    // About its centre; when a wall is too near, with the side that was along it left where it is.
    const xs = [from.x, from.x - hxOld + hxNew, from.x + hxOld - hxNew];
    const ys = [y, from.y, Math.round(from.y + 2 * hzOld - 2 * hzNew)];
    const at = ys.flatMap((v) => xs.map((x) => ({ x, y: atBack(v), rotation })));
    const tries = at.map((p) => placeExactly(from, bounds, p, others, room));
    return tries.find((t) => !t.blocked) ?? tries[0]!;
  }
  return placeExactly(from, bounds, { x: from.x, y: y <= WALL_GAP ? null : y, rotation }, others, room);
}
