import type { CabinetCorner, CornerMethod, PlanCorner, PlanCorners } from "./design.ts";
import { CABINET_CORNERS } from "./design.ts";
import { carcassThickness } from "./board-thickness.ts";
import type { ResolvedCabinet } from "./normalize.ts";
import { round1 } from "./units.ts";
import type { CompanyProfile } from "./profile.ts";

/**
 * Rounded corners (openspec `rounded-corners`).
 *
 * Seen from the front, the top or the bottom of a cabinet may meet a side in a curve instead of a square corner, as on
 * a console whose top bends down into its legs. `radius` is the outside radius. Each curve is made one of three ways:
 * - `block`: a solid block glued between the two boards, round outside and square inside, so the inside of the cabinet
 *   keeps its square corner; the top (or bottom) and the side stop where the curve starts;
 * - `kerf`: the board itself is bent: saw kerfs on its inner face over the bend, so the boards that meet in kerf-bent
 *   corners are ONE flat piece in the cut list, as long as their flat parts plus the bends (on the neutral axis);
 * - `bent`: a bent plywood shell, pressed in a mould or bought, as thick as the boards, between them.
 * A kerf-bent or bent corner is round inside too (radius − thickness): what stands inside keeps clear of it, and the
 * back follows it.
 *
 * Seen from above, a top that overhangs the sides and a worktop may have rounded corners (`plan`), cut on the CNC.
 *
 * Lengths in mm; in the cabinet's frame x from its left outer face, z from the floor.
 */

export interface ResolvedCorner {
  radius: number;
  method: CornerMethod;
}
export type ResolvedCorners = Partial<Record<CabinetCorner, ResolvedCorner>>;

/** The corner's position: on the left or right side, at the top or the bottom. */
export const isLeft = (c: CabinetCorner): boolean => c === "topLeft" || c === "bottomLeft";
export const isTop = (c: CabinetCorner): boolean => c === "topLeft" || c === "topRight";
/** The other corner of the same board across (top or bottom), and of the same side. */
export const acrossOf = (c: CabinetCorner): CabinetCorner => ({ topLeft: "topRight", topRight: "topLeft", bottomLeft: "bottomRight", bottomRight: "bottomLeft" } as const)[c];
export const alongOf = (c: CabinetCorner): CabinetCorner => ({ topLeft: "bottomLeft", bottomLeft: "topLeft", topRight: "bottomRight", bottomRight: "topRight" } as const)[c];
/** Left and right swapped: the corner of a mirrored cabinet. */
export const mirroredCorner = acrossOf;

/** The part source of a corner's block or shell, after the cabinet's id: "cornerTopLeft". */
export const cornerSource = (c: CabinetCorner): string => `corner${c[0]!.toUpperCase()}${c.slice(1)}`;

/** The corners of a resolved cabinet (absent before engine 0.9). */
export const cornersOf = (cab: Pick<ResolvedCabinet, "corners">): ResolvedCorners => cab.corners ?? {};
/** The radius at a corner, 0 when square. */
export const radiusAt = (cab: Pick<ResolvedCabinet, "corners">, c: CabinetCorner): number => cab.corners?.[c]?.radius ?? 0;
export const hasCorners = (cab: Pick<ResolvedCabinet, "corners">): boolean => !!cab.corners && Object.keys(cab.corners).length > 0;

/** Length of a 90° bend on the board's neutral axis (half its thickness in): what a bent board needs flat. */
export const bendLength = (radius: number, thickness: number): number => (Math.PI / 2) * (radius - thickness / 2);

/** Points of an arc around (cx, cz) from angle `a0` to `a1` (degrees, counter-clockwise from +x), both ends included. */
export function arcPoints(cx: number, cz: number, r: number, a0: number, a1: number): Array<[number, number]> {
  const n = Math.max(8, Math.ceil(Math.abs(a1 - a0) / 3));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [round6(cx + r * Math.cos(a)), round6(cz + r * Math.sin(a))] as [number, number];
  });
}
const round6 = (v: number) => Math.round(v * 1e6) / 1e6 + 0;

/** What the limits of a corner's radius depend on. */
export interface CornerFrame {
  width: number;
  carcassHeight: number;
  /** Thicknesses of the sides, the top and the bottom. */
  side: number;
  top: number;
  bottom: number;
  /** The radii of the other corners (0 or absent: square). */
  radii: Partial<Record<CabinetCorner, number>>;
  /** The shortest straight part a board may keep beside a curve (the machines' shortest part, at least its thickness). */
  minFlat: number;
}

/**
 * The radii a corner may take: at least as large as the boards it joins are thick, and leaving the board across (the
 * top or the bottom) and the side room between this corner and the next one. Empty (min > max) when it cannot be round.
 */
export function cornerRange(f: CornerFrame, c: CabinetCorner): { min: number; max: number } {
  const min = Math.max(f.side, isTop(c) ? f.top : f.bottom);
  const across = f.radii[acrossOf(c)] || f.side;
  const along = f.radii[alongOf(c)] || 0;
  const max = Math.floor(Math.min(f.width - across, f.carcassHeight - along) - f.minFlat);
  return { min, max };
}

/** The frame of a resolved cabinet's corners, for a workshop whose machines take parts down to `minPartLength`. */
export function cornerFrame(cab: ResolvedCabinet, profile: Pick<CompanyProfile, "machines">): CornerFrame {
  const radii: CornerFrame["radii"] = {};
  for (const c of CABINET_CORNERS) if (cab.corners?.[c]) radii[c] = cab.corners[c]!.radius;
  const minFlat = Math.max(cab.thickness, ...profile.machines.map((m) => m.minPartLength ?? 0));
  return { width: cab.width, carcassHeight: cab.carcassHeight, side: cab.thickness, top: carcassThickness(cab, "top"), bottom: carcassThickness(cab, "bottom"), radii, minFlat };
}

/**
 * A point given from a corner (u inward from the side's outer face, v inward from the top's or bottom's outer face), in
 * the cabinet's frame (x, z).
 */
function fromCorner(cab: Pick<ResolvedCabinet, "width" | "height" | "baseHeight">, c: CabinetCorner): (u: number, v: number) => [number, number] {
  return (u, v) => [round6(isLeft(c) ? u : cab.width - u), round6(isTop(c) ? cab.height - v : cab.baseHeight + v)];
}

/** The quarter arc of radius `r` from the corner's top or bottom board (u = R, v = R − r) to its side (u = R − r, v = R), centre (R, R). */
function quarter(R: number, r: number, toSide: boolean): Array<[number, number]> {
  const n = Math.max(8, Math.ceil(90 / 3));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((toSide ? i : n - i) / n) * (Math.PI / 2);
    return [R - r * Math.sin(a), R - r * Math.cos(a)] as [number, number];
  });
}

/** Keeps the outline counter-clockwise in (x, z) (a mirrored corner flips it). */
function ccw(points: Array<[number, number]>): Array<[number, number]> {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [x0, z0] = points[i]!;
    const [x1, z1] = points[(i + 1) % points.length]!;
    area += x0 * z1 - x1 * z0;
  }
  return area < 0 ? [...points].reverse() : points;
}

/**
 * A solid corner block is square inside (rebated to the boards' inner faces) while the rebate's corner stays at least
 * half a board inside its round face, up to about 2.2 board thicknesses; a larger block would be cut through there, so
 * it is round inside too, as thick as the boards it joins (a solid ring cut from its r × r blank).
 */
export const blockSquareInside = (radius: number, thickness: number): boolean => radius - (radius - thickness) * Math.SQRT2 >= thickness / 2 - 1e-9;

/** Whether a rounded corner is round inside too (kerf-bent, bent, or a large solid block): nothing may stand there. */
export const roundInside = (corner: { radius: number; method: CornerMethod }, thickness: number): boolean =>
  corner.method !== "block" || !blockSquareInside(corner.radius, thickness);

/**
 * The outline seen from the front of a solid corner block (`block`): round outside, square inside against the side
 * (thickness `ts`) and the top or bottom (`th`); a large one round inside too (`blockSquareInside`).
 */
export function blockOutline(cab: ResolvedCabinet, c: CabinetCorner): Array<[number, number]> {
  const r = radiusAt(cab, c);
  const ts = cab.thickness;
  if (!blockSquareInside(r, ts)) return shellOutline(cab, c);
  const th = carcassThickness(cab, isTop(c) ? "top" : "bottom");
  const at = fromCorner(cab, c);
  const pts: Array<[number, number]> = [[0, r], [ts, r], [ts, th], [r, th], ...quarter(r, r, true).slice(0, -1)];
  return ccw(dedupe(pts.map(([u, v]) => at(u, v))));
}

/** The outline seen from the front of a bent plywood shell (`bent`): a quarter ring `t` thick. */
export function shellOutline(cab: ResolvedCabinet, c: CabinetCorner): Array<[number, number]> {
  const r = radiusAt(cab, c);
  const t = cab.thickness;
  const at = fromCorner(cab, c);
  const pts: Array<[number, number]> = [...quarter(r, r, true), ...quarter(r, r - t, false)];
  return ccw(dedupe(pts.map(([u, v]) => at(u, v))));
}

const dedupe = (pts: Array<[number, number]>): Array<[number, number]> =>
  pts.filter((p, i) => {
    const q = pts[(i + pts.length - 1) % pts.length]!;
    return Math.abs(p[0] - q[0]) > 1e-6 || Math.abs(p[1] - q[1]) > 1e-6;
  });

/** The carcass boards around the outline of a cabinet seen from the front, walking from the bottom up the left side. */
export type LoopBoard = "bottom" | "sideL" | "top" | "sideR";
/** The boards and corners of the loop, in walking order: each corner joins the board before it and the one after. */
const LOOP: Array<{ board: LoopBoard; after: CabinetCorner }> = [
  { board: "bottom", after: "bottomLeft" },
  { board: "sideL", after: "topLeft" },
  { board: "top", after: "topRight" },
  { board: "sideR", after: "bottomRight" },
];

/** Boards joined by kerf-bent corners: one flat piece each, its boards in walking order. */
export interface KerfStrip {
  boards: LoopBoard[];
  /** The corners bent inside it, in walking order. */
  corners: CabinetCorner[];
  /** The board whose source names the piece: its top, else its bottom. */
  main: "top" | "bottom";
}

/** The kerf-bent strips of a cabinet (none when no corner is kerf-bent). Four kerf-bent corners are refused upstream. */
export function kerfStrips(cab: Pick<ResolvedCabinet, "corners">): KerfStrip[] {
  const kerf = (c: CabinetCorner) => cab.corners?.[c]?.method === "kerf";
  const breakAt = LOOP.findIndex((e) => !kerf(e.after));
  if (breakAt < 0 || LOOP.every((e) => !kerf(e.after))) return [];
  const strips: KerfStrip[] = [];
  let current: KerfStrip | null = null;
  for (let k = 1; k <= LOOP.length; k++) {
    const e = LOOP[(breakAt + k) % LOOP.length]!;
    if (!current) current = { boards: [], corners: [], main: "top" };
    current.boards.push(e.board);
    if (kerf(e.after)) current.corners.push(e.after);
    else {
      if (current.corners.length) strips.push({ ...current, main: current.boards.includes("top") ? "top" : "bottom" });
      current = null;
    }
  }
  return strips;
}

/** The straight part of a loop board seen from the front: where its outer and inner faces run, in walking order. */
interface Straight {
  outer: [[number, number], [number, number]];
  inner: [[number, number], [number, number]];
  length: number;
}

/** Where the straight part of a carcass board ends at a corner: the curve's start, or the square joint. */
function straightOf(cab: ResolvedCabinet, b: LoopBoard): Straight {
  const W = cab.width;
  const H = cab.height;
  const B = cab.baseHeight;
  const t = cab.thickness;
  const r = (c: CabinetCorner) => radiusAt(cab, c);
  if (b === "top" || b === "bottom") {
    const th = carcassThickness(cab, b);
    const [cl, cr] = b === "top" ? (["topLeft", "topRight"] as const) : (["bottomLeft", "bottomRight"] as const);
    const x0 = r(cl) || t;
    const x1 = W - (r(cr) || t);
    const zo = b === "top" ? H : B;
    const zi = b === "top" ? H - th : B + th;
    // The top walks right, the bottom left.
    return b === "top"
      ? { outer: [[x0, zo], [x1, zo]], inner: [[x0, zi], [x1, zi]], length: x1 - x0 }
      : { outer: [[x1, zo], [x0, zo]], inner: [[x1, zi], [x0, zi]], length: x1 - x0 };
  }
  const left = b === "sideL";
  const z0 = B + r(left ? "bottomLeft" : "bottomRight");
  const z1 = H - r(left ? "topLeft" : "topRight");
  const xo = left ? 0 : W;
  const xi = left ? t : W - t;
  return left
    ? { outer: [[xo, z0], [xo, z1]], inner: [[xi, z0], [xi, z1]], length: z1 - z0 }
    : { outer: [[xo, z1], [xo, z0]], inner: [[xi, z1], [xi, z0]], length: z1 - z0 };
}

/** The angles (degrees) a corner's arc runs between, in walking order, and its centre. */
function cornerArc(cab: ResolvedCabinet, c: CabinetCorner): { cx: number; cz: number; from: number; to: number } {
  const r = radiusAt(cab, c);
  const W = cab.width;
  const H = cab.height;
  const B = cab.baseHeight;
  switch (c) {
    case "bottomLeft": return { cx: r, cz: B + r, from: 270, to: 180 };
    case "topLeft": return { cx: r, cz: H - r, from: 180, to: 90 };
    case "topRight": return { cx: W - r, cz: H - r, from: 90, to: 0 };
    case "bottomRight": return { cx: W - r, cz: B + r, from: 0, to: -90 };
  }
}

/** A bend of a kerf-bent piece, along its length from the strip's first end (on the neutral axis). */
export interface Bend {
  /** Where the bend starts and how long it is, flat. */
  at: number;
  length: number;
  radius: number;
  /** Degrees. */
  angle: 90;
  /** The kerfs: how many, how far apart, how deep (the board less the skin left under them). */
  kerfs: number;
  spacing: number;
  depth: number;
}

/**
 * A kerf-bent strip: its flat length, its bends, and its outline seen from the front (the outer face walked forward,
 * the inner face back).
 */
export function stripGeometry(cab: ResolvedCabinet, s: KerfStrip, kerf: { spacing: number; skin: number }): { length: number; bends: Bend[]; outline: Array<[number, number]> } {
  const t = cab.thickness;
  const outer: Array<[number, number]> = [];
  const inner: Array<[number, number]> = [];
  const bends: Bend[] = [];
  let at = 0;
  s.boards.forEach((b, i) => {
    const st = straightOf(cab, b);
    outer.push(...st.outer);
    inner.push(...st.inner);
    at += st.length;
    const c = s.corners[i];
    if (!c) return;
    const r = radiusAt(cab, c);
    const a = cornerArc(cab, c);
    outer.push(...arcPoints(a.cx, a.cz, r, a.from, a.to).slice(1, -1));
    inner.push(...arcPoints(a.cx, a.cz, r - t, a.from, a.to).slice(1, -1));
    const length = bendLength(r, t);
    const kerfs = Math.max(2, Math.ceil(length / kerf.spacing - 1e-9) + 1);
    bends.push({ at: round1(at), length: round1(length), radius: r, angle: 90, kerfs, spacing: round1(length / (kerfs - 1)), depth: round1(t - kerf.skin) });
    at += length;
  });
  return { length: at, bends, outline: ccw(dedupe([...outer, ...inner.reverse()]).map(([x, z]) => [round6(x), round6(z)])) };
}

/** The rounded corners of a board seen from above, in its own frame (X along its length from x0, Y across from y0). */
export interface Rounded {
  x0y0?: number;
  xLy0?: number;
  x0yW?: number;
  xLyW?: number;
}
/** Plan corners of a board lying left to right, front edge at y0: front left is (x0, y0). */
export const ROUNDED_OF_PLAN: Record<PlanCorner, keyof Rounded> = { frontLeft: "x0y0", frontRight: "xLy0", backLeft: "x0yW", backRight: "xLyW" };

/** The rounded corners of a lying board from its plan corners (none when all are square). */
export function roundedOf(plan: PlanCorners | undefined): Rounded | undefined {
  if (!plan) return undefined;
  const out: Rounded = {};
  for (const [k, v] of Object.entries(plan) as Array<[PlanCorner, number | undefined]>) if (v && v > 0) out[ROUNDED_OF_PLAN[k]] = v;
  return Object.keys(out).length ? out : undefined;
}

/** The same corners on the piece turned a quarter (length and width swapped): (x, y) becomes (y, x). */
export const turnRounded = (r: Rounded): Rounded => {
  const out: Rounded = {};
  if (r.x0y0) out.x0y0 = r.x0y0;
  if (r.xLyW) out.xLyW = r.xLyW;
  if (r.xLy0) out.x0yW = r.xLy0;
  if (r.x0yW) out.xLy0 = r.x0yW;
  return out;
};

/** The largest radius a corner of a board seen from above may take: half its shorter side. */
export const planRadiusMax = (length: number, width: number): number => Math.floor(Math.min(length, width) / 2);

/** The outline of a rectangle (u0..u1 by v0..v1) with rounded corners, counter-clockwise; radii by corner. */
export function roundedRect(u0: number, v0: number, u1: number, v1: number, r: Rounded): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const corner = (cu: number, cv: number, rad: number | undefined, a0: number, x: number, y: number) => {
    if (rad && rad > 0) pts.push(...arcPoints(cu, cv, rad, a0, a0 + 90));
    else pts.push([x, y]);
  };
  corner(u0 + (r.x0y0 ?? 0), v0 + (r.x0y0 ?? 0), r.x0y0, 180, u0, v0);
  corner(u1 - (r.xLy0 ?? 0), v0 + (r.xLy0 ?? 0), r.xLy0, 270, u1, v0);
  corner(u1 - (r.xLyW ?? 0), v1 - (r.xLyW ?? 0), r.xLyW, 0, u1, v1);
  corner(u0 + (r.x0yW ?? 0), v1 - (r.x0yW ?? 0), r.x0yW, 90, u0, v1);
  return dedupe(pts);
}

/**
 * The cabinet's back follows the corners that are round inside (kerf-bent or bent): its corners rounded to them, in its
 * own frame (X along the width from the left, Y up from its lower edge). In a groove it reaches `grooveDepth` into the
 * boards; nailed on, it covers them.
 */
export function backRounded(cab: Pick<ResolvedCabinet, "corners" | "thickness" | "back">, grooveDepth: number): Rounded | undefined {
  const out: Rounded = {};
  const key: Record<CabinetCorner, keyof Rounded> = { bottomLeft: "x0y0", bottomRight: "xLy0", topLeft: "x0yW", topRight: "xLyW" };
  for (const c of CABINET_CORNERS) {
    const k = cab.corners?.[c];
    if (!k || !roundInside(k, cab.thickness)) continue;
    const radius = round1(cab.back.kind === "inset" ? k.radius - cab.thickness + grooveDepth : k.radius);
    if (radius > 0) out[key[c]] = radius;
  }
  return Object.keys(out).length ? out : undefined;
}
