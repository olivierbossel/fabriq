import type { CabinetPlacement, ResolvedCabinet, ResolvedNode } from "@timbr/engine";
import { DEPTH_CORNERS, depthRadius, viewOf, CABINET_CORNERS, carcassThickness, isLeft, isTop, resolvedNodes, roundInside } from "@timbr/engine";
import type { Vec3 } from "../preview3d";

/**
 * Shelf styling for Present mode: what stands on the open shelves (books, ceramics, a small plant, lidded boxes) so
 * a render reads like interior photography. Pure and deterministic: the decor of a bay comes from a seed made of the
 * bay's design path, so the same design always gets the same decor. Pictures only: nothing here reaches the design,
 * the parts or the exports. Scene coordinates in mm, as `sceneHandles` (X = x, Y = z up, Z = −y towards the viewer).
 */

/** An open space between a niche's floor (or a shelf) and the shelf (or top) above it. */
export interface Bay {
  /** `<compartment path>#<index from the bottom>`: the seed. */
  key: string;
  x0: number;
  x1: number;
  /** Top face of what the decor stands on. */
  y: number;
  /** Clear height to the board above. */
  height: number;
  /** Back (the back panel's face) and front edge, scene Z (back < front). */
  zBack: number;
  zFront: number;
}

/** Room kept around the decor, mm. */
export const CLEARANCE = { side: 15, top: 30, front: 25, back: 8 } as const;
/** Bays smaller than this stay empty. */
export const MIN_BAY = { width: 150, height: 120, depth: 100 } as const;

export interface Box3 { min: Vec3; max: Vec3 }

/** A standing book: `position` is the middle of its bottom face; `tilt` leans it about Z (top towards −X when > 0). */
export interface BookItem { kind: "book"; position: Vec3; size: Vec3; tilt: number; color: number; bounds: Box3 }
/** A book lying flat, turned by `yaw` about Y. */
export interface LyingBookItem { kind: "lyingBook"; position: Vec3; size: Vec3; yaw: number; color: number; bounds: Box3 }
/** A turned object: vase (shape 0–2) or bowl. */
export interface VesselItem { kind: "vase" | "bowl"; position: Vec3; radius: number; height: number; shape: number; color: number; bounds: Box3 }
export interface PlantItem { kind: "plant"; position: Vec3; radius: number; height: number; seed: number; bounds: Box3 }
export interface BoxItem { kind: "box"; position: Vec3; size: Vec3; yaw: number; color: number; bounds: Box3 }
export type DecorItem = BookItem | LyingBookItem | VesselItem | PlantItem | BoxItem;

/** Spine colours: muted cloth and paper, a few darks, no saturated colour (the furniture stays the subject). */
export const BOOK_COLOURS = ["#e9e3d6", "#d6c7a8", "#b9a17c", "#8e7a5f", "#5f5246", "#3b4552", "#56695f", "#8a4f3c", "#c9b8a0", "#2f3336", "#a8a59a", "#efe8db"] as const;
/** Glazes: off-whites, clay, stone, a smoky green and a charcoal. */
export const CERAMIC_COLOURS = ["#efece4", "#e3dccd", "#c7a78a", "#a99d8c", "#7d8a7a", "#3f3e3b"] as const;
/** Boxes in covered linen: off-white, oatmeal, warm grey, sage. */
export const BOX_COLOURS = ["#e6e0d4", "#cfc6b6", "#9c9a94", "#7f8579"] as const;

/** FNV-1a of a string, as a 32-bit seed. */
export function seedOf(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A small seeded generator (LCG), 0 ≤ x < 1. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * The open bays of the furniture: every leaf compartment with no front over it and no drawers, rail or pull-out, cut
 * by its shelves. Bays above a glass or half-depth shelf, and bays under `MIN_BAY`, are left out. Only cabinets standing
 * square (as the opening fronts).
 */
export function shelfBays(cabinets: readonly ResolvedCabinet[], placements: readonly CabinetPlacement[]): Bay[] {
  const out: Bay[] = [];
  for (const cab of cabinets) {
    const place = placements.find((p) => p.cabinetId === cab.id);
    if (!place || place.rotation !== 0) continue;
    for (const col of cab.columns) {
      for (const node of resolvedNodes(col.root)) {
        if (node.split || node.front || node.coveredBy) continue;
        if (node.elements.some((e) => e.type === "drawers" || e.type === "rail" || e.type === "pullout_shelf")) continue;
        out.push(...nodeBays(node, place, cab));
      }
    }
  }
  return out;
}

/**
 * A bay kept clear of the curves in the cabinet's depth (seen from above or from the side), each cut the way that leaves
 * the most room: its width or its depth beside one seen from above, its height or its depth under the top one; its depth
 * over the bottom one. Cabinet frame, mm (`y` from the front).
 */
export function clearOfDepth(cab: ResolvedCabinet, b: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }): typeof b {
  let o = { ...b };
  const room = (q: typeof b) => Math.max(0, q.x1 - q.x0) * Math.max(0, q.y1 - q.y0) * Math.max(0, q.z1 - q.z0);
  for (const c of DEPTH_CORNERS) {
    const r = depthRadius(cab, c);
    if (!r) continue;
    const front = c.startsWith("front") || c.endsWith("Front");
    const deep = front ? { ...o, y0: Math.max(o.y0, r) } : { ...o, y1: Math.min(o.y1, cab.sideDepth - r) };
    if (deep.y0 === o.y0 && deep.y1 === o.y1) continue;
    const above = viewOf(c) === "plan";
    const beside = above ? (c.endsWith("Left") ? { ...o, x0: Math.max(o.x0, r) } : { ...o, x1: Math.min(o.x1, cab.width - r) }) : { ...o, z1: Math.min(o.z1, cab.height - r) };
    if (above ? beside.x0 === o.x0 && beside.x1 === o.x1 : c.startsWith("top") ? beside.z1 === o.z1 : o.z0 >= cab.baseHeight + r) continue;
    o = !above && c.startsWith("bottom") ? deep : room(beside) > room(deep) ? beside : deep;
  }
  return o;
}

/**
 * The part of a bay's width clear of the cabinet's corners that are round inside (kerf-bent, bent, a large block): a
 * curve takes the corner of the inside, so nothing stands under (or on) it. Cabinet frame, mm.
 */
export function clearOfCurves(cab: ResolvedCabinet, x0: number, x1: number, y0: number, y1: number): [number, number] {
  const t = cab.thickness;
  const inner = { x0: t, x1: cab.width - t, z0: cab.baseHeight + carcassThickness(cab, "bottom"), z1: cab.height - carcassThickness(cab, "top") };
  let [a, b] = [x0, x1];
  for (const c of CABINET_CORNERS) {
    const k = cab.corners?.[c];
    if (!k || !roundInside(k, t)) continue;
    const ri = k.radius - t;
    const [zz0, zz1] = isTop(c) ? [inner.z1 - ri, inner.z1] : [inner.z0, inner.z0 + ri];
    if (y1 <= zz0 || y0 >= zz1) continue;
    if (isLeft(c)) a = Math.max(a, inner.x0 + ri);
    else b = Math.min(b, inner.x1 - ri);
  }
  return [a, b];
}

function nodeBays(node: ResolvedNode, place: CabinetPlacement, cab: ResolvedCabinet): Bay[] {
  const shelves = node.elements.flatMap((e) => (e.type === "shelf" ? [e] : [])).sort((a, b) => a.z - b.z);
  const levels: Array<{ y: number; usable: boolean }> = [{ y: node.z, usable: true }];
  const tops: number[] = [];
  for (const s of shelves) {
    tops.push(s.z - s.thickness / 2);
    levels.push({ y: s.z + s.thickness / 2, usable: !s.glass && s.depth === "full" });
  }
  tops.push(node.z + node.height);
  const bays: Bay[] = [];
  levels.forEach((l, i) => {
    const [a, b] = clearOfCurves(cab, node.x, node.x + node.width, l.y, tops[i]!);
    const { x0, x1, y0, y1, z1 } = clearOfDepth(cab, { x0: a, x1: b, y0: node.y, y1: node.y + node.depth, z0: l.y, z1: tops[i]! });
    const height = z1 - l.y;
    if (!l.usable || height < MIN_BAY.height || x1 - x0 < MIN_BAY.width || y1 - y0 < MIN_BAY.depth) return;
    // Heights are from the cabinet's floor: a cabinet stacked or hung stands `place.z` up.
    bays.push({ key: `${node.path}#${i}`, x0: place.x + x0, x1: place.x + x1, y: place.z + l.y, height, zBack: -(place.y + y1), zFront: -(place.y + y0) });
  });
  return bays;
}

/* Generation ------------------------------------------------------------------------------------- */

type Rnd = () => number;
const between = (r: Rnd, a: number, b: number) => a + (b - a) * r();

/** The space a bay leaves for decor once the clearances are kept. */
interface Space { x0: number; x1: number; y: number; h: number; zb: number; zf: number }

/** A group of items laid out from its own left edge (x = 0) on the bay's floor; `width` along X. */
interface Block { width: number; items: DecorItem[] }

function boxBounds(cx: number, y: number, cz: number, w: number, h: number, d: number, yaw = 0): Box3 {
  const ex = (Math.abs(Math.cos(yaw)) * w + Math.abs(Math.sin(yaw)) * d) / 2;
  const ez = (Math.abs(Math.sin(yaw)) * w + Math.abs(Math.cos(yaw)) * d) / 2;
  return { min: [cx - ex, y, cz - ez], max: [cx + ex, y + h, cz + ez] };
}

/** Moves an item (and its bounds) by `dx` along X. */
function shift(item: DecorItem, dx: number): DecorItem {
  const p: Vec3 = [item.position[0] + dx, item.position[1], item.position[2]];
  const b: Box3 = { min: [item.bounds.min[0] + dx, item.bounds.min[1], item.bounds.min[2]], max: [item.bounds.max[0] + dx, item.bounds.max[1], item.bounds.max[2]] };
  return { ...item, position: p, bounds: b };
}

/** Mirrors an item about x = `axis` (a row of books then leans the other way). */
function mirror(item: DecorItem, axis: number): DecorItem {
  const p: Vec3 = [2 * axis - item.position[0], item.position[1], item.position[2]];
  const b: Box3 = { min: [2 * axis - item.bounds.max[0], item.bounds.min[1], item.bounds.min[2]], max: [2 * axis - item.bounds.min[0], item.bounds.max[1], item.bounds.max[2]] };
  if (item.kind === "book") return { ...item, position: p, bounds: b, tilt: -item.tilt };
  if (item.kind === "lyingBook" || item.kind === "box") return { ...item, position: p, bounds: b, yaw: -item.yaw };
  return { ...item, position: p, bounds: b };
}

/** Depth of a thing in the bay: no deeper than the space, set back from the front edge by a little. */
function depthIn(s: Space, want: number): { d: number; cz: number } {
  const d = Math.min(want, s.zf - s.zb);
  return { d, cz: s.zf - d / 2 };
}

/** Standing books, side by side, the last one sometimes leaning on the others. */
function books(r: Rnd, s: Space, maxWidth: number): Block | null {
  const tallest = Math.min(s.h, 330);
  if (tallest < 140 || maxWidth < 60) return null;
  const base = between(r, 0.7, 0.95) * tallest;
  const depthWant = between(r, 150, 225);
  const items: DecorItem[] = [];
  let x = 0;
  const colourStart = Math.floor(r() * BOOK_COLOURS.length);
  const n = 4 + Math.floor(r() * 11);
  for (let i = 0; i < n; i++) {
    const w = between(r, 16, 44);
    if (x + w > maxWidth) break;
    const h = Math.min(tallest, base * between(r, 0.86, 1.08));
    const { d, cz } = depthIn(s, depthWant * between(r, 0.92, 1));
    const zf = s.zf - between(r, 0, 18);
    const czz = Math.min(cz, zf - d / 2);
    const colour = (colourStart + i * 5 + (r() < 0.3 ? 1 : 0)) % BOOK_COLOURS.length;
    items.push({ kind: "book", position: [x + w / 2, s.y, czz], size: [w, h, d], tilt: 0, color: colour, bounds: boxBounds(x + w / 2, s.y, czz, w, h, d) });
    x += w + between(r, 0, 1.5);
  }
  if (items.length < 3) return null;
  // The last book leans on the row (its top towards it), its foot pulled out a little.
  const last = items[items.length - 1] as BookItem;
  if (r() < 0.45 && last.size[1] < tallest * 0.98) {
    const tilt = between(r, 0.12, 0.24);
    const [w, h, d] = last.size;
    // Corners of the leaning outline, about its bottom middle; lifted so the low corner touches the shelf.
    const corners = [[-w / 2, 0], [w / 2, 0], [-w / 2, h], [w / 2, h]].map(([px, py]) => [px! * Math.cos(tilt) - py! * Math.sin(tilt), px! * Math.sin(tilt) + py! * Math.cos(tilt)]);
    const lift = -Math.min(...corners.map((c) => c[1]!));
    const left = Math.min(...corners.map((c) => c[0]!));
    const right = Math.max(...corners.map((c) => c[0]!));
    const top = Math.max(...corners.map((c) => c[1]!)) + lift;
    // Its foot (the low corner) on the shelf, its face resting on the top edge of the previous book.
    const prev = items[items.length - 2] as BookItem;
    const footX = -(w / 2) * Math.cos(tilt);
    const cx = prev.bounds.max[0] + prev.size[1] * Math.tan(tilt) - footX + 0.5;
    const restsOnIt = prev.size[1] < h * Math.cos(tilt);
    if (restsOnIt && cx + right <= maxWidth && top <= s.h) {
      const cz = last.position[2];
      items[items.length - 1] = { ...last, position: [cx, s.y + lift, cz], tilt, bounds: { min: [cx + left, s.y, cz - d / 2], max: [cx + right, s.y + top, cz + d / 2] } };
      x = cx + right;
    }
  }
  return { width: Math.max(x, ...items.map((i) => i.bounds.max[0])), items };
}

/** Two to five books lying flat, with sometimes a small vessel on top. */
function stack(r: Rnd, s: Space, maxWidth: number): Block | null {
  const length = Math.min(maxWidth, between(r, 160, 245));
  if (length < 120 || s.h < 60) return null;
  const items: DecorItem[] = [];
  let y = s.y;
  const n = 2 + Math.floor(r() * 4);
  const cx = length / 2 + 6;
  const colourStart = Math.floor(r() * BOOK_COLOURS.length);
  let width = 0;
  for (let i = 0; i < n; i++) {
    const t = between(r, 16, 38);
    if (y + t - s.y > s.h * 0.55) break;
    const w = length * between(r, 0.82, 1);
    const { d, cz } = depthIn(s, between(r, 130, 200));
    const yaw = between(r, -0.07, 0.07);
    const b = boxBounds(cx, y, cz - 6, w, t, d, yaw);
    items.push({ kind: "lyingBook", position: [cx, y, cz - 6], size: [w, t, d], yaw, color: (colourStart + i * 7) % BOOK_COLOURS.length, bounds: b });
    width = Math.max(width, b.max[0]);
    y += t;
  }
  if (items.length < 2) return null;
  const room = s.h - (y - s.y);
  if (room > 90 && r() < 0.6) {
    // On the top book: its footprint inside the book's.
    const top = items[items.length - 1] as LyingBookItem;
    const v = vessel(r, { ...s, y, h: room, zb: top.position[2] - top.size[2] / 2, zf: top.position[2] + top.size[2] / 2 }, 0.6);
    if (v && 2 * v.radius <= top.size[0] * 0.9) items.push(shift(v, cx - v.position[0]));
  }
  // Pull the items right if a turned book hangs over the block's left edge.
  const over = Math.min(0, ...items.map((i) => i.bounds.min[0]));
  return { width: width - over, items: over < 0 ? items.map((i) => shift(i, -over)) : items };
}

/** A vase or a bowl standing at x = its radius; `scale` makes it smaller (on a stack). */
function vessel(r: Rnd, s: Space, scale = 1): VesselItem | null {
  const bowl = r() < 0.3;
  const radius = (bowl ? between(r, 65, 105) : between(r, 32, 70)) * scale;
  const height = Math.min(s.h, (bowl ? between(r, 45, 80) : between(r, 110, 290)) * scale);
  const depth = s.zf - s.zb;
  if (height < 40 || 2 * radius > depth) return null;
  const cz = Math.max(s.zb + radius, Math.min(s.zf - radius, (s.zb + s.zf) / 2 + between(r, -0.15, 0.1) * depth));
  return {
    kind: bowl ? "bowl" : "vase", position: [radius, s.y, cz], radius, height, shape: Math.floor(r() * 3), color: Math.floor(r() * CERAMIC_COLOURS.length),
    bounds: { min: [0, s.y, cz - radius], max: [2 * radius, s.y + height, cz + radius] },
  };
}

/** A small potted plant; its leaves reach out to `radius` × 1.8. */
function plant(r: Rnd, s: Space): PlantItem | null {
  const height = Math.min(s.h, between(r, 170, 320));
  const pot = between(r, 42, 62);
  const reach = pot * 1.8;
  if (height < 130 || 2 * reach > s.zf - s.zb) return null;
  const cz = (s.zb + s.zf) / 2;
  return { kind: "plant", position: [reach, s.y, cz], radius: pot, height, seed: Math.floor(r() * 1e9), bounds: { min: [0, s.y, cz - reach], max: [2 * reach, s.y + height, cz + reach] } };
}

/** A lidded box in covered linen. */
function container(r: Rnd, s: Space, maxWidth: number): BoxItem | null {
  const w = Math.min(maxWidth, between(r, 150, 300));
  const h = Math.min(s.h, between(r, 90, 200));
  if (w < 120 || h < 70) return null;
  const { d, cz } = depthIn(s, between(r, 180, 280));
  const yaw = between(r, -0.04, 0.04);
  const b = boxBounds(w / 2, s.y, cz - 4, w, h, d, yaw);
  const color = Math.floor(r() * BOX_COLOURS.length);
  if (b.min[2] < s.zb || b.max[2] > s.zf) return { kind: "box", position: [w / 2, s.y, cz - 4], size: [w, h, d], yaw: 0, color, bounds: boxBounds(w / 2, s.y, cz - 4, w, h, d) };
  const over = -Math.min(0, b.min[0]);
  return { kind: "box", position: [w / 2 + over, s.y, cz - 4], size: [w, h, d], yaw, color, bounds: { min: [b.min[0] + over, b.min[1], b.min[2]], max: [b.max[0] + over, b.max[1], b.max[2]] } };
}

const single = (item: DecorItem | null): Block | null => (item ? { width: item.bounds.max[0], items: [item] } : null);

/**
 * The decor of one bay, from its seed: one of a few compositions (a row of books with an object, a stack with a
 * vessel, a group of ceramics with a plant, boxes), or nothing for about one bay in six. Blocks go side by
 * side from one end, filling at most about 85 % of the width, each inside the bay and its clearances.
 */
export function bayDecor(bay: Bay): DecorItem[] {
  const r = seeded(seedOf(bay.key));
  const s: Space = {
    x0: bay.x0 + CLEARANCE.side, x1: bay.x1 - CLEARANCE.side, y: bay.y, h: bay.height - CLEARANCE.top,
    zb: bay.zBack + CLEARANCE.back, zf: bay.zFront - CLEARANCE.front,
  };
  const width = s.x1 - s.x0;
  if (width < MIN_BAY.width - 2 * CLEARANCE.side || s.h < MIN_BAY.height - CLEARANCE.top || s.zf - s.zb < 60) return [];
  const roll = r();
  if (roll < 0.16) return [];
  const budget = width * between(r, 0.6, 0.85);
  const plan: Array<(room: number) => Block | null> = [];
  const tall = s.h >= 180;
  if (roll < 0.5 && tall) {
    plan.push((room) => books(r, s, Math.min(room, width * between(r, 0.4, 0.62))));
    plan.push(r() < 0.5 ? () => single(vessel(r, s)) : () => single(plant(r, s)));
    if (r() < 0.4) plan.push((room) => stack(r, s, room));
  } else if (roll < 0.66) {
    plan.push((room) => stack(r, s, room));
    plan.push(() => single(r() < 0.6 ? vessel(r, s) : plant(r, s)));
  } else if (roll < 0.84) {
    const n = 1 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) plan.push(() => single(vessel(r, s)));
    if (tall && r() < 0.6) plan.push(() => single(plant(r, s)));
  } else {
    plan.push((room) => single(container(r, s, room)));
    if (r() < 0.5) plan.push((room) => single(container(r, s, room)));
  }

  const out: DecorItem[] = [];
  let x = 0;
  for (const make of plan) {
    const room = budget - x;
    if (room < 60) break;
    const block = make(room);
    if (!block || x + block.width > width) continue;
    out.push(...block.items.map((i) => shift(i, s.x0 + x)));
    x += block.width + between(r, 25, 70);
  }
  // From the left or from the right.
  const fromRight = r() < 0.5;
  const placed = fromRight ? out.map((i) => mirror(i, (s.x0 + s.x1) / 2)) : out;
  // Set backs and turns may push a corner past the back or the front: slide it in, or leave it out.
  return placed.flatMap((i) => {
    const dz = i.bounds.min[2] < s.zb ? s.zb - i.bounds.min[2] : i.bounds.max[2] > s.zf ? s.zf - i.bounds.max[2] : 0;
    if (i.bounds.max[2] - i.bounds.min[2] > s.zf - s.zb) return [];
    return [dz === 0 ? i : {
      ...i, position: [i.position[0], i.position[1], i.position[2] + dz] as Vec3,
      bounds: { min: [i.bounds.min[0], i.bounds.min[1], i.bounds.min[2] + dz] as Vec3, max: [i.bounds.max[0], i.bounds.max[1], i.bounds.max[2] + dz] as Vec3 },
    }];
  });
}

const PLANT_BAYS = 8;
/** Shelf plants one piece of furniture gets: one, two from `PLANT_BAYS` bays up. More reads as generated. */
export const plantBudget = (bays: number): number => (bays >= PLANT_BAYS ? 2 : 1);

/**
 * The decor of every open bay of the furniture. Bays are walked in key order; once the plant budget is spent, a later
 * plant becomes a vase standing where it was (smaller than the plant, so still inside the bay).
 */
export function furnitureDecor(cabinets: readonly ResolvedCabinet[], placements: readonly CabinetPlacement[]): DecorItem[] {
  const bays = [...shelfBays(cabinets, placements)].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  let plants = plantBudget(bays.length);
  return bays.flatMap(bayDecor).map((i) => {
    if (i.kind !== "plant") return i;
    if (plants > 0) { plants--; return i; }
    return asVase(i);
  });
}

function asVase(p: PlantItem): VesselItem {
  const radius = p.radius * 1.05;
  const height = Math.max(110, p.height * 0.75);
  const [x, y, z] = p.position;
  return {
    kind: "vase", position: [x, y, z], radius, height, shape: p.seed % 3, color: p.seed % CERAMIC_COLOURS.length,
    bounds: { min: [x - radius, y, z - radius], max: [x + radius, y + height, z + radius] },
  };
}
