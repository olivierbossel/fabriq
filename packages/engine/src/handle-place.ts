import type { ResolvedHandle } from "./normalize.ts";
import type { CabinetCorner } from "./design.ts";
import { MachiningSchema } from "./profile.ts";
import { round1 } from "./units.ts";

/**
 * Where a handle sits on its front: one placement for the drawing, the 3D view, the documents and the drilling, so the
 * holes are where the handle is drawn.
 *
 * A preset puts it (`position`, `orientation`), then the handle's `offset` moves it: on doors `x` goes from the free
 * edge towards the hinges (a left and a right door with the same offset are mirrored), on flaps and drawers `x` goes
 * right; `z` goes up. An edge pull only moves along its edge. The handle and its holes stay on the front: an offset
 * that would take them off stops at the edge, and `offset` gives the one in use.
 */

/** Half length of a bar drawn without hole spacing, mm (a 160 mm bar). */
export const HANDLE_HALF = 80;
/** A drawer handle's distance below the front's top edge, mm. */
export const DRAWER_HANDLE_DROP = 45;
/** A door handle at the top or bottom: its distance from that end, at most (a third of the door when shorter). */
export const DOOR_HANDLE_END = 150;
/** An edge pull sits right at the edge, mm. */
export const EDGE_DROP = 8;
/** The default handle machining (`profile.machining.handles`): a resolved handle only carries other values. */
export const HANDLE_MACHINING = MachiningSchema.parse({}).handles;

/** The front a handle is on, in the cabinet's frame (x from its left outer face, z from the floor). */
export interface HandleFrame {
  kind: "door" | "flap" | "drawer";
  x: number;
  z: number;
  width: number;
  height: number;
  /** Edge carrying the hinges of a door or a flap. */
  hinge?: "left" | "right" | "top" | "bottom" | null;
  /** A door under a sloped top: height of its free edge (default `height`). */
  freeHeight?: number;
  /** A leaf that follows the cabinet's rounded corners (corners.ts `leafCorners`): its radius by corner. */
  corners?: Partial<Record<CabinetCorner, number>> | undefined;
}

export interface HandlePlace {
  /** Centre of the handle. */
  x: number;
  z: number;
  direction: "vertical" | "horizontal";
  /** Half its drawn length (0 for a knob). */
  half: number;
  /** Centres of the holes through the front: two for a bar with a hole spacing, one for a knob, none without hardware. */
  holes: Array<[number, number]>;
  /** Centre of the preset, before the offset: where a reset puts it back. */
  preset: { x: number; z: number };
  /** The offset in use (after the front's edges stopped it), in the handle's own sense. */
  offset: { x: number; z: number };
  /** Which way +x of the offset goes in the cabinet's frame: −1 on a door hinged on the left. */
  sense: 1 | -1;
}

/** Places a handle on its front; null when the front has none (push to open, nothing). */
export function placeHandle(frame: HandleFrame, h: ResolvedHandle): HandlePlace | null {
  if (h.kind !== "model" && h.kind !== "predrill") return null;
  const style = h.style ?? "bar";
  const s = h.holeSpacing ?? 0;
  const ed = h.inset ?? HANDLE_MACHINING.edgeDistance;
  const r = (h.holeDiameter ?? HANDLE_MACHINING.diameter) / 2;
  const { x, z, width: w, height } = frame;
  const half = style === "knob" ? 0 : style === "edge" ? Math.min(150, w / 3) : Math.max(HANDLE_HALF, s / 2);

  let dir: "vertical" | "horizontal";
  let px: number;
  let pz: number;
  let sense: 1 | -1 = 1;
  let top = z + height;
  if (frame.kind === "door" && (frame.hinge === "left" || frame.hinge === "right")) {
    const freeH = frame.freeHeight ?? height;
    top = z + freeH;
    const freeX = frame.hinge === "left" ? x + w : x;
    sense = frame.hinge === "left" ? -1 : 1;
    dir = h.orientation === "horizontal" ? "horizontal" : "vertical";
    // A vertical bar too long for its door lies across it.
    if (dir === "vertical" && style === "bar" && s && freeH < s + 2 * ed) dir = "horizontal";
    const inset = style === "edge" ? EDGE_DROP : ed;
    // A horizontal bar lies along the free edge's side of the door, all of it on the door.
    const along = dir === "horizontal" ? Math.min(half, Math.max(0, w / 2 - inset)) : 0;
    px = freeX + sense * (inset + along);
    const end = Math.min(DOOR_HANDLE_END, freeH / 3);
    pz = h.position === "top" ? z + freeH - end : h.position === "bottom" ? z + end : z + freeH / 2;
  } else if (frame.kind === "flap" || frame.kind === "door") {
    // A flap: at the free edge, the middle of its width.
    dir = h.orientation === "vertical" ? "vertical" : "horizontal";
    const inset = style === "edge" ? EDGE_DROP : ed;
    px = x + w / 2;
    pz = frame.hinge === "bottom" ? z + height - inset : z + inset;
  } else {
    dir = h.orientation === "vertical" ? "vertical" : "horizontal";
    px = x + w / 2;
    pz = style === "edge" ? z + height - EDGE_DROP
      : h.position === "middle" ? z + height / 2
      : h.position === "bottom" ? z + DRAWER_HANDLE_DROP
      : z + height - Math.min(DRAWER_HANDLE_DROP, height / 2);
  }

  let ox = h.offset?.x ?? 0;
  let oz = h.offset?.z ?? 0;
  if (style === "edge") {
    if (dir === "vertical") ox = 0;
    else oz = 0;
  }
  // The handle and its holes stay on the front; a front too small for it gets it in its middle.
  const reach = Math.max(half, s / 2 + r);
  const keep = (v: number, lo: number, hi: number, margin: number) => (hi - lo < 2 * margin ? (lo + hi) / 2 : Math.min(hi - margin, Math.max(lo + margin, v)));
  const cx = keep(px + sense * ox, x, x + w, dir === "horizontal" ? reach : r);
  const cz = clearOfCurves(frame, cx, keep(pz + oz, z, top, dir === "vertical" ? reach : r), dir === "vertical" ? 0 : reach - r, dir === "vertical" ? reach - r : 0, r);

  const holes: Array<[number, number]> = [];
  if (h.hardwareId) {
    const at: Array<[number, number]> = !s ? [[cx, cz]] : dir === "vertical" ? [[cx, cz - s / 2], [cx, cz + s / 2]] : [[cx - s / 2, cz], [cx + s / 2, cz]];
    for (const [ax, az] of at) holes.push([keep(ax, x, x + w, r), keep(az, z, top, r)]);
  }
  return {
    x: cx, z: cz, direction: dir, half, holes, sense,
    preset: { x: px, z: pz },
    offset: { x: round1(sense * (cx - px)), z: round1(cz - pz) },
  };
}

/**
 * The height nearest to `cz` where a handle reaching `hx` and `hz` either side of its centre stays, with `margin` round
 * its holes, inside the rounded corners of its leaf. A leaf with curves at both ends too close together takes the middle.
 */
function clearOfCurves(f: HandleFrame, cx: number, cz: number, hx: number, hz: number, margin: number): number {
  if (!f.corners) return cz;
  let lo = -Infinity;
  let hi = Infinity;
  for (const [k, rad] of Object.entries(f.corners) as Array<[CabinetCorner, number]>) {
    const left = k.endsWith("Left");
    // The handle's end nearest to the corner's side, from that side.
    const dx = left ? cx - hx - f.x : f.x + f.width - (cx + hx);
    if (dx >= rad) continue;
    const inside = Math.max(0, rad - margin);
    const up = Math.sqrt(Math.max(0, inside * inside - (rad - dx) * (rad - dx)));
    if (k.startsWith("top")) hi = Math.min(hi, f.z + f.height - rad + up - hz);
    else lo = Math.max(lo, f.z + rad - up + hz);
  }
  return lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, cz));
}

/** The handle as a segment, for drawing: its two ends (the same point for a knob). */
export function handleSegment(p: Pick<HandlePlace, "x" | "z" | "direction" | "half">): { x1: number; z1: number; x2: number; z2: number } {
  return p.direction === "vertical"
    ? { x1: p.x, z1: p.z + p.half, x2: p.x, z2: p.z - p.half }
    : { x1: p.x - p.half, z1: p.z, x2: p.x + p.half, z2: p.z };
}
