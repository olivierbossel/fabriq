import { resolvedY } from "./depth-position.ts";
import { unturned } from "./grain.ts";
import { unitSource } from "./trims.ts";
import { columnRuns, columnSize, runBack, uprightOf } from "./carcass.ts";
import { cabinetNodes, type ResolvedCabinet, type ResolvedNode } from "./normalize.ts";
import type { PartLine, PartRole } from "./parts.ts";
import type { CompanyProfile } from "./profile.ts";
import { ceilingAt, leafEdges, slopedBackEdges, slopeOf, topAt } from "./slope.ts";
import { carcassThickness } from "./board-thickness.ts";
import { CABINET_CORNERS } from "./design.ts";
import { bentWall, bentWalls, cutRect, depthCorner, depthCornerSource, DEPTH_CORNERS, depthPiece, postBox, postSource, turnCuts, wallRadii, WALL_BOARD, type DepthSection } from "./depth-corners.ts";
import { backRounded, blockOutline, cornerSource, frontRounded, kerfStrips, radiusAt, roundedOf, roundedRect, shellOutline, stripGeometry, turnRounded, type Rounded } from "./corners.ts";

/**
 * Part layout: where every piece of the parts list sits, in millimetres.
 *
 * Coordinates (right-handed, the engine's own names: a section's `z` is already its height above the floor):
 * - x: width, from the left outer face of the first cabinet to the right;
 * - y: depth, from the front face of the carcass (0) towards the wall; fronts sit at negative y;
 * - z: height, from the floor (0) up.
 *
 * Sizes always come from the part lines; positions follow the construction standards the parts were derived with
 * (same formulas as `derive.ts` and the front elevation). A cabinet with a placement stands where it says, turned
 * about its origin; the others stand side by side after the previous cabinet, front faces aligned.
 */
export type Axis = "x" | "y" | "z";

export interface PlacedPart {
  /** Parts-list line id ("P01"). */
  partId: string;
  role: PartRole;
  cabinetId: string;
  boardId: string;
  /** Design path the piece comes from (one of the line's sources). */
  source: string;
  /** Lower corner. */
  x: number;
  y: number;
  z: number;
  /** Extent along each axis: the line's length, width and thickness, oriented by `axes`. */
  dx: number;
  dy: number;
  dz: number;
  /** Axis carrying the part's length (grain direction when the board has one), width and thickness. */
  axes: { length: Axis; width: Axis; thickness: Axis };
  /**
   * A shaped piece (under a sloped top, a rounded corner, rounded corners seen on its face): its true outline, a polygon
   * in the plane across `along` (points (x, z) along y, (y, z) along x, (x, y) along z, in layout coordinates), extruded
   * over the box's extent along `along`. The box is its bounding box. Absent on rectangular pieces.
   */
  outline?: { along: Axis; points: Array<[number, number]> };
  /** A kerf-bent piece (corners.ts): its outline is the piece bent; its part line gives it flat. */
  bent?: true;
  /**
   * A tilted piece (a sloped top): its length axis rises by `tilt` degrees towards the positive end of that axis (the
   * box's own length runs along `axes.length`). Its size is the part line's; the box is its bounding box.
   */
  tilt?: number;
  /** Holes and notches through the piece (cut-outs, the skirting notch of a side). Absent when there is none. */
  cuts?: PlacedCut[];
}

/**
 * A hole through a piece, from face to face: the box it takes out, in layout coordinates. Along the piece's thickness
 * the box is the piece's own; a round hole is the ellipse inscribed in the other two sides.
 */
export interface PlacedCut {
  shape: "round" | "rect";
  purpose: "cutout" | "skirting";
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
}

/** What a shaped piece adds to its placement (cabinet coordinates before the cabinet's offset and turn). */
interface Shape {
  /** Across y unless said: points (x, z); across z: points (x, y); across x: points (y, z). */
  along?: Axis;
  outline: Array<[number, number]>;
  bent?: true;
  /** Bounding box in x and z, for a tilted piece whose box is not its part line's size. */
  box?: { x: number; z: number; dx: number; dz: number; y?: number; dy?: number };
  tilt?: number;
}

export interface CabinetPlacement {
  cabinetId: string;
  /** Origin of the cabinet: its left outer face, carcass front face, floor. */
  x: number;
  y: number;
  z: number;
  /** Turn about the origin, degrees counter-clockwise seen from above (the design's placement). */
  rotation: 0 | 90 | 180 | 270;
  /** Outside envelope (base included, fronts excluded). */
  width: number;
  depth: number;
  height: number;
}

export interface PartLayout {
  cabinets: CabinetPlacement[];
  parts: PlacedPart[];
}

type Axes = PlacedPart["axes"];
type Size = Record<Axis, number>;

const along = (length: Axis, width: Axis, thickness: Axis): Axes => ({ length, width, thickness });
/** Panels standing on edge, left to right (sides, uprights). */
const VERTICAL_X = along("z", "y", "x");
/** Lying panels (top, bottom, shelves). */
const HORIZONTAL = along("x", "y", "z");
/** Panels facing the front (back, plinth boards, drawer fronts, drawer box ends). */
const FACING = along("x", "z", "y");
/** Drawer box sides: length is the slide length, along the depth. */
const DRAWER_SIDE = along("y", "z", "x");
/** Doors: length is the height. */
const DOOR = along("z", "x", "y");

/**
 * Place every piece of `parts` (the merged lines of one derivation) for the resolved `cabinets`.
 * Deterministic: same input, same layout.
 */
export function layoutParts(input: { cabinets: ResolvedCabinet[]; parts: PartLine[] }, profile: CompanyProfile): PartLayout {
  const c = profile.construction;

  // One entry per piece: a line lists its source once per piece, so taking entries consumes the quantity exactly.
  const pool = new Map<string, PartLine[]>();
  const key = (cabinetId: string, role: PartRole, source: string) => `${cabinetId}|${role}|${source}`;
  for (const line of input.parts) {
    for (const source of line.sources) {
      const k = key(line.cabinetId, line.role, source);
      const list = pool.get(k);
      if (list) list.push(line);
      else pool.set(k, [line]);
    }
  }

  const cabinets: CabinetPlacement[] = [];
  const parts: PlacedPart[] = [];
  const holes = cutsBySource(input.cabinets);
  let cursor = 0;

  for (const cab of input.cabinets) {
    const t = cab.thickness;
    const W = cab.width;
    const H = cab.height;
    const D = cab.depth;
    const B = cab.baseHeight;
    const gd = c.back.grooveDepth;
    const ox = cab.placement ? cab.placement.x : cursor + cab.fillers.left;
    const oy = resolvedY(cab);
    const oz = cab.placement?.z ?? 0;
    const rotation = cab.placement?.rotation ?? 0;
    // A raised cabinet (a wall unit) hangs above the others: the next cabinets stand where they would without it.
    // As in frontEdges: a floor cabinet placed back in the row does not send the next ones back into it.
    if (!cab.placement || (rotation === 0 && oz === 0)) cursor = cab.placement ? Math.max(cursor, ox + W + cab.fillers.right) : ox + W + cab.fillers.right;

    const peek = (role: PartRole, source: string) => pool.get(key(cab.id, role, source))?.[0];
    /** Takes the next piece of `role` from `source` and places it; `at` gets the oriented size. */
    const place = (role: PartRole, source: string, usual: Axes, at: (s: Size) => [number, number, number], shape?: Shape) => {
      const line = pool.get(key(cab.id, role, source))?.shift();
      if (!line) return;
      // A turned grain: the length runs where the width usually does; the piece stays where it is.
      const axes = line.turned ? { ...usual, length: usual.width, width: usual.length } : usual;
      const s = { x: 0, y: 0, z: 0 } as Size;
      s[axes.length] = line.length;
      s[axes.width] = line.width;
      s[axes.thickness] = line.thickness;
      let [x, y, z] = at(s);
      if (shape?.box) {
        x = shape.box.x;
        z = shape.box.z;
        s.x = shape.box.dx;
        s.z = shape.box.dz;
        if (shape.box.y !== undefined) y = shape.box.y;
        if (shape.box.dy !== undefined) s.y = shape.box.dy;
      }
      // A board cut round by the cabinet's curves in the depth (depth-corners.ts): its line says where, in its usual frame.
      if (!shape && (line.cornerCuts || line.rounded)) {
        const cuts = line.cornerCuts ? (line.turned ? turnCuts(line.cornerCuts) : line.cornerCuts) : {};
        const rounded = line.rounded ? (line.turned ? turnRounded(line.rounded) : line.rounded) : {};
        const lying = usual.thickness === "z";
        const o = lying ? cutRect(x, y, x + s.x, y + s.y, cuts, rounded) : cutRect(z, y, z + s.z, y + s.y, cuts, rounded).map(([a, b]): [number, number] => [b, a]);
        shape = lying ? { along: "z", outline: o } : { along: "x", outline: o };
      }
      const p: PlacedPart = {
        partId: line.id, role, cabinetId: cab.id, boardId: line.boardId, source,
        x: ox + x, y: oy === 0 ? y : oy + y, z: z + oz, dx: s.x, dy: s.y, dz: s.z, axes,
      };
      if (shape) {
        p.outline = shape.along === "z"
          ? { along: "z", points: shape.outline.map(([px, py]) => [ox + px, oy === 0 ? py : oy + py]) }
          : shape.along === "x"
          ? { along: "x", points: shape.outline.map(([py, pz]) => [oy === 0 ? py : oy + py, pz + oz]) }
          : { along: "y", points: shape.outline.map(([px, pz]) => [ox + px, pz + oz]) };
        if (shape.tilt !== undefined) p.tilt = shape.tilt;
        if (shape.bent) p.bent = true;
      }
      const cuts = CUT_ROLES.has(role) && !shape?.bent ? holes.get(source) : undefined;
      if (cuts) {
        // Along the thickness (the direction the hole has no size in) it goes through the whole piece.
        const t = usual.thickness;
        p.cuts = cuts.map((h) => {
          const cut: PlacedCut = { ...h, x: ox + h.x, y: oy + h.y, z: oz + h.z };
          cut[t] = p[t];
          cut[`d${t}`] = p[`d${t}`];
          return cut;
        });
      }
      parts.push(turned(p, ox, oy, rotation));
    };
    // A sloped top (slope.ts): the pieces it reaches get their outline seen from the front.
    const g = slopeOf(cab);
    const ceil = (x: number) => ceilingAt(g!, x);
    /** A board standing front to back from `z0`, between x0 and x1, up to `top`. */
    const standing = (x0: number, z0: number, top: (x: number) => number, th: number): Shape => ({ outline: [[x0, z0], [x0 + th, z0], [x0 + th, top(x0 + th)], [x0, top(x0)]] });
    /** A piece across the cabinet from x0 to x1, from `z0`, `left` and `right` high at its ends. */
    const across = (x0: number, x1: number, z0: number, left: number, right: number): Shape => ({ outline: [[x0, z0], [x1, z0], [x1, z0 + right], [x0, z0 + left]] });

    // Carcass, by runs of columns of the same size (carcass.ts; one run for the whole cabinet).
    const runs = columnRuns(cab);
    const outer = (x: number) => topAt(g!, x);
    // Rounded corners (corners.ts): the boards stop where a curve starts; a block, a shell or a bent strip fills it.
    const rc = (k: (typeof CABINET_CORNERS)[number]) => radiusAt(cab, k);
    const inset = (k: (typeof CABINET_CORNERS)[number]) => (cab.corners?.[k] ? rc(k) - t : 0);
    const front = { left: wallRadii(cab, "left").front, right: wallRadii(cab, "right").front, top: wallRadii(cab, "top").front, bottom: wallRadii(cab, "bottom").front };
    // The curves in the depth (depth-corners.ts): kerf-bent walls, solid blocks and bent shells.
    const curvedPiece = (p: DepthSection): Shape => {
      const [us, vs] = [p.outline.map((q) => q[0]), p.outline.map((q) => q[1])];
      const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
      return { along: p.along, outline: p.outline, box: p.along === "z"
        ? { x: u0, dx: u1 - u0, y: v0, dy: v1 - v0, z: p.from, dz: p.length }
        : { y: u0, dy: u1 - u0, z: v0, dz: v1 - v0, x: p.from, dx: p.length } };
    };
    for (const w of bentWalls(cab)) {
      const role = w === "left" || w === "right" ? "side" : w;
      place(role, `${cab.id}/${WALL_BOARD[w]}`, role === "side" ? VERTICAL_X : HORIZONTAL, () => [0, 0, 0], { ...curvedPiece(bentWall(cab, w, { spacing: c.corners.kerfSpacing, skin: c.corners.kerfSkin })), bent: true });
    }
    for (const k of DEPTH_CORNERS) {
      const corner = depthCorner(cab, k);
      if (!corner || corner.method === "kerf") continue;
      const p = depthPiece(cab, k);
      place(corner.method === "block" ? "corner_block" : "bent_corner", `${cab.id}/${depthCornerSource(k)}`, p.along === "z" ? VERTICAL_X : HORIZONTAL, () => [0, 0, 0], curvedPiece(p));
    }
    place("side", `${cab.id}/sideL`, VERTICAL_X, () => [0, front.left, B + rc("bottomLeft")], g ? standing(0, B, outer, t) : undefined);
    place("side", `${cab.id}/sideR`, VERTICAL_X, (s) => [W - s.x, front.right, B + rc("bottomRight")], g ? standing(W - t, B, outer, t) : undefined);
    if (cab.top.kind === "on") {
      const o = cab.top.overhang;
      const r = roundedOf(cab.top.plan);
      place("top", `${cab.id}/top`, HORIZONTAL, (s) => [-o.left, -o.front, H - s.z], r ? lyingRounded(-o.left, -o.front, W + o.right, cab.sideDepth + o.back, H - carcassThickness(cab, "top"), carcassThickness(cab, "top"), r) : undefined);
    }
    for (const strip of kerfStrips(cab)) {
      const geo = stripGeometry(cab, strip, { spacing: c.corners.kerfSpacing, skin: c.corners.kerfSkin });
      place(strip.main, `${cab.id}/${strip.main}`, HORIZONTAL, () => [0, 0, 0], { ...boxed(geo.outline), bent: true });
    }
    for (const k of CABINET_CORNERS) {
      const corner = cab.corners?.[k];
      if (!corner || corner.method === "kerf") continue;
      const outline = corner.method === "block" ? blockOutline(cab, k) : shellOutline(cab, k);
      place(corner.method === "block" ? "corner_block" : "bent_corner", `${cab.id}/${cornerSource(k)}`, corner.method === "block" ? along("y", "x", "z") : HORIZONTAL, () => [0, 0, 0], boxed(outline));
    }
    for (const r of runs) {
      if (r.top !== null && cab.top.kind !== "on") {
        let shape: Shape | undefined;
        if (g) {
          // Along the slope between the sides: a parallelogram seen from the front.
          const x0 = r.x;
          const x1 = r.x + r.width;
          const lo = Math.min(ceil(x0), ceil(x1));
          const hi = Math.max(outer(x0), outer(x1));
          shape = { outline: [[x0, ceil(x0)], [x1, ceil(x1)], [x1, outer(x1)], [x0, outer(x0)]], box: { x: x0, z: lo, dx: r.width, dz: hi - lo }, tilt: Math.sign(g.grade) * g.angle };
        }
        place("top", r.top, HORIZONTAL, (s) => [r.x + inset("topLeft"), front.top, r.height - s.z], shape);
      }
      place("bottom", r.bottom, HORIZONTAL, () => [r.x + inset("bottomLeft"), front.bottom, B]);
    }
    for (const col of cab.columns.slice(1)) {
      const u = uprightOf(cab, runs, col.index);
      const tu = carcassThickness(cab, "upright");
      place("upright", `${cab.id}/upright${col.index}`, VERTICAL_X, () => [col.x - tu, 0, u.z], g ? standing(col.x - tu, u.z, ceil, tu) : undefined);
    }
    runs.forEach((r, k) => {
      const b = runBack(cab, runs, k, c.back);
      if (!b || !r.back) return;
      const e = g ? slopedBackEdges(cab, b, c.back.grooveDepth) : null;
      const rounded = backRounded(cab, c.back.grooveDepth);
      place("back", r.back, FACING, (s) => [b.x, cab.back.kind === "inset" ? r.depth - c.back.insetFromRear - s.y : r.depth - s.y, b.z], rounded ? { outline: roundedRect(b.x, b.z, b.x + b.width, b.z + b.height, rounded) } : e ? across(b.x, b.x + b.width, b.z, e.left, e.right) : undefined);
    });
    // Where a piece of the unit was put front to back (piece-depth.ts).
    const chosen = (id: string) => cab.pieceDepths?.[id];
    // A piece of the unit longer than a board comes in equal lengths, end to end.
    if (cab.plinthFront) {
      const src = unitSource(cab.plinthFront.id);
      for (let k = 0, x = cab.plinthFront.x; peek("plinth", src); k++) place("plinth", src, FACING, (s) => [x + k * s.x, chosen(cab.plinthFront!.id)?.y ?? cab.base.setback, 0]);
    }
    // The rear plinth board stands under the back of the shallowest column.
    const rear = Math.min(...cab.columns.map((col) => columnSize(cab, col).depth)) - wallRadii(cab, "bottom").back;
    for (let k = 0; !cab.plinthRearIn && peek("plinth", `${cab.id}/plinthRear`); k++) place("plinth", `${cab.id}/plinthRear`, FACING, (s) => [(cab.plinthRearRun?.x ?? 0) + k * s.x, rear - s.y, 0]);
    if (cab.fillerIds?.left) place("filler", unitSource(cab.fillerIds.left), DOOR, (s) => [-s.x, chosen(cab.fillerIds!.left!)?.y ?? -s.y, B]);
    if (cab.fillerIds?.right) place("filler", unitSource(cab.fillerIds.right), DOOR, (s) => [W, chosen(cab.fillerIds!.right!)?.y ?? -s.y, B]);
    if (cab.fasciaId) {
      const src = unitSource(cab.fasciaId);
      for (let k = 0, x = cab.fasciaRun?.x ?? -cab.fillers.left; peek("fascia", src); k++) place("fascia", src, FACING, (s) => [x + k * s.x, chosen(cab.fasciaId!)?.y ?? 0, H + (chosen(cab.fasciaId!)?.clear ?? 0)]);
    }
    if (cab.worktop) {
      const w = cab.worktop;
      const r = roundedOf(w.plan);
      place("worktop", unitSource(w.id), HORIZONTAL, () => [w.x, w.y, w.z], r ? lyingRounded(w.x, w.y, w.x + w.length, w.y + w.depth, w.z, w.thickness, r) : undefined);
    }

    // Compartments in v1 order: each child after the board above (or right of) it; in a leaf, shelves, the front, then drawers.
    const placeNode = (node: ResolvedNode) => {
      if (node.split) {
        const kids = node.split.children;
        kids.forEach((kid, i) => {
          if (i < kids.length - 1) {
            if (node.split!.along === "height") place("fixed_shelf", `${kid.path}/top`, HORIZONTAL, () => [node.x, node.y, kid.z + kid.height]);
            else place("divider", `${kid.path}/right`, VERTICAL_X, () => [kid.x + kid.width, node.y, node.z], g && node.rise ? standing(kid.x + kid.width, node.z, ceil, node.split!.thickness) : undefined);
          }
          placeNode(kid);
        });
      }
      for (const e of node.elements) {
        const back = node.y + node.depth;
        if (e.type === "shelf") {
          if (e.mount === "fixed") {
            place("fixed_shelf", e.path, HORIZONTAL, (s) => [node.x, e.depth === "half" ? back - s.y : node.y, e.z - s.z / 2]);
          } else {
            // Centred in the width, flush with the back.
            place(e.glass ? "glass_shelf" : "adjustable_shelf", e.path, HORIZONTAL, (s) => [node.x + (node.width - s.x) / 2, back - s.y, e.z - s.z / 2]);
          }
        } else if (e.type === "pullout_shelf") {
          place("pullout_shelf", e.path, HORIZONTAL, (s) => [node.x + (node.width - s.x) / 2, node.y, e.z - s.z / 2]);
        } else if (e.type === "back") {
          const rise = g ? node.rise : undefined;
          place("back", e.path, FACING, () => [node.x, e.y, node.z], rise ? across(node.x, node.x + node.width, node.z, node.height + rise.left, node.height + rise.right) : undefined);
        }
      }
      const f = node.front;
      for (const w of f?.posts ?? []) {
        const p = postBox(cab, node, w);
        place("hinge_post", postSource(node.path, w), w === "left" || w === "right" ? VERTICAL_X : HORIZONTAL, () => [p.x, p.y, p.z]);
      }
      if (f) {
        const role: PartRole = f.kind === "panel" ? "front_panel" : f.kind === "lift_up" || f.kind === "drop_down" ? "flap" : "door";
        const name = role === "front_panel" ? "panel" : role === "flap" ? "flap" : "door";
        for (const leaf of f.leaves) {
          const e = g && f.rise ? leafEdges(f, leaf) : null;
          const shape = e ? across(leaf.x, leaf.x + leaf.width, f.z, e.left, e.right)
            : leaf.corners ? { outline: roundedRect(leaf.x, f.z, leaf.x + leaf.width, f.z + f.height, frontRounded(leaf.corners)) } : undefined;
          place(role, `${f.path}/${name}${role === "door" ? leaf.suffix : ""}`, DOOR, (s) => [leaf.x, f.position === "overlay" ? -s.y : 0, f.z], shape);
        }
      }
      for (const e of node.elements) {
        if (e.type !== "drawers") continue;
        e.fronts.forEach((fr, k) => {
          const path = `${node.path}/drawer${k}`;
          place("drawer_front", path, FACING, (s) => [fr.x, e.inner ? e.frontY : -s.y, fr.z]);
          const peeked = peek("drawer_side", path);
          if (!peeked) return; // no slide fits: the engine derived no box
          const side = unturned(peeked);
          const len = side.length;
          const boxH = side.width;
          const st = side.thickness;
          const boxW = node.width - 2 * (e.spacer ?? 0) - c.drawer.boxWidthDeduction;
          const x0 = node.x + (e.spacer ?? 0) + c.drawer.boxWidthDeduction / 2;
          const y0 = e.boxY;
          // Centred on its front, kept inside the opening.
          const z0 = Math.min(Math.max(fr.z + (fr.height - boxH) / 2, node.z), node.z + node.height - boxH);
          place("drawer_side", path, DRAWER_SIDE, () => [x0, y0, z0]);
          place("drawer_side", path, DRAWER_SIDE, (s) => [x0 + boxW - s.x, y0, z0]);
          place("drawer_box_end", path, FACING, () => [x0 + st, y0, z0]);
          place("drawer_box_end", path, FACING, (s) => [x0 + st, y0 + len - s.y, z0]);
          place("drawer_bottom", path, HORIZONTAL, (s) => [x0 + st - gd, y0 + st - gd, z0 + Math.min(c.drawer.bottomOffset ?? 10, Math.max(0, boxH - s.z))]);
        });
      }
    };
    for (const col of cab.columns) placeNode(col.root);

    cabinets.push({ cabinetId: cab.id, x: ox, y: oy, z: oz, rotation, width: W, depth: D, height: H });
  }

  return { cabinets, parts };
}

/** A shape seen from the front whose box is its outline's bounds. */
function boxed(outline: Array<[number, number]>): Shape {
  const xs = outline.map((p) => p[0]);
  const zs = outline.map((p) => p[1]);
  const x = Math.min(...xs);
  const z = Math.min(...zs);
  return { outline, box: { x, z, dx: Math.max(...xs) - x, dz: Math.max(...zs) - z } };
}

/** A lying board (x0..x1 by y0..y1, from `z` up, `th` thick) with rounded corners seen from above. */
function lyingRounded(x0: number, y0: number, x1: number, y1: number, z: number, th: number, r: Rounded): Shape {
  return { along: "z", outline: roundedRect(x0, y0, x1, y1, r), box: { x: x0, z, dx: x1 - x0, dz: th } };
}

/** Carcass boards: the pieces a cut-out can go through. */
const CUT_ROLES: ReadonlySet<PartRole> = new Set<PartRole>(["side", "top", "bottom", "upright", "divider", "fixed_shelf", "back"]);

/** The holes of every board, by its source, in its cabinet's frame (no size along the board's thickness yet). */
function cutsBySource(cabinets: readonly ResolvedCabinet[]): Map<string, PlacedCut[]> {
  const out = new Map<string, PlacedCut[]>();
  const add = (source: string, cut: PlacedCut) => out.set(source, [...(out.get(source) ?? []), cut]);
  for (const cab of cabinets) {
    for (const node of cabinetNodes(cab)) {
      for (const e of node.elements) {
        if (e.type !== "cutout" || !e.panelSource) continue;
        const [w, h] = [e.width, e.height];
        const base = { shape: e.shape, purpose: "cutout" as const };
        add(e.panelSource, e.panel === "back" ? { ...base, x: node.x + e.u - w / 2, y: 0, z: node.z + e.v - h / 2, dx: w, dy: 0, dz: h }
          : e.panel === "left" || e.panel === "right" ? { ...base, x: 0, y: node.y + e.u - w / 2, z: node.z + e.v - h / 2, dx: 0, dy: w, dz: h }
          : { ...base, x: node.x + e.u - w / 2, y: node.y + e.v - h / 2, z: 0, dx: w, dy: h, dz: 0 });
      }
    }
    // Skirting notches at the back of the sides' bottom.
    const sk = cab.base.skirting;
    if (!sk) continue;
    const sides = [cab.columns[0], cab.columns[cab.columns.length - 1]];
    (["sideL", "sideR"] as const).forEach((side, i) => {
      const depth = sides[i] ? columnSize(cab, sides[i]).sideDepth : cab.sideDepth;
      add(`${cab.id}/${side}`, { shape: "rect", purpose: "skirting", x: 0, y: depth - sk.depth, z: cab.baseHeight, dx: 0, dy: sk.depth, dz: sk.height });
    });
  }
  return out;
}

/** A placed piece turned by `rotation` degrees (counter-clockwise from above) about the cabinet origin (ox, oy). */
export function turned(p: PlacedPart, ox: number, oy: number, rotation: 0 | 90 | 180 | 270): PlacedPart {
  if (rotation === 0) return p;
  const swap = (a: Axis): Axis => (a === "x" ? "y" : a === "y" ? "x" : a);
  const axes = rotation === 180 ? p.axes : { length: swap(p.axes.length), width: swap(p.axes.width), thickness: swap(p.axes.thickness) };
  const out: PlacedPart = { ...p, ...turnedBox(p, ox, oy, rotation), axes };
  if (p.cuts) out.cuts = p.cuts.map((c) => ({ ...c, ...turnedBox(c, ox, oy, rotation) }));
  if (p.outline) out.outline = turnedOutline(p.outline, ox, oy, rotation);
  if (p.tilt !== undefined && (rotation === 180 || rotation === 270)) out.tilt = -p.tilt;
  return out;
}

/** A box turned by `rotation` degrees (counter-clockwise from above) about (ox, oy). */
export function turnedBox(b: { x: number; y: number; dx: number; dy: number }, ox: number, oy: number, rotation: 0 | 90 | 180 | 270): { x: number; y: number; dx: number; dy: number } {
  const lx = b.x - ox;
  const ly = b.y - oy;
  if (rotation === 0) return { x: b.x, y: b.y, dx: b.dx, dy: b.dy };
  if (rotation === 90) return { x: round(ox - ly - b.dy), y: round(oy + lx), dx: b.dy, dy: b.dx };
  if (rotation === 180) return { x: round(ox - lx - b.dx), y: round(oy - ly - b.dy), dx: b.dx, dy: b.dy };
  return { x: round(ox + ly), y: round(oy - lx - b.dx), dx: b.dy, dy: b.dx };
}

/** An outline turned like its piece: across y it becomes across x for a quarter turn (and the reverse). */
function turnedOutline(o: NonNullable<PlacedPart["outline"]>, ox: number, oy: number, rotation: 90 | 180 | 270): NonNullable<PlacedPart["outline"]> {
  if (o.along === "z") {
    // Seen from above: the points turn about (ox, oy) like the box.
    return {
      along: "z",
      points: o.points.map(([x, y]) => {
        const lx = x - ox;
        const ly = y - oy;
        return rotation === 90 ? [round(ox - ly), round(oy + lx)] : rotation === 180 ? [round(ox - lx), round(oy - ly)] : [round(ox + ly), round(oy - lx)];
      }),
    };
  }
  const map = (u: number): number => {
    // u is x (along y) or y (along x), in layout coordinates.
    if (o.along === "y") {
      const lx = u - ox;
      return rotation === 90 ? oy + lx : rotation === 180 ? ox - lx : oy - lx;
    }
    const ly = u - oy;
    return rotation === 90 ? ox - ly : rotation === 180 ? oy - ly : ox + ly;
  };
  const along: Axis = rotation === 180 ? o.along : o.along === "y" ? "x" : "y";
  return { along, points: o.points.map(([u, z]) => [round(map(u)), z]) };
}

const round = (v: number) => Math.round(v * 1e6) / 1e6;
