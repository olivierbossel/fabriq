// Frozen copy of the engine before design schema v2 (engine 0.3.0), for the migration parity tests. Do not edit.
import type { EngineMessage } from "../../src/messages.ts";
import type { ResolvedCabinet } from "./normalize.ts";
import type { PartLine } from "../../src/parts.ts";
import type { CompanyProfile, Machine } from "../../src/profile.ts";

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

/** The part must fit its board's sheet after trim. Rotation only for boards without grain. */
export const partExceedsSheet: Rule = ({ parts, profile }) =>
  parts.filter(valid).flatMap((p) => {
    const b = profile.boards.find((x) => x.id === p.boardId);
    if (!b) return [];
    const L = b.sheetLength - 2 * b.sheetTrim;
    const W = b.sheetWidth - 2 * b.sheetTrim;
    const fits = (p.length <= L && p.width <= W) || (!b.grain && p.length <= W && p.width <= L);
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

export const shelfSpan: Rule = ({ parts, profile }) => {
  const max = profile.construction.maxShelfSpan;
  return parts
    .filter((p) => (p.role === "fixed_shelf" || p.role === "adjustable_shelf") && p.length > max)
    .map((p) => partMsg(p, "shelf_span_exceeded", "warning", { span: p.length, max }));
};

export const doorSize: Rule = ({ parts, profile }) => {
  const c = profile.construction;
  const maxHeight = Math.max(...c.hingeTable.map((r) => r.maxDoorHeight));
  return parts.filter((p) => p.role === "door").flatMap((p) => {
    const out: EngineMessage[] = [];
    if (p.width > c.maxDoorWidth) out.push(partMsg(p, "door_too_wide", "warning", { width: p.width, max: c.maxDoorWidth }));
    if (p.length > maxHeight) out.push(partMsg(p, "door_too_tall", "blocking", { height: p.length, max: maxHeight }));
    return out;
  });
};

/** Drawer fronts: `width` is the front height (length runs across the cabinet). */
export const drawerFront: Rule = ({ parts, profile }) => {
  const min = profile.construction.drawer.minFrontHeight;
  return parts
    .filter((p) => p.role === "drawer_front" && p.width > 0 && p.width < min)
    .map((p) => partMsg(p, "drawer_front_too_small", "blocking", { height: p.width, min }));
};

export const backStability: Rule = ({ cabinets, profile }) =>
  profile.construction.back.type === "none"
    ? cabinets.map((c): EngineMessage => ({ code: "no_back_stability", level: "info", params: {}, cabinetId: c.id }))
    : [];

/**
 * Rules run after merging, in this order. `no_slide_fits` is emitted during derivation (the drawer box
 * cannot be built without a slide) and `dimensions_overflow`/`dimensions_adjusted` during normalisation.
 */
export const RULES: Rule[] = [invalidDimension, partExceedsSheet, machineLimits, shelfSpan, doorSize, drawerFront, backStability];

export function runRules(ctx: RuleContext): EngineMessage[] {
  return RULES.flatMap((r) => r(ctx));
}
