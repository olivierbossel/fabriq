import { columnRuns } from "./carcass.ts";
import { holdsCarcass, missingBoards } from "./boards.ts";
import { machiningOf } from "./drilling.ts";
import type { EngineMessage } from "./messages.ts";
import { cabinetNodes, type ResolvedCabinet } from "./normalize.ts";
import { round1 } from "./units.ts";
import { MAX_SLOPE_ANGLE, roundAngle, slopeOf } from "./slope.ts";
import { unturned } from "./grain.ts";
import type { PartLine } from "./parts.ts";
import type { CompanyProfile, Machine } from "./profile.ts";

export interface RuleContext {
  profile: CompanyProfile;
  cabinets: ResolvedCabinet[];
  parts: PartLine[];
}

/** A rule is a pure function from the derivation context to messages. */
export type Rule = (ctx: RuleContext) => EngineMessage[];

const partMsg = (p: PartLine, code: EngineMessage["code"], level: EngineMessage["level"], params: EngineMessage["params"]): EngineMessage => ({
  code, level, params, cabinetId: p.cabinetId, partId: p.id,
});

const valid = (p: PartLine) => p.length > 0 && p.width > 0;

/** Any non-positive dimension is blocking; the part stays listed for diagnosis. */
export const invalidDimension: Rule = ({ parts }) =>
  parts.filter((p) => !valid(p)).map((p) => partMsg(p, "invalid_dimension", "blocking", { length: p.length, width: p.width }));

/** The part must fit its board's sheet after trim. Rotation only for boards and parts without grain. */
export const partExceedsSheet: Rule = ({ parts, profile }) =>
  parts.filter(valid).flatMap((p) => {
    const b = profile.boards.find((x) => x.id === p.boardId);
    if (!b) return [];
    const L = b.sheetLength - 2 * b.sheetTrim;
    const W = b.sheetWidth - 2 * b.sheetTrim;
    const fits = (p.length <= L && p.width <= W) || (!b.grain && p.grain !== "length" && p.length <= W && p.width <= L);
    return fits ? [] : [partMsg(p, "part_exceeds_sheet", "blocking", { length: p.length, width: p.width, sheetLength: L, sheetWidth: W, boardId: b.id })];
  });

/** Machines that handle a part: edge banders only see banded parts; assembly has no size limits. */
function handles(m: Machine, p: PartLine): boolean {
  if (m.kind === "assembly" || m.kind === "other") return false;
  if (m.kind === "edge_bander") return Object.values(p.edges).some((e) => e !== null);
  return true;
}

/** Longest side against max length, shortest against max width (and the same for minimums). */
export const machineLimits: Rule = ({ parts, profile }) =>
  parts.filter(valid).flatMap((p) => {
    const long = Math.max(p.length, p.width);
    const short = Math.min(p.length, p.width);
    const out: EngineMessage[] = [];
    for (const m of profile.machines) {
      if (!handles(m, p)) continue;
      if ((m.maxPartLength !== undefined && long > m.maxPartLength) || (m.maxPartWidth !== undefined && short > m.maxPartWidth)) {
        out.push(partMsg(p, "part_exceeds_machine", "blocking", { machineId: m.id, length: long, width: short, maxLength: m.maxPartLength ?? 0, maxWidth: m.maxPartWidth ?? 0 }));
      }
      if ((m.minPartLength !== undefined && long < m.minPartLength) || (m.minPartWidth !== undefined && short < m.minPartWidth)) {
        out.push(partMsg(p, "part_too_small", "blocking", { machineId: m.id, length: long, width: short, minLength: m.minPartLength ?? 0, minWidth: m.minPartWidth ?? 0 }));
      }
    }
    return out;
  });

/** The parts of `role` with their usual length and width (a door's height and width…), whatever their grain. */
const byRole = (parts: readonly PartLine[], ...roles: PartLine["role"][]) => parts.filter((p) => roles.includes(p.role)).map(unturned);

export const shelfSpan: Rule = ({ parts, profile }) => {
  const max = profile.construction.maxShelfSpan;
  return byRole(parts, "fixed_shelf", "adjustable_shelf", "glass_shelf")
    .filter((p) => p.length > max)
    .map((p) => partMsg(p, "shelf_span_exceeded", "warning", { span: p.length, max }));
};

export const doorSize: Rule = ({ parts, profile }) => {
  const c = profile.construction;
  const maxHeight = Math.max(...c.hingeTable.map((r) => r.maxDoorHeight));
  return byRole(parts, "door").flatMap((p) => {
    const out: EngineMessage[] = [];
    if (p.width > c.maxDoorWidth) out.push(partMsg(p, "door_too_wide", "warning", { width: p.width, max: c.maxDoorWidth }));
    if (p.length > maxHeight) out.push(partMsg(p, "door_too_tall", "blocking", { height: p.length, max: maxHeight }));
    return out;
  });
};

/** Drawer fronts: `width` is the front height (length runs across the cabinet). */
export const drawerFront: Rule = ({ parts, profile }) => {
  const min = profile.construction.drawer.minFrontHeight;
  return byRole(parts, "drawer_front")
    .filter((p) => p.width > 0 && p.width < min)
    .map((p) => partMsg(p, "drawer_front_too_small", "blocking", { height: p.width, min }));
};

/**
 * A cabinet without a full back stands on its carcass joints alone: fix it to the wall. Backs in some compartments
 * help but do not replace it (`missing`: compartments without one).
 */
export const backStability: Rule = ({ cabinets }) =>
  cabinets.flatMap((c): EngineMessage[] => {
    if (c.back.kind !== "none") return [];
    const leaves = cabinetNodes(c).filter((n) => !n.split);
    const missing = leaves.filter((n) => !n.elements.some((e) => e.type === "back")).length;
    if (missing === 0) return [];
    return [{ code: "no_back_stability", level: "info", params: missing < leaves.length ? { missing } : {}, cabinetId: c.id }];
  });

const isGlass = (profile: CompanyProfile, p: PartLine) => profile.boards.find((b) => b.id === p.boardId)?.kind === "glass";

/** Glass doors: within the glass limits of the profile (`length` is the height, `width` the leaf width). */
export const glassSize: Rule = ({ parts, profile }) => {
  const l = profile.construction.limits;
  return parts.filter((p) => valid(p) && p.role === "door" && isGlass(profile, p)).flatMap((p) => {
    if (p.length > l.glassMaxHeight || p.width > l.glassMaxWidth) {
      return [partMsg(p, "glass_too_large", "blocking", { height: p.length, width: p.width, maxHeight: l.glassMaxHeight, maxWidth: l.glassMaxWidth })];
    }
    if (p.length < l.glassMinHeight || p.width < l.glassMinWidth) {
      return [partMsg(p, "glass_too_small", "blocking", { height: p.length, width: p.width, minHeight: l.glassMinHeight, minWidth: l.glassMinWidth })];
    }
    return [];
  });
};

/** Lift-up doors and drop-down flaps: their mechanisms need a minimum size and carry a maximum one. */
export const flapSize: Rule = ({ parts, profile }) => {
  const l = profile.construction.limits;
  return byRole(parts, "flap").filter(valid).flatMap((p) => {
    if (p.width < l.flapMinWidth || p.length < l.flapMinHeight) {
      return [partMsg(p, "flap_too_small", "blocking", { height: p.length, width: p.width, minHeight: l.flapMinHeight, minWidth: l.flapMinWidth })];
    }
    if (p.width > l.flapMaxWidth || p.length > l.flapMaxHeight) {
      return [partMsg(p, "flap_too_large", "warning", { height: p.length, width: p.width, maxHeight: l.flapMaxHeight, maxWidth: l.flapMaxWidth })];
    }
    return [];
  });
};

/** An open lift-up door rises above its top edge by about its height: say when that is above the cabinet. */
export const liftUpClearance: Rule = ({ cabinets }) =>
  cabinets.flatMap((c) => cabinetNodes(c).flatMap((n): EngineMessage[] => {
    const f = n.front;
    if (!f || f.kind !== "lift_up") return [];
    const rise = round1(f.z + 2 * f.height - c.height);
    return rise > 0 ? [{ code: "lift_up_above_cabinet", level: "info", params: { rise, height: round1(c.height + rise) }, cabinetId: c.id, path: f.path }] : [];
  }));

/** Cut-outs keep a distance to the edges of the compartment face they are on; one that leaves it cannot be made. */
export const cutoutDistance: Rule = ({ cabinets, profile }) => {
  const min = profile.construction.limits.cutoutEdgeDistance;
  return cabinets.flatMap((c) => cabinetNodes(c).flatMap((n) => n.elements.flatMap((e): EngineMessage[] => {
    if (e.type !== "cutout" || !e.panelSource) return [];
    const [w, h] = e.panel === "back" ? [n.width, n.height] : e.panel === "left" || e.panel === "right" ? [n.depth, n.height] : [n.width, n.depth];
    const hw = e.width / 2;
    const hh = e.height / 2;
    const distance = round1(Math.min(e.u - hw, w - e.u - hw, e.v - hh, h - e.v - hh));
    if (distance >= min) return [];
    return [{ code: "cutout_too_close", level: distance < 0 ? "blocking" : "warning", params: { distance, min }, cabinetId: c.id, path: e.path }];
  })));
};

/** A cabinet without a side, or without its bottom or a top taken out: it does not hold together by itself. */
export const carcassBoards: Rule = ({ cabinets }) =>
  cabinets.flatMap((c) => missingBoards(c).filter((b) => holdsCarcass(b)).slice(0, 1)
    .map((b): EngineMessage => ({ code: "carcass_board_missing", level: "warning", params: {}, cabinetId: c.id, path: `${c.id}/${b}` })));

/** A top that overhangs more than the profile allows needs a support. */
export const overhang: Rule = ({ cabinets, profile }) => {
  const max = profile.construction.limits.maxOverhang;
  return cabinets.flatMap((c) => (["front", "left", "right", "back"] as const)
    .filter((side) => c.top.kind === "on" && c.top.overhang[side] > max)
    .map((side): EngineMessage => ({ code: "overhang_exceeded", level: "warning", params: { side, overhang: c.top.overhang[side], max }, cabinetId: c.id, path: `${c.id}/top` })));
};

/**
 * Between two columns of different depths, the shallower column's inset back sits in a groove of the step upright,
 * which ends in front of the deeper column's back: the depths must differ by at least the back's thickness and half the
 * groove's clearance, or the groove would cut through the upright's rear edge.
 */
export const columnDepthStep: Rule = ({ cabinets, profile }) => {
  const clearance = machiningOf(profile).grooveClearance;
  return cabinets.flatMap((c): EngineMessage[] => {
    if (c.back.kind !== "inset") return [];
    const runs = columnRuns(c);
    const min = round1(c.back.thickness + clearance / 2);
    return runs.slice(1).flatMap((r, k): EngineMessage[] => {
      const step = round1(Math.abs(r.depth - runs[k]!.depth));
      return step > 0 && step < min ? [{ code: "column_depth_step_too_small", level: "blocking", params: { step, min }, cabinetId: c.id, path: `${c.id}/upright${r.first}` }] : [];
    });
  });
};

/** A sloped top steeper than a panel saw can bevel (45°) cannot be cut. */
export const slopeAngle: Rule = ({ cabinets }) =>
  cabinets.flatMap((c): EngineMessage[] => {
    const g = slopeOf(c);
    if (!g || roundAngle(g.angle) <= MAX_SLOPE_ANGLE) return [];
    return [{ code: "sloped_top_too_steep", level: "blocking", params: { angle: roundAngle(g.angle), max: MAX_SLOPE_ANGLE }, cabinetId: c.id, path: `${c.id}/top` }];
  });

/**
 * Rules run after merging, in this order. `no_slide_fits`, `no_glass_board`, `fitting_not_set` and `cutout_no_panel`
 * (and `sloped_top_joints`) are emitted during derivation and `dimensions_overflow`/`dimensions_adjusted`,
 * `column_exceeds_cabinet`, `column_sizes_with_overhang`, `sloped_top_unsupported` and `sloped_top_height` during
 * normalisation.
 */
export const RULES: Rule[] = [
  invalidDimension, partExceedsSheet, machineLimits, shelfSpan, doorSize, drawerFront, backStability,
  glassSize, flapSize, liftUpClearance, cutoutDistance, overhang, columnDepthStep, slopeAngle, carcassBoards,
];

export function runRules(ctx: RuleContext): EngineMessage[] {
  return RULES.flatMap((r) => r(ctx));
}
