import { columnRuns, runBack, uprightOf } from "./carcass.ts";
import { leafHinges, selectSlide } from "./derive.ts";
import { connectorStations, hingeCentres, machiningOf } from "./drilling.ts";
import { placeHandle, type HandleFrame } from "./handle-place.ts";
import { layoutParts, type Axis, type PartLayout, type PlacedPart } from "./layout.ts";
import { cabinetNodes, type ResolvedCabinet, type ResolvedHandle, type ResolvedShelf } from "./normalize.ts";
import { unturned } from "./grain.ts";
import type { PartLine, PartOperations, PartRole } from "./parts.ts";
import type { CompanyProfile } from "./profile.ts";
import { round1 } from "./units.ts";
import { CABINET_CORNERS } from "./design.ts";
import { hingeClear } from "./corners.ts";
import { postSource, shelfPinHoles, wallRadii, type WallSide } from "./depth-corners.ts";
import { leafEdges, leafHingeHeight, radians } from "./slope.ts";

/**
 * Machining: every drilled hole and groove of every piece, placed in the piece's own coordinate system.
 *
 * Piece coordinate system (right-handed, mm), the frame the machine programs are written in:
 * - X along the length (the grain), 0 to length;
 * - Y along the width, 0 to width. Y = 0 is the edge `length1` of the parts list: the visible front edge of carcass
 *   parts (sides, top, bottom, uprights, shelves), the bottom edge of panels standing across the cabinet (back, plinth,
 *   drawer fronts, drawer box sides and ends), the left edge of doors seen from the front;
 * - Z through the thickness, 0 to thickness. Face "top" (Z = thickness) is the machining face, the face lying up on
 *   the machine table and drilled from above: the inner face of every part (the face towards the inside of the cabinet
 *   or of the drawer box, the inner face of fronts where the hinge cups go). Face "bottom" (Z = 0) is the other face.
 * - Edges: "x0" (X = 0), "xL" (X = length), "y0" (Y = 0), "yW" (Y = width).
 * With Y and Z fixed that way the direction of X follows (X = Y × Z): a left side and a right side are mirror images,
 * so they get mirrored programs.
 *
 * Operations are computed in cabinet coordinates from the part layout (so that mating holes meet), then moved into the
 * piece's frame. All numbers come from the profile's construction standards, hardware and machining settings.
 */

export type MachiningFace = "top" | "bottom";
export type MachiningEdge = "x0" | "xL" | "y0" | "yW";

export type BorePurpose =
  | "shelf_pin" | "hinge_cup" | "hinge_plate" | "cam" | "bolt" | "connector_edge" | "dowel" | "dowel_edge" | "slide" | "handle" | "front_fixing";
export type GroovePurpose = "back" | "drawer_bottom" | "kerf";

export interface Bore {
  kind: "bore";
  /** Where the tool enters: a face (drilled vertically) or an edge (drilled horizontally). */
  side: MachiningFace | MachiningEdge;
  /** Centre of the bore where it enters the piece. */
  x: number;
  y: number;
  z: number;
  diameter: number;
  /** Depth from the entry surface; the thickness for a through hole. */
  depth: number;
  through: boolean;
  purpose: BorePurpose;
}

export interface Groove {
  kind: "groove";
  side: MachiningFace;
  /** Centre line of the groove on the face. */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  depth: number;
  purpose: GroovePurpose;
}

/** A hole cut through the piece (socket, cable grommet, skirting notch), centred at (x, y) on the face. */
export interface Cutout {
  kind: "cutout";
  side: MachiningFace;
  shape: "round" | "rect";
  x: number;
  y: number;
  /** Along X (the diameter of a round hole). */
  width: number;
  /** Along Y. */
  height: number;
  purpose: "cutout" | "skirting";
}

export type Operation = Bore | Groove | Cutout;

type V = [number, number, number];

/** A piece's frame in cabinet (layout) coordinates: local (X, Y, Z) maps to origin + X·xDir + Y·yDir + Z·zDir. */
export interface PieceFrame {
  origin: V;
  xDir: V;
  yDir: V;
  zDir: V;
}

export interface PieceMachining {
  piece: PlacedPart;
  frame: PieceFrame;
  operations: Operation[];
}

/** The program of a parts-list line, or of one hand of it when its pieces are mirror images. */
export interface MachiningProgram {
  partId: string;
  /** "" when every piece of the line is machined alike; "a", "b"… for each distinct program (in layout order). */
  variant: string;
  role: PartRole;
  cabinetId: string;
  boardId: string;
  length: number;
  width: number;
  thickness: number;
  /** Pieces made with this program. */
  quantity: number;
  sources: string[];
  operations: Operation[];
}

export interface MachiningResult {
  layout: PartLayout;
  pieces: PieceMachining[];
  programs: MachiningProgram[];
}

const UNIT: Record<Axis, V> = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const AXES: Axis[] = ["x", "y", "z"];
const IDX: Record<Axis, number> = { x: 0, y: 1, z: 2 };
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scale = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** Rounds to 0.01 mm after snapping float noise, so 47.674999… and 47.675000…1 give the same position on mirrored or stacked pieces. */
const r2 = (v: number) => {
  const r = Math.round(Math.round(v * 1e4) / 100) / 100;
  return Object.is(r, -0) ? 0 : r;
};

const lo = (p: PlacedPart, a: Axis) => p[a];
const ext = (p: PlacedPart, a: Axis) => ({ x: p.dx, y: p.dy, z: p.dz })[a];
const hi = (p: PlacedPart, a: Axis) => lo(p, a) + ext(p, a);
const near = (a: number, b: number) => Math.abs(a - b) < 0.05;
/** `at` moved, if needed, so that holes `half` either side of it (radius `r`) stay on the board along `a`. */
const onBoard = (at: number, board: PlacedPart, a: Axis, half: number, r: number) => {
  const min = lo(board, a) + half + r;
  const max = hi(board, a) - half - r;
  return min > max ? at : Math.min(max, Math.max(min, at));
};

/** The frame of a piece whose machining face points along `normal` (± its thickness axis). */
export function machiningFrame(p: PlacedPart, normal: V): PieceFrame {
  const clean = (v: V): V => [v[0] + 0, v[1] + 0, v[2] + 0];
  const yDir = UNIT[p.axes.width];
  const zDir = clean(normal);
  const xDir = clean(cross(yDir, zDir));
  const origin: V = [0, 0, 0];
  for (const a of AXES) {
    const i = IDX[a];
    const along = [xDir, yDir, zDir].find((d) => d[i] !== 0)!;
    origin[i] = along[i]! > 0 ? lo(p, a) : hi(p, a);
  }
  return { origin, xDir, yDir, zDir };
}

/** Local (piece) coordinates of a cabinet point. */
export function toLocal(f: PieceFrame, p: V): V {
  const d = sub(p, f.origin);
  return [dot(d, f.xDir), dot(d, f.yDir), dot(d, f.zDir)];
}

/** Cabinet coordinates of a local point. */
export function toCabinet(f: PieceFrame, l: V): V {
  return [0, 1, 2].map((i) => f.origin[i]! + l[0] * f.xDir[i]! + l[1] * f.yDir[i]! + l[2] * f.zDir[i]!) as V;
}

/** Direction (unit, cabinet coordinates) into the material of a bore entering at `side`. */
export function sideDirection(f: PieceFrame, side: Bore["side"]): V {
  switch (side) {
    case "top": return scale(f.zDir, -1);
    case "bottom": return f.zDir;
    case "x0": return f.xDir;
    case "xL": return scale(f.xDir, -1);
    case "y0": return f.yDir;
    case "yW": return scale(f.yDir, -1);
  }
}

/** The operation counts a list of operations gives (as in the parts list). */
export function operationCounts(ops: Operation[]): PartOperations {
  let holes = 0;
  let hingeCups = 0;
  let grooves = 0;
  let cutouts = 0;
  for (const o of ops) {
    if (o.kind === "groove") grooves++;
    else if (o.kind === "cutout") cutouts++;
    else if (o.purpose === "hinge_cup") hingeCups++;
    else holes++;
  }
  return cutouts ? { holes, hingeCups, grooves, cutouts } : { holes, hingeCups, grooves };
}

/** Carcass boards: the pieces design paths name as panels (joints, pins, plates, cut-outs go into them). */
const BOARD_ROLES = new Set<PartRole>(["side", "top", "bottom", "upright", "divider", "fixed_shelf", "back", "hinge_post"]);

interface CabBore { at: V; dir: V; diameter: number; depth: number; through: boolean; purpose: BorePurpose }
interface CabGroove { from: V; to: V; dir: V; width: number; depth: number; purpose: GroovePurpose }
interface CabCutout { at: V; uDir: V; shape: Cutout["shape"]; width: number; height: number; purpose: Cutout["purpose"] }

/** The inner (lower) face normal of a tilted top (a sloped top, length along x, rising by its tilt towards +x). */
function tiltedNormal(p: PlacedPart): V {
  const a = radians(p.tilt ?? 0);
  return [Math.sin(a), 0, -Math.cos(a)];
}

/**
 * The frame of a tilted piece (a sloped top): X along its length (the slope), Y along its width, Z through its thickness
 * towards its machining face. The origin is the corner where every point of the piece has X, Y and Z ≥ 0.
 */
function tiltedFrame(p: PlacedPart, normal: V): PieceFrame {
  const yDir = UNIT[p.axes.width];
  const zDir: V = [normal[0] + 0, normal[1] + 0, normal[2] + 0];
  const xDir = cross(yDir, zDir).map((v) => v + 0) as V;
  const corners: V[] = (p.outline?.points ?? []).flatMap(([x, z]) => [[x, p.y, z] as V, [x, p.y + p.dy, z] as V]);
  const origin: V = [0, 0, 0];
  for (const d of [xDir, yDir, zDir]) {
    const min = Math.min(...corners.map((q) => dot(q, d)));
    for (let i = 0; i < 3; i++) origin[i] = origin[i]! + min * d[i]!;
  }
  return { origin, xDir, yDir, zDir };
}

/** Machining face normal of a piece: its inner face. `group`: the pieces of the same role and source (drawer boxes). */
function faceNormal(p: PlacedPart, group: PlacedPart[]): V {
  if (p.tilt !== undefined) return tiltedNormal(p);
  const t = UNIT[p.axes.thickness];
  switch (p.role) {
    case "side": return p.source.endsWith("/sideL") ? t : scale(t, -1);
    case "upright": case "divider": case "corner_block": case "bent_corner": return scale(t, -1);
    // The face its hinges are on: away from the curve.
    case "hinge_post": return p.source.endsWith("L") || p.source.endsWith("B") ? t : scale(t, -1);
    case "top": case "fixed_shelf": case "worktop": return scale(t, -1);
    case "bottom": case "adjustable_shelf": case "glass_shelf": case "pullout_shelf": case "drawer_bottom": return t;
    case "back": return scale(t, -1);
    case "plinth": return p.source.endsWith("/plinthRear") ? scale(t, -1) : t;
    case "door": case "drawer_front": case "front_panel": case "flap": case "filler": case "fascia": return t;
    case "drawer_side": case "drawer_box_end": {
      const a = p.axes.thickness;
      const centre = group.reduce((s, q) => s + lo(q, a) + ext(q, a) / 2, 0) / group.length;
      return centre >= lo(p, a) + ext(p, a) / 2 - 1e-6 ? t : scale(t, -1);
    }
  }
}

/**
 * The operations of a kerf-bent piece, flat (X along its length from its first end, Y across from its front edge): the
 * back's groove along it when the back is in a groove, and the kerfs across it over each bend, on its inner face.
 */
export function stripOperations(line: Pick<PartLine, "length" | "width" | "bends">, cab: Pick<ResolvedCabinet, "back">, profile: CompanyProfile, backGroove = true): Operation[] {
  const c = profile.construction;
  const m = machiningOf(profile);
  const ops: Operation[] = [];
  if (backGroove && cab.back.kind === "inset") {
    const y = r2(line.width - c.back.insetFromRear - cab.back.thickness / 2);
    ops.push({ kind: "groove", side: "top", x1: 0, y1: y, x2: r2(line.length), y2: y, width: r2(cab.back.thickness + m.grooveClearance), depth: c.back.grooveDepth, purpose: "back" });
  }
  const kerf = profile.machines.find((x) => x.kind === "panel_saw" && x.kerf !== undefined)?.kerf ?? 3.2;
  for (const b of line.bends ?? []) {
    for (let i = 0; i < b.kerfs; i++) {
      const x = r2(b.at + i * b.spacing);
      // A wall bent into the front or the back: its kerfs run along it (depth-corners.ts).
      if (b.across === "width") {
        ops.push({ kind: "groove", side: "top", x1: 0, y1: x, x2: r2(line.length), y2: x, width: kerf, depth: b.depth, purpose: "kerf" });
        continue;
      }
      ops.push({ kind: "groove", side: "top", x1: x, y1: 0, x2: x, y2: r2(line.width), width: kerf, depth: b.depth, purpose: "kerf" });
    }
  }
  return ops;
}

function sortOps(ops: Operation[]): Operation[] {
  const key = (o: Operation) => o.kind === "bore"
    ? `0|${o.side}|${o.purpose}|${o.x.toFixed(2).padStart(10, "0")}|${o.y.toFixed(2).padStart(10, "0")}|${o.z.toFixed(2).padStart(10, "0")}|${o.diameter}|${o.depth}`
    : o.kind === "groove"
      ? `1|${o.side}|${o.purpose}|${o.x1.toFixed(2).padStart(10, "0")}|${o.y1.toFixed(2).padStart(10, "0")}|${o.x2}|${o.y2}|${o.width}|${o.depth}`
      : `2|${o.side}|${o.purpose}|${o.x.toFixed(2).padStart(10, "0")}|${o.y.toFixed(2).padStart(10, "0")}|${o.width}|${o.height}`;
  return [...ops].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}

function localBore(f: PieceFrame, p: PlacedPart, b: CabBore): Bore {
  const [x, y, z] = toLocal(f, b.at);
  const d: V = [dot(b.dir, f.xDir), dot(b.dir, f.yDir), dot(b.dir, f.zDir)];
  const side: Bore["side"] = d[2] < -0.5 ? "top" : d[2] > 0.5 ? "bottom" : d[0] > 0.5 ? "x0" : d[0] < -0.5 ? "xL" : d[1] > 0.5 ? "y0" : "yW";
  const L = ext(p, p.axes.length);
  const W = ext(p, p.axes.width);
  const T = ext(p, p.axes.thickness);
  // Snap the entry point onto its surface (layout coordinates carry float noise).
  const at = { x: r2(x), y: r2(y), z: r2(z) };
  if (side === "top") at.z = r2(T);
  if (side === "bottom") at.z = 0;
  if (side === "x0") at.x = 0;
  if (side === "xL") at.x = r2(L);
  if (side === "y0") at.y = 0;
  if (side === "yW") at.y = r2(W);
  return { kind: "bore", side, ...at, diameter: b.diameter, depth: r2(b.depth), through: b.through, purpose: b.purpose };
}

function localGroove(f: PieceFrame, g: CabGroove): Groove {
  const [x1, y1] = toLocal(f, g.from);
  const [x2, y2] = toLocal(f, g.to);
  const side: MachiningFace = dot(g.dir, f.zDir) < 0 ? "top" : "bottom";
  // Lines run from the lower coordinate to the higher one.
  const swap = x1 > x2 + 1e-9 || (Math.abs(x1 - x2) < 1e-9 && y1 > y2);
  const [a, b] = swap ? [[x2, y2], [x1, y1]] : [[x1, y1], [x2, y2]];
  return { kind: "groove", side, x1: r2(a[0]!), y1: r2(a[1]!), x2: r2(b[0]!), y2: r2(b[1]!), width: r2(g.width), depth: r2(g.depth), purpose: g.purpose };
}

function localCutout(f: PieceFrame, c: CabCutout): Cutout {
  const [x, y] = toLocal(f, c.at);
  // The hole's `width` runs along uDir: along X or Y of the piece.
  const alongX = Math.abs(dot(c.uDir, f.xDir)) > 0.5;
  return {
    kind: "cutout", side: "top", shape: c.shape, x: r2(x), y: r2(y),
    width: r2(alongX ? c.width : c.height), height: r2(alongX ? c.height : c.width), purpose: c.purpose,
  };
}

/**
 * The machining of a piece whose grain is turned: the same holes at the same places, in the frame of the piece with its
 * length and width swapped. A quarter turn about Z: X runs along the old Y, Y from the old X = length (the edge the
 * parts list calls `length1` of the turned piece) back to 0; the machining face stays the top one.
 */
function turnMachining({ piece, frame, operations }: PieceMachining): PieceMachining {
  const L = ext(piece, piece.axes.length);
  const back = (x: number) => r2(L - x);
  const EDGE = { top: "top", bottom: "bottom", x0: "yW", xL: "y0", y0: "x0", yW: "xL" } as const;
  return {
    piece: { ...piece, axes: { ...piece.axes, length: piece.axes.width, width: piece.axes.length } },
    frame: { origin: frame.origin.map((o, i) => o + L * frame.xDir[i]!) as V, xDir: frame.yDir, yDir: scale(frame.xDir, -1).map((v) => v + 0) as V, zDir: frame.zDir },
    operations: sortOps(operations.map((o): Operation => {
      if (o.kind === "bore") return { ...o, side: EDGE[o.side], x: o.y, y: back(o.x) };
      if (o.kind === "cutout") return { ...o, x: o.y, y: back(o.x), width: o.height, height: o.width };
      // Lines run from the lower coordinate to the higher one.
      const a = [o.y1, back(o.x1)] as const;
      const b = [o.y2, back(o.x2)] as const;
      const [from, to] = a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]) ? [b, a] : [a, b];
      return { ...o, x1: from[0], y1: from[1], x2: to[0], y2: to[1] };
    })),
  };
}

/** Whether a carcass wall curves into the back: the back ends beside the curve, so the wall has no groove for it. */
const curvesBack = (cab: ResolvedCabinet, source: string): boolean => {
  const w = ({ sideL: "left", sideR: "right", top: "top", bottom: "bottom" } as Record<string, WallSide>)[source.slice(cab.id.length + 1)];
  return !!w && wallRadii(cab, w).back > 0;
};

/** Height of a tilted top's lower face at x (its outline's first edge). */
function underFaceAt(p: PlacedPart, x: number): number {
  const [[x0, z0], [x1, z1]] = p.outline!.points as [[number, number], [number, number]];
  return z0 + ((z1 - z0) * (x - x0)) / (x1 - x0);
}

/**
 * Places every machining operation of a derivation (live result or stored snapshot) in the pieces' frames, and groups
 * the pieces of each parts-list line into programs. Deterministic: same input, same programs.
 */
export function machineParts(input: { cabinets: ResolvedCabinet[]; parts: PartLine[] }, profile: CompanyProfile): MachiningResult {
  // Every cabinet in its own frame (origin at its front left bottom corner, not turned): operations are placed from the
  // resolved compartments, which are in that frame too.
  // Every piece with its role's usual length and width: joints and grooves go by them. Turned pieces are turned at the end.
  const local = input.cabinets.map((cab) => ({ ...cab, y: 0, placement: { x: 0, y: 0, rotation: 0 as const, against: cab.placement?.against ?? "wall" as const } }));
  const layout = layoutParts({ parts: input.parts.map(unturned), cabinets: local }, profile);
  const m = machiningOf(profile);
  const c = profile.construction;
  const cpj = c.connectorsPerJoint;
  const bores = new Map<PlacedPart, CabBore[]>();
  const grooves = new Map<PlacedPart, CabGroove[]>();
  // A kerf-bent piece is machined flat (`stripOperations`); what stands against it once bent is fitted by hand.
  const addBore = (p: PlacedPart | undefined, b: CabBore) => {
    if (!p || p.bent) return;
    const list = bores.get(p);
    if (list) list.push(b);
    else bores.set(p, [b]);
  };
  const addGroove = (p: PlacedPart | undefined, g: CabGroove) => {
    if (!p || p.bent) return;
    const list = grooves.get(p);
    if (list) list.push(g);
    else grooves.set(p, [g]);
  };
  // Cut-outs and skirting notches: where the layout puts them in each piece.
  const cutoutsOf = (p: PlacedPart): CabCutout[] => (p.cuts ?? []).map((cut) => {
    const x = cut.x + cut.dx / 2;
    const lying = p.axes.thickness === "z";
    const across = p.axes.thickness === "x";
    return {
      at: [x, cut.y + cut.dy / 2, p.tilt !== undefined ? underFaceAt(p, x) : cut.z + cut.dz / 2],
      uDir: across ? [0, 1, 0] : [1, 0, 0],
      shape: cut.shape, width: across ? cut.dy : cut.dx, height: lying ? cut.dy : cut.dz, purpose: cut.purpose,
    };
  });

  const lineOf = new Map(input.parts.map((l) => [l.id, unturned(l)]));
  const roundJoints = new Set(input.cabinets.flatMap((cab) => CABINET_CORNERS.filter((k) => cab.corners?.[k]).map((k) => `${cab.id}/${k.startsWith("top") ? "top" : "bottom"}|${cab.id}/${k.endsWith("Left") ? "sideL" : "sideR"}`)));
  const groupOf = (p: PlacedPart) => layout.parts.filter((q) => q.cabinetId === p.cabinetId && q.role === p.role && q.source === p.source);
  const normals = new Map<PlacedPart, V>(layout.parts.map((p) => [p, faceNormal(p, groupOf(p))]));
  const normalOf = (p: PlacedPart) => normals.get(p)!;

  /** A joint where the end of `end` meets the face of `face`: cams in `end`, bolts in `face`, dowels in both. */
  const joint = (face: PlacedPart | undefined, end: PlacedPart | undefined) => {
    if (!face || !end) return;
    // A sloped top meets the boards at an angle: those joints are assembled by hand (derive.ts counts none).
    if (face.tilt !== undefined || end.tilt !== undefined) return;
    // So are the boards that meet in a rounded corner, and those against a kerf-bent piece (corners.ts).
    if (face.bent || end.bent || roundJoints.has(`${face.source}|${end.source}`) || roundJoints.has(`${end.source}|${face.source}`)) return;
    const a = end.axes.length;
    const th = end.axes.thickness;
    const run = AXES.find((x) => x !== a && x !== th)!;
    let p: number;
    let s: number;
    if (near(hi(face, a), lo(end, a))) { p = lo(end, a); s = 1; }
    else if (near(lo(face, a), hi(end, a))) { p = hi(end, a); s = -1; }
    else return;
    // Only where the end is straight: not where the board is cut round by a curve in the depth.
    const line = lineOf.get(end.partId);
    const cutAt = (k: "x0y0" | "xLy0" | "x0yW" | "xLyW") => line?.cornerCuts?.[k]?.v ?? (end.role === "side" ? line?.rounded?.[k] : undefined) ?? 0;
    const r0 = Math.max(lo(face, run), lo(end, run) + cutAt(s === 1 ? "x0y0" : "xLy0"));
    const r1 = Math.min(hi(face, run), hi(end, run) - cutAt(s === 1 ? "x0yW" : "xLyW"));
    if (r1 - r0 <= 0) return;
    const mid = lo(end, th) + ext(end, th) / 2;
    const n = normalOf(end);
    const camFace = dot(n, UNIT[th]) > 0 ? hi(end, th) : lo(end, th);
    const point = (av: number, rv: number, tv: number): V => {
      const v: V = [0, 0, 0];
      v[IDX[a]] = av;
      v[IDX[run]] = rv;
      v[IDX[th]] = tv;
      return v;
    };
    const intoFace = scale(UNIT[a], -s);
    const intoEnd = scale(UNIT[a], s);
    const k = m.connectors;
    for (const st of connectorStations(r1 - r0, cpj, m)) {
      const r = r0 + st.at;
      addBore(face, { at: point(p, r, mid), dir: intoFace, diameter: k.boltDiameter, depth: k.boltDepth, through: false, purpose: "bolt" });
      addBore(end, { at: point(p, r, mid), dir: intoEnd, diameter: k.edgeBoreDiameter, depth: k.edgeBoreDepth, through: false, purpose: "connector_edge" });
      addBore(end, { at: point(p + s * k.camDistance, r, camFace), dir: scale(n, -1), diameter: k.camDiameter, depth: k.camDepth, through: false, purpose: "cam" });
      for (const off of st.dowels) {
        addBore(face, { at: point(p, r + off, mid), dir: intoFace, diameter: k.dowelDiameter, depth: k.dowelFaceDepth, through: false, purpose: "dowel" });
        addBore(end, { at: point(p, r + off, mid), dir: intoEnd, diameter: k.dowelDiameter, depth: k.dowelEdgeDepth, through: false, purpose: "dowel_edge" });
      }
    }
  };

  /**
   * A groove along the length of `p`, centred at `cross` on the width axis: on its machining face unless another face
   * normal is given, through from end to end unless it stops at `to` (a length coordinate, in cabinet coordinates).
   */
  const grooveAlong = (p: PlacedPart | undefined, cross: number, width: number, depth: number, purpose: GroovePurpose, face?: V, to?: number, from?: number) => {
    if (!p) return;
    if (p.tilt !== undefined && p.outline) {
      // A sloped top: along its lower face, from end to end.
      const [[x0, z0], [x1, z1]] = p.outline.points as [[number, number], [number, number]];
      addGroove(p, { from: [x0, cross, z0], to: [x1, cross, z1], dir: scale(tiltedNormal(p), -1), width, depth, purpose });
      return;
    }
    const n = face ?? normalOf(p);
    const th = p.axes.thickness;
    const faceAt = dot(n, UNIT[th]) > 0 ? hi(p, th) : lo(p, th);
    const at = (along: number): V => {
      const v: V = [0, 0, 0];
      v[IDX[p.axes.length]] = along;
      v[IDX[p.axes.width]] = cross;
      v[IDX[th]] = faceAt;
      return v;
    };
    const end = to === undefined ? hi(p, p.axes.length) : Math.min(to, hi(p, p.axes.length));
    addGroove(p, { from: at(Math.max(from ?? -Infinity, lo(p, p.axes.length))), to: at(end), dir: scale(n, -1), width, depth, purpose });
  };

  for (const cab of input.cabinets) {
    const pieces = layout.parts.filter((p) => p.cabinetId === cab.id);
    const find = (role: PartRole, source: string) => pieces.find((p) => p.role === role && p.source === source);
    const findAll = (role: PartRole, source: string) => pieces.filter((p) => p.role === role && p.source === source);
    /** The carcass board with this source (side, top, bottom, upright, divider, fixed shelf, back). */
    const board = (source: string | null) => (source === null ? undefined : pieces.find((p) => p.source === source && BOARD_ROLES.has(p.role)));
    const id = cab.id;
    const sideL = board(`${id}/sideL`);
    const sideR = board(`${id}/sideR`);
    const upright = (i: number) => board(`${id}/upright${i}`);
    // Columns of the same size form runs, each with its top, bottom and back (carcass.ts).
    const runs = columnRuns(cab);
    /** A bore in the face of a vertical board that looks into the opening (`isLeft`: the board is left of it). */
    const intoVertical = (v: PlacedPart | undefined, isLeft: boolean, y: number, z: number, diameter: number, depth: number, purpose: BorePurpose) => {
      if (!v) return;
      addBore(v, { at: [isLeft ? hi(v, "x") : lo(v, "x"), y, z], dir: [isLeft ? -1 : 1, 0, 0], diameter, depth, through: false, purpose });
    };
    /** A bore in the face of a horizontal board that looks into the opening (`isBelow`: the board is under it). */
    const intoHorizontal = (h: PlacedPart | undefined, isBelow: boolean, x: number, y: number, diameter: number, depth: number, purpose: BorePurpose) => {
      if (!h) return;
      addBore(h, { at: [x, y, isBelow ? hi(h, "z") : lo(h, "z")], dir: [0, 0, isBelow ? -1 : 1], diameter, depth, through: false, purpose });
    };

    const bt = cab.back.thickness;

    // Carcass joints: a top on the sides, else tops and bottoms between the boards left and right of each run.
    if (cab.top.kind === "on") {
      joint(board(`${id}/top`), sideL);
      joint(board(`${id}/top`), sideR);
    }
    for (const r of runs) {
      const top = board(r.top);
      const bottom = board(r.bottom);
      if (cab.top.kind !== "on") {
        joint(board(r.left), top);
        joint(board(r.right), top);
      }
      joint(board(r.left), bottom);
      joint(board(r.right), bottom);
      for (let i = r.first + 1; i <= r.last; i++) {
        joint(top, upright(i));
        joint(bottom, upright(i));
      }
    }

    // Back grooves in the sides, tops and bottoms; a step upright has one for the shallower run's back, up to its top.
    if (cab.back.kind === "inset") {
      const yc = (depth: number) => depth - c.back.insetFromRear - bt / 2;
      const groove = (p: PlacedPart | undefined, depth: number, face?: V, to?: number) => grooveAlong(p, yc(depth), bt + m.grooveClearance, c.back.grooveDepth, "back", face, to);
      // Beside a curve into the back there is none, and across it only as long as the back (depth-corners.ts).
      const curve = (w: WallSide) => wallRadii(cab, w).back;
      const whole = runBack(cab, runs, 0, c.back)!;
      const along = (p: PlacedPart | undefined, depth: number, cut: boolean, from: number, size: number) =>
        grooveAlong(p, yc(depth), bt + m.grooveClearance, c.back.grooveDepth, "back", undefined, cut ? from + size : undefined, cut ? from : undefined);
      const standing = !!(curve("top") || curve("bottom")), lying = !!(curve("left") || curve("right"));
      if (!curve("left")) along(sideL, runs[0]!.depth, standing, whole.z, whole.height);
      if (!curve("right")) along(sideR, runs[runs.length - 1]!.depth, standing, whole.z, whole.height);
      for (const r of runs) {
        if (!curve("top")) along(board(r.top), r.depth, lying, whole.x, whole.width);
        if (!curve("bottom")) along(board(r.bottom), r.depth, lying, whole.x, whole.width);
      }
      runs.forEach((r, k) => {
        if (k === 0) return;
        const u = uprightOf(cab, runs, r.first);
        if (!u.groove) return;
        const k0 = u.groove === "left" ? k - 1 : k;
        const shallow = runs[k0]!;
        const b = runBack(cab, runs, k0, c.back)!;
        groove(upright(r.first), shallow.depth, [u.groove === "left" ? -1 : 1, 0, 0], b.z + b.height);
      });
    }

    /** Handle holes through a front, where the handle is drawn (`placeHandle`). */
    const handleBores = (handleRef: ResolvedHandle, p: PlacedPart, frame: Pick<HandleFrame, "kind" | "hinge" | "freeHeight" | "corners">) => {
      const place = placeHandle({ ...frame, x: p.x, z: p.z, width: p.dx, height: p.dz }, handleRef);
      for (const [hx, hz] of place?.holes ?? []) {
        addBore(p, { at: [hx, hi(p, "y"), hz], dir: [0, -1, 0], diameter: m.handles.diameter, depth: p.dy, through: true, purpose: "handle" });
      }
    };

    for (const node of cabinetNodes(cab)) {
      const left = board(node.bounds.left);
      const right = board(node.bounds.right);
      const below = board(node.bounds.below);
      const above = board(node.bounds.above);

      if (node.split) {
        for (const kid of node.split.children.slice(0, -1)) {
          if (node.split.along === "height") {
            const shelf = board(`${kid.path}/top`);
            joint(left, shelf);
            joint(right, shelf);
          } else {
            const divider = board(`${kid.path}/right`);
            joint(below, divider);
            joint(above, divider);
          }
        }
      }

      // Shelf pins: front and rear rows on both boards of the opening.
      const sp = m.shelfPins;
      const adjustable = node.elements.filter((e): e is ResolvedShelf => e.type === "shelf" && e.mount === "adjustable");
      if (adjustable.length) {
        const pins = shelfPinHoles(cab, node, profile);
        for (const h of pins.left) intoVertical(left, true, h.y, h.z, sp.diameter, sp.depth, "shelf_pin");
        for (const h of pins.right) intoVertical(right, false, h.y, h.z, sp.diameter, sp.depth, "shelf_pin");
      }

      const f = node.front;
      if (f && f.kind !== "panel" && f.boardId) {
        const flap = f.kind === "lift_up" || f.kind === "drop_down";
        const h = m.hinges;
        // At the end of a curve in the depth, the hinges go on a post (depth-corners.ts), itself joined like an upright.
        const post = (w: WallSide) => (f.posts?.includes(w) ? board(postSource(node.path, w)) : undefined);
        for (const w of f.posts ?? []) {
          const standing = w === "left" || w === "right";
          joint(standing ? below : left, post(w));
          joint(standing ? above : right, post(w));
        }
        for (const leaf of f.leaves) {
          const door = find(flap ? "flap" : "door", `${f.path}/${flap ? "flap" : `door${leaf.suffix}`}`);
          if (!door) continue;
          if (!flap) {
            const hingedOnLeft = leaf.hinge === "left";
            // Under a sloped top: the hinges along the hinge edge, the handle on the free edge (slope.ts).
            const edges = f.rise ? leafEdges(f, leaf) : null;
            const hingeLength = edges ? round1(leafHingeHeight(f, leaf)) : door.dz;
            const freeLength = edges ? (hingedOnLeft ? edges.right : edges.left) : door.dz;
            const count = leafHinges(profile, f, hingeLength, door.dx, false).count;
            const cupX = hingedOnLeft ? lo(door, "x") + h.cupEdgeDistance : hi(door, "x") - h.cupEdgeDistance;
            const vertical = post(hingedOnLeft ? "left" : "right") ?? (hingedOnLeft ? left : right);
            for (const zc of hingeCentres(hingeLength, count, h.endDistance, edges ? undefined : hingeClear(cab, f, leaf))) {
              // The plate screws into the hinge-side board: a hinge stays where its holes are on that board.
              const z = vertical ? onBoard(door.z + zc, vertical, "z", h.plateHoles === 2 ? h.plateHoleSpacing / 2 : 0, m.screwHoles.diameter / 2) : door.z + zc;
              if (!f.glass) addBore(door, { at: [cupX, hi(door, "y"), z], dir: [0, -1, 0], diameter: h.cupDiameter, depth: h.cupDepth, through: false, purpose: "hinge_cup" });
              const plate = h.plateHoles === 1 ? [z] : h.plateHoles === 2 ? [z - h.plateHoleSpacing / 2, z + h.plateHoleSpacing / 2] : [];
              for (const pz of plate) intoVertical(vertical, hingedOnLeft, h.plateFrontDistance, pz, m.screwHoles.diameter, m.screwHoles.depth, "hinge_plate");
            }
            handleBores(f.handle, door, { kind: "door", hinge: leaf.hinge, freeHeight: freeLength, corners: leaf.corners });
          } else {
            const atTop = leaf.hinge === "top";
            const count = leafHinges(profile, f, round1(door.dx), door.dx, true).count;
            const cupZ = atTop ? hi(door, "z") - h.cupEdgeDistance : lo(door, "z") + h.cupEdgeDistance;
            const horizontal = post(atTop ? "top" : "bottom") ?? (atTop ? above : below);
            for (const xc of hingeCentres(door.dx, count, h.endDistance, hingeClear(cab, f, leaf))) {
              const x = horizontal ? onBoard(door.x + xc, horizontal, "x", h.plateHoles === 2 ? h.plateHoleSpacing / 2 : 0, m.screwHoles.diameter / 2) : door.x + xc;
              if (!f.glass) addBore(door, { at: [x, hi(door, "y"), cupZ], dir: [0, -1, 0], diameter: h.cupDiameter, depth: h.cupDepth, through: false, purpose: "hinge_cup" });
              const plate = h.plateHoles === 1 ? [x] : h.plateHoles === 2 ? [x - h.plateHoleSpacing / 2, x + h.plateHoleSpacing / 2] : [];
              for (const px of plate) intoHorizontal(horizontal, !atTop, px, h.plateFrontDistance, m.screwHoles.diameter, m.screwHoles.depth, "hinge_plate");
            }
            handleBores(f.handle, door, { kind: "flap", hinge: leaf.hinge, corners: leaf.corners });
          }
        }
      }

      for (const e of node.elements) {
        if (e.type === "shelf" && e.mount === "fixed") {
          const shelf = board(e.path);
          joint(left, shelf);
          joint(right, shelf);
        }
        if (e.type === "pullout_shelf") {
          const shelf = find("pullout_shelf", e.path);
          // The slide derivation chose for the same depth.
          const slide = shelf ? selectSlide(profile, round1(node.y + node.depth - profile.construction.drawer.rearClearance)) : undefined;
          if (shelf && slide?.mountHoles?.length) {
            const z = shelf.z + (slide.mountHeight ?? 0);
            for (const y of slide.mountHoles) {
              intoVertical(left, true, node.y + y, z, m.screwHoles.diameter, m.screwHoles.depth, "slide");
              intoVertical(right, false, node.y + y, z, m.screwHoles.diameter, m.screwHoles.depth, "slide");
            }
          }
        }
        if (e.type !== "drawers") continue;
        const available = round1(node.y + node.depth - e.boxY - c.drawer.rearClearance);
        const slide = selectSlide(profile, available, e.runner, e.slideId);
        for (let k = 0; k < e.count; k++) {
          const path = `${node.path}/drawer${k}`;
          const front = find("drawer_front", path);
          if (front) handleBores(e.handle, front, { kind: "drawer" });
          const sides = findAll("drawer_side", path).sort((a, b) => a.x - b.x);
          const ends = findAll("drawer_box_end", path).sort((a, b) => a.y - b.y);
          if (sides.length < 2) continue;
          for (const s of sides) for (const en of ends) joint(s, en);
          const [ls, rs] = sides as [PlacedPart, PlacedPart];
          // Bottom grooves in the box sides and ends.
          const bottomPanel = find("drawer_bottom", path);
          if (bottomPanel) {
            const zc = bottomPanel.z + bottomPanel.dz / 2;
            for (const p of [...sides, ...ends]) grooveAlong(p, zc, bottomPanel.dz + m.grooveClearance, c.back.grooveDepth, "drawer_bottom");
          }
          // Front fixing: screws through the box's front end into the front.
          const fe = ends[0];
          if (front && fe) {
            const xs = [hi(ls, "x") + m.frontFixingInset, lo(rs, "x") - m.frontFixingInset];
            const zs = [fe.z + fe.dz / 3, fe.z + (2 * fe.dz) / 3];
            for (const x of xs) for (const z of zs) {
              addBore(front, { at: [x, hi(front, "y"), z], dir: [0, -1, 0], diameter: m.screwHoles.diameter, depth: m.screwHoles.depth, through: false, purpose: "front_fixing" });
            }
          }
          // Slide rails on the boards left and right of the opening.
          if (slide?.mountHoles?.length) {
            const z = ls.z + (slide.mountHeight ?? 0);
            for (const y of slide.mountHoles) {
              intoVertical(left, true, e.boxY + y, z, m.screwHoles.diameter, m.screwHoles.depth, "slide");
              intoVertical(right, false, e.boxY + y, z, m.screwHoles.diameter, m.screwHoles.depth, "slide");
            }
          }
        }
      }
    }
  }

  const turnedParts = new Set(input.parts.filter((p) => p.turned).map((p) => p.id));
  const lines = new Map(input.parts.map((l) => [l.id, l]));
  const cabs = new Map(input.cabinets.map((cab) => [cab.id, cab]));
  const pieces: PieceMachining[] = layout.parts.map((p) => {
    const frame = p.tilt !== undefined && p.outline ? tiltedFrame(p, normalOf(p)) : machiningFrame(p, normalOf(p));
    const line = lines.get(p.partId);
    if (p.bent && line?.bends) return { piece: p, frame, operations: stripOperations(line, cabs.get(p.cabinetId)!, profile, !curvesBack(cabs.get(p.cabinetId)!, p.source)) };
    const ops: Operation[] = [
      ...(bores.get(p) ?? []).map((b) => localBore(frame, p, b)),
      ...(grooves.get(p) ?? []).map((g) => localGroove(frame, g)),
      ...cutoutsOf(p).map((cut) => localCutout(frame, cut)),
    ];
    return turnedParts.has(p.partId) ? turnMachining({ piece: p, frame, operations: ops }) : { piece: p, frame, operations: sortOps(ops) };
  });

  // Programs: per line, one per distinct set of operations, in parts-list order.
  const programs: MachiningProgram[] = [];
  for (const line of input.parts) {
    const own = pieces.filter((x) => x.piece.partId === line.id);
    const groups: Array<{ key: string; pieces: PieceMachining[] }> = [];
    for (const pm of own) {
      const key = JSON.stringify(pm.operations);
      const g = groups.find((x) => x.key === key);
      if (g) g.pieces.push(pm);
      else groups.push({ key, pieces: [pm] });
    }
    groups.forEach((g, i) => {
      programs.push({
        partId: line.id,
        variant: groups.length > 1 ? String.fromCharCode(97 + i) : "",
        role: line.role, cabinetId: line.cabinetId, boardId: line.boardId,
        length: line.length, width: line.width, thickness: line.thickness,
        quantity: g.pieces.length,
        sources: g.pieces.map((x) => x.piece.source),
        operations: g.pieces[0]!.operations,
      });
    });
  }

  return { layout: turnedParts.size ? { ...layout, parts: pieces.map((p) => p.piece) } : layout, pieces, programs };
}
