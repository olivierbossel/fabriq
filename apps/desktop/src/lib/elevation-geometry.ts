import { depthCorner, depthCornerSource, cabinetNodes, depthPiece, hasDepthCorners, postBox, postSource, wallRadii, WALL_BOARD, WALLS, WALL_CORNERS, blockOutline, frontRounded, roundedRect, cornerSource, CABINET_CORNERS, hasCorners, kerfStrips, radiusAt, shellOutline, stripGeometry, ceilingAt, handleSegment, placeHandle, type HandlePlace, columnRuns, leafEdges, slopeOf, topAt, unitSource, uprightOf, type FrontKind, type ResolvedCabinet, type ResolvedDrawerFront, type ResolvedHandle, type ResolvedNode, carcassThickness } from "@timbr/engine";

/**
 * The front elevation of a resolved cabinet as shapes in mm (x from the left outer face, z up from the floor): what the
 * 2D view draws on screen and the quote PDF draws on paper, so both show the same thing. Fronts are drawn where the
 * engine resolved them (overlay or inset, spanning several compartments). Under a sloped top the pieces the slope
 * reaches (sides, top, uprights, dividers, doors and panels) carry their true outline in `points`; their rectangle is
 * the outline's bounding box.
 */

/** A board seen edge-on or face-on: carcass pieces, fixed shelves and dividers, the plinth front, fillers. */
export interface ElevationRect {
  /** Design path of the piece (`c1/sideL`, `c1/col0/sec0/top`), linking it to its part line. */
  source: string;
  x: number;
  z: number;
  w: number;
  h: number;
  /** A piece cut along a sloped top: its outline seen from the front (x, z), drawn instead of the rectangle. */
  points?: Array<[number, number]>;
}

/** The outline of a shape: its points, or its rectangle's corners. */
export function outlineOf(r: ElevationRect): Array<[number, number]> {
  return r.points ?? [[r.x, r.z], [r.x + r.w, r.z], [r.x + r.w, r.z + r.h], [r.x, r.z + r.h]];
}

/** A polygon given by its points as its bounding rectangle with those points. */
function shape(source: string, points: Array<[number, number]>): ElevationRect {
  const xs = points.map((q) => q[0]);
  const zs = points.map((q) => q[1]);
  const x = Math.min(...xs);
  const z = Math.min(...zs);
  return { source, x, z, w: Math.max(...xs) - x, h: Math.max(...zs) - z, points };
}

/** An adjustable, glass or pull-out shelf or a rail, drawn as a dashed line across its opening. */
export interface ElevationShelf {
  source: string;
  kind: "shelf" | "glass" | "pullout" | "rail";
  x1: number;
  x2: number;
  z: number;
}

/** A door leaf, flap, fixed panel or drawer front, with the handle and, for hinged fronts, the swing lines, pointing at the handle's side. */
export interface ElevationFront extends ElevationRect {
  kind: "door" | "flap" | "panel" | "drawer";
  /** Board of the front, for its colour; null when it has none (glass without a glass board). */
  boardId: string | null;
  glass: boolean;
  /** Swing: from the hinge edge's corners to the middle of the free edge, where the handle is. */
  swing?: Array<[number, number]>;
  /** Absent for push-to-open fronts, fronts without a handle and panels. */
  handle?: { x1: number; z1: number; x2: number; z2: number };
  /** Where the handle is placed (its preset and offset), for moving it. */
  handlePlace?: HandlePlace;
  /** Shape and finish of the handle model (display only). */
  handleStyle?: "bar" | "knob" | "edge";
  handleFinish?: string;
  /** Front face plane (the engine's y: negative in front of the carcass). */
  y: number;
  /** Edge carrying the hinges (doors and flaps). */
  hinge?: "left" | "right" | "top" | "bottom";
  /** Hinges of a door: standard (110°) or wide (165°). */
  opening?: "standard" | "wide";
}

/** A cut-out seen from the front (in the back panel). */
export interface ElevationCutout {
  source: string;
  shape: "round" | "rect";
  x: number;
  z: number;
  w: number;
  h: number;
}

/** An opening (a compartment without inner compartments) of a column: clickable while editing. */
export interface ElevationOpening {
  path: string;
  column: number;
  /** Row of the column it is in (bottom to top). */
  section: number;
  x: number;
  z: number;
  w: number;
  h: number;
}

export interface ElevationGeometry {
  /** The cabinet's own boards. */
  carcass: ElevationRect[];
  /**
   * The cabinet's share of the pieces of the unit (`@unit/…`): the plinth front under it, its fillers, the fascia and the
   * worktop over it. A view of the cabinet alone draws these; a view of the whole unit draws `unitRuns` once instead.
   */
  unit: ElevationRect[];
  /** Fixed shelves and dividers between compartments. */
  inner: ElevationRect[];
  shelves: ElevationShelf[];
  fronts: ElevationFront[];
  cutouts: ElevationCutout[];
  openings: ElevationOpening[];
  /** The adjustable feet behind the plinth front, seen through it: one per place across the width. */
  feet: ElevationFoot[];
}

/** A foot behind the plinth front, drawn dashed from the floor to the cabinet's bottom. */
export interface ElevationFoot { x: number; w: number; h: number }

/** How wide a foot is drawn, mm (3D draws the same). */
export const FOOT_DIAMETER = 36;

/** The handle of a drawer front, in the front's plane; null when it has none (push to open). */
export function drawerHandle(f: ResolvedDrawerFront, h: ResolvedHandle): ReturnType<typeof handleSegment> | null {
  const p = placeHandle({ kind: "drawer", x: f.x, z: f.z, width: f.width, height: f.height }, h);
  return p && handleSegment(p);
}

/** Puts a placed handle on a front of the drawing. */
function putHandle(out: ElevationFront, place: HandlePlace | null, h: ResolvedHandle) {
  if (!place) return;
  out.handle = handleSegment(place);
  out.handlePlace = place;
  dress(out, h);
}

function dress(out: ElevationFront, h: { style?: "bar" | "knob" | "edge"; finish?: string }) {
  out.handleStyle = h.style ?? "bar";
  if (h.finish) out.handleFinish = h.finish;
}

/** The rows of a resolved column, bottom to top: the children of its root height split, or the root. */
export function resolvedRows(root: ResolvedNode): ResolvedNode[] {
  return root.split?.along === "height" && !root.front ? root.split.children : [root];
}

/** What a row holds, for a one-line description: its front, drawers and shelves (nested compartments counted in). */
export function rowSummary(row: ResolvedNode): { front: FrontKind | null; drawers: number; shelves: number } {
  let drawers = 0;
  let shelves = 0;
  let front: FrontKind | null = row.front?.kind ?? null;
  const visit = (n: ResolvedNode) => {
    if (!front && n.front) front = n.front.kind;
    for (const e of n.elements) {
      if (e.type === "drawers") drawers += e.count;
      if (e.type === "shelf" || e.type === "pullout_shelf") shelves++;
    }
    n.split?.children.forEach(visit);
  };
  visit(row);
  return { front, drawers: front ? 0 : drawers, shelves };
}

/** The cabinet's share of the unit's pieces, in its frame: the plinth front under it, its fillers (as high as `left` and `right`), the fascia and the worktop over it. */
function unitShare(c: ResolvedCabinet, left: number, right: number): ElevationRect[] {
  const B = c.baseHeight;
  // Before the carcass, the plinth front and the fascia are cut lower, clear of the fronts.
  const clear = (id: string) => c.pieceDepths?.[id]?.clear ?? 0;
  const span = { x: -c.fillers.left, w: c.fillers.left + c.width + c.fillers.right };
  const out: ElevationRect[] = [];
  if (c.plinthId && B > 0) out.push({ source: unitSource(c.plinthId), ...span, z: 0, h: B - clear(c.plinthId) });
  if (c.fillerIds?.left && c.fillers.left > 0) out.push({ source: unitSource(c.fillerIds.left), x: -c.fillers.left, z: B, w: c.fillers.left, h: left - B });
  if (c.fillerIds?.right && c.fillers.right > 0) out.push({ source: unitSource(c.fillerIds.right), x: c.width, z: B, w: c.fillers.right, h: right - B });
  if (c.fasciaOver) out.push({ source: unitSource(c.fasciaOver.id), ...span, z: c.height + clear(c.fasciaOver.id), h: c.fasciaOver.height - clear(c.fasciaOver.id) });
  // Under another unit, the worktop rests on that one.
  if (c.worktopOver && Math.abs(c.worktopOver.z - c.height) < 1) out.push({ source: unitSource(c.worktopOver.id), ...span, z: c.height, h: c.worktopOver.thickness });
  return out;
}

/**
 * The pieces of the unit a cabinet carries, whole, in its frame: the plinth front starting under it, its fillers, the
 * fascia and the worktop starting on it. A view of the whole unit draws these once each, over every cabinet they run along.
 * `nominal`: a plinth front and a fascia as high as asked, not as cut.
 */
export function unitRuns(c: ResolvedCabinet, { nominal = false }: { nominal?: boolean } = {}): ElevationRect[] {
  const clear = (id: string) => (nominal ? 0 : c.pieceDepths?.[id]?.clear ?? 0);
  const runs = [c.plinthId, c.fasciaOver?.id, c.worktopOver?.id].flatMap((id) => (id === undefined ? [] : [unitSource(id)]));
  const out = unitShare(c, fillerTop(c, "left"), fillerTop(c, "right")).filter((r) => !runs.includes(r.source));
  if (c.plinthFront && c.baseHeight > 0) out.push({ source: unitSource(c.plinthFront.id), x: c.plinthFront.x, z: 0, w: c.plinthFront.length, h: c.baseHeight - clear(c.plinthFront.id) });
  if (c.fasciaId && c.fascia) out.push({ source: unitSource(c.fasciaId), x: c.fasciaRun?.x ?? -c.fillers.left, z: c.height + clear(c.fasciaId), w: c.fasciaRun?.length ?? c.fillers.left + c.width + c.fillers.right, h: c.fascia - clear(c.fasciaId) });
  if (c.worktop) out.push({ source: unitSource(c.worktop.id), x: c.worktop.x, z: c.worktop.z, w: c.worktop.length, h: c.worktop.thickness });
  return out;
}

/** The boards of a cabinet without those taken out. */
const kept = (c: ResolvedCabinet, rects: ElevationRect[]) => (c.removed ? rects.filter((r) => !c.removed!.includes(r.source)) : rects);

/** How high a filler beside the cabinet reaches: its outer column's top (under a slope, the top at that side). */
function fillerTop(c: ResolvedCabinet, side: "left" | "right"): number {
  const sl = slopeOf(c);
  if (sl) return topAt(sl, side === "left" ? 0 : c.width);
  const runs = columnRuns(c);
  const run = side === "left" ? runs[0]! : runs[runs.length - 1]!;
  return c.baseHeight + run.carcassHeight;
}

export function elevationGeometry(c: ResolvedCabinet, _doorGap?: number): ElevationGeometry {
  const t = c.thickness;
  const tt = carcassThickness(c, "top");
  const tb = carcassThickness(c, "bottom");
  const tu = carcassThickness(c, "upright");
  const B = c.baseHeight;
  // Columns of the same size form runs, each with its top and bottom; a column lower than its neighbour has its own top
  // and the upright beside it rises from the base to the taller top (engine: carcass.ts).
  const runs = columnRuns(c);
  const first = runs[0]!;
  const last = runs[runs.length - 1]!;
  const on = c.top.kind === "on";
  // A sloped top (engine: slope.ts): the boards it reaches end along it.
  const sl = slopeOf(c);
  if (sl) return slopedGeometry(c, sl);
  const carcass: ElevationRect[] = [
    { source: `${c.id}/sideL`, x: 0, z: B, w: t, h: on ? c.carcassHeight - tt : first.carcassHeight },
    { source: `${c.id}/sideR`, x: c.width - t, z: B, w: t, h: on ? c.carcassHeight - tt : last.carcassHeight },
    ...(on ? [{ source: `${c.id}/top`, x: -c.top.overhang.left, z: c.height - tt, w: c.width + c.top.overhang.left + c.top.overhang.right, h: tt }] : []),
    ...runs.flatMap((r) => [
      ...(r.top !== null && !on ? [{ source: r.top, x: r.x, z: r.height - tt, w: r.width, h: tt }] : []),
      { source: r.bottom, x: r.x, z: B, w: r.width, h: tb },
    ]),
    ...c.columns.slice(1).map((col) => {
      const u = uprightOf(c, runs, col.index);
      return { source: `${c.id}/upright${col.index}`, x: col.x - tu, z: u.z, w: tu, h: u.length };
    }),
  ];

  const inside = insideGeometry(c, null);
  const cut = hasCorners(c) ? rounded(c, carcass) : carcass;
  return {
    carcass: kept(c, hasDepthCorners(c) ? besideCurves(c, cut) : cut), unit: unitShare(c, B + first.carcassHeight, B + last.carcassHeight), ...inside,
    ...(hasDepthCorners(c) ? { inner: [...inside.inner.flatMap((r) => clearOfFront(c, r)), ...posts(c)], shelves: inside.shelves.map((s) => ({ ...s, ...shelfSpan(c, s) })) } : {}),
  };
}

/**
 * The carcass with rounded corners (engine: corners.ts, derive.ts): the sides, top and bottom stop where a curve starts;
 * a solid block or a bent shell fills the curve; boards joined by kerf-bent corners are drawn as one strip, named after
 * its top (else its bottom). Rounded corners are refused on a sloped top or with columns of their own height, so the
 * carcass here is one run.
 */
function rounded(c: ResolvedCabinet, carcass: ElevationRect[]): ElevationRect[] {
  const t = c.thickness;
  const r = (k: (typeof CABINET_CORNERS)[number]) => radiusAt(c, k);
  const inset = (k: (typeof CABINET_CORNERS)[number]) => (c.corners?.[k] ? r(k) - t : 0);
  const strips = kerfStrips(c);
  const inStrip = new Set(strips.flatMap((s) => s.boards.map((b) => `${c.id}/${b}`)));
  const out: ElevationRect[] = [];
  for (const p of carcass) {
    if (inStrip.has(p.source)) continue;
    if (p.source === `${c.id}/sideL`) out.push({ ...p, z: p.z + r("bottomLeft"), h: p.h - r("bottomLeft") - r("topLeft") });
    else if (p.source === `${c.id}/sideR`) out.push({ ...p, z: p.z + r("bottomRight"), h: p.h - r("bottomRight") - r("topRight") });
    else if (p.source === `${c.id}/top`) out.push({ ...p, x: p.x + inset("topLeft"), w: p.w - inset("topLeft") - inset("topRight") });
    else if (p.source === `${c.id}/bottom`) out.push({ ...p, x: p.x + inset("bottomLeft"), w: p.w - inset("bottomLeft") - inset("bottomRight") });
    else out.push(p);
  }
  // The strip's outline does not depend on the kerfs.
  for (const s of strips) out.push(shape(`${c.id}/${s.main}`, stripGeometry(c, s, { spacing: 8, skin: 2 }).outline));
  for (const k of CABINET_CORNERS) {
    const m = c.corners?.[k]?.method;
    if (m === "block") out.push(shape(`${c.id}/${cornerSource(k)}`, blockOutline(c, k)));
    else if (m === "bent") out.push(shape(`${c.id}/${cornerSource(k)}`, shellOutline(c, k)));
  }
  return out;
}

/** Between the curves at the front, seen from above and from the side: where the front of the cabinet is flat. */
function flatFront(c: ResolvedCabinet): { x0: number; x1: number; z0: number; z1: number } {
  const at = (w: (typeof WALLS)[number]) => wallRadii(c, w).front;
  return { x0: at("left"), x1: c.width - at("right"), z0: c.baseHeight + at("bottom"), z1: c.height - at("top") };
}
/** What shows of a board from the front beside those curves: nothing when it is all behind one. */
function clearOfFront(c: ResolvedCabinet, r: ElevationRect): ElevationRect[] {
  if (r.points) return [r];
  const f = flatFront(c);
  const [x0, x1, z0, z1] = [Math.max(r.x, f.x0), Math.min(r.x + r.w, f.x1), Math.max(r.z, f.z0), Math.min(r.z + r.h, f.z1)];
  return x1 - x0 > 0.05 && z1 - z0 > 0.05 ? [{ ...r, x: x0, w: x1 - x0, z: z0, h: z1 - z0 }] : [];
}
const shelfSpan = (c: ResolvedCabinet, s: { x1: number; x2: number }) => {
  const f = flatFront(c);
  return { x1: Math.max(s.x1, f.x0), x2: Math.min(s.x2, f.x1) };
};
/** The posts that carry the hinges behind a curve (engine: depth-corners.ts). */
function posts(c: ResolvedCabinet): ElevationRect[] {
  return cabinetNodes(c).flatMap((n) => (n.front?.posts ?? []).map((w) => {
    const b = postBox(c, n, w);
    return { source: postSource(n.path, w), x: b.x, z: b.z, w: b.dx, h: b.dz };
  }));
}
/**
 * The carcass with corners rounded in its depth, as the front shows it: a curve at the front hides the wall it bends out
 * of, as wide (or high) as its radius; the other boards start where it ends. The curves at the back do not show.
 */
function besideCurves(c: ResolvedCabinet, carcass: ElevationRect[]): ElevationRect[] {
  const boards = new Map(WALLS.filter((w) => wallRadii(c, w).front > 0).map((w) => [`${c.id}/${WALL_BOARD[w]}`, w]));
  const seen = flatFront(c);
  const out: ElevationRect[] = [];
  for (const p of carcass) {
    const w = boards.get(p.source);
    if (!w) {
      // The sides stay whole beside a curve running between them; the top and bottom beside one as high as the sides do not.
      const side = p.source === `${c.id}/sideL` || p.source === `${c.id}/sideR`;
      out.push(...(side ? [p] : clearOfFront(c, p)));
      continue;
    }
    const k = WALL_CORNERS[w].front;
    const d = depthPiece(c, k);
    const source = depthCorner(c, k)!.method === "kerf" ? p.source : `${c.id}/${depthCornerSource(k)}`;
    out.push(d.along === "z"
      ? { source, x: w === "left" ? 0 : seen.x1, w: wallRadii(c, w).front, z: d.from, h: d.length }
      : { source, x: d.from, w: d.length, z: w === "bottom" ? c.baseHeight : seen.z1, h: wallRadii(c, w).front });
  }
  return out;
}

/** The carcass under a sloped top: sides, the top along the slope, uprights up to it (outlines from the front). */
function slopedGeometry(c: ResolvedCabinet, sl: NonNullable<ReturnType<typeof slopeOf>>): ElevationGeometry {
  const t = c.thickness;
  const tb = carcassThickness(c, "bottom");
  const tu = carcassThickness(c, "upright");
  const B = c.baseHeight;
  const top = (x: number) => topAt(sl, x);
  const ceil = (x: number) => ceilingAt(sl, x);
  const W = c.width;
  const carcass: ElevationRect[] = [
    shape(`${c.id}/sideL`, [[0, B], [t, B], [t, top(t)], [0, top(0)]]),
    shape(`${c.id}/sideR`, [[W - t, B], [W, B], [W, top(W)], [W - t, top(W - t)]]),
    ...(c.top.kind === "none" ? [] : [shape(`${c.id}/top`, [[t, ceil(t)], [W - t, ceil(W - t)], [W - t, top(W - t)], [t, top(t)]])]),
    { source: `${c.id}/bottom`, x: t, z: B, w: W - 2 * t, h: tb },
    ...c.columns.slice(1).map((col) => shape(`${c.id}/upright${col.index}`, [[col.x - tu, B + tb], [col.x, B + tb], [col.x, ceil(col.x)], [col.x - tu, ceil(col.x - tu)]])),
  ];
  return { carcass: kept(c, carcass), unit: unitShare(c, top(0), top(W)), ...insideGeometry(c, sl) };
}

/** What is inside the carcass: fixed shelves, dividers, loose shelves, fronts, cut-outs and openings. */
function insideGeometry(c: ResolvedCabinet, sl: ReturnType<typeof slopeOf>): Omit<ElevationGeometry, "carcass" | "unit"> {
  const inner: ElevationRect[] = [];
  const shelves: ElevationShelf[] = [];
  const fronts: ElevationFront[] = [];
  const cutouts: ElevationCutout[] = [];
  const openings: ElevationOpening[] = [];

  const visit = (n: ResolvedNode, column: number, row: number) => {
    if (n.split) {
      const kids = n.split.children;
      kids.forEach((k, i) => {
        if (i === kids.length - 1) return;
        const dt = n.split!.thickness;
        const x0 = k.x + k.width;
        inner.push(n.split!.along === "height"
          ? { source: `${k.path}/top`, x: n.x, z: k.z + k.height, w: n.width, h: dt }
          // A divider reaching a sloped top ends along it.
          : sl && n.rise ? shape(`${k.path}/right`, [[x0, n.z], [x0 + dt, n.z], [x0 + dt, ceilingAt(sl, x0 + dt)], [x0, ceilingAt(sl, x0)]])
          : { source: `${k.path}/right`, x: x0, z: n.z, w: dt, h: n.height });
      });
      kids.forEach((k) => visit(k, column, row));
    } else {
      openings.push({ path: n.path, column, section: row, x: n.x, z: n.z, w: n.width, h: n.height });
    }
    for (const e of n.elements) {
      if (e.type === "shelf") {
        if (e.mount === "fixed" && !e.glass) inner.push({ source: e.path, x: n.x, z: e.z - e.thickness / 2, w: n.width, h: e.thickness });
        else shelves.push({ source: e.path, kind: e.glass ? "glass" : "shelf", x1: n.x + 4, x2: n.x + n.width - 4, z: e.z });
      } else if (e.type === "pullout_shelf") {
        shelves.push({ source: e.path, kind: "pullout", x1: n.x + 12, x2: n.x + n.width - 12, z: e.z });
      } else if (e.type === "rail") {
        shelves.push({ source: e.path, kind: "rail", x1: n.x + 30, x2: n.x + n.width - 30, z: e.z });
      } else if (e.type === "drawers" && !e.inner) {
        e.fronts.forEach((f, k) => {
          const out: ElevationFront = { source: `${e.path}/drawer${k}`, kind: "drawer", boardId: e.boardId, glass: false, x: f.x, z: f.z, w: f.width, h: f.height, y: e.frontY };
          putHandle(out, placeHandle({ kind: "drawer", x: f.x, z: f.z, width: f.width, height: f.height }, e.handle), e.handle);
          fronts.push(out);
        });
      } else if (e.type === "cutout" && e.panel === "back" && e.panelSource) {
        cutouts.push({ source: e.path, shape: e.shape, x: n.x + e.u - e.width / 2, z: n.z + e.v - e.height / 2, w: e.width, h: e.height });
      }
    }
    const f = n.front;
    if (f) {
      const kind = f.kind === "panel" ? "panel" : f.kind === "lift_up" || f.kind === "drop_down" ? "flap" : "door";
      for (const leaf of f.leaves) {
        const x = leaf.x;
        const w = leaf.width;
        const z = f.z;
        // Under a sloped top a leaf is a trapezoid: its left and right edges are as high as the slope lets them.
        const e = f.rise ? leafEdges(f, leaf) : { left: f.height, right: f.height };
        const h = Math.max(e.left, e.right);
        const source = `${f.path}/${kind === "door" ? `door${leaf.suffix}` : kind}`;
        const out: ElevationFront = { source, kind, boardId: f.boardId, glass: f.glass, x, z, w, h, y: f.y };
        if (f.rise) out.points = [[x, z], [x + w, z], [x + w, z + e.right], [x, z + e.left]];
        // A leaf that follows the cabinet's rounded corners (engine: leafCorners).
        else if (leaf.corners) out.points = roundedRect(x, z, x + w, z + h, frontRounded(leaf.corners));
        if (leaf.hinge) out.hinge = leaf.hinge;
        if (kind === "door") out.opening = f.opening;
        if (leaf.hinge === "left" || leaf.hinge === "right") {
          const hingeX = leaf.hinge === "left" ? x : x + w;
          const freeX = leaf.hinge === "left" ? x + w : x;
          const hingeH = leaf.hinge === "left" ? e.left : e.right;
          const freeH = leaf.hinge === "left" ? e.right : e.left;
          out.swing = [[hingeX, z + hingeH], [freeX, z + freeH / 2], [hingeX, z]];
          putHandle(out, placeHandle({ kind: "door", x, z, width: w, height: h, hinge: leaf.hinge, freeHeight: freeH, corners: leaf.corners }, f.handle), f.handle);
        } else if (leaf.hinge === "top" || leaf.hinge === "bottom") {
          const hingeZ = leaf.hinge === "top" ? z + h : z;
          const freeZ = leaf.hinge === "top" ? z : z + h;
          out.swing = [[x, hingeZ], [x + w / 2, freeZ], [x + w, hingeZ]];
          putHandle(out, placeHandle({ kind: "flap", x, z, width: w, height: h, hinge: leaf.hinge, corners: leaf.corners }, f.handle), f.handle);
        }
        fronts.push(out);
      }
    }
  };
  for (const col of c.columns) {
    const rows = resolvedRows(col.root);
    // Fixed shelves between the rows of a column.
    rows.forEach((row, k) => {
      if (k < rows.length - 1) inner.push({ source: `${row.path}/top`, x: col.root.x, z: row.z + row.height, w: col.root.width, h: col.root.split!.thickness });
      visit(row, col.index, k);
    });
  }
  // The feet behind the plinth front: each place across the width once, whatever rows stand behind it.
  const xs = [...new Set((c.plinthFeet?.at ?? []).map((f) => f.x))].sort((a, b) => a - b);
  const feet = c.baseHeight > 0 ? xs.map((x) => ({ x: x - FOOT_DIAMETER / 2, w: FOOT_DIAMETER, h: c.baseHeight })) : [];
  return { inner, shelves, fronts, cutouts, openings, feet };
}
