import type { SceneObject, SceneSettings } from "@timbr/project-file";
import { obbOverlap, type OBB } from "../editor/open-fronts";
import type { Vec3 } from "../preview3d";
import { insideShape, moveTowards, placeAt, placeExactly, turn, WALL_GAP, type Blocked, type Move, type PlacedMeuble } from "./placement";
import { byCentre } from "./plan-layout";
import { COUNTER_LENGTH, FLOOR_PLANT_SPREAD, PROP_KINDS, type PropKind } from "./presets";
import { limitsOf, solidsOf, type PlacedProp, type RoomLayout } from "./room";
import { clamp, insidePolygon, turnFacing, type Pt } from "./room-plan";

/**
 * The objects that dress the room (DESIGN.md: Scene, Objects tab). Pure. Placed automatically from the room's type until
 * the user changes one: the scene then keeps the whole list (`objects`). An object is only ever decoration: units come
 * first, and one standing where an object is hides it.
 */

/** Half width (X), half depth (Z) and height of each object, mm. */
export const OBJECT_SIZES: Record<PropKind, { hx: number; hz: number; h: number }> = {
  sofa: { hx: 1100, hz: 459, h: 860 },
  rug: { hx: 1300, hz: 900, h: 10 },
  plant: { hx: FLOOR_PLANT_SPREAD, hz: FLOOR_PLANT_SPREAD, h: 1600 },
  floorLamp: { hx: 200, hz: 200, h: 1600 },
  coffeeTable: { hx: 550, hz: 300, h: 460 },
  counter: { hx: COUNTER_LENGTH / 2 + 20, hz: 309, h: 1460 },
  stool: { hx: 200, hz: 200, h: 650 },
  pendant: { hx: 160, hz: 160, h: 300 },
  bowl: { hx: 150, hz: 150, h: 160 },
  bed: { hx: 860, hz: 1084, h: 1050 },
  nightstand: { hx: 230, hz: 200, h: 540 },
  tableLamp: { hx: 170, hz: 170, h: 470 },
  sideTable: { hx: 252, hz: 252, h: 540 },
  desk: { hx: 700, hz: 350, h: 760 },
  chair: { hx: 230, hz: 230, h: 830 },
  bench: { hx: 550, hz: 190, h: 510 },
  mirror: { hx: 360, hz: 20, h: 720 },
  runner: { hx: 1100, hz: 400, h: 10 },
  coatRack: { hx: 220, hz: 220, h: 1750 },
};
/** Where small things stand: the height of each top. */
const TOPS: Partial<Record<PropKind, number>> = { counter: 900, desk: 740, nightstand: 540, sideTable: 540, coffeeTable: 400, bench: 510 };
const FLAT: ReadonlySet<PropKind> = new Set(["rug", "runner"]);
const SMALL: ReadonlySet<PropKind> = new Set(["bowl", "tableLamp"]);
/** Round ones: turning them changes nothing to the room they take. */
const ROUND: ReadonlySet<PropKind> = new Set(["plant", "floorLamp", "stool", "pendant", "bowl", "tableLamp", "sideTable", "coatRack"]);
/** Height of a mirror's middle. */
const MIRROR_HEIGHT = 1500;

const known = (kind: string): kind is PropKind => (PROP_KINDS as readonly string[]).includes(kind);
const deg = (rad: number) => Math.round((rad * 1800) / Math.PI) / 10;
const rad = (d: number) => (d * Math.PI) / 180;

/** The objects the user can set: the list kept in the scene, else those placed automatically in this room. */
export function sceneObjects(s: Pick<SceneSettings, "objects">, r: RoomLayout): SceneObject[] {
  if (s.objects) return s.objects.filter((o) => known(o.kind));
  const seen = new Map<string, number>();
  return r.props.map((p) => {
    const n = (seen.get(p.kind) ?? 0) + 1;
    seen.set(p.kind, n);
    return { id: `${p.kind}${n}`, kind: p.kind, position: p.position, rotation: deg(p.rotation), visible: true };
  });
}

/** The same, each inside the room as it is now (a standard room can have become smaller). */
export const roomObjects = (s: Pick<SceneSettings, "objects">, r: RoomLayout): SceneObject[] => sceneObjects(s, r).map((o) => intoRoom(o, r));

/** Why an object of the list is not in the picture, though it is meant to be. */
export function hiddenByUnit(o: SceneObject, r: RoomLayout): boolean {
  if (!known(o.kind) || FLAT.has(o.kind)) return false;
  const p = placedObject(o);
  const box: OBB = { ...p.obb, c: [p.obb.c[0], p.obb.c[1] + bottomOf(o), p.obb.c[2]] };
  return r.meubles.some((m) => obbOverlap(box, m.obb));
}

/** The objects as drawn (none when the scene shows no decoration). */
export function shownObjects(s: Pick<SceneSettings, "objects" | "decor">, r: RoomLayout, list = sceneObjects(s, r)): PlacedProp[] {
  if (!s.decor) return [];
  let plants = 0;
  return list.flatMap((o) => {
    // Each plant keeps its shape whatever else is hidden.
    const seed = o.kind === "plant" ? 7 + plants++ : undefined;
    if (!o.visible || !known(o.kind) || hiddenByUnit(o, r)) return [];
    return [{ id: o.id, kind: o.kind, position: o.position, rotation: rad(o.rotation), ...(seed === undefined ? {} : { seed }) }];
  });
}

/** Lowest point of an object above the floor. */
function bottomOf(o: SceneObject): number {
  const h = OBJECT_SIZES[o.kind as PropKind].h;
  return o.kind === "pendant" ? Math.max(0, 1750 - h) : o.kind === "mirror" ? o.position[1] - h / 2 : o.position[1];
}

const boxOf = (o: Pick<SceneObject, "id" | "kind">) => {
  const { hx, hz, h } = OBJECT_SIZES[o.kind as PropKind];
  return { id: o.id, bounds: { min: [-hx, 0, -hz] as Vec3, max: [hx, h, hz] as Vec3 } };
};

/** An object as something that stands in the room, for the same moves as the units (round ones are never turned here). */
export function placedObject(o: Pick<SceneObject, "id" | "kind" | "position" | "rotation">): PlacedMeuble {
  return byCentre(boxOf(o), [o.position[0], o.position[2]], ROUND.has(o.kind as PropKind) ? 0 : o.rotation);
}

/** What an open front could hit of the objects drawn: those standing on the floor. */
export function objectObstacles(props: readonly PlacedProp[]): OBB[] {
  return props.flatMap((p) => (FLAT.has(p.kind) || SMALL.has(p.kind) || p.kind === "pendant" || p.kind === "mirror" ? [] : [placedObject({ id: p.kind, kind: p.kind, position: p.position, rotation: deg(p.rotation) }).obb]));
}

const inside = (p: Pt, o: SceneObject) => {
  const { hx, hz } = OBJECT_SIZES[o.kind as PropKind];
  const dx = p[0] - o.position[0];
  const dz = p[1] - o.position[2];
  const a = rad(o.rotation);
  return Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) <= hx && Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) <= hz;
};
/** The height of what is under a point: a table's top, else the floor. */
function surfaceAt(p: Pt, objects: readonly SceneObject[]): number {
  return Math.max(0, ...objects.map((o) => (TOPS[o.kind as PropKind] !== undefined && inside(p, o) ? TOPS[o.kind as PropKind]! : 0)));
}
/** The small things standing on an object: they go where it goes. */
const standingOn = (o: SceneObject, objects: readonly SceneObject[]) =>
  TOPS[o.kind as PropKind] === undefined ? [] : objects.filter((x) => SMALL.has(x.kind as PropKind) && x.position[1] > 50 && inside([x.position[0], x.position[2]], o));

export interface ObjectMove { objects: SceneObject[]; blocked: Blocked | null }

/** The list with one object at a new place (and turn), what stands on it going along. */
function settle(objects: readonly SceneObject[], from: SceneObject, position: Vec3, rotation: number): SceneObject[] {
  const riders = new Set(standingOn(from, objects).map((x) => x.id));
  const a = rad(rotation - from.rotation);
  const rest = objects.filter((x) => x.id !== from.id);
  const y = SMALL.has(from.kind as PropKind) ? surfaceAt([position[0], position[2]], rest) : position[1];
  return objects.map((x) => {
    if (x.id === from.id) return { ...x, position: [position[0], y, position[2]], rotation };
    if (!riders.has(x.id)) return x;
    const dx = x.position[0] - from.position[0];
    const dz = x.position[2] - from.position[2];
    return { ...x, position: [round(position[0] + dx * Math.cos(a) + dz * Math.sin(a)), x.position[1], round(position[2] - dx * Math.sin(a) + dz * Math.cos(a))], rotation: angle(x.rotation + rotation - from.rotation) };
  });
}
const round = (v: number) => Math.round(v * 10) / 10 || 0;
const angle = (d: number) => {
  const a = ((d % 360) + 360) % 360;
  return Math.round((a > 180 ? a - 360 : a) * 10) / 10 || 0;
};

/** What an object may not go through: the units and what is built in (flat, small and hanging things only the walls). */
function around(o: SceneObject, r: RoomLayout) {
  const free = FLAT.has(o.kind as PropKind) || SMALL.has(o.kind as PropKind) || o.kind === "pendant";
  const limits = limitsOf(r);
  return { others: free ? [] : r.meubles, limits: free && limits.solids ? { ...limits, solids: [] } : limits };
}

function moved(objects: readonly SceneObject[], o: SceneObject, m: Move): ObjectMove {
  const at = placeAt(boxOf(o), { x: m.x, y: m.y, rotation: m.rotation });
  return { objects: settle(objects, o, [round(at.position[0]), o.position[1], round(at.position[2])], ROUND.has(o.kind as PropKind) ? o.rotation : at.rotation), blocked: m.blocked };
}

/** Moves an object towards a point of the floor: it snaps to walls and units and never goes through them. */
export function moveObject(objects: readonly SceneObject[], id: string, to: Pt, r: RoomLayout): ObjectMove {
  const o = objects.find((x) => x.id === id);
  if (!o) return { objects: [...objects], blocked: null };
  if (o.kind === "mirror") {
    const at = onWall(r, to, OBJECT_SIZES.mirror.hx, o.position[1]);
    return at ? { objects: settle(objects, o, at.position, at.rotation), blocked: null } : { objects: [...objects], blocked: { by: "wall" } };
  }
  const from = placedObject(o);
  const { others, limits } = around(o, r);
  const hz = (from.box.max[2] - from.box.min[2]) / 2;
  return moved(objects, o, moveTowards(from, boxOf(o).bounds, { x: to[0], y: to[1] - hz }, others, limits));
}

/** Puts an object exactly where typed, or says what is in the way. */
export function placeObject(objects: readonly SceneObject[], id: string, at: { x: number; y: number | null; rotation: number }, r: RoomLayout): ObjectMove {
  const o = objects.find((x) => x.id === id);
  if (!o) return { objects: [...objects], blocked: null };
  const { others, limits } = around(o, r);
  if (ROUND.has(o.kind as PropKind)) at = { ...at, rotation: 0 };
  const m = placeExactly(placedObject(o), boxOf(o).bounds, at, others, limits);
  return m.blocked ? { objects: [...objects], blocked: m.blocked } : moved(objects, o, m);
}

/** Turns an object about its middle (a mirror hangs flat on its wall). */
export function turnObject(objects: readonly SceneObject[], id: string, by: number, r: RoomLayout): ObjectMove {
  const o = objects.find((x) => x.id === id);
  if (!o || o.kind === "mirror") return { objects: [...objects], blocked: null };
  if (ROUND.has(o.kind as PropKind)) return { objects: settle(objects, o, o.position, angle(o.rotation + by)), blocked: null };
  const { others, limits } = around(o, r);
  const m = turn(placedObject(o), boxOf(o).bounds, by, others, limits);
  return m.blocked ? { objects: [...objects], blocked: m.blocked } : moved(objects, o, m);
}

/** Takes an object away; what stood on it goes down to what is under it. */
export function removeObject(objects: readonly SceneObject[], id: string): SceneObject[] {
  const o = objects.find((x) => x.id === id);
  if (!o) return [...objects];
  const riders = new Set(standingOn(o, objects).map((x) => x.id));
  const rest = objects.filter((x) => x.id !== id);
  return rest.map((x) => (riders.has(x.id) ? { ...x, position: [x.position[0], surfaceAt([x.position[0], x.position[2]], rest), x.position[2]] } : x));
}

/** Adds an object where it suits: along a free wall, with what it goes with, else in front of the furniture. */
export function addObject(objects: readonly SceneObject[], kind: PropKind, r: RoomLayout): { objects: SceneObject[]; id: string } {
  let n = 1;
  while (objects.some((o) => o.id === `${kind}${n}`)) n += 1;
  const id = `${kind}${n}`;
  const f = r.focus;
  const inFront: Vec3 = [(f.min[0] + f.max[0]) / 2, kind === "pendant" ? r.height : 0, Math.min(f.max[2] + 1000, (f.max[2] + r.depth) / 2)];
  const at = findPlace(kind, r, objects) ?? findPlace(kind, r, objects, true) ?? { position: inFront, rotation: 0 };
  return { objects: [...objects, { id, kind, position: at.position.map(round) as Vec3, rotation: angle(at.rotation), visible: true }], id };
}

// ---------------------------------------------------------------------------------------------------------------------
// Automatic places

interface Place { position: Vec3; rotation: number }

/** The objects of a room type in a room made from a plan: along its free walls, clear of everything that is used. */
export function planObjects(kinds: readonly PropKind[], r: RoomLayout): PlacedProp[] {
  const out: SceneObject[] = [];
  for (const kind of kinds) {
    const at = findPlace(kind, r, out);
    if (at) out.push({ id: `${kind}${out.length}`, kind, position: at.position.map(round) as Vec3, rotation: at.rotation, visible: true });
  }
  return out.map((o) => ({ kind: o.kind as PropKind, position: o.position, rotation: rad(o.rotation) }));
}

const upright = (c: Vec3, u: Pt, half: Vec3): OBB => ({ c, u: [[u[0], 0, u[1]], [0, 1, 0], [-u[1], 0, u[0]]], e: half });

/** Floor kept free: in front of the units and the doors, and between the camera and the furniture. */
function keptFree(r: RoomLayout): OBB[] {
  const tall = r.height / 2;
  const out: OBB[] = r.meubles.map((m) => {
    const f: Pt = [m.obb.u[2][0], m.obb.u[2][2]];
    const d = m.size[2] / 2 + 350;
    return upright([m.obb.c[0] + f[0] * d, tall, m.obb.c[2] + f[1] * d], [m.obb.u[0][0], m.obb.u[0][2]], [m.size[0] / 2, tall, 350]);
  });
  for (const w of r.walls) {
    for (const o of w.openings) {
      if (o.kind === "window") continue;
      const t = (o.from + o.to) / 2;
      const deep = w.inner ? 900 + w.thickness / 2 : 450;
      const off = w.inner ? 0 : deep;
      out.push(upright([w.a[0] + w.dir[0] * t + w.normal[0] * off, tall, w.a[1] + w.dir[1] * t + w.normal[1] * off], w.dir, [(o.to - o.from) / 2, tall, deep]));
    }
  }
  const { min, max } = r.focus;
  const half = (max[0] - min[0]) / 2 - 300;
  const deep = (r.depth - max[2]) / 2;
  if (half > 0 && deep > 0) out.push(upright([(min[0] + max[0]) / 2, tall, max[2] + deep], [1, 0], [half, tall, deep]));
  return out;
}

/** Walls things stand along: those the camera sees the inside of. */
const seenWalls = (r: RoomLayout) => r.walls.filter((w) => !w.inner && w.normal[1] > -0.3);

/** The spot of a wall nearest to a point, for something `half` wide hung on it clear of the openings. */
function onWall(r: RoomLayout, p: Pt, half: number, y: number): Place | null {
  let best: { d: number; at: Place } | null = null;
  for (const w of r.walls) {
    if (w.inner || w.length < 2 * half) continue;
    const near = clamp((p[0] - w.a[0]) * w.dir[0] + (p[1] - w.a[1]) * w.dir[1], half, w.length - half);
    for (const t of [near, ...w.openings.flatMap((o) => [o.from - half, o.to + half])]) {
      if (t < half || t > w.length - half || w.openings.some((o) => t - half < o.to && t + half > o.from)) continue;
      const at: Pt = [w.a[0] + w.dir[0] * t, w.a[1] + w.dir[1] * t];
      const d = Math.hypot(at[0] - p[0], at[1] - p[1]);
      if (!best || d < best.d) best = { d, at: { position: [round(at[0] + w.normal[0] * 2), y, round(at[1] + w.normal[1] * 2)], rotation: angle(turnFacing(w.normal)) } };
    }
  }
  return best?.at ?? null;
}

/** How far in front of the furniture each large object is best along a side wall, mm. */
const AHEAD: Partial<Record<PropKind, number>> = { sofa: 1700, counter: 1000, desk: 1300, bench: 1000 };

function findPlace(kind: PropKind, r: RoomLayout, objects: readonly SceneObject[], crowded = false): Place | null {
  const size = OBJECT_SIZES[kind];
  const f = r.focus;
  const taken = objects.filter((o) => !FLAT.has(o.kind as PropKind) && !SMALL.has(o.kind as PropKind) && o.kind !== "pendant" && o.kind !== "mirror").map((o) => placedObject(o).obb);
  const blocks = [...r.meubles.map((m) => m.obb), ...solidsOf(r), ...taken, ...(crowded ? [] : keptFree(r))];
  const obb = (c: Pt, rotation: number) => placedObject({ id: kind, kind, position: [c[0], 0, c[1]], rotation }).obb;
  const fits = (c: Pt, rotation: number) => {
    const b = obb(c, rotation);
    return insideShape(b, r.outline) && !blocks.some((x) => obbOverlap(b, x));
  };
  /** A place by an object already there: `dx` along it, `dz` in front of it, turned by `by`. */
  const by = (o: SceneObject, dx: number, dz: number, turned = 0, y = 0): Place => {
    const a = rad(o.rotation);
    return { position: [o.position[0] + Math.cos(a) * dx + Math.sin(a) * dz, y, o.position[2] - Math.sin(a) * dx + Math.cos(a) * dz], rotation: o.rotation + turned };
  };
  const clear = (p: Place) => fits([p.position[0], p.position[2]], p.rotation);
  const of = (...kinds: PropKind[]) => objects.filter((o) => kinds.includes(o.kind as PropKind));
  const free = (p: Place) => !objects.some((o) => SMALL.has(o.kind as PropKind) && Math.hypot(o.position[0] - p.position[0], o.position[2] - p.position[2]) < 300);

  switch (kind) {
    case "coffeeTable": return of("sofa").map((o) => by(o, 0, 990)).find(clear) ?? null;
    case "sideTable": return of("sofa").flatMap((o) => [by(o, 1420, -60), by(o, -1420, -60)]).find(clear) ?? null;
    case "chair": return of("desk").map((o) => by(o, -80, 660, 194)).find(clear) ?? null;
    case "stool": return of("counter").flatMap((o) => [by(o, 420, 800, 180), by(o, -420, 800, 180)]).find(clear) ?? null;
    case "nightstand": return of("bed").flatMap((o) => [by(o, 1130, -900), by(o, -1130, -900)]).find(clear) ?? null;
    case "bowl": return of("counter").map((o) => by(o, 680, 10, 0, 900)).concat(of("coffeeTable").map((o) => by(o, 350, 0, 0, TOPS.coffeeTable))).find(free) ?? null;
    case "tableLamp": return [...of("nightstand").map((o) => by(o, 0, 0, 0, TOPS.nightstand)), ...of("desk").map((o) => by(o, 520, -160, 0, TOPS.desk)), ...of("sideTable").map((o) => by(o, 0, 0, 0, TOPS.sideTable))].find(free) ?? null;
    case "pendant": return of("counter").map((o) => by(o, 0, 0, 0, r.height))[0] ?? null;
    case "mirror": {
      const bench = of("bench")[0];
      const hung = objects.filter((o) => o.kind === "mirror");
      const at = bench ? onWall(r, [bench.position[0], bench.position[2]], size.hx, MIRROR_HEIGHT) : null;
      return at && !hung.length ? at : null;
    }
    case "rug":
    case "runner": {
      const flat = (p: Place) => insideShape(obb([p.position[0], p.position[2]], p.rotation), r.outline) && !r.meubles.some((m) => obbOverlap(obb([p.position[0], p.position[2]], p.rotation), m.obb)) && !of(kind).length;
      const front: Place = { position: [(f.min[0] + f.max[0]) / 2, 0, f.max[2] + (kind === "rug" ? 1250 : 1000)], rotation: 0 };
      return [...(kind === "rug" ? [...of("sofa").map((o) => by(o, 0, 1140)), ...of("bed").map((o) => by(o, 300, 500))] : []), front].find(flat) ?? null;
    }
    default: break;
  }

  // Along a wall: the large ones on a side wall, ahead of the furniture; the slim ones beside it.
  const ahead = AHEAD[kind];
  let best: { score: number; at: Place } | null = null;
  for (const w of seenWalls(r)) {
    const side = Math.abs(w.normal[0]) > 0.7;
    const rotation = turnFacing(w.normal);
    const lit = w.openings.some((o) => o.kind === "window");
    for (let t = size.hx + 20; t <= w.length - size.hx - 20; t += 50) {
      if (w.openings.some((o) => t - size.hx < o.to + 50 && t + size.hx > o.from - 50 && (o.kind !== "window" || size.h > o.y0))) continue;
      const c: Pt = [w.a[0] + w.dir[0] * t + w.normal[0] * (WALL_GAP + size.hz), w.a[1] + w.dir[1] * t + w.normal[1] * (WALL_GAP + size.hz)];
      const score = ahead !== undefined
        ? Math.abs(c[1] - (f.max[2] + ahead)) + (side ? 0 : 3000) + (lit ? 500 : 0)
        : kind === "bed" ? Math.abs(c[0] - f.min[0]) + (side ? 2000 : 0)
        : Math.min(Math.abs(c[0] - f.min[0]), Math.abs(c[0] - f.max[0])) + c[1] + (lit ? 0 : 1);
      if (best && best.score <= score) continue;
      if (fits(c, rotation)) best = { score, at: { position: [c[0], 0, c[1]], rotation: kind === "plant" ? rotation + 23 : rotation } };
    }
  }
  return best?.at ?? null;
}

/** An object brought back into a standard room that became smaller than when it was placed. */
export function intoRoom(o: SceneObject, r: RoomLayout): SceneObject {
  if (r.plan || insidePolygon([o.position[0], o.position[2]], r.outline)) return o;
  const { hx, hz } = OBJECT_SIZES[o.kind as PropKind] ?? { hx: 0, hz: 0 };
  const reach = Math.min(hx, hz);
  return { ...o, position: [round(clamp(o.position[0], -r.width / 2 + reach, r.width / 2 - reach)), o.position[1], round(clamp(o.position[2], reach, r.depth - reach))] };
}
