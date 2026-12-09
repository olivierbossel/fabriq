import type { FurniturePlacement, Room } from "@timbr/project-file";
import type { Vec3 } from "../preview3d";
import { ROOM_SPECS, type PropKind } from "./presets";

/**
 * The room the furniture is presented in, built from the preset, the room parameters and the furniture's bounds. Pure
 * (no three.js). Scene coordinates in mm: X across the room (0 in the middle), Y up from the floor, Z from the back
 * wall's face (0) towards the camera; the room is open on the camera side.
 */

export interface Box3 { min: Vec3; max: Vec3 }

export interface PlacedProp {
  kind: PropKind;
  /** The point of the prop on the floor (or on the surface it stands on), mm. */
  position: Vec3;
  /** Turn about Y, radians: 0 faces +Z (the camera), π/2 faces +X. */
  rotation: number;
}

export interface RoomLayout {
  width: number;
  depth: number;
  height: number;
  /** Thickness of the walls (the window reveal shows it). */
  wall: number;
  /** Added to the furniture's scene coordinates: snapped to the back wall, on the floor, centred plus the offset. */
  translate: Vec3;
  /** The furniture's bounds once placed. */
  furniture: Box3;
  /** The offset actually used (kept inside the room). */
  offset: number;
  /** The window in the right wall (x = width / 2): from z0 to z1 along the wall, y0 to y1 high. */
  window: { z0: number; z1: number; y0: number; y1: number } | null;
  /** The door opening in the left wall. */
  door: { z0: number; z1: number; height: number } | null;
  skirting: { height: number; thickness: number } | null;
  ceiling: boolean;
  studio: boolean;
  props: PlacedProp[];
}

export const WALL = 160;
/** Length of the kitchen counter prop along its wall (sink, crock and hob side by side). */
export const COUNTER_LENGTH = 1800;
/** How far the floor plant's stems and leaves reach from its pot's axis, mm; it stands that far (plus a gap) from the furniture. */
export const FLOOR_PLANT_SPREAD = 380;
export const SKIRTING = { height: 70, thickness: 12 } as const;
/** Space left between the furniture's back and the wall (over the skirting). */
export const BACK_GAP = SKIRTING.thickness + 3;

const clamp = (v: number, lo: number, hi: number) => (hi < lo ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));

/**
 * Lays out the room. `bounds` are the furniture's scene bounds as built (any origin); `minDepth` asks for room in front
 * of the furniture for the camera (from the camera framing).
 */
export function roomLayout(room: Room, placement: FurniturePlacement, bounds: Box3, minDepth = 0): RoomLayout {
  const spec = ROOM_SPECS[room.preset];
  const fw = Math.max(0, bounds.max[0] - bounds.min[0]);
  const fh = Math.max(0, bounds.max[1] - bounds.min[1]);
  const fd = Math.max(0, bounds.max[2] - bounds.min[2]);

  const width = room.width ?? Math.max(spec.width, Math.ceil((fw + 2 * spec.side) / 100) * 100);
  const depth = room.depth ?? Math.max(spec.depth, Math.ceil((BACK_GAP + fd + Math.max(spec.front, minDepth)) / 100) * 100);
  const height = Math.max(room.height, Math.ceil((fh + 100) / 10) * 10);

  // Along the back wall, kept inside the side walls.
  const half = Math.max(0, (width - fw) / 2 - 20);
  const offset = clamp(placement.offset, -half, half);
  const translate: Vec3 = [
    -(bounds.min[0] + bounds.max[0]) / 2 + offset,
    -bounds.min[1],
    BACK_GAP - bounds.min[2],
  ];
  const furniture: Box3 = {
    min: [bounds.min[0] + translate[0], 0, BACK_GAP],
    max: [bounds.max[0] + translate[0], fh, BACK_GAP + fd],
  };

  const win = room.window
    ? (() => {
      const w = Math.min(1600, Math.max(900, depth * 0.38));
      const c = clamp(depth * 0.5, w / 2 + 300, depth - w / 2 - 300);
      return { z0: c - w / 2, z1: c + w / 2, y0: 850, y1: Math.min(height - 300, 2300) };
    })()
    : null;
  const door = room.door ? { z0: depth - 1300, z1: depth - 400, height: Math.min(2050, height - 150) } : null;

  return {
    width, depth, height, wall: WALL, translate, furniture, offset, window: win, door,
    skirting: spec.studio ? null : { ...SKIRTING },
    ceiling: !spec.studio,
    studio: !!spec.studio,
    props: room.props ? placeProps(spec.props, { width, depth, height, furniture, door }) : [],
  };
}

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
    const f = PROP_FOOTPRINT[p.kind];
    if (!f) continue;
    // Turned a quarter: X and Z swap; other turns (a plant) are round enough for the larger half.
    const quarter = Math.abs(Math.sin(p.rotation)) > 0.7;
    const round = Math.abs(Math.sin(2 * p.rotation)) > 0.1;
    const hx = round ? Math.max(f.hx, f.hz) : quarter ? f.hz : f.hx;
    const hz = round ? Math.max(f.hx, f.hz) : quarter ? f.hx : f.hz;
    out.push({ min: [p.position[0] - hx, p.position[1], p.position[2] - hz], max: [p.position[0] + hx, p.position[1] + f.h, p.position[2] + hz] });
  }
  return out;
}
