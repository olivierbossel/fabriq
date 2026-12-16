import type { PartLayout, ResolvedCabinet } from "@timbr/engine";
import type { RoomPlan } from "@timbr/project-file";
import { boxOBB, frontList, obbOverlap, resolveOpenFronts, type FrontInfo, type OBB } from "../editor/open-fronts";
import { frontMotions, sceneHandles } from "../editor/motion";
import { insideShape, toLocal, type PlacedMeuble } from "./placement";
import { wallBox } from "./plan-layout";
import { solidsOf, type RoomLayout, type RoomObstacle, type RoomWall, type WallOpening } from "./room";

/**
 * Whether the units fit the real room (DESIGN.md: Scene, Room plan). Pure. Only a room made from a plan is checked, and
 * only against what is built: the objects are decoration.
 */

export type FitIssue = { unit: string } & (
  | { kind: "wider" | "narrower" | "deeper" | "tall"; by: number }
  | { kind: "wall" }
  | { kind: "built"; what: RoomObstacle["kind"]; item: string }
  | { kind: "front"; front: FrontInfo }
  | { kind: "swing"; item: string }
);

export interface FitUnit { id: string; layout: PartLayout; cabinets: readonly ResolvedCabinet[] }

/** Differences with the sketch smaller than this are drawing, not a problem, mm. */
const SLACK = 10;

export function roomFit(r: RoomLayout, plan: RoomPlan, units: readonly FitUnit[]): FitIssue[] {
  if (!r.plan) return [];
  return r.meubles.flatMap((m) => {
    const unit = units.find((u) => u.id === m.id);
    const out: FitIssue[] = [];
    const spot = plan.spots.find((s) => s.meuble === m.id);
    if (spot) {
      const wide = Math.round(m.size[0] - spot.width);
      const deep = Math.round(m.size[2] - spot.depth);
      if (Math.abs(wide) > SLACK) out.push({ unit: m.id, kind: wide > 0 ? "wider" : "narrower", by: Math.abs(wide) });
      if (deep > SLACK) out.push({ unit: m.id, kind: "deeper", by: deep });
    }
    const high = Math.round(m.size[1] - r.height);
    if (high > 0) out.push({ unit: m.id, kind: "tall", by: high });
    const through = !insideShape(m.obb, r.outline) || r.walls.some((w) => w.inner && obbOverlap(m.obb, wallBox(w)));
    if (through) out.push({ unit: m.id, kind: "wall" });
    const hits = r.obstacles.filter((o) => obbOverlap(m.obb, o.obb));
    for (const o of hits) out.push({ unit: m.id, kind: "built", what: o.kind, item: o.id });
    for (const w of r.walls) for (const d of w.openings) if (d.leaf && sweeps(w, d).some((b) => obbOverlap(b, m.obb))) out.push({ unit: m.id, kind: "swing", item: d.id });
    // A unit already in a wall would have every front stuck: said once.
    if (unit && !through && !hits.length) for (const front of stuckFronts(unit, m, r)) out.push({ unit: m.id, kind: "front", front });
    return out;
  });
}

/** The fronts something of the room keeps from opening as far as their hardware allows. */
function stuckFronts(u: FitUnit, m: PlacedMeuble, r: RoomLayout): FrontInfo[] {
  const motions = frontMotions(u.cabinets, u.layout);
  const handles = sceneHandles(u.cabinets, u.layout);
  const around = [
    ...r.walls.filter((w) => !w.inner).map(wallBox), ...solidsOf(r), boxOBB([-r.width, r.height, -20000], [r.width, r.height + 200, 20000]), ...r.meubles.filter((o) => o.id !== m.id).map((o) => o.obb),
  ].map((o) => toLocal(o, m));
  const base = { layout: u.layout, cabinets: u.cabinets, motions, handles };
  return frontList(u.cabinets, u.layout, motions, handles).filter((f) => {
    const open = [f.source];
    const here = resolveOpenFronts({ ...base, open, obstacles: around, floor: m.pivot[1] }).amounts.get(f.source) ?? 0;
    // Most fronts open fully: nothing to compare then.
    return here < 0.99 && here < (resolveOpenFronts({ ...base, open, floor: m.pivot[1] }).amounts.get(f.source) ?? 0) - 0.01;
  });
}

/** The leaf of a door at each step of its swing, in the room (none when it opens out of it). */
function sweeps(w: RoomWall, d: WallOpening): OBB[] {
  if (d.swing === "out" && !w.inner) return [];
  const width = d.to - d.from;
  const start = d.hinge !== "end";
  const t = start ? d.from : d.to;
  const hinge = [w.a[0] + w.dir[0] * t, w.a[1] + w.dir[1] * t] as const;
  const along = start ? 1 : -1;
  const side = d.swing === "out" ? -1 : 1;
  return Array.from({ length: 9 }, (_, i) => {
    const a = ((i + 1) * Math.PI) / 18;
    const u = [w.dir[0] * along * Math.cos(a) + w.normal[0] * side * Math.sin(a), w.dir[1] * along * Math.cos(a) + w.normal[1] * side * Math.sin(a)] as const;
    return { c: [hinge[0] + (u[0] * width) / 2, d.y1 / 2, hinge[1] + (u[1] * width) / 2], u: [[u[0], 0, u[1]], [0, 1, 0], [-u[1], 0, u[0]]], e: [width / 2, d.y1 / 2, 20] };
  });
}
