import { cabinetYs, depthPositionOf } from "./depth-position.ts";
import type { Design } from "./design.ts";
import { setDepthPosition } from "./edit.ts";
import { boxesOf, crossing } from "./overlaps.ts";
import type { CompanyProfile } from "./profile.ts";
import { round1 } from "./units.ts";

/**
 * Sliding one cabinet front to back by hand (its handle in the 3D view). Distances are from the furniture's front line
 * to the cabinet's front, mm, towards the wall (see depth-position.ts).
 */

/** As far back as a cabinet can be set. */
const SET_BACK_MAX = 2000;

export interface CabinetDepthState {
  choice: "front" | "back" | "set";
  at: number;
  /** As far forward and back as it goes: the front line, and any cabinet in its way. */
  min: number;
  max: number;
  /** Where its front or its back is in line with another cabinet's, or its front with the front line. */
  stops: number[];
}

/** Where a cabinet stands in depth and how far it can slide. Null for one alone (nothing to line up with) or turned. */
export function cabinetDepth(design: Design, cabinetId: string, profile: CompanyProfile): CabinetDepthState | null {
  const cab = design.cabinets.find((c) => c.id === cabinetId);
  if (!cab || cab.placement?.rotation || design.cabinets.length < 2) return null;
  const ys = cabinetYs(design);
  const at = ys.get(cabinetId)!;
  const others = design.cabinets.filter((c) => c.id !== cabinetId);
  // One dragged in front of the line can stay there.
  let min = Math.min(0, at);
  let max = Math.max(SET_BACK_MAX, at);
  const boxes = boxesOf(design, profile);
  for (const p of boxes.get(cabinetId)!) for (const o of others) for (const q of boxes.get(o.id)!) {
    // Already in the same place: it does not stop it.
    if (!crossing(p, q, "x") || !crossing(p, q, "z") || crossing(p, q, "y")) continue;
    if (q.y0 + q.y1 > p.y0 + p.y1) max = Math.min(max, Math.max(at, round1(at + q.y0 - p.y1)));
    else min = Math.max(min, Math.min(at, round1(at + q.y1 - p.y0)));
  }
  const lines = others.filter((c) => !c.placement?.rotation).flatMap((c) => [ys.get(c.id)!, round1(ys.get(c.id)! + c.depth - cab.depth)]);
  const stops = [...new Set([0, ...lines])].filter((y) => y >= min && y <= max).sort((a, b) => a - b);
  const pos = depthPositionOf(cab);
  return { choice: typeof pos === "string" ? pos : "set", at, min, max, stops };
}

/**
 * Puts a cabinet's front `at` mm behind the front line: front flush there, back flush where its back is on the back line,
 * else set back. No other cabinet moves: a back-flush one stays where it is when the back line goes with the deepest
 * cabinet, and is then set back by its distance.
 */
export function slideCabinet(design: Design, cabinetId: string, at: number): Design {
  const cab = design.cabinets.find((c) => c.id === cabinetId);
  if (!cab || cab.placement?.rotation) return design;
  const to = round1(at);
  const before = cabinetYs(design);
  if (to === before.get(cabinetId)) return design;
  const displaced = (d: Design) => {
    const now = cabinetYs(d);
    return design.cabinets.filter((c) => c.id !== cabinetId && now.get(c.id) !== before.get(c.id));
  };
  const back = setDepthPosition(design, cabinetId, "back");
  let next: Design;
  if (to === 0) next = setDepthPosition(design, cabinetId, "front");
  else if (cabinetYs(back).get(cabinetId) === to && !displaced(back).length) next = back;
  else if (to > 0) next = setDepthPosition(design, cabinetId, { setBack: to });
  else {
    // In front of the line: only a cabinet with a place of its own can be there.
    if (!cab.placement) return slideCabinet(design, cabinetId, 0);
    const { depthPosition: _, ...rest } = cab;
    next = { ...design, cabinets: design.cabinets.map((c) => (c.id === cabinetId ? { ...rest, placement: { ...cab.placement!, y: to } } : c)) };
  }
  return displaced(next).reduce((d, c) => setDepthPosition(d, c.id, { setBack: before.get(c.id)! }), next);
}
