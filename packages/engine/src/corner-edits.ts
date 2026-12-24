import { CABINET_CORNERS, PLAN_CORNERS, type Cabinet, type CabinetCorner, type CornerMethod, type CornerSpec, type Corners, type Design, type PlanCorner, type PlanCorners, type PlanEdges, type Trim } from "./design.ts";
import { acrossViewsMax, cornerConflict, depthCornerBlocked, depthCornerRange, depthRadius, DEPTH_CORNERS, minFlatOf, VIEW_CORNERS, VIEW_FIELD, viewOf, wallBoardOf, type AnyCorner, type CornerView, type DepthCorner } from "./depth-corners.ts";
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
export function cornerBlocked(cab: ResolvedCabinet, corner: AnyCorner, method: CornerMethod): string | null {
  const stepped = cab.columns.some((c) => c.height !== cab.height || c.depth !== cab.depth);
  if (viewOf(corner) !== "front") return depthCornerBlocked({ ...cab, stepped }, corner as DepthCorner, method, { ...cab.corners, ...cab.planCorners, ...cab.sideCorners });
  return frontBlocked(cab, corner as CabinetCorner, method);
}
function frontBlocked(cab: ResolvedCabinet, corner: CabinetCorner, method: CornerMethod): string | null {
  if (isTop(corner)) {
    if (cab.top.kind === "none") return "no_top";
    if (cab.top.kind === "on") return "overhang";
    if (cab.top.slope) return "slope";
  }
  if (cab.columns.some((c) => c.height !== cab.height || c.depth !== cab.depth)) return "column_sizes";
  const removed = new Set(cab.removed ?? []);
  if (removed.has(`${cab.id}/${isTop(corner) ? "top" : "bottom"}`) || removed.has(`${cab.id}/${isLeft(corner) ? "sideL" : "sideR"}`)) return "removed";
  const conflict = cornerConflict(corner, method, { ...cab.planCorners, ...cab.sideCorners });
  if (conflict) return conflict;
  if (method !== "block" && carcassThickness(cab, isTop(corner) ? "top" : "bottom") !== cab.thickness) return "thickness";
  if (method === "kerf" && CABINET_CORNERS.every((c) => c === corner || cab.corners?.[c]?.method === "kerf")) return "closed";
  return null;
}

/** A corner as the design gives it, in any view. */
export const cornerSpec = (c: Pick<Cabinet, "corners" | "planCorners" | "sideCorners">, corner: AnyCorner): CornerSpec | undefined =>
  (c[VIEW_FIELD[viewOf(corner)]] as Partial<Record<AnyCorner, CornerSpec>> | undefined)?.[corner];

/** The cabinet with its corner `corner` as `spec` says, or square. */
function withCorner(c: Cabinet, corner: AnyCorner, spec: CornerSpec | null): Cabinet {
  const field = VIEW_FIELD[viewOf(corner)];
  const { [corner]: _, ...rest } = (c[field] ?? {}) as Partial<Record<AnyCorner, CornerSpec>>;
  const next = spec ? { ...rest, [corner]: spec } : rest;
  if (Object.keys(next).length) return { ...c, [field]: next };
  const { [field]: _c, ...plain } = c;
  return plain as Cabinet;
}
/** The cabinet as declared, without the rounded corner `corner`. */
const withoutCorner = (c: Cabinet, corner: AnyCorner): Cabinet => (cornerSpec(c, corner) ? withCorner(c, corner, null) : c);

const replaceCabinet = (design: Design, c: Cabinet): Design => ({ ...design, cabinets: design.cabinets.map((x) => (x.id === c.id ? c : x)) });

/**
 * The radii corner `corner` of a cabinet may take as the design stands (the other corners as they are), with the way
 * it would be made; null when it cannot be round there.
 */
export function cornerRadiusRange(design: Design, cabinetId: string, corner: AnyCorner, profile: CompanyProfile, method?: CornerMethod): { min: number; max: number; method: CornerMethod } | null {
  const decl = design.cabinets.find((c) => c.id === cabinetId);
  if (!decl) return null;
  const how = method ?? cornerSpec(decl, corner)?.method ?? profile.construction.corners.method;
  const cab = resolvedCabinetOf(replaceCabinet(design, withoutCorner(decl, corner)), cabinetId, profile);
  if (!cab || cornerBlocked(cab, corner, how)) return null;
  const range = viewOf(corner) === "front" ? cornerRange(cornerFrame(cab, profile), corner as CabinetCorner)
    : depthCornerRange(cab, corner as DepthCorner, Object.fromEntries(DEPTH_CORNERS.map((c) => [c, depthRadius(cab, c)])), minFlatOf(cab.thickness, profile));
  const all = Object.fromEntries(ALL_CORNERS.map((c) => [c, viewOf(c) === "front" ? cab.corners?.[c as CabinetCorner]?.radius ?? 0 : depthRadius(cab, c as DepthCorner)]));
  range.max = Math.min(range.max, acrossViewsMax(cab, corner, all, minFlatOf(cab.thickness, profile)));
  return range.min > range.max ? null : { ...range, method: how };
}

/**
 * Rounds corner `corner` of a cabinet to `spec.radius` (kept within `cornerRadiusRange`), made the way `spec.method`
 * says (omitted: as it was, else the workshop's way); with null or a radius of 0, the corner is square again. The design
 * itself when nothing changes or the corner cannot be round.
 */
export function setCorner(design: Design, cabinetId: string, corner: AnyCorner, spec: Partial<CornerSpec> | null, profile: CompanyProfile): Design {
  const decl = design.cabinets.find((c) => c.id === cabinetId);
  if (!decl) return design;
  if (!spec || spec.radius === 0) return cornerSpec(decl, corner) ? replaceCabinet(design, withoutCorner(decl, corner)) : design;
  const before = cornerSpec(decl, corner);
  const method = spec.method ?? before?.method;
  const range = cornerRadiusRange(design, cabinetId, corner, profile, method);
  if (!range) return design;
  const radius = Math.min(range.max, Math.max(range.min, round1(spec.radius ?? before?.radius ?? range.min)));
  const next: CornerSpec = method ? { radius, method } : { radius };
  if (before && before.radius === next.radius && before.method === next.method) return design;
  return replaceCabinet(design, withCorner(decl, corner, next));
}

/** Every corner a cabinet can have round, view by view. */
export const ALL_CORNERS: readonly AnyCorner[] = [...VIEW_CORNERS.front, ...VIEW_CORNERS.plan, ...VIEW_CORNERS.side];

/** The rounded corners of a cabinet as declared, in one view or all. */
export const roundedCorners = (c: Pick<Cabinet, "corners" | "planCorners" | "sideCorners">, view?: CornerView): AnyCorner[] =>
  (view ? VIEW_CORNERS[view] : ALL_CORNERS).filter((k) => cornerSpec(c, k));

/** The corner across the cabinet from `c` in its view: the other one of the same top, bottom, front or back. */
export const cornerAcross = (c: AnyCorner): AnyCorner =>
  (viewOf(c) === "side" ? (c.startsWith("top") ? c.replace("top", "bottom") : c.replace("bottom", "top")) : c.endsWith("Left") ? c.replace("Left", "Right") : c.replace("Right", "Left")) as AnyCorner;

/**
 * The design after another edit of a cabinet (its top, base, thicknesses…): a corner that can no longer be round there
 * is square again, and a radius out of its new range is brought within it, so the edit never leaves a refused corner.
 */
export function keepCorners(design: Design, cabinetId: string, profile: CompanyProfile): Design {
  const decl = design.cabinets.find((c) => c.id === cabinetId);
  if (!decl || !(decl.corners || decl.planCorners || decl.sideCorners)) return design;
  let out = design;
  for (const k of ALL_CORNERS) {
    const spec = cornerSpec(decl, k);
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
  for (const k of DEPTH_CORNERS) {
    // The curved piece of a corner seen from the side stands between the sides.
    if (board === wallBoardOf(k) || (viewOf(k) === "side" && (board === "sideL" || board === "sideR"))) out = withoutCorner(out, k);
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

/** Plan corners mirrored left to right (a top's radii, or a cabinet's rounded corners seen from above). */
export function mirroredPlan<T extends PlanCorners | PlanEdges>(p: T): T {
  const out = {} as T;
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

/**
 * The corners in the depth of a cabinet that no longer fit once it is `size` along `axis` (its carcass height, or its
 * depth): of the two curves of a line, the larger one gives way.
 */
export function depthCornersFit(c: Cabinet, axis: "height" | "depth", size: number): Cabinet {
  const pairs: Array<[DepthCorner, DepthCorner]> = axis === "height" ? [["topFront", "bottomFront"], ["topBack", "bottomBack"]]
    : [["frontLeft", "backLeft"], ["frontRight", "backRight"], ["topFront", "topBack"], ["bottomFront", "bottomBack"]];
  let out = c;
  for (const [p, q] of pairs) {
    const a = cornerSpec(out, p)?.radius ?? 0;
    const b = cornerSpec(out, q)?.radius ?? 0;
    const over = a + b - size;
    if (over <= 0) continue;
    const k = a >= b ? p : q;
    const left = round1(Math.max(a, b) - over);
    out = withCorner(out, k, left > 0 ? { ...cornerSpec(out, k)!, radius: left } : null);
  }
  return out;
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
