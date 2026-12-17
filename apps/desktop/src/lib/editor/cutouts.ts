import { moveCutout, resolvedNodes, type CompanyProfile, type Design, type DesignRef, type EditResult, type ResolvedCabinet } from "@timbr/engine";
import { clamp, snapValue } from "./snap";

/** A hole in the back, where it is on the cabinet's front (mm): its centre and its size. */
export interface HoleTarget {
  ref: DesignRef;
  path: string;
  x: number;
  z: number;
  w: number;
  h: number;
}

/** A niche with a back: a hole can go there. */
interface HoleNiche {
  ref: DesignRef;
  x: number;
  z: number;
  w: number;
  h: number;
}

/** The holes in the back of a cabinet, and the niches they can be in. */
export function holeTargets(cab: ResolvedCabinet): { holes: HoleTarget[]; niches: HoleNiche[] } {
  const holes: HoleTarget[] = [];
  const niches: HoleNiche[] = [];
  for (const col of cab.columns) {
    for (const n of resolvedNodes(col.root)) {
      const ref: DesignRef = { cabinetId: cab.id, columnId: col.id, nodeId: n.id };
      if (!n.split && (cab.back.kind !== "none" || n.elements.some((e) => e.type === "back"))) niches.push({ ref, x: n.x, z: n.z, w: n.width, h: n.height });
      for (const e of n.elements) {
        if (e.type === "cutout" && e.panel === "back") holes.push({ ref: { ...ref, elementId: e.id }, path: e.path, x: n.x + e.u, z: n.z + e.v, w: e.width, h: e.height });
      }
    }
  }
  return { holes, niches };
}

export interface PlacedHole {
  /** The niche it lands in. */
  niche: DesignRef;
  /** Its centre from the niche's left and bottom. */
  u: number;
  v: number;
  width: number;
  height: number;
}

/**
 * Where a hole goes when its centre is dragged to `x`, `z`: the niche there (the nearest one over a board or outside),
 * whole inside it. The niche's middle, the distance holes keep to the edges and the other holes' centre lines attract it.
 */
export function placeHole(cab: ResolvedCabinet, hole: HoleTarget, x: number, z: number, o: { edge: number; tolerance?: number; free?: boolean }): PlacedHole | null {
  const { holes, niches } = holeTargets(cab);
  let best: HoleNiche | null = null;
  let distance = Infinity;
  for (const n of niches) {
    const home = n.ref.columnId === hole.ref.columnId && n.ref.nodeId === hole.ref.nodeId;
    if (!home && (hole.w > n.w || hole.h > n.h)) continue;
    const d = Math.hypot(x - clamp(x, n.x, n.x + n.w), z - clamp(z, n.z, n.z + n.h));
    if (d < distance) {
      distance = d;
      best = n;
    }
  }
  if (!best) return null;
  const n = best;
  const others = holes.filter((k) => k.path !== hole.path);
  const along = (raw: number, total: number, size: number, lines: number[]) => {
    const half = size / 2;
    if (size > total) return Math.round(total * 5) / 10;
    return snapValue(raw, { min: half, max: total - half, targets: [total / 2, half + o.edge, total - half - o.edge, ...lines], tolerance: o.tolerance, free: o.free }).value;
  };
  return {
    niche: n.ref,
    u: along(x - n.x, n.w, hole.w, others.map((k) => k.x - n.x)),
    v: along(z - n.z, n.h, hole.h, others.map((k) => k.z - n.z)),
    width: n.w,
    height: n.h,
  };
}

/** Moves the hole `ref` by `dx`, `dz` mm, into the next niche when its centre leaves its own. The design itself when `ref` is no hole in a back. */
export function nudgeHole(design: Design, cab: ResolvedCabinet, ref: DesignRef, dx: number, dz: number, profile: CompanyProfile): EditResult {
  const hole = holeTargets(cab).holes.find((k) => k.ref.columnId === ref.columnId && k.ref.nodeId === ref.nodeId && k.ref.elementId === ref.elementId);
  const to = hole && placeHole(cab, hole, hole.x + dx, hole.z + dz, { edge: profile.construction.limits.cutoutEdgeDistance, free: true });
  return to ? moveCutout(design, ref, to.niche, to.u, to.v) : { design };
}
