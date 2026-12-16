import type { MeublePlacement, Room } from "@timbr/project-file";
import { boxOBB, obbOverlap, type OBB } from "../editor/open-fronts";
import type { Vec3 } from "../preview3d";
import { layoutMeubles, roomWidthFor, unionBox, WALL_GAP, type MeubleBox, type PlacedMeuble, type RoomLimits } from "./placement";
import { objectObstacles, planObjects } from "./objects";
import { planLayout, solids, wallBox } from "./plan-layout";
import { COUNTER_LENGTH, FLOOR_PLANT_SPREAD, ROOM_SPECS, type PropKind } from "./presets";
import { clamp, type Pt } from "./room-plan";

/**
 * The room the meubles are presented in, built from the preset or the plan of the real room (plan-layout.ts), the room
 * parameters and the meubles' bounds and placements (placement.ts). Pure (no three.js). Scene coordinates in mm: X across the room (0 in the middle), Y up from the floor, Z from the back
 * wall's face (0) towards the camera; the room is open on the camera side.
 */

export interface Box3 { min: Vec3; max: Vec3 }

export interface PlacedProp {
  /** Its id in the scene's list (objects.ts). */
  id?: string;
  /** The shape of a plant. */
  seed?: number;
  kind: PropKind;
  /** The point of the prop on the floor (or on the surface it stands on), mm. */
  position: Vec3;
  /** Turn about Y, radians: 0 faces +Z (the camera), π/2 faces +X. */
  rotation: number;
}

/** A hole in a wall, from `from` to `to` along it and from `y0` to `y1` above the floor. */
export interface WallOpening {
  id: string;
  kind: "window" | "door" | "opening";
  from: number;
  to: number;
  y0: number;
  y1: number;
  /** A door with its leaf, shut (without: the opening leads to the rest of the home). */
  leaf?: boolean;
  hinge?: "start" | "end";
  swing?: "in" | "out";
}

/** A wall by the line of its inside face ([X, Z], from `a` to `b`, the room on the side of `normal`). */
export interface RoomWall {
  id: string;
  a: Pt;
  b: Pt;
  length: number;
  dir: Pt;
  normal: Pt;
  thickness: number;
  height: number;
  /** Inside the room: `a` to `b` is then its middle line. */
  inner: boolean;
  openings: WallOpening[];
}

/** Something built in: a box (turned about Y by `rotation` degrees), or the slab of a sloped ceiling. */
export interface RoomObstacle {
  id: string;
  kind: "pillar" | "beam" | "radiator" | "chimney" | "slope";
  size: Vec3;
  rotation: number;
  obb: OBB;
  wall?: string;
}

export interface RoomLayout {
  width: number;
  depth: number;
  height: number;
  /** Thickness of the walls (the window reveal shows it). */
  wall: number;
  /** The meubles shown, placed (same order as given). */
  meubles: PlacedMeuble[];
  /** The bounds of every meuble shown, together (the camera frames them). */
  furniture: Box3;
  /** What the views frame: the furniture facing the camera. */
  focus: Box3;
  /** The walls all around the room, clockwise from above (none in the studio), then those inside it. */
  walls: RoomWall[];
  /** The shape of the floor, [X, Z], inside faces. */
  outline: Pt[];
  obstacles: RoomObstacle[];
  /** Set for a room made from a plan. `cutaway`: the walls in front of the camera are hidden. */
  plan: { cutaway: boolean } | null;
  /** A standard room's window, in the right wall (x = width / 2): from z0 to z1 along the wall, y0 to y1 high. */
  window: { z0: number; z1: number; y0: number; y1: number } | null;
  /** A standard room's door opening, in the left wall. */
  door: { z0: number; z1: number; height: number } | null;
  skirting: { height: number; thickness: number } | null;
  ceiling: boolean;
  studio: boolean;
  props: PlacedProp[];
}

export const WALL = 160;
export const SKIRTING = { height: 70, thickness: 12 } as const;
/** Space left between the furniture's back and the wall (over the skirting). */
export const BACK_GAP = WALL_GAP;

/**
 * Lays out the room around the meubles shown (`meubles`: each one's scene bounds as built, any origin, and its
 * placement). `minDepth` asks for room in front of them for the camera (from the camera framing). `frozen` keeps the
 * automatic size as it is (while a meuble is dragged, so it meets the side walls instead of pushing them out).
 */
export function roomLayout(room: Room, meubles: ReadonlyArray<MeubleBox & { placement: MeublePlacement }>, minDepth = 0, frozen: { width: number; depth: number } | null = null): RoomLayout {
  if (room.plan?.active) {
    const planned = planLayout({ ...room, plan: room.plan }, meubles);
    return room.props ? { ...planned, props: planObjects(ROOM_SPECS[room.preset].props, planned) } : planned;
  }
  const spec = ROOM_SPECS[room.preset];
  const fixedWidth = room.width ?? frozen?.width ?? null;
  const placed = layoutMeubles(meubles, fixedWidth);
  const furniture = unionBox(placed);
  const fh = furniture.max[1];

  const width = fixedWidth ?? roomWidthFor(placed, spec.width, spec.side);
  const depth = room.depth ?? frozen?.depth ?? Math.max(spec.depth, Math.ceil((furniture.max[2] + Math.max(spec.front, minDepth)) / 100) * 100);
  const height = Math.max(room.height, Math.ceil((fh + 100) / 10) * 10);

  const win = room.window
    ? (() => {
      const w = Math.min(1600, Math.max(900, depth * 0.38));
      const c = clamp(depth * 0.5, w / 2 + 300, depth - w / 2 - 300);
      return { z0: c - w / 2, z1: c + w / 2, y0: 850, y1: Math.min(height - 300, 2300) };
    })()
    : null;
  const door = room.door ? { z0: depth - 1300, z1: depth - 400, height: Math.min(2050, height - 150) } : null;

  return {
    width, depth, height, wall: WALL, meubles: placed, furniture, focus: furniture, window: win, door,
    walls: spec.studio ? [] : rectangle(width, depth, height, win, door),
    outline: [[-width / 2, 0], [width / 2, 0], [width / 2, depth], [-width / 2, depth]],
    obstacles: [],
    plan: null,
    skirting: spec.studio ? null : { ...SKIRTING },
    ceiling: !spec.studio,
    studio: !!spec.studio,
    // Props stand clear of every meuble shown (one placed freely in the room can be where a prop would go).
    props: room.props ? placeProps(spec.props, { width, depth, height, furniture, door }).filter((p) => !placed.some((m) => propHits(p, m.obb))) : [],
  };
}

/** The walls of a standard room: back, right (the window), front (behind the camera) and left (the door). */
function rectangle(width: number, depth: number, height: number, win: RoomLayout["window"], door: RoomLayout["door"]): RoomWall[] {
  const x = width / 2;
  const wall = (id: string, a: Pt, b: Pt, openings: WallOpening[] = []): RoomWall => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dir: Pt = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    return { id, a, b, length, dir, normal: [-dir[1] || 0, dir[0]], thickness: WALL, height, inner: false, openings };
  };
  return [
    wall("back", [-x, 0], [x, 0]),
    wall("right", [x, 0], [x, depth], win ? [{ id: "window", kind: "window", from: win.z0, to: win.z1, y0: win.y0, y1: win.y1 }] : []),
    wall("front", [x, depth], [-x, depth]),
    wall("left", [-x, depth], [-x, 0], door ? [{ id: "door", kind: "door", from: depth - door.z1, to: depth - door.z0, y0: 0, y1: door.height }] : []),
  ];
}

/** The windows to the outside: where each is, and which way it looks out of the room. The largest one comes first. */
export function windowsOf(r: Pick<RoomLayout, "walls">): Array<{ wall: RoomWall; opening: WallOpening; out: Vec3 }> {
  const area = (o: WallOpening) => (o.to - o.from) * (o.y1 - o.y0);
  return r.walls.filter((w) => !w.inner)
    .flatMap((wall) => wall.openings.filter((o) => o.kind === "window").map((opening) => ({ wall, opening, out: [-wall.normal[0] || 0, 0, -wall.normal[1] || 0] as Vec3 })))
    .sort((a, b) => area(b.opening) - area(a.opening));
}

/** Where meubles and the camera may be in this room. */
export function limitsOf(r: RoomLayout): RoomLimits {
  return { width: r.width, depth: r.depth, height: r.height, ...(r.plan ? { outline: r.outline, solids: solidsOf(r) } : {}) };
}

/** What stands in the room besides its outline (see plan-layout.ts). */
export const solidsOf = (r: Pick<RoomLayout, "walls" | "obstacles">): OBB[] => solids(r.walls, r.obstacles);

/** Places the preset's props along the left wall and beside the furniture, clear of it, the door and each other. */
export function placeProps(kinds: readonly PropKind[], r: { width: number; depth: number; height: number; furniture: Box3; door: RoomLayout["door"] }): PlacedProp[] {
  const { width, depth, height, furniture: f } = r;
  const left = -width / 2;
  const right = width / 2;
  const front = f.max[2];
  // Left-wall props stay in front of the furniture and behind the door.
  const zMax = (r.door ? r.door.z0 : depth) - 300;
  const along = (want: number, halfLength: number) => clamp(want, front + 300 + halfLength, zMax - halfLength);
  const out: PlacedProp[] = [];
  const faceRight = Math.PI / 2;
  const faceLeft = -Math.PI / 2;
  // Beside the furniture: right first, then left; null when there is no room.
  let besideRightUsed = false;
  const beside = (clear: number): Vec3 | null => {
    const rx = f.max[0] + clear + 60;
    if (!besideRightUsed && rx + clear < right - 40) {
      besideRightUsed = true;
      return [rx, 0, clear + 40];
    }
    const lx = f.min[0] - clear - 60;
    if (lx - clear > left + 40) return [lx, 0, clear + 40];
    return null;
  };

  const seen = new Map<PropKind, number>();
  // A short run near the back, so the camera does not cut it at the frame's edge.
  const counterZ = along(front + 1000, COUNTER_LENGTH / 2);
  for (const kind of kinds) {
    const n = seen.get(kind) ?? 0;
    seen.set(kind, n + 1);
    switch (kind) {
      case "sofa": {
        const z = along(front + 1700, 1080);
        out.push({ kind, position: [left + 460, 0, z], rotation: faceRight });
        break;
      }
      case "coffeeTable": {
        const sofa = out.find((p) => p.kind === "sofa");
        if (sofa) out.push({ kind, position: [left + 1450, 0, sofa.position[2]], rotation: faceRight });
        break;
      }
      case "sideTable": {
        // At the sofa's end towards the back wall, when that keeps it clear of the furniture.
        const sofa = out.find((p) => p.kind === "sofa");
        if (!sofa) break;
        const z = sofa.position[2] - 1100 - 320;
        const x = left + 400;
        const clear = z - 260 > front + 150 || x + 260 < f.min[0] - 150;
        if (clear) out.push({ kind, position: [x, 0, z], rotation: 0 });
        break;
      }
      case "rug": {
        const sofa = out.find((p) => p.kind === "sofa" || p.kind === "bed");
        if (sofa?.kind === "bed") out.push({ kind, position: [sofa.position[0] + 300, 0, sofa.position[2] + 500], rotation: 0 });
        else if (sofa) out.push({ kind, position: [left + 1600, 0, sofa.position[2]], rotation: faceRight });
        else out.push({ kind, position: [(f.min[0] + f.max[0]) / 2, 0, front + 1200], rotation: 0 });
        break;
      }
      case "runner":
        out.push({ kind, position: [(f.min[0] + f.max[0]) / 2, 0, front + 1000], rotation: 0 });
        break;
      case "plant": {
        const at = beside(FLOOR_PLANT_SPREAD);
        if (at) out.push({ kind, position: at, rotation: 0.4 });
        break;
      }
      case "floorLamp":
      case "coatRack": {
        const at = beside(220);
        if (at) out.push({ kind, position: at, rotation: 0 });
        break;
      }
      case "counter":
        out.push({ kind, position: [left + 310, 0, counterZ], rotation: faceRight });
        break;
      case "stool":
        out.push({ kind, position: [left + 1820, 0, counterZ + (n === 0 ? -420 : 420)], rotation: faceLeft });
        break;
      case "pendant":
        out.push({ kind, position: [left + 310, height, counterZ], rotation: 0 });
        break;
      case "bowl":
        // At the counter's far end, past the hob (the counter's +X runs towards −Z here).
        out.push({ kind, position: [left + 300, 900, counterZ - COUNTER_LENGTH / 2 + 220], rotation: 0 });
        break;
      case "bed": {
        // Head against the back wall, beside the furniture on its left (as in a bedroom with a wardrobe).
        const x = Math.min(left + 900, f.min[0] - 560 - 800);
        out.push({ kind, position: [x, 0, 1100], rotation: 0 });
        break;
      }
      case "nightstand": {
        const bed = out.find((p) => p.kind === "bed");
        if (bed && bed.position[0] + 800 + 520 < f.min[0]) out.push({ kind, position: [bed.position[0] + 800 + 270, 0, 230], rotation: 0 });
        break;
      }
      case "tableLamp": {
        const on = out.find((p) => p.kind === "nightstand" || p.kind === "desk");
        if (on?.kind === "nightstand") out.push({ kind, position: [on.position[0], 540, on.position[2]], rotation: 0 });
        else if (on) out.push({ kind, position: [left + 200, 750, on.position[2] - 520], rotation: 0 });
        break;
      }
      case "desk": {
        const z = along(front + 1300, 800);
        out.push({ kind, position: [left + 360, 0, z], rotation: faceRight });
        break;
      }
      case "chair": {
        const desk = out.find((p) => p.kind === "desk");
        if (desk) out.push({ kind, position: [left + 1020, 0, desk.position[2] + 80], rotation: faceLeft + 0.25 });
        break;
      }
      case "bench": {
        const z = along(front + 1000, 650);
        out.push({ kind, position: [left + 210, 0, z], rotation: faceRight });
        break;
      }
      case "mirror": {
        const bench = out.find((p) => p.kind === "bench");
        if (bench) out.push({ kind, position: [left + 2, 1050, bench.position[2]], rotation: faceRight });
        break;
      }
    }
  }
  return out;
}

/** Footprint of a prop for collisions: half width (its X), half depth (its Z) about its point, and height. Approximate. */
const PROP_FOOTPRINT: Partial<Record<PropKind, { hx: number; hz: number; h: number }>> = {
  sofa: { hx: 1100, hz: 470, h: 860 },
  coffeeTable: { hx: 550, hz: 300, h: 460 },
  sideTable: { hx: 260, hz: 260, h: 560 },
  plant: { hx: FLOOR_PLANT_SPREAD, hz: FLOOR_PLANT_SPREAD, h: 1600 },
  floorLamp: { hx: 220, hz: 220, h: 1700 },
  coatRack: { hx: 220, hz: 220, h: 1800 },
  counter: { hx: COUNTER_LENGTH / 2 + 20, hz: 320, h: 1500 },
  stool: { hx: 200, hz: 200, h: 760 },
  bed: { hx: 860, hz: 1080, h: 1050 },
  nightstand: { hx: 230, hz: 200, h: 560 },
  desk: { hx: 700, hz: 350, h: 760 },
  chair: { hx: 230, hz: 230, h: 900 },
  bench: { hx: 550, hz: 190, h: 520 },
};

/**
 * What an open front could hit in the room, in room coordinates: the side walls, the back wall, the ceiling and the
 * footprints of the props standing on the floor (rugs, lamps on tables and hanging things are left out).
 */
export function roomObstacles(r: RoomLayout): Box3[] {
  const half = r.width / 2;
  const out: Box3[] = [
    { min: [-half - r.wall, 0, -r.wall], max: [-half, r.height, r.depth] },
    { min: [half, 0, -r.wall], max: [half + r.wall, r.height, r.depth] },
    { min: [-half, 0, -r.wall], max: [half, r.height, 0] },
  ];
  if (r.ceiling) out.push({ min: [-half, r.height, -r.wall], max: [half, r.height + r.wall, r.depth] });
  for (const p of r.props) {
    const b = propBox(p);
    if (b) out.push(b);
  }
  return out;
}

/** What an open front could hit (see `roomObstacles`), as turned boxes: the walls of a plan stand at any angle. */
export function frontObstacles(r: RoomLayout): OBB[] {
  if (!r.plan) return [...roomObstacles({ ...r, props: [] }).map((b) => boxOBB(b.min, b.max)), ...objectObstacles(r.props)];
  const ceiling = boxOBB([-r.width / 2, r.height, -20000], [r.width / 2, r.height + WALL, 20000]);
  return [
    ...r.walls.filter((w) => !w.inner).map(wallBox), ...solids(r.walls, r.obstacles), ceiling,
    ...objectObstacles(r.props),
  ];
}

/** The footprint box of a prop standing on the floor (null for rugs, lamps on tables and hanging things). */
export function propBox(p: PlacedProp): Box3 | null {
  const f = PROP_FOOTPRINT[p.kind];
  if (!f) return null;
  // Turned a quarter: X and Z swap; other turns (a plant) are round enough for the larger half.
  const quarter = Math.abs(Math.sin(p.rotation)) > 0.7;
  const round = Math.abs(Math.sin(2 * p.rotation)) > 0.1;
  const hx = round ? Math.max(f.hx, f.hz) : quarter ? f.hz : f.hx;
  const hz = round ? Math.max(f.hx, f.hz) : quarter ? f.hx : f.hz;
  return { min: [p.position[0] - hx, p.position[1], p.position[2] - hz], max: [p.position[0] + hx, p.position[1] + f.h, p.position[2] + hz] };
}

/** Whether a prop (rugs and runners included, flat on the floor) would stand in a meuble's footprint. */
function propHits(p: PlacedProp, m: OBB): boolean {
  const b = propBox(p) ?? (p.kind === "rug" || p.kind === "runner" ? null : { min: [p.position[0] - 150, p.position[1], p.position[2] - 150] as Vec3, max: [p.position[0] + 150, p.position[1] + 300, p.position[2] + 150] as Vec3 });
  if (!b) return false;
  const box: OBB = { c: [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2], u: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], e: [(b.max[0] - b.min[0]) / 2, (b.max[1] - b.min[1]) / 2, (b.max[2] - b.min[2]) / 2] };
  return obbOverlap(box, m);
}
