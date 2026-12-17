import { placementOf, RoomPlanSchema, type MeublePlacement, type RoomPlan, type SceneSettings } from "@timbr/project-file";
import type { PlacedMeuble } from "./placement";
import { planFrame } from "./plan-layout";
import type { RoomLayout } from "./room";
import { freshId, matchSpots, normalisePlan, type Pt } from "./room-plan";

/**
 * Between the scene and its plan (DESIGN.md: Render, Room plan): the plan window opens on what the scene shows, and the
 * scene follows when the plan is used. Pure.
 */

export interface PlanUnit { id: string; name: string; width: number; height: number; depth: number }

const round = (v: number) => Math.round(v) || 0;

/** The place of a unit on the plan, its back where the unit's back is; a spot keeps its own size. */
function spotOf(m: PlacedMeuble, toPlan: (p: Pt) => Pt, turn: number, size = { width: m.size[0], depth: m.size[2] }) {
  const a = (m.rotation * Math.PI) / 180;
  const shift = (size.depth - m.size[2]) / 2;
  const [x, y] = toPlan([m.position[0] + Math.sin(a) * shift, m.position[2] + Math.cos(a) * shift]);
  const rotation = (((m.rotation - turn) % 360) + 360) % 360;
  return { x: round(x), y: round(y), width: round(size.width), depth: round(size.depth), rotation: rotation > 180 ? rotation - 360 : rotation };
}

/** The room on screen as a plan, to start drawing from: its walls, window and door, and the place of each unit. */
export function planFromLayout(r: RoomLayout): RoomPlan {
  const x = (v: number) => round(v + r.width / 2);
  const walls = r.outline.map(([px, pz], i) => ({ id: `w${i + 1}`, x: x(px), y: round(pz), thickness: r.wall, origin: "edited" as const }));
  const names = new Map(["back", "right", "front", "left"].map((id, i) => [id, `w${i + 1}`]));
  let n = 0;
  return RoomPlanSchema.parse({
    walls, back: "w1",
    openings: r.walls.flatMap((w) => w.openings.map((o) => ({
      id: `o${(n += 1)}`, kind: o.kind === "window" ? "window" : "opening", wall: names.get(w.id)!, at: round(o.from), width: round(o.to - o.from), sill: round(o.y0), height: round(o.y1 - o.y0), origin: "edited",
    }))),
    spots: r.meubles.map((m, i) => ({ id: `f${i + 1}`, ...spotOf(m, ([px, pz]) => [px + r.width / 2, pz], 0), meuble: m.id, origin: "edited" })),
  });
}

/**
 * The plan as the window opens it: units moved by hand in 3D have their cross where they stand now, and the units of
 * the project are matched to the crosses left without one.
 */
export function planToEdit(plan: RoomPlan, settings: Pick<SceneSettings, "placements">, placed: readonly PlacedMeuble[], units: readonly PlanUnit[]): RoomPlan {
  const p = normalisePlan(plan);
  const f = planFrame(p);
  const spots = p.active ? p.spots.map((s) => {
    const m = s.meuble ? placed.find((q) => q.id === s.meuble) : undefined;
    return m && placementOf(settings, m.id).x !== null ? { ...s, ...spotOf(m, f.toPlan, f.turn, s) } : s;
  }) : p.spots;
  return matchSpots({ ...p, spots }, units);
}

/** Adds the place of a unit, at a point or in the middle of the room. */
export function addSpot(plan: RoomPlan, unit: PlanUnit | null, at: readonly [number, number] | null = null): { plan: RoomPlan; id: string } {
  const id = freshId(plan, "f");
  const xs = plan.walls.map((w) => w.x);
  const ys = plan.walls.map((w) => w.y);
  const spot = {
    id, x: round(at?.[0] ?? (Math.min(...xs) + Math.max(...xs)) / 2), y: round(at?.[1] ?? (Math.min(...ys) + Math.max(...ys)) / 2),
    width: round(unit?.width ?? 1200), depth: round(unit?.depth ?? 600), rotation: 0, meuble: unit?.id ?? null, origin: "edited" as const,
  };
  return { plan: { ...plan, spots: [...plan.spots, spot] }, id };
}

/**
 * The settings once the plan changed (null or inactive: a standard room). Units with a cross go to it; the others, the
 * objects and the cameras placed by hand stay where they are in the room when both rooms have a plan, else they are
 * placed again automatically.
 */
export function withPlan(s: SceneSettings, plan: RoomPlan | null, height = s.room.height): SceneSettings {
  const before = s.room.plan?.active ? planFrame(s.room.plan) : null;
  const after = plan?.active ? planFrame(plan) : null;
  const room = { ...s.room, plan, height };
  const onPlan = new Set(plan?.active ? plan.spots.flatMap((q) => (q.meuble ? [q.meuble] : [])) : []);
  const auto = { x: null, y: null, rotation: 0 };
  if (!before || !after) {
    const free = s.camera.preset === "free" || s.camera.free ? { ...s.camera, preset: s.camera.preset === "free" ? ("left" as const) : s.camera.preset, free: null } : s.camera;
    return { ...s, room, placements: map(s.placements, (p) => ({ ...p, ...auto })), objects: null, camera: free };
  }
  const turn = after.turn - before.turn;
  const move = (p: Pt): Pt => after.toRoom(before.toPlan(p));
  const same = Math.abs(turn) < 0.01 && move([0, 0]).every((v) => Math.abs(v) < 0.2);
  const vec = ([x, y, z]: [number, number, number]): [number, number, number] => {
    const [nx, nz] = move([x, z]);
    return [nx, y, nz];
  };
  const camera = <C extends SceneSettings["camera"]>(c: C): C => (c.free && !same ? { ...c, free: { position: vec(c.free.position), target: vec(c.free.target) } } : c);
  return {
    ...s, room,
    // A unit's place is kept by its nearest side: once the room turns it is found again along the walls.
    placements: map(s.placements, (p, id) => (onPlan.has(id) || !same ? { ...p, ...auto } : p)),
    objects: same ? s.objects : s.objects && s.objects.map((o) => ({ ...o, position: vec(o.position), rotation: (o.rotation + turn) % 360 })),
    camera: camera(s.camera),
    views: same ? s.views : s.views.map((v) => ({ ...v, camera: camera(v.camera) })),
  };
}

const map = (all: Record<string, MeublePlacement>, f: (p: MeublePlacement, id: string) => MeublePlacement) => Object.fromEntries(Object.entries(all).map(([id, p]) => [id, f(p, id)]));
