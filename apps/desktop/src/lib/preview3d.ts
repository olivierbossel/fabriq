import { turnedBox, type Board, type PartLayout, type PlacedPart } from "@timbr/engine";
import type { FrontMotion } from "./editor/motion";

/**
 * Pure helpers of the 3D preview, kept free of three.js so they are tested and loaded without it.
 *
 * The engine's layout uses x = width, y = depth (front face 0, fronts at negative y), z = height. The scene uses
 * three.js conventions: X right, Y up, Z towards the viewer. So X = x, Y = z, Z = -y; units stay millimetres.
 */
export type Vec3 = [number, number, number];

export const FALLBACK_BOARD_COLOR = "#d6d2c9";
/** What closes a niche: what "Hide fronts" takes away. Fillers and fascias are boards of the unit, and stay. */
export const FRONT_ROLES: ReadonlySet<string> = new Set(["door", "flap", "front_panel", "drawer_front"]);
const DRAWER_BOX_ROLES: ReadonlySet<string> = new Set(["drawer_side", "drawer_box_end", "drawer_bottom"]);

/** Centre and size of a placed part in scene coordinates. */
export function sceneBox(p: PlacedPart): { center: Vec3; size: Vec3 } {
  return { center: [p.x + p.dx / 2, p.z + p.dz / 2, -(p.y + p.dy / 2)], size: [p.dx, p.dz, p.dy] };
}

/** A scene point of a cabinet as built square, moved to where the cabinet's turn in the room puts it. */
export function turnedPoint(v: Vec3, place: { x: number; y: number; rotation: 0 | 90 | 180 | 270 }): Vec3 {
  if (place.rotation === 0) return v;
  const b = turnedBox({ x: v[0], y: -v[2], dx: 0, dy: 0 }, place.x, place.y, place.rotation);
  return [b.x, v[1], -b.y];
}

/** The decor colour of a board, or the neutral fallback that shows the data is missing (Board Is Data rule). */
export function boardColor(boards: readonly Board[], boardId: string): string {
  return boards.find((b) => b.id === boardId)?.color ?? FALLBACK_BOARD_COLOR;
}

/** Mix two #rrggbb colours: `k` = 0 gives `a`, 1 gives `b`. */
export function mixColor(a: string, b: string, k: number): string {
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `#${[0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * k).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Bounds of the whole layout in scene coordinates, with every part at its exploded position when `exploded`, and the
 * fronts given in `open` fully open (a door turned about its hinge, a drawer pulled out), so an open front is framed too.
 */
export function sceneBounds(layout: PartLayout, exploded = false, open?: ReadonlyMap<string, FrontMotion>): { min: Vec3; max: Vec3 } {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  const add = (v: Vec3) => {
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i]!, v[i]!);
      max[i] = Math.max(max[i]!, v[i]!);
    }
  };
  for (const p of layout.parts) {
    const { center, size } = sceneBox(p);
    const off = exploded ? explodeOffset(p, layout) : [0, 0, 0];
    for (let i = 0; i < 3; i++) center[i] = center[i]! + off[i]!;
    const motion = open?.get(p.source);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const corner: Vec3 = [center[0] + (sx * size[0]) / 2, center[1] + (sy * size[1]) / 2, center[2] + (sz * size[2]) / 2];
      add(motion ? openPoint(corner, motion) : corner);
    }
  }
  if (!layout.parts.length) return { min: [0, 0, 0], max: [0, 0, 0] };
  // A cabinet stands on its floor (its origin), below its lowest board when it is on feet: the feet count.
  for (const c of layout.cabinets ?? []) min[1] = Math.min(min[1], c.z);
  return { min, max };
}

/**
 * What a click on a piece of the 3D view does: it picks the piece (the grain arrow and the bar act on it) and selects
 * it; a front that opens, with the fronts open, is only opened or shut: neither picked nor selected, so nothing stays
 * marked on it once the selection is gone.
 */
export function clickOutcome(opensFront: boolean): { pick: boolean; select: boolean } {
  return opensFront ? { pick: false, select: false } : { pick: true, select: true };
}

/** Where a point of a front ends up once it is fully open (the same turn or slide as the 3D view's front groups). */
export function openPoint(v: Vec3, m: FrontMotion): Vec3 {
  if (m.kind === "slide") return [v[0], v[1], v[2] + m.distance];
  const [px, py, pz] = m.pivot;
  const [dx, dy, dz] = [v[0] - px, v[1] - py, v[2] - pz];
  const c = Math.cos(m.angle);
  const s = Math.sin(m.angle);
  // three.js rotation matrices about Y and X.
  return m.axis === "y" ? [px + dx * c + dz * s, py + dy, pz - dx * s + dz * c] : [px + dx, py + dy * c - dz * s, pz + dy * s + dz * c];
}

/** Directions from the target to the camera of the preset views. */
export const VIEW_DIRECTIONS = {
  front: [0, 0.08, 1] as Vec3,
  threeQuarter: [0.5, 0.32, 1] as Vec3,
  side: [1, 0.12, 0.08] as Vec3,
  top: [0, 1, 0.0001] as Vec3,
} as const;
export type ViewPreset = keyof typeof VIEW_DIRECTIONS;

/** The layout restricted to one cabinet (to frame it). */
export function cabinetLayout(layout: PartLayout, cabinetId: string | null | undefined): PartLayout {
  if (!cabinetId) return layout;
  const parts = layout.parts.filter((p) => p.cabinetId === cabinetId);
  return parts.length ? { cabinets: layout.cabinets.filter((c) => c.cabinetId === cabinetId), parts } : layout;
}

/**
 * Initial camera: from front-right and slightly above, looking at the centre of the layout, just far enough for the
 * eight corners of its bounds to fit the vertical field of view and the horizontal one given by `aspect`.
 */
export function fitCamera(layout: PartLayout, fovDeg: number, aspect: number, exploded = false, margin = 1.08, direction: Vec3 = VIEW_DIRECTIONS.threeQuarter, open?: ReadonlyMap<string, FrontMotion>): { position: Vec3; target: Vec3; near: number; far: number } {
  const { min, max } = sceneBounds(layout, exploded, open);
  const target: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const tanV = Math.tan((fovDeg * Math.PI) / 360);
  const tanH = tanV * Math.max(0.1, aspect);
  // Camera frame: d points from the target to the camera, r to the right, u up.
  const d = norm(direction);
  // Straight from above, "up" on screen is away from the viewer.
  const r = norm(Math.abs(d[1]) > 0.999 ? [1, 0, 0] : cross([0, 1, 0], d));
  const u = cross(d, r);
  let distance = 1;
  for (const cx of [min[0], max[0]]) {
    for (const cy of [min[1], max[1]]) {
      for (const cz of [min[2], max[2]]) {
        const v: Vec3 = [cx - target[0], cy - target[1], cz - target[2]];
        const w = dot(v, d);
        distance = Math.max(distance, w + Math.abs(dot(v, r)) / tanH, w + Math.abs(dot(v, u)) / tanV);
      }
    }
  }
  distance *= margin;
  const position: Vec3 = [target[0] + d[0] * distance, target[1] + d[1] * distance, target[2] + d[2] * distance];
  return { position, target, near: distance / 100, far: distance * 10 };
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a);
  return [a[0] / l, a[1] / l, a[2] / l];
};

/**
 * Offset of a part in the exploded view, in scene coordinates: sides apart, top up, base down, back away, shelves,
 * drawer boxes and fronts forward (fronts furthest), cabinets spread apart. Uprights and fixed shelves stay.
 */
export function explodeOffset(p: PlacedPart, layout: PartLayout): Vec3 {
  const ci = layout.cabinets.findIndex((c) => c.cabinetId === p.cabinetId);
  const cab = layout.cabinets[ci];
  if (!cab) return [0, 0, 0];
  const e = Math.max(120, 0.12 * Math.max(...layout.cabinets.map((c) => Math.max(c.width, c.height))));
  const spread = ci * 2.5 * e;
  const forward = (k: number): Vec3 => [spread, 0, k * e];
  switch (p.role) {
    case "side":
      return [spread + (p.x + p.dx / 2 < cab.x + cab.width / 2 ? -e : e), 0, 0];
    case "top":
      return [spread, e, 0];
    case "bottom":
      return [spread, -0.4 * e, 0];
    case "plinth":
      return [spread, -0.9 * e, 0];
    case "back":
      return [spread, 0, -e];
    case "adjustable_shelf":
      return forward(0.5);
    case "door":
    case "drawer_front":
      return forward(2);
    default:
      return DRAWER_BOX_ROLES.has(p.role) ? forward(1.2) : [spread, 0, 0];
  }
}

/** One step of the exploded-view animation towards `target` (0 or 1); reduced motion jumps straight there. */
export function stepProgress(current: number, target: number, dtSeconds: number, reducedMotion: boolean, durationSeconds = 0.25): number {
  if (reducedMotion || durationSeconds <= 0) return target;
  const step = dtSeconds / durationSeconds;
  return target > current ? Math.min(target, current + step) : Math.max(target, current - step);
}

/**
 * Whether the editor's camera frames the cabinet again. `forced`: the user asked for it (Fit, a view preset) or the
 * focused cabinet changed; otherwise (fronts opened, exploded view, resize, new dimensions) only when the camera has
 * not been moved by hand since the last fit.
 */
export function shouldRefit(forced: boolean, movedSinceFit: boolean): boolean {
  return forced || !movedSinceFit;
}
