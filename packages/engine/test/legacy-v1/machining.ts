// Frozen copy of the engine before design schema v2 (engine 0.3.0), for the migration parity tests. Do not edit.
import { hingeCount, selectSlide } from "./derive.ts";
import { connectorStations, hingeCentres, machiningOf, shelfPinHeights } from "./drilling.ts";
import { layoutParts, type Axis, type PartLayout, type PlacedPart } from "./layout.ts";
import type { ResolvedCabinet } from "./normalize.ts";
import type { PartLine, PartOperations, PartRole } from "../../src/parts.ts";
import type { CompanyProfile } from "../../src/profile.ts";
import { round1 } from "../../src/units.ts";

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
export type GroovePurpose = "back" | "drawer_bottom";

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

export type Operation = Bore | Groove;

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
// Updated with the current engine: a hinge stays where its plate holes are on the hinge-side board.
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
  for (const o of ops) {
    if (o.kind === "groove") grooves++;
    else if (o.purpose === "hinge_cup") hingeCups++;
    else holes++;
  }
  return { holes, hingeCups, grooves };
}

interface CabBore { at: V; dir: V; diameter: number; depth: number; through: boolean; purpose: BorePurpose }
interface CabGroove { from: V; to: V; dir: V; width: number; depth: number; purpose: GroovePurpose }

/** Machining face normal of a piece: its inner face. `group`: the pieces of the same role and source (drawer boxes). */
function faceNormal(p: PlacedPart, group: PlacedPart[]): V {
  const t = UNIT[p.axes.thickness];
  switch (p.role) {
    case "side": return p.source.endsWith("/sideL") ? t : scale(t, -1);
    case "upright": return scale(t, -1);
    case "top": case "fixed_shelf": return scale(t, -1);
    case "bottom": case "adjustable_shelf": case "drawer_bottom": return t;
    case "back": return scale(t, -1);
    case "plinth": return p.source.endsWith("/plinthRear") ? scale(t, -1) : t;
    case "door": case "drawer_front": return t;
    default: return t;
    case "drawer_side": case "drawer_box_end": {
      const a = p.axes.thickness;
      const centre = group.reduce((s, q) => s + lo(q, a) + ext(q, a) / 2, 0) / group.length;
      return centre >= lo(p, a) + ext(p, a) / 2 - 1e-6 ? t : scale(t, -1);
    }
  }
}

function sortOps(ops: Operation[]): Operation[] {
  const key = (o: Operation) => o.kind === "bore"
    ? `0|${o.side}|${o.purpose}|${o.x.toFixed(2).padStart(10, "0")}|${o.y.toFixed(2).padStart(10, "0")}|${o.z.toFixed(2).padStart(10, "0")}|${o.diameter}|${o.depth}`
    : `1|${o.side}|${o.purpose}|${o.x1.toFixed(2).padStart(10, "0")}|${o.y1.toFixed(2).padStart(10, "0")}|${o.x2}|${o.y2}|${o.width}|${o.depth}`;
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

/**
 * Places every machining operation of a derivation (live result or stored snapshot) in the pieces' frames, and groups
 * the pieces of each parts-list line into programs. Deterministic: same input, same programs.
 */
export function machineParts(input: { cabinets: ResolvedCabinet[]; parts: PartLine[] }, profile: CompanyProfile): MachiningResult {
  const layout = layoutParts(input, profile);
  const m = machiningOf(profile);
  const c = profile.construction;
  const cpj = c.connectorsPerJoint;
  const bores = new Map<PlacedPart, CabBore[]>();
  const grooves = new Map<PlacedPart, CabGroove[]>();
  const addBore = (p: PlacedPart | undefined, b: CabBore) => {
    if (!p) return;
    const list = bores.get(p);
    if (list) list.push(b);
    else bores.set(p, [b]);
  };
  const addGroove = (p: PlacedPart | undefined, g: CabGroove) => {
    if (!p) return;
    const list = grooves.get(p);
    if (list) list.push(g);
    else grooves.set(p, [g]);
  };

  const groupOf = (p: PlacedPart) => layout.parts.filter((q) => q.cabinetId === p.cabinetId && q.role === p.role && q.source === p.source);
  const normals = new Map<PlacedPart, V>(layout.parts.map((p) => [p, faceNormal(p, groupOf(p))]));
  const normalOf = (p: PlacedPart) => normals.get(p)!;

  /** A joint where the end of `end` meets the face of `face`: cams in `end`, bolts in `face`, dowels in both. */
  const joint = (face: PlacedPart | undefined, end: PlacedPart | undefined) => {
    if (!face || !end) return;
    const a = end.axes.length;
    const th = end.axes.thickness;
    const run = AXES.find((x) => x !== a && x !== th)!;
    let p: number;
    let s: number;
    if (near(hi(face, a), lo(end, a))) { p = lo(end, a); s = 1; }
    else if (near(lo(face, a), hi(end, a))) { p = hi(end, a); s = -1; }
    else return;
    const r0 = Math.max(lo(face, run), lo(end, run));
    const r1 = Math.min(hi(face, run), hi(end, run));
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

  /** A through groove along the length of `p` on its machining face, centred at `cross` on the width axis. */
  const grooveAlong = (p: PlacedPart | undefined, cross: number, width: number, depth: number, purpose: GroovePurpose) => {
    if (!p) return;
    const n = normalOf(p);
    const th = p.axes.thickness;
    const faceAt = dot(n, UNIT[th]) > 0 ? hi(p, th) : lo(p, th);
    const at = (along: number): V => {
      const v: V = [0, 0, 0];
      v[IDX[p.axes.length]] = along;
      v[IDX[p.axes.width]] = cross;
      v[IDX[th]] = faceAt;
      return v;
    };
    addGroove(p, { from: at(lo(p, p.axes.length)), to: at(hi(p, p.axes.length)), dir: scale(n, -1), width, depth, purpose });
  };

  for (const cab of input.cabinets) {
    const pieces = layout.parts.filter((p) => p.cabinetId === cab.id);
    const find = (role: PartRole, source: string) => pieces.find((p) => p.role === role && p.source === source);
    const findAll = (role: PartRole, source: string) => pieces.filter((p) => p.role === role && p.source === source);
    const n = cab.columns.length;
    const t = cab.thickness;
    const sideL = find("side", `${cab.id}/sideL`);
    const sideR = find("side", `${cab.id}/sideR`);
    const top = find("top", `${cab.id}/top`);
    const bottom = find("bottom", `${cab.id}/bottom`);
    const upright = (i: number) => find("upright", `${cab.id}/upright${i}`);
    /** The board left of column `i` and the one right of it. */
    const leftOf = (i: number) => (i === 0 ? sideL : upright(i));
    const rightOf = (i: number) => (i === n - 1 ? sideR : upright(i + 1));
    /** A bore in the face of a vertical board that looks into the opening (`isLeft`: the board is left of it). */
    const intoVertical = (v: PlacedPart | undefined, isLeft: boolean, y: number, z: number, diameter: number, depth: number, purpose: BorePurpose) => {
      if (!v) return;
      addBore(v, { at: [isLeft ? hi(v, "x") : lo(v, "x"), y, z], dir: [isLeft ? -1 : 1, 0, 0], diameter, depth, through: false, purpose });
    };

    const backBoard = profile.boards.find((b) => b.id === c.backBoardId);
    const bt = backBoard?.thickness ?? 0;
    const sideDepth = c.back.type === "overlay" ? cab.depth - bt : cab.depth;
    const innerDepth = c.back.type === "inset" ? cab.depth - c.back.insetFromRear - bt : sideDepth;

    // Carcass joints.
    joint(sideL, top);
    joint(sideL, bottom);
    joint(sideR, top);
    joint(sideR, bottom);
    for (let i = 1; i < n; i++) {
      joint(top, upright(i));
      joint(bottom, upright(i));
    }

    // Back grooves in sides, top and bottom.
    if (c.back.type === "inset") {
      const yc = cab.depth - c.back.insetFromRear - bt / 2;
      for (const p of [sideL, sideR, top, bottom]) grooveAlong(p, yc, bt + m.grooveClearance, c.back.grooveDepth, "back");
    }

    for (const col of cab.columns) {
      const left = leftOf(col.index);
      const right = rightOf(col.index);
      col.sections.forEach((sec, si) => {
        if (si < col.sections.length - 1) {
          const shelf = find("fixed_shelf", `${sec.path}/top`);
          joint(left, shelf);
          joint(right, shelf);
        }

        // Shelf pins: front and rear rows on both boards of the section.
        const sp = m.shelfPins;
        for (const z of shelfPinHeights(sec, t, profile)) {
          for (const y of [sp.frontDistance, innerDepth - sp.rearDistance]) {
            intoVertical(left, true, y, z, sp.diameter, sp.depth, "shelf_pin");
            intoVertical(right, false, y, z, sp.diameter, sp.depth, "shelf_pin");
          }
        }

        const handle = c.handleId ? profile.hardware.find((h) => h.id === c.handleId) : undefined;
        /**
         * Handle holes through a front: a vertical bar on doors (horizontal when the door is too short for it), a
         * horizontal one on drawer fronts. Holes of a handle longer than its front are pulled inside the front.
         */
        const handleBores = (p: PlacedPart, x: number, z: number, vertical: boolean) => {
          if (!handle) return;
          const s = handle.holeSpacing;
          const r = m.handles.diameter / 2;
          const upright = vertical && (!s || p.dz >= s + 2 * m.handles.edgeDistance);
          const cx = vertical && !upright ? p.x + p.dx / 2 : x;
          const at: Array<[number, number]> = !s ? [[cx, z]] : upright ? [[cx, z - s / 2], [cx, z + s / 2]] : [[cx - s / 2, z], [cx + s / 2, z]];
          const clamp = (v: number, a: number, b: number) => Math.min(b - r, Math.max(a + r, v));
          for (const [ax, az] of at) {
            const hx = clamp(ax, lo(p, "x"), hi(p, "x"));
            const hz = clamp(az, lo(p, "z"), hi(p, "z"));
            addBore(p, { at: [hx, hi(p, "y"), hz], dir: [0, -1, 0], diameter: m.handles.diameter, depth: p.dy, through: true, purpose: "handle" });
          }
        };

        if (sec.kind === "door") {
          const doors = sec.door === "double" ? [find("door", `${sec.path}/doorL`), find("door", `${sec.path}/doorR`)] : [find("door", `${sec.path}/door`)];
          const h = m.hinges;
          for (const door of doors) {
            if (!door) continue;
            const hingedOnLeft = sec.door === "left" || door.source.endsWith("/doorL");
            const count = hingeCount(profile, door.dz);
            const cupX = hingedOnLeft ? lo(door, "x") + h.cupEdgeDistance : hi(door, "x") - h.cupEdgeDistance;
            const vertical = hingedOnLeft ? left : right;
            for (const zc of hingeCentres(door.dz, count, h.endDistance)) {
              const z = vertical ? onBoard(door.z + zc, vertical, "z", h.plateHoles === 2 ? h.plateHoleSpacing / 2 : 0, m.screwHoles.diameter / 2) : door.z + zc;
              addBore(door, { at: [cupX, hi(door, "y"), z], dir: [0, -1, 0], diameter: h.cupDiameter, depth: h.cupDepth, through: false, purpose: "hinge_cup" });
              const plate = h.plateHoles === 1 ? [z] : h.plateHoles === 2 ? [z - h.plateHoleSpacing / 2, z + h.plateHoleSpacing / 2] : [];
              for (const pz of plate) intoVertical(vertical, hingedOnLeft, h.plateFrontDistance, pz, m.screwHoles.diameter, m.screwHoles.depth, "hinge_plate");
            }
            const hx = hingedOnLeft ? hi(door, "x") - m.handles.edgeDistance : lo(door, "x") + m.handles.edgeDistance;
            handleBores(door, hx, door.z + door.dz / 2, true);
          }
        }

        if (sec.kind === "drawers") {
          const count = sec.drawers ?? 1;
          const available = round1(innerDepth - c.drawer.rearClearance);
          const slide = selectSlide(profile, available);
          for (let k = 0; k < count; k++) {
            const path = `${sec.path}/drawer${k}`;
            const front = find("drawer_front", path);
            if (front) handleBores(front, front.x + front.dx / 2, front.z + front.dz / 2, false);
            const sides = findAll("drawer_side", path).sort((a, b) => a.x - b.x);
            const ends = findAll("drawer_box_end", path).sort((a, b) => a.y - b.y);
            if (sides.length < 2) continue;
            for (const s of sides) for (const e of ends) joint(s, e);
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
                intoVertical(left, true, y, z, m.screwHoles.diameter, m.screwHoles.depth, "slide");
                intoVertical(right, false, y, z, m.screwHoles.diameter, m.screwHoles.depth, "slide");
              }
            }
          }
        }
      });
    }
  }

  const pieces: PieceMachining[] = layout.parts.map((p) => {
    const frame = machiningFrame(p, normalOf(p));
    const ops: Operation[] = [
      ...(bores.get(p) ?? []).map((b) => localBore(frame, p, b)),
      ...(grooves.get(p) ?? []).map((g) => localGroove(frame, g)),
    ];
    return { piece: p, frame, operations: sortOps(ops) };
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

  return { layout, pieces, programs };
}
