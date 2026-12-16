import type { MeublePlacement, Room, RoomPlan } from "@timbr/project-file";
import type { OBB } from "../editor/open-fronts";
import type { Vec3 } from "../preview3d";
import { blockedBy, normalAngle, placeAt, unionBox, AUTO_GAP, WALL_GAP, type MeubleBox, type PlacedMeuble, type RoomLimits } from "./placement";
import { allWalls, backWall, boxCorners, DEFAULT_HEIGHT, normalisePlan, outlineWalls, turnFacing, wallLine, type Pt, type WallLine } from "./room-plan";
import { SKIRTING, type RoomLayout, type RoomObstacle, type RoomWall } from "./room";

/**
 * The 3D room of a plan. Pure. The plan is turned so that its back wall (the first unit's) is the room's back wall:
 * room coordinates keep their meaning (X across, 0 in the middle of the room's width; Z from the back wall's face
 * towards the camera), whatever way the sketch was drawn.
 */

export interface PlanFrame {
  /** Counter-clockwise turn (degrees) from the plan to the room. */
  turn: number;
  toRoom(p: Pt): Pt;
  toPlan(p: Pt): Pt;
}

export function planFrame(source: RoomPlan): PlanFrame {
  const plan = normalisePlan(source);
  const back = backWall(plan);
  const { dir: d, normal: n, a } = back;
  const along = (p: Pt) => (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1];
  const xs = plan.walls.map((w) => along([w.x, w.y]));
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  const tidy = (v: number) => Math.round(v * 10) / 10 || 0;
  return {
    turn: -turnFacing(n),
    toRoom: (p) => [tidy(along(p) - mid), tidy((p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1])],
    toPlan: (p) => [tidy(a[0] + d[0] * (p[0] + mid) + n[0] * p[1]), tidy(a[1] + d[1] * (p[0] + mid) + n[1] * p[1])],
  };
}

const turned = (c: Vec3, size: Vec3, deg: number): OBB => {
  const a = (deg * Math.PI) / 180;
  return { c, u: [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)]], e: [size[0] / 2, size[1] / 2, size[2] / 2] };
};

/** Thickness of the slab a sloped ceiling is made of. */
const SLAB = 80;

/** The walls, floor shape and built-in things of a plan in room coordinates, at a ceiling height. */
export function planShell(source: RoomPlan, height: number): Pick<RoomLayout, "walls" | "outline" | "obstacles"> & { frame: PlanFrame } {
  const plan = normalisePlan(source);
  const frame = planFrame(plan);
  const toRoom = (l: WallLine): Pick<RoomWall, "a" | "b" | "dir" | "normal" | "length"> => {
    const a = frame.toRoom(l.a);
    const b = frame.toRoom(l.b);
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dir: Pt = length ? [(b[0] - a[0]) / length, (b[1] - a[1]) / length] : [1, 0];
    return { a, b, length, dir, normal: [-dir[1], dir[0]] };
  };
  const inner = new Map(plan.inner.map((w) => [w.id, w]));
  const walls = allWalls(plan).map((l): RoomWall => {
    const h = Math.min(height, (l.inner ? inner.get(l.id)!.height : null) ?? height);
    const at = toRoom(l);
    return {
      id: l.id, ...at, thickness: l.thickness, height: h, inner: l.inner,
      openings: plan.openings.filter((o) => o.wall === l.id).map((o) => ({
        id: o.id, kind: o.kind, leaf: o.kind === "door", hinge: o.hinge, swing: o.swing,
        from: Math.max(0, o.at), to: Math.min(at.length, o.at + o.width), y0: o.kind === "door" ? 0 : o.sill, y1: Math.min(h - 20, (o.kind === "door" ? 0 : o.sill) + o.height),
      })).filter((o) => o.to - o.from > 20 && o.y1 - o.y0 > 20).sort((p, q) => p.from - q.from),
    };
  });
  const obstacles = plan.obstacles.flatMap((o): RoomObstacle[] => {
    if (o.kind === "slope") {
      const w = wallLine(plan, o.wall);
      const rw = walls.find((x) => x.id === o.wall);
      if (!w || !rw || o.low >= height - 10) return [];
      // The slab's underside runs from the wall at `low` to the ceiling, `depth` into the room.
      const rise = height - o.low;
      const run = Math.hypot(rise, o.depth);
      const up = rise / run;
      const into = o.depth / run;
      const n = rw.normal;
      // Along the slope (towards the ceiling), and out of its back (up and towards the wall).
      const along: Vec3 = [n[0] * into, up, n[1] * into];
      const behind: Vec3 = [-n[0] * up, into, -n[1] * up];
      const mid: Vec3 = [(rw.a[0] + rw.b[0]) / 2 + (n[0] * o.depth) / 2, o.low + rise / 2, (rw.a[1] + rw.b[1]) / 2 + (n[1] * o.depth) / 2];
      const c: Vec3 = [mid[0] + (behind[0] * SLAB) / 2, mid[1] + (behind[1] * SLAB) / 2, mid[2] + (behind[2] * SLAB) / 2];
      return [{ id: o.id, kind: "slope", size: [rw.length, run, SLAB], wall: o.wall, obb: { c, u: [[-rw.dir[0], 0, -rw.dir[1]], along, behind], e: [rw.length / 2, run / 2, SLAB / 2] }, rotation: 0 }];
    }
    const [x, z] = frame.toRoom([o.x, o.y]);
    const tall = o.kind === "pillar" || o.kind === "chimney";
    const h0 = o.height ?? (tall ? height - (o.base ?? 0) : o.kind === "beam" ? 250 : 600);
    const base = o.base ?? (o.kind === "beam" ? Math.max(0, height - h0) : o.kind === "radiator" ? 120 : 0);
    const h = Math.max(1, Math.min(h0, height - base));
    const size: Vec3 = [o.width, h, o.depth];
    const rotation = normalAngle(o.rotation + frame.turn);
    return [{ id: o.id, kind: o.kind, size, obb: turned([x, base + h / 2, z], size, rotation), rotation }];
  });
  return { walls, outline: plan.walls.map((w) => frame.toRoom([w.x, w.y])), obstacles, frame };
}

/** A unit standing on its spot: its back on the spot's back (against the wall when the spot is), centred on it. */
function onSpot(m: MeubleBox, plan: RoomPlan, frame: PlanFrame, spot: RoomPlan["spots"][number], limits: RoomLimits, others: readonly PlacedMeuble[]): PlacedMeuble {
  const a = (spot.rotation * Math.PI) / 180;
  const facing: Pt = [Math.sin(a), Math.cos(a)];
  const across: Pt = [Math.cos(a), -Math.sin(a)];
  const w = m.bounds.max[0] - m.bounds.min[0];
  const d = m.bounds.max[2] - m.bounds.min[2];
  let back: Pt = [spot.x - (facing[0] * spot.depth) / 2, spot.y - (facing[1] * spot.depth) / 2];
  // A cross drawn at a wall means a unit against it.
  for (const l of outlineWalls(plan)) {
    if (l.normal[0] * facing[0] + l.normal[1] * facing[1] < 0.999) continue;
    const along = (spot.x - l.a[0]) * l.dir[0] + (spot.y - l.a[1]) * l.dir[1];
    const gap = (back[0] - l.a[0]) * l.normal[0] + (back[1] - l.a[1]) * l.normal[1];
    if (along < 0 || along > l.length || Math.abs(gap) > 120) continue;
    back = [back[0] + l.normal[0] * (WALL_GAP - gap), back[1] + l.normal[1] * (WALL_GAP - gap)];
    break;
  }
  const rotation = normalAngle(spot.rotation + frame.turn);
  const at = (shift: number) => {
    const c = frame.toRoom([back[0] + (facing[0] * d) / 2 + across[0] * shift, back[1] + (facing[1] * d) / 2 + across[1] * shift]);
    return byCentre(m, c, rotation, true);
  };
  // Centred on its spot; flush with one of its ends when that is what fits.
  const slack = (spot.width - w) / 2;
  const tries = [0, slack, -slack].map(at);
  return tries.find((p) => !blockedBy(p, others, limits)) ?? tries[0]!;
}

/** A meuble by the centre of its footprint. */
export function byCentre(m: MeubleBox, c: Pt, rotation: number, auto = false): PlacedMeuble {
  const probe = placeAt(m, { x: c[0], y: 0, rotation }, auto);
  const hz = (probe.box.max[2] - probe.box.min[2]) / 2;
  const y = Math.round((c[1] - hz) * 10) / 10;
  return placeAt(m, { x: c[0], y: Math.abs(y - WALL_GAP) < 0.6 ? null : y, rotation }, auto);
}

/** Places the units of a plan: where they were moved to, else on their spot, else along the walls, the back one first. */
export function layoutInPlan(items: ReadonlyArray<MeubleBox & { placement: MeublePlacement }>, plan: RoomPlan, frame: PlanFrame, limits: RoomLimits, walls: readonly RoomWall[]): PlacedMeuble[] {
  const out = new Map<string, PlacedMeuble>();
  const done: PlacedMeuble[] = [];
  const put = (id: string, p: PlacedMeuble) => {
    out.set(id, p);
    done.push(p);
  };
  for (const m of items) if (m.placement.x !== null) put(m.id, placeAt(m, { x: m.placement.x, y: m.placement.y, rotation: m.placement.rotation }));
  for (const m of items) {
    const spot = plan.spots.find((s) => s.meuble === m.id);
    if (!out.has(m.id) && spot) put(m.id, onSpot(m, plan, frame, spot, limits, done));
  }
  const around = walls.filter((w) => !w.inner);
  const ordered = [...around.filter(isBack), ...around.filter((w) => !isBack(w)).sort((a, b) => b.length - a.length)];
  for (const m of items) {
    if (out.has(m.id)) continue;
    const w = m.bounds.max[0] - m.bounds.min[0];
    const d = m.bounds.max[2] - m.bounds.min[2];
    let first: PlacedMeuble | null = null;
    let free: PlacedMeuble | null = null;
    for (const wall of ordered) {
      const rotation = normalAngle(m.placement.rotation + turnFacing(wall.normal));
      const at = (t: number) => byCentre(m, [wall.a[0] + wall.dir[0] * t + wall.normal[0] * (WALL_GAP + d / 2), wall.a[1] + wall.dir[1] * t + wall.normal[1] * (WALL_GAP + d / 2)], rotation, true);
      const mid = wall.length / 2;
      // Clear of the openings when it can be, else over a window's wall, never over a door.
      const steps = Array.from({ length: Math.floor(wall.length / AUTO_GAP) + 1 }, (_, i) => i * AUTO_GAP).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
      first ??= at(mid);
      free = steps.filter((t) => t - w / 2 >= 0 && t + w / 2 <= wall.length && !wall.openings.some((o) => t - w / 2 < o.to && t + w / 2 > o.from && (o.y0 < m.bounds.max[1] - m.bounds.min[1])))
        .map(at).find((p) => !blockedBy(p, done, limits)) ?? null;
      if (free) break;
    }
    put(m.id, free ?? first!);
  }
  return items.map((m) => out.get(m.id)!);
}

/** Whether a wall of the outline is the room's back wall (on its line, facing the camera). */
export const isBack = (w: RoomWall): boolean => !w.inner && w.normal[1] > 0.999 && Math.abs(w.a[1]) < 1;

/** The room of a plan with its units placed (no objects yet). */
export function planLayout(room: Room & { plan: RoomPlan }, meubles: ReadonlyArray<MeubleBox & { placement: MeublePlacement }>): RoomLayout {
  const height = room.height || DEFAULT_HEIGHT;
  const plan = normalisePlan(room.plan);
  const { walls, outline, obstacles, frame } = planShell(plan, height);
  const xs = outline.map((p) => p[0]);
  const zs = outline.map((p) => p[1]);
  const size = { width: Math.max(...xs) - Math.min(...xs), depth: Math.max(...zs) };
  const limits: RoomLimits = { ...size, height, outline, solids: solids(walls, obstacles) };
  const placed = layoutInPlan(meubles, plan, frame, limits, walls);
  // The views frame the units that face the camera; those along the sides come into view with them.
  const facing = placed.filter((m) => Math.abs(m.rotation) < 45);
  return {
    ...size, height, wall: walls[0]!.thickness, meubles: placed, furniture: unionBox(placed), focus: unionBox(facing.length ? facing : placed),
    window: null, door: null, walls, outline, obstacles, skirting: { ...SKIRTING }, ceiling: true, studio: false, props: [],
    plan: { cutaway: plan.cutaway },
  };
}

/** What stands in the room besides its outline: inner walls and built-in things. */
export function solids(walls: readonly RoomWall[], obstacles: readonly RoomObstacle[]): OBB[] {
  return [...walls.filter((w) => w.inner).map(wallBox), ...obstacles.map((o) => o.obb)];
}

/** A wall as a box: behind its face for the outline, around its middle line for an inner wall. */
export function wallBox(w: RoomWall): OBB {
  const back = w.inner ? 0 : -w.thickness / 2;
  return {
    c: [(w.a[0] + w.b[0]) / 2 + w.normal[0] * back, w.height / 2, (w.a[1] + w.b[1]) / 2 + w.normal[1] * back],
    u: [[w.dir[0], 0, w.dir[1]], [0, 1, 0], [w.normal[0], 0, w.normal[1]]],
    e: [w.length / 2, w.height / 2, w.thickness / 2],
  };
}

/** The footprint of a box of the plan in room coordinates (the plan window's crosses, the fit check). */
export const spotInRoom = (frame: PlanFrame, b: { x: number; y: number; width: number; depth: number; rotation: number }): Pt[] => boxCorners(b).map((p) => frame.toRoom(p));

