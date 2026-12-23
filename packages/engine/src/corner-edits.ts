import { CABINET_CORNERS, PLAN_CORNERS, type Cabinet, type CabinetCorner, type CornerMethod, type CornerSpec, type Corners, type Design, type PlanCorner, type PlanCorners, type Trim } from "./design.ts";
import { cornerFrame, cornerRange, isLeft, isTop, planRadiusMax } from "./corners.ts";
import { carcassThickness } from "./board-thickness.ts";
import { resolvedCabinetOf, updateCabinet } from "./edit.ts";
import type { ResolvedCabinet } from "./normalize.ts";
import type { CompanyProfile } from "./profile.ts";
import { round1 } from "./units.ts";
import { deriveParts } from "./engine.ts";

/**
 * Editing rounded corners (corners.ts). Every edit keeps the design buildable: a radius is kept within the range its
 * corner allows, and a corner that cannot be round there is not set.
 */

/** Why a corner cannot be round in this cabinet, or null when it can (the same reasons as the checks, `corner_unsupported`). */
export function cornerBlocked(cab: ResolvedCabinet, corner: CabinetCorner, method: CornerMethod): string | null {
  if (isTop(corner)) {
    if (cab.top.kind === "none") return "no_top";
    if (cab.top.kind === "on") return "overhang";
    if (cab.top.slope) return "slope";
  } else if (cab.base.kind === "plinth" && cab.baseHeight > 0) return "plinth";
  if (cab.columns.some((c) => c.height !== cab.height || c.depth !== cab.depth)) return "column_sizes";
  const removed = new Set(cab.removed ?? []);
  if (removed.has(`${cab.id}/${isTop(corner) ? "top" : "bottom"}`) || removed.has(`${cab.id}/${isLeft(corner) ? "sideL" : "sideR"}`)) return "removed";
  if (method !== "block" && carcassThickness(cab, isTop(corner) ? "top" : "bottom") !== cab.thickness) return "thickness";
  if (method === "kerf" && CABINET_CORNERS.every((c) => c === corner || cab.corners?.[c]?.method === "kerf")) return "closed";
  return null;
}

/** The cabinet as declared, without the rounded corner `corner`. */
function withoutCorner(c: Cabinet, corner: CabinetCorner): Cabinet {
  if (!c.corners?.[corner]) return c;
  const { [corner]: _, ...rest } = c.corners;
  if (Object.keys(rest).length) return { ...c, corners: rest };
  const { corners: _c, ...plain } = c;
  return plain;
}

const replaceCabinet = (design: Design, c: Cabinet): Design => ({ ...design, cabinets: design.cabinets.map((x) => (x.id === c.id ? c : x)) });

/**
 * The radii corner `corner` of a cabinet may take as the design stands (the other corners as they are), with the way
 * it would be made; null when it cannot be round there.
 */
export function cornerRadiusRange(design: Design, cabinetId: string, corner: CabinetCorner, profile: CompanyProfile, method?: CornerMethod): { min: number; max: number; method: CornerMethod } | null {
  const decl = design.cabinets.find((c) => c.id === cabinetId);
  if (!decl) return null;
  const how = method ?? decl.corners?.[corner]?.method ?? profile.construction.corners.method;
  const cab = resolvedCabinetOf(replaceCabinet(design, withoutCorner(decl, corner)), cabinetId, profile);
  if (!cab || cornerBlocked(cab, corner, how)) return null;
  const range = cornerRange(cornerFrame(cab, profile), corner);
  return range.min > range.max ? null : { ...range, method: how };
}

/**
 * Rounds corner `corner` of a cabinet to `spec.radius` (kept within `cornerRadiusRange`), made the way `spec.method`
 * says (omitted: as it was, else the workshop's way); with null or a radius of 0, the corner is square again. The design
 * itself when nothing changes or the corner cannot be round.
 */
export function setCorner(design: Design, cabinetId: string, corner: CabinetCorner, spec: Partial<CornerSpec> | null, profile: CompanyProfile): Design {
  const decl = design.cabinets.find((c) => c.id === cabinetId);
  if (!decl) return design;
  if (!spec || spec.radius === 0) return decl.corners?.[corner] ? replaceCabinet(design, withoutCorner(decl, corner)) : design;
  const before = decl.corners?.[corner];
  const method = spec.method ?? before?.method;
  const range = cornerRadiusRange(design, cabinetId, corner, profile, method);
  if (!range) return design;
  const radius = Math.min(range.max, Math.max(range.min, round1(spec.radius ?? before?.radius ?? range.min)));
  const next: CornerSpec = method ? { radius, method } : { radius };
  if (before && before.radius === next.radius && before.method === next.method) return design;
  const corners: Corners = { ...decl.corners, [corner]: next };
  return updateCabinet(design, cabinetId, { corners });
}

/**
 * The design after another edit of a cabinet (its top, base, thicknesses…): a corner that can no longer be round there
 * is square again, and a radius out of its new range is brought within it, so the edit never leaves a refused corner.
 */
export function keepCorners(design: Design, cabinetId: string, profile: CompanyProfile): Design {
  const decl = design.cabinets.find((c) => c.id === cabinetId);
  if (!decl?.corners) return design;
  let out = design;
  for (const k of CABINET_CORNERS) {
    const spec = decl.corners[k];
    if (!spec) continue;
    const range = cornerRadiusRange(out, cabinetId, k, profile, spec.method);
    const now = out.cabinets.find((c) => c.id === cabinetId)!;
    if (!range) out = replaceCabinet(out, withoutCorner(now, k));
    else if (spec.radius < range.min || spec.radius > range.max) out = setCorner(out, cabinetId, k, { radius: spec.radius }, profile);
  }
  return out;
}

/** The corners of a cabinet that stay round when `board` ("top", "bottom", "sideL", "sideR") is taken out. */
export function cornersWithout(c: Cabinet, board: string): Cabinet {
  let out = c;
  for (const k of CABINET_CORNERS) {
    const touches = board === (isTop(k) ? "top" : "bottom") || board === (isLeft(k) ? "sideL" : "sideR");
    if (touches) out = withoutCorner(out, k);
  }
  return out;
}

/** The corners of a mirrored cabinet: left and right swapped. */
export function mirroredCorners(c: Corners): Corners {
  const out: Corners = {};
  if (c.topLeft) out.topRight = c.topLeft;
  if (c.topRight) out.topLeft = c.topRight;
  if (c.bottomLeft) out.bottomRight = c.bottomLeft;
  if (c.bottomRight) out.bottomLeft = c.bottomRight;
  return out;
}

/** Plan corners mirrored left to right. */
export function mirroredPlan(p: PlanCorners): PlanCorners {
  const out: PlanCorners = {};
  if (p.frontLeft !== undefined) out.frontRight = p.frontLeft;
  if (p.frontRight !== undefined) out.frontLeft = p.frontRight;
  if (p.backLeft !== undefined) out.backRight = p.backLeft;
  if (p.backRight !== undefined) out.backLeft = p.backRight;
  return out;
}

/**
 * Corners that no longer fit once the cabinet is `height` high: each side keeps its two curves within the carcass, the
 * larger one giving way.
 */
export function cornersFitHeight(c: Cabinet, carcassHeight: number): Cabinet {
  if (!c.corners) return c;
  const corners: Corners = { ...c.corners };
  for (const [top, bottom] of [["topLeft", "bottomLeft"], ["topRight", "bottomRight"]] as const) {
    const a = corners[top]?.radius ?? 0;
    const b = corners[bottom]?.radius ?? 0;
    const over = a + b - carcassHeight;
    if (over <= 0) continue;
    const k = a >= b ? top : bottom;
    const left = round1((corners[k]!.radius) - over);
    if (left > 0) corners[k] = { ...corners[k]!, radius: left };
    else delete corners[k];
  }
  if (Object.keys(corners).length) return { ...c, corners };
  const { corners: _, ...plain } = c;
  return plain;
}

/** The largest radius a plan corner of a cabinet's top (on its sides) or of a worktop may take; null when it cannot be round. */
export function planRadiusRange(design: Design, owner: { cabinetId: string } | { worktopId: string }, profile: CompanyProfile): { max: number } | null {
  if ("cabinetId" in owner) {
    const cab = resolvedCabinetOf(design, owner.cabinetId, profile);
    if (!cab || cab.top.kind !== "on") return null;
    const o = cab.top.overhang;
    return { max: planRadiusMax(cab.width + o.left + o.right, cab.sideDepth + o.front + o.back) };
  }
  const w = design.trims?.find((t) => t.kind === "worktop" && t.id === owner.worktopId);
  if (!w || w.kind !== "worktop") return null;
  // The worktop is resolved over every cabinet it covers (engine.ts).
  const size = deriveParts(design, profile).cabinets.find((c) => c.worktop?.id === w.id)?.worktop;
  return size ? { max: planRadiusMax(size.length, size.depth) } : null;
}

/**
 * Rounds plan corner `corner` (seen from above) of a cabinet's top or of a worktop to `radius` (kept within
 * `planRadiusRange`); 0 or null squares it. `all`: every plan corner at once (Figma's linked corners).
 */
export function setPlanCorner(design: Design, owner: { cabinetId: string } | { worktopId: string }, corner: PlanCorner | "all", radius: number | null, profile: CompanyProfile): Design {
  const range = planRadiusRange(design, owner, profile);
  const value = radius && radius > 0 ? (range ? Math.min(range.max, round1(radius)) : null) : 0;
  if (value === null) return design;
  const keys = corner === "all" ? PLAN_CORNERS : [corner];
  const apply = (plan: PlanCorners | undefined): PlanCorners | undefined => {
    const out: PlanCorners = { ...plan };
    for (const k of keys) {
      if (value > 0) out[k] = value;
      else delete out[k];
    }
    return Object.keys(out).length ? out : undefined;
  };
  if ("cabinetId" in owner) {
    const decl = design.cabinets.find((c) => c.id === owner.cabinetId);
    if (!decl?.top) return design;
    const plan = apply(decl.top.plan);
    const { plan: _, ...top } = decl.top;
    return updateCabinet(design, owner.cabinetId, { top: plan ? { ...top, plan } : top });
  }
  if (!design.trims?.some((t) => t.id === owner.worktopId)) return design;
  return {
    ...design,
    trims: design.trims.map((t): Trim => {
      if (t.kind !== "worktop" || t.id !== owner.worktopId) return t;
      const plan = apply(t.plan);
      const { plan: _, ...rest } = t;
      return plan ? { ...rest, plan } : rest;
    }),
  };
}
