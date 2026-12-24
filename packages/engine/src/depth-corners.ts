import { CABINET_CORNERS, PLAN_CORNERS, SIDE_CORNERS, type Cabinet, type CabinetCorner, type CornerMethod, type PlanCorner, type SideCorner } from "./design.ts";
import { carcassThickness } from "./board-thickness.ts";
import { arcOutline, bendLength, bendOf, blockSquareInside, dedupe, ccw, roundInside, type Bend, type ResolvedCorner, type Rounded } from "./corners.ts";
import type { EngineMessage } from "./messages.ts";
import { cabinetNodes, type ResolvedCabinet, type ResolvedNode } from "./normalize.ts";
import type { PartEdges, PartLine } from "./parts.ts";
import type { CompanyProfile } from "./profile.ts";
import { shelfPinHeights, machiningOf } from "./drilling.ts";
import { round1 } from "./units.ts";

/**
 * Rounded corners in the depth of a cabinet (openspec `rounded-corners-depth`), beside those seen from the front
 * (corners.ts):
 * - seen from above (`planCorners`), the vertical edges, where a side meets the front or the back;
 * - seen from the side (`sideCorners`), the edges running across, where the top or the bottom meets the front or the back.
 *
 * Both are one thing turned: a wall (a side; the top or the bottom) stops `radius` from the front or the back, and a
 * curved piece (a solid block, a bent shell, or the wall itself, kerf-bent) goes on from it to end flush with the front
 * or back plane, `radius` from the wall's outer face. What lies across the curve is cut round inside it: the bottom, the
 * top and the shelves seen from above; the uprights and dividers seen from the side, where the sides themselves are cut
 * round outside. The opening, and the fronts on it, start where the curve ends.
 *
 * In the cabinet's frame: `a` is the axis across the wall (x seen from above, z seen from the side), y the depth.
 */

export type DepthCorner = PlanCorner | SideCorner;
export type AnyCorner = CabinetCorner | DepthCorner;
export type CornerView = "front" | "plan" | "side";
export const DEPTH_CORNERS: readonly DepthCorner[] = [...PLAN_CORNERS, ...SIDE_CORNERS];
export const VIEW_CORNERS = { front: CABINET_CORNERS, plan: PLAN_CORNERS, side: SIDE_CORNERS } as const;
/** The cabinet's field holding the corners of each view. */
export const VIEW_FIELD = { front: "corners", plan: "planCorners", side: "sideCorners" } as const;

export type WallSide = "left" | "right" | "top" | "bottom";
interface Place { view: "plan" | "side"; axis: "x" | "z"; wall: WallSide; low: boolean; front: boolean }
const PLACE: Record<DepthCorner, Place> = {
  frontLeft: { view: "plan", axis: "x", wall: "left", low: true, front: true },
  frontRight: { view: "plan", axis: "x", wall: "right", low: false, front: true },
  backLeft: { view: "plan", axis: "x", wall: "left", low: true, front: false },
  backRight: { view: "plan", axis: "x", wall: "right", low: false, front: false },
  topFront: { view: "side", axis: "z", wall: "top", low: false, front: true },
  topBack: { view: "side", axis: "z", wall: "top", low: false, front: false },
  bottomFront: { view: "side", axis: "z", wall: "bottom", low: true, front: true },
  bottomBack: { view: "side", axis: "z", wall: "bottom", low: true, front: false },
};
const WALL_BOARD: Record<WallSide, string> = { left: "sideL", right: "sideR", top: "top", bottom: "bottom" };
const AT: Record<WallSide, { front: DepthCorner; back: DepthCorner }> = {
  left: { front: "frontLeft", back: "backLeft" }, right: { front: "frontRight", back: "backRight" },
  top: { front: "topFront", back: "topBack" }, bottom: { front: "bottomFront", back: "bottomBack" },
};
const WALLS: readonly WallSide[] = ["left", "right", "top", "bottom"];
const OPPOSITE: Record<WallSide, WallSide> = { left: "right", right: "left", top: "bottom", bottom: "top" };

export const viewOf = (c: AnyCorner): CornerView => (c in PLACE ? PLACE[c as DepthCorner].view : "front");
/** The carcass board a depth corner bends out of: "sideL", "sideR", "top" or "bottom". */
export const wallBoardOf = (c: DepthCorner): string => WALL_BOARD[PLACE[c].wall];

/** Where a corner is on each axis (front view: x and z; from above: x and y; from the side: z and y). */
function endsOf(c: AnyCorner): { x?: string; y?: string; z?: string } {
  if (c in PLACE) {
    const p = PLACE[c as DepthCorner];
    return { [p.axis]: p.low ? "low" : "high", y: p.front ? "front" : "back" };
  }
  return { x: c.endsWith("Left") ? "low" : "high", z: c.startsWith("top") ? "high" : "low" };
}
/** Two edges of the cabinet, in different views, that end at the same point: both round, they would need a piece of a sphere. */
export function cornersMeet(a: AnyCorner, b: AnyCorner): boolean {
  if (viewOf(a) === viewOf(b)) return false;
  const ea = endsOf(a), eb = endsOf(b);
  return (["x", "y", "z"] as const).every((k) => ea[k] === undefined || eb[k] === undefined || ea[k] === eb[k]);
}

type WithDepth = Pick<ResolvedCabinet, "planCorners" | "sideCorners">;
export const depthCorner = (cab: WithDepth, c: DepthCorner): ResolvedCorner | undefined =>
  PLACE[c].view === "plan" ? cab.planCorners?.[c as PlanCorner] : cab.sideCorners?.[c as SideCorner];
export const depthRadius = (cab: WithDepth, c: DepthCorner): number => depthCorner(cab, c)?.radius ?? 0;
export const hasDepthCorners = (cab: WithDepth): boolean => DEPTH_CORNERS.some((c) => depthCorner(cab, c));
/** The radii at the front and the back of a wall. */
export const wallRadii = (cab: WithDepth, w: WallSide): { front: number; back: number } => ({ front: depthRadius(cab, AT[w].front), back: depthRadius(cab, AT[w].back) });

/** Thickness of the wall a corner bends out of, and so of its shell. */
type Sized = Pick<ResolvedCabinet, "width" | "height" | "baseHeight" | "thickness" | "sideDepth" | "pieces">;
const wallThickness = (cab: Pick<ResolvedCabinet, "thickness" | "pieces">, w: WallSide): number =>
  w === "left" || w === "right" ? cab.thickness : carcassThickness(cab as ResolvedCabinet, w);
const extent = (cab: Sized, axis: "x" | "z"): [number, number] => (axis === "x" ? [0, cab.width] : [cab.baseHeight, cab.height]);

/* Checks -------------------------------------------------------------------------------------------- */

/** What a cabinet's depth corners are checked against (a resolved cabinet has it all). */
export type DepthFrame = Pick<ResolvedCabinet, "id" | "width" | "height" | "baseHeight" | "carcassHeight" | "thickness" | "sideDepth" | "pieces" | "fillers" | "removed"> & {
  top: Pick<ResolvedCabinet["top"], "kind" | "slope">;
  base: { skirting?: unknown };
  /** Columns of their own height or depth. */
  stepped: boolean;
};

/** The other corners a corner lives with, by name, with their method. */
export type OtherCorners = Partial<Record<AnyCorner, { method?: CornerMethod | undefined } | undefined>>;

/** Why a corner cannot be round beside the others of the cabinet: they meet, or both boards would be bent two ways. */
export function cornerConflict(c: AnyCorner, method: CornerMethod, others: OtherCorners): "meets" | "two_ways" | null {
  const rest = (Object.entries(others) as Array<[AnyCorner, { method?: CornerMethod } | undefined]>).filter(([k, v]) => v && k !== c && viewOf(k) !== viewOf(c));
  if (rest.some(([k]) => cornersMeet(c, k))) return "meets";
  return rest.some(([, v]) => v!.method === "kerf" || method === "kerf") ? "two_ways" : null;
}

/** Why a depth corner cannot be round in this cabinet, or null (the `with` of `corner_unsupported`). */
export function depthCornerBlocked(f: DepthFrame, c: DepthCorner, method: CornerMethod, others: OtherCorners): string | null {
  const p = PLACE[c];
  if (f.top.slope) return "slope";
  if (f.stepped) return "column_sizes";
  if (c === "topFront" || c === "topBack") {
    if (f.top.kind === "none") return "no_top";
    if (f.top.kind === "on") return "overhang";
  }
  const gone = (b: string) => !!f.removed?.some((x) => x === b || x === `${f.id}/${b}`);
  if (gone(WALL_BOARD[p.wall]) || (p.view === "side" && (gone("sideL") || gone("sideR")))) return "removed";
  if (p.view === "plan" && p.front && f.fillers[p.wall as "left" | "right"] > 0) return "filler";
  if (!p.front && p.wall !== "top" && f.base.skirting) return "skirting";
  return cornerConflict(c, method, others);
}

/** The radii a depth corner may take beside the others of its view (min > max: none). */
export function depthCornerRange(f: Sized, c: DepthCorner, radii: Partial<Record<DepthCorner, number>>, minFlat: number): { min: number; max: number } {
  const p = PLACE[c];
  const end = p.front ? "front" : "back";
  const [a0, a1] = extent(f, p.axis);
  const across = OPPOSITE[p.wall];
  const alongWall = AT[p.wall][p.front ? "back" : "front"];
  const min = wallThickness(f, p.wall);
  const max = Math.floor(Math.min(a1 - a0 - (radii[AT[across][end]] || wallThickness(f, across)), f.sideDepth - (radii[alongWall] ?? 0)) - minFlat);
  return { min, max };
}

/**
 * The radius a corner may take beside those of the other views at the far end of the same boards (a side seen from the
 * front and from the side, for one): together they leave `minFlat` straight. Infinite without any.
 */
export function acrossViewsMax(f: Pick<Sized, "width" | "height" | "baseHeight" | "sideDepth">, c: AnyCorner, radii: Partial<Record<AnyCorner, number>>, minFlat: number): number {
  const size = { x: f.width, y: f.sideDepth, z: f.height - f.baseHeight };
  const own = endsOf(c);
  let max = Infinity;
  for (const [k, r] of Object.entries(radii) as Array<[AnyCorner, number]>) {
    if (!r || viewOf(k) === viewOf(c)) continue;
    const other = endsOf(k);
    for (const a of ["x", "y", "z"] as const) if (own[a] && other[a] && own[a] !== other[a]) max = Math.min(max, Math.floor(size[a] - r - minFlat));
  }
  return max;
}

/** The shortest straight part a board may keep beside a curve. */
export const minFlatOf = (thickness: number, profile: Pick<CompanyProfile, "machines">): number => Math.max(thickness, ...profile.machines.map((m) => m.minPartLength ?? 0));

/** The depth corners a cabinet asks for, checked: a refused one says why and stays square, so the rest still derives. */
export function resolveDepthCorners(cab: Cabinet, f: DepthFrame, profile: CompanyProfile, messages: EngineMessage[]): WithDepth {
  if (!cab.planCorners && !cab.sideCorners) return {};
  const usual = profile.construction.corners.method;
  const asked = <K extends string>(o: Partial<Record<K, { radius: number; method?: CornerMethod | undefined } | undefined>> | undefined) =>
    Object.fromEntries((Object.entries(o ?? {}) as Array<[K, { radius: number; method?: CornerMethod } | undefined]>).filter(([, v]) => v).map(([k, v]) => [k, { radius: v!.radius, method: v!.method ?? usual }])) as Partial<Record<K, ResolvedCorner>>;
  const front = asked<CabinetCorner>(cab.corners);
  const given = { ...asked<PlanCorner>(cab.planCorners), ...asked<SideCorner>(cab.sideCorners) } as Partial<Record<DepthCorner, ResolvedCorner>>;
  const ok: Partial<Record<DepthCorner, ResolvedCorner>> = {};
  for (const c of DEPTH_CORNERS) {
    const k = given[c];
    if (!k) continue;
    const why = depthCornerBlocked(f, c, k.method, { ...front, ...ok });
    if (why) messages.push({ code: "corner_unsupported", level: "blocking", cabinetId: cab.id, path: cab.id, params: { corner: c, with: why } });
    else ok[c] = k;
  }
  const minFlat = minFlatOf(f.thickness, profile);
  for (const c of DEPTH_CORNERS) {
    const k = ok[c];
    if (!k) continue;
    const radii = Object.fromEntries(Object.entries(ok).map(([n, v]) => [n, v!.radius]));
    const own = depthCornerRange(f, c, radii, minFlat);
    const others = { ...Object.fromEntries(Object.entries(front).map(([n, v]) => [n, v!.radius])), ...radii };
    const range = { min: own.min, max: Math.min(own.max, acrossViewsMax(f, c, others, minFlat)) };
    const t = wallThickness(f, PLACE[c].wall);
    if (k.radius < range.min || k.radius > range.max) {
      messages.push({ code: "corner_radius", level: "blocking", cabinetId: cab.id, path: cab.id, params: { corner: c, radius: k.radius, min: range.min, max: range.max } });
      delete ok[c];
    } else if (k.method === "kerf" && k.radius - t < 4 * t) {
      messages.push({ code: "kerf_radius_tight", level: "warning", cabinetId: cab.id, path: cab.id, params: { corner: c, radius: k.radius, min: 5 * t } });
    }
  }
  const out: WithDepth = {};
  for (const c of DEPTH_CORNERS) {
    if (!ok[c]) continue;
    if (PLACE[c].view === "plan") (out.planCorners ??= {})[c as PlanCorner] = ok[c]!;
    else (out.sideCorners ??= {})[c as SideCorner] = ok[c]!;
  }
  return out;
}

/* Curved pieces ------------------------------------------------------------------------------------- */

/** A curved piece or a bent wall: its section and where it runs. */
export interface DepthSection {
  /** The axis it is extruded along, and its outline across it: (x, y) along z, (y, z) along x. */
  along: "x" | "z";
  outline: Array<[number, number]>;
  /** Where it starts and how long it is, along that axis. */
  from: number;
  length: number;
}

/** Points given from a wall (u in from its outer face, y from the front) in the outline's own axes. */
const section = (cab: Sized, w: WallSide, pts: Array<[number, number]>): Array<[number, number]> => {
  const axis = w === "left" || w === "right" ? "x" : "z";
  const [a0, a1] = extent(cab, axis);
  const low = w === "left" || w === "bottom";
  return ccw(dedupe(pts.map(([u, y]): [number, number] => {
    const a = low ? a0 + u : a1 - u;
    return axis === "x" ? [a, y] : [y, a];
  })));
};
type Run = Sized & Pick<ResolvedCabinet, "top">;
/** Where the pieces of a view run: a side's height, or the width between the sides. */
const runAlong = (cab: Run, view: "plan" | "side"): Pick<DepthSection, "along" | "from" | "length"> =>
  view === "plan"
    ? { along: "z", from: cab.baseHeight, length: round1(cab.height - cab.baseHeight - (cab.top.kind === "on" ? carcassThickness(cab as ResolvedCabinet, "top") : 0)) }
    : { along: "x", from: cab.thickness, length: round1(cab.width - 2 * cab.thickness) };

/** The solid block or bent shell of a depth corner. */
export function depthPiece(cab: Run & WithDepth, c: DepthCorner): DepthSection {
  const p = PLACE[c];
  const k = depthCorner(cab, c)!;
  const t = wallThickness(cab, p.wall);
  const r = k.radius;
  const pts = roundInside(k, t)
    ? [...arcOutline(r, r, true), ...arcOutline(r, r - t, false)]
    : [[0, r], [t, r], [t, t], [r, t], ...arcOutline(r, r, true).slice(0, -1)] as Array<[number, number]>;
  return { ...runAlong(cab, p.view), outline: section(cab, p.wall, pts.map(([u, v]) => [u, p.front ? v : cab.sideDepth - v])) };
}
export const depthCornerSource = (c: DepthCorner): string => `corner${c[0]!.toUpperCase()}${c.slice(1)}`;

/** The walls that are kerf-bent at the front, the back or both: one flat piece each, bent across its width. */
export const bentWalls = (cab: WithDepth): WallSide[] => WALLS.filter((w) => depthCorner(cab, AT[w].front)?.method === "kerf" || depthCorner(cab, AT[w].back)?.method === "kerf");

/** A kerf-bent wall: its flat width from its front edge, its bends, and its section. */
export function bentWall(cab: Run & WithDepth, w: WallSide, kerf: { spacing: number; skin: number }): DepthSection & { width: number; bends: Bend[] } {
  const t = wallThickness(cab, w);
  const D = cab.sideDepth;
  const f = depthCorner(cab, AT[w].front);
  const b = depthCorner(cab, AT[w].back);
  const bf = f?.method === "kerf" ? f.radius : 0;
  const bb = b?.method === "kerf" ? b.radius : 0;
  const straight = D - (f?.radius ?? 0) - (b?.radius ?? 0);
  const outer: Array<[number, number]> = [];
  const inner: Array<[number, number]> = [];
  const bends: Bend[] = [];
  let width = 0;
  if (bf) {
    outer.push(...arcOutline(bf, bf, true));
    inner.push(...arcOutline(bf, bf - t, true));
    bends.push({ ...bendOf(0, bf, t, kerf), across: "width" });
    width += bendLength(bf, t);
  } else {
    outer.push([0, f?.radius ?? 0]);
    inner.push([t, f?.radius ?? 0]);
  }
  width += straight;
  if (bb) {
    const back = (pts: Array<[number, number]>) => pts.map(([u, v]): [number, number] => [u, D - v]);
    outer.push(...back(arcOutline(bb, bb, false)));
    inner.push(...back(arcOutline(bb, bb - t, false)));
    bends.push({ ...bendOf(width, bb, t, kerf), across: "width" });
    width += bendLength(bb, t);
  } else {
    outer.push([0, D - (b?.radius ?? 0)]);
    inner.push([t, D - (b?.radius ?? 0)]);
  }
  const view = w === "left" || w === "right" ? "plan" : "side";
  return { ...runAlong(cab, view), width, bends, outline: section(cab, w, [...outer, ...inner.reverse()]) };
}

/** The sides seen from the side: their own corners round, in their frame (X up from the bottom, Y from the front). */
export function sideRounded(cab: WithDepth): Rounded | undefined {
  const s = cab.sideCorners;
  if (!s) return undefined;
  const out: Rounded = {};
  if (s.bottomFront) out.x0y0 = s.bottomFront.radius;
  if (s.topFront) out.xLy0 = s.topFront.radius;
  if (s.bottomBack) out.x0yW = s.bottomBack.radius;
  if (s.topBack) out.xLyW = s.topBack.radius;
  return out;
}

/* Posts --------------------------------------------------------------------------------------------- */

/** Depth of the post behind a curve that carries hinges, mm: room for the plates and their screws. */
export const POST_DEPTH = 100;
export const postSource = (path: string, w: WallSide): string => `${path}/post${w[0]!.toUpperCase()}`;

/**
 * The post behind the end of a front curve, when a door or a flap hinges there (`ResolvedFront.posts`): the curved wall
 * has no flat face near the front to screw the hinges to. As high (or wide) as the opening, as thick as a side, and as
 * deep as the curve at least.
 */
export function postBox(cab: Sized & WithDepth & Pick<ResolvedCabinet, "innerDepth">, node: Pick<ResolvedNode, "x" | "z" | "width" | "height">, w: WallSide): { x: number; y: number; z: number; dx: number; dy: number; dz: number } {
  const t = cab.thickness;
  const r = depthRadius(cab, AT[w].front);
  const dy = Math.min(Math.max(POST_DEPTH, r), cab.innerDepth);
  if (w === "left" || w === "right") return { x: w === "left" ? r : cab.width - r - t, y: 0, z: node.z, dx: t, dy, dz: node.height };
  return { x: node.x, y: 0, z: w === "bottom" ? cab.baseHeight + r : cab.height - r - t, dx: node.width, dy, dz: t };
}

/* Cuts ---------------------------------------------------------------------------------------------- */

/**
 * A corner of a board cut away along a curve: the arc of `radius` about the point `u` in along the board's length and
 * `v` in across its width, with the straight edges that lead to it; radius 0: a square notch, u by v.
 */
export interface CornerCut { radius: number; u: number; v: number }
export type CornerCuts = Partial<Record<keyof Rounded, CornerCut>>;

/** The same cuts on the piece turned a quarter (length and width swapped). */
export const turnCuts = (c: CornerCuts): CornerCuts => {
  const turn = (k: CornerCut | undefined): CornerCut | undefined => k && { radius: k.radius, u: k.v, v: k.u };
  const out: CornerCuts = {};
  if (c.x0y0) out.x0y0 = turn(c.x0y0)!;
  if (c.xLyW) out.xLyW = turn(c.xLyW)!;
  if (c.xLy0) out.x0yW = turn(c.xLy0)!;
  if (c.x0yW) out.xLy0 = turn(c.x0yW)!;
  return out;
};

/** The points of one cut, from the edge v = 0 to the edge u = 0, as distances from the board's corner. */
function cutPoints({ radius: r, u, v }: CornerCut): Array<[number, number]> {
  if (r <= 0) return [[u, 0], [u, v], [0, v]];
  const from = v >= r ? 0 : Math.acos(v / r);
  const to = u >= r ? Math.PI / 2 : Math.asin(u / r);
  const n = Math.max(4, Math.ceil(((to - from) * 180) / Math.PI / 3));
  const arc = Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const a = from + ((to - from) * i) / n;
    return [Math.max(0, u - r * Math.sin(a)), Math.max(0, v - r * Math.cos(a))];
  });
  return [...(v > r ? [[u, 0] as [number, number]] : []), ...arc, ...(u > r ? [[0, v] as [number, number]] : [])];
}

/** The corners at the two ends of each edge of a piece. */
const EDGE_ENDS: Record<keyof PartEdges, readonly [keyof Rounded, keyof Rounded]> = { length1: ["x0y0", "xLy0"], length2: ["x0yW", "xLyW"], width1: ["x0y0", "x0yW"], width2: ["xLy0", "xLyW"] };
/**
 * Edge band one edge of a piece takes, mm: its straight part, and the rounded corners at its ends, counted once when both
 * edges beside one take a band. What is cut away behind a curve is not seen, and takes none.
 */
export function bandLength(p: Pick<PartLine, "length" | "width" | "edges" | "rounded" | "cornerCuts">, side: keyof PartEdges): number {
  if (!p.edges[side]) return 0;
  const long = side === "length1" || side === "length2";
  let mm = long ? p.length : p.width;
  for (const k of EDGE_ENDS[side]) {
    const cut = p.cornerCuts?.[k];
    const r = p.rounded?.[k];
    if (cut) {
      const pts = cutPoints(cut);
      mm -= long ? pts[0]![0] : pts[pts.length - 1]![1];
    } else if (r) {
      const along = (Object.keys(EDGE_ENDS) as Array<keyof PartEdges>).find((e) => e.startsWith("length") && EDGE_ENDS[e].includes(k))!;
      mm += (long || !p.edges[along] ? (Math.PI * r) / 2 : 0) - r;
    }
  }
  return Math.max(0, mm);
}

/** The outline of a rectangle with its corners rounded or cut, counter-clockwise. */
export function cutRect(u0: number, v0: number, u1: number, v1: number, cuts: CornerCuts, rounded: Rounded = {}): Array<[number, number]> {
  const at = (k: keyof Rounded): Array<[number, number]> => {
    const r = rounded[k];
    const cut = cuts[k] ?? (r ? { radius: r, u: r, v: r } : undefined);
    return cut ? cutPoints(cut) : [[0, 0]];
  };
  const r6 = (v: number) => Math.round(v * 1e6) / 1e6 + 0;
  return dedupe([
    ...at("x0y0").reverse().map(([a, b]): [number, number] => [r6(u0 + a), r6(v0 + b)]),
    ...at("xLy0").map(([a, b]): [number, number] => [r6(u1 - a), r6(v0 + b)]),
    ...at("xLyW").reverse().map(([a, b]): [number, number] => [r6(u1 - a), r6(v1 - b)]),
    ...at("x0yW").map(([a, b]): [number, number] => [r6(u0 + a), r6(v1 - b)]),
  ]);
}

/**
 * How a board inside the cabinet is cut to clear the curves: a lying one (`axis` x) those seen from above, a standing one
 * (`axis` z) those seen from the side. `a` and `y`: its span along its length and its depth; `clear`: play kept round it;
 * `front`: the front it is behind, whose posts it goes round. Undefined when nothing reaches it.
 */
export function boardCuts(cab: ResolvedCabinet, axis: "x" | "z", a: [number, number], y: [number, number], front?: ResolvedNode, clear = 0): CornerCuts | undefined {
  if (!hasDepthCorners(cab)) return undefined;
  const [a0, a1] = extent(cab, axis);
  const out: CornerCuts = {};
  for (const c of DEPTH_CORNERS) {
    const p = PLACE[c];
    const k = depthCorner(cab, c);
    if (!k || p.axis !== axis) continue;
    const t = wallThickness(cab, p.wall);
    const post = p.front && front?.front?.posts?.includes(p.wall) ? postBox(cab, front, p.wall) : undefined;
    // From the wall's outer face and from the front (or back) plane: the arc's centre, or the notch's inner corner.
    const cut = post ? { radius: 0, u: k.radius + cab.thickness, v: post.dy } : roundInside(k, t) ? { radius: k.radius - t, u: k.radius, v: k.radius } : { radius: 0, u: k.radius, v: t };
    const grow = cut.radius > 0 ? 0 : clear;
    const u = round1(Math.min(a[1] - a[0], cut.u + grow - (p.low ? a[0] - a0 : a1 - a[1])));
    const v = round1(Math.min(y[1] - y[0], cut.v + grow - (p.front ? y[0] : cab.sideDepth - y[1])));
    const radius = round1(Math.max(0, cut.radius - (cut.radius > 0 ? clear : 0)));
    if (u <= 0 || v <= 0 || (radius > 0 && Math.hypot(Math.min(u, radius), Math.min(v, radius)) <= radius)) continue;
    out[p.low ? (p.front ? "x0y0" : "x0yW") : p.front ? "xLy0" : "xLyW"] = { radius, u, v };
  }
  return Object.keys(out).length ? out : undefined;
}

/** The compartment whose front covers `node` (its own or one above it), when that front has posts. */
export const postedFront = (cab: ResolvedCabinet, node: Pick<ResolvedNode, "coveredBy">): ResolvedNode | undefined =>
  node.coveredBy ? cabinetNodes(cab).find((n) => n.path === node.coveredBy && n.front?.posts?.length) : undefined;

/* What follows the curves ---------------------------------------------------------------------------- */

/** How far in from the left or right the bottom is flat, at depth `y`: past the curves seen from the front and from above. */
export function flatFrom(cab: Pick<ResolvedCabinet, "corners" | "sideDepth"> & WithDepth, side: "left" | "right", y: number): number {
  const r = wallRadii(cab, side);
  const seen = cab.corners?.[side === "left" ? "bottomLeft" : "bottomRight"]?.radius ?? 0;
  return Math.max(seen, y < r.front ? r.front : 0, y > cab.sideDepth - r.back ? r.back : 0);
}

/** How far from the front the front and rear rows of shelf-pin holes are, on the board left or right of an opening. */
export function pinRows(cab: ResolvedCabinet, node: ResolvedNode, side: "left" | "right", m: { frontDistance: number; rearDistance: number; diameter: number }): number[] {
  const wall = node.bounds[side] === `${cab.id}/${WALL_BOARD[side]}`;
  const r = wall ? wallRadii(cab, side) : { front: 0, back: 0 };
  const front = postedFront(cab, node);
  const start = wall && r.front && front?.front?.posts?.includes(side) ? postBox(cab, front, side).dy : r.front;
  const y0 = Math.max(node.y + m.frontDistance, start ? start + m.frontDistance : 0);
  const y1 = Math.min(node.y + node.depth - m.rearDistance, r.back ? cab.sideDepth - r.back - m.rearDistance : Infinity);
  const middle = (start + cab.sideDepth - r.back) / 2;
  return y1 > y0 || !(start || r.back) ? [y0, y1] : [middle - m.diameter, middle + m.diameter];
}
/**
 * The shelf-pin holes of an opening on the boards left and right of it: a front and a rear row on their flat part, past
 * the curves and the posts, and none above or below where a board is cut round.
 */
export function shelfPinHoles(cab: ResolvedCabinet, node: ResolvedNode, profile: Pick<CompanyProfile, "machining" | "construction">): Record<"left" | "right", Array<{ y: number; z: number }>> {
  const m = machiningOf(profile).shelfPins;
  const shelves = node.elements.flatMap((e) => (e.type === "shelf" && e.mount === "adjustable" ? [e] : []));
  const heights = shelfPinHeights({ z: node.z, height: node.height, shelves }, profile);
  const at = (side: "left" | "right") => {
    const wall = node.bounds[side] === `${cab.id}/${WALL_BOARD[side]}`;
    return heights.flatMap((z) => pinRows(cab, node, side, m).filter((y) => onFlat(cab, wall ? side : null, y, z, m.diameter)).map((y) => ({ y, z })));
  };
  return { left: at("left"), right: at("right") };
}
/** Whether a hole of `d` mm at (y, z) is on a standing board: not in a curve seen from the side, nor from the front on a side. */
function onFlat(cab: ResolvedCabinet, side: "left" | "right" | null, y: number, z: number, d: number): boolean {
  if (side && cab.corners) {
    const top = cab.corners[side === "left" ? "topLeft" : "topRight"]?.radius ?? 0;
    const bottom = cab.corners[side === "left" ? "bottomLeft" : "bottomRight"]?.radius ?? 0;
    if ((top && z + d / 2 > cab.height - top) || (bottom && z - d / 2 < cab.baseHeight + bottom)) return false;
  }
  return SIDE_CORNERS.every((c) => {
    const r = depthRadius(cab, c);
    if (!r) return true;
    const p = PLACE[c];
    return !((p.front ? y - d / 2 < r : y + d / 2 > cab.sideDepth - r) && (p.low ? z - d / 2 < cab.baseHeight + r : z + d / 2 > cab.height - r));
  });
}

/* Clashes -------------------------------------------------------------------------------------------- */

/** What an opening keeps beyond a curve before the next upright or fixed shelf, mm: less, and its boards would be cut away. */
const BESIDE = 30;

/** What stands where a depth curve is and cannot follow it: a blocking `corner_clash` naming the piece. */
export function depthClashes(cab: ResolvedCabinet, messages: EngineMessage[], pins: { diameter: number; rearDistance: number }): void {
  const { diameter: pin, rearDistance: rear } = pins;
  const nodes = cabinetNodes(cab);
  for (const c of DEPTH_CORNERS) {
    const k = depthCorner(cab, c);
    if (!k) continue;
    const p = PLACE[c];
    const [a0, a1] = extent(cab, p.axis);
    const posted = p.front && nodes.some((n) => n.front?.posts?.includes(p.wall));
    const reach = k.radius + (posted ? cab.thickness : 0);
    const deep = posted ? Math.max(POST_DEPTH, k.radius) : k.radius;
    const inA = (lo: number, hi: number, more = 0) => (p.low ? lo < a0 + reach + more - 1e-6 : hi > a1 - reach - more + 1e-6);
    const inY = (lo: number, hi: number) => (p.front ? lo < deep - 1e-6 : hi > cab.sideDepth - deep + 1e-6);
    const clash = (path: string) => messages.push({ code: "corner_clash", level: "blocking", cabinetId: cab.id, path, params: { corner: c } });
    const plan = p.view === "plan";
    if (plan) for (const col of cab.columns.slice(1)) if (inA(col.x - carcassThickness(cab, "upright"), col.x, BESIDE)) clash(`${cab.id}/upright${col.index}`);
    for (const n of nodes) {
      const split = n.split;
      if (split && (split.along === "width") === plan) {
        for (const kid of split.children.slice(0, -1)) {
          const end = plan ? kid.x + kid.width : kid.z + kid.height;
          if (inA(end, end + split.thickness, BESIDE)) clash(`${kid.path}/${plan ? "right" : "top"}`);
        }
      }
      const touches = plan ? inA(n.x, n.x + n.width) : inA(n.z, n.z + n.height);
      if (!touches) continue;
      const middle = n.y + n.depth / 2;
      for (const e of n.elements) {
        if (e.type === "shelf" && !plan && inA(e.z - e.thickness / 2 - (e.mount === "adjustable" ? pin : 0), e.z + e.thickness / 2)) clash(e.path);
        if (e.type === "pullout_shelf" && (plan || inA(e.z - e.thickness / 2, e.z + e.thickness / 2))) clash(e.path);
        // Drawers run on straight faces; below a curve at the top front they only lose height, as their fronts do.
        const behindPost = p.front && !!postedFront(cab, n)?.front?.posts?.includes(p.wall);
        if (e.type === "drawers" && (plan || !p.front || behindPost)) clash(e.path);
        // A half-depth shelf stands at the back: a side curved there must still hold it.
        if (e.type === "shelf" && e.depth === "half" && plan && !p.front && n.y + n.depth / 2 > cab.sideDepth - k.radius - rear - pin) clash(e.path);
        if (e.type === "rail" && inY(middle, middle) && (plan || inA(e.z, e.z))) clash(e.path);
        if (e.type === "back" && inY(e.y, e.y + e.thickness)) clash(e.path);
        if (e.type === "cutout") {
          const across = e.panel === "left" || e.panel === "right";
          const lying = e.panel === "top" || e.panel === "bottom";
          const x: [number, number] = across ? (e.panel === "left" ? [n.x - 1, n.x] : [n.x + n.width, n.x + n.width + 1]) : [n.x + e.u - e.width / 2, n.x + e.u + e.width / 2];
          const z: [number, number] = lying ? (e.panel === "bottom" ? [n.z - 1, n.z] : [n.z + n.height, n.z + n.height + 1]) : [n.z + e.v - e.height / 2, n.z + e.v + e.height / 2];
          const y: [number, number] = across ? [n.y + e.u - e.width / 2, n.y + e.u + e.width / 2] : lying ? [n.y + e.v - e.height / 2, n.y + e.v + e.height / 2] : [n.y + n.depth, cab.sideDepth];
          if (inY(...y) && inA(...(plan ? x : z))) clash(e.path);
        }
      }
    }
  }
}

/** Whether a solid block of this corner is square inside. */
export const squareInside = (cab: Sized & WithDepth, c: DepthCorner): boolean => {
  const k = depthCorner(cab, c);
  return !!k && k.method === "block" && blockSquareInside(k.radius, wallThickness(cab, PLACE[c].wall));
};
export { WALL_BOARD, WALLS, AT as WALL_CORNERS, wallThickness };
