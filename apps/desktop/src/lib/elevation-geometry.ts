import type { FrontKind, ResolvedCabinet, ResolvedNode } from "@timbr/engine";

/**
 * The front elevation of a resolved cabinet as shapes in mm (x from the left outer face, z up from the floor): what the
 * 2D view draws on screen and the quote PDF draws on paper, so both show the same thing. Fronts are drawn where the
 * engine resolved them (overlay or inset, spanning several compartments).
 */

/** A board seen edge-on or face-on: carcass pieces, fixed shelves and dividers, the plinth front, fillers. */
export interface ElevationRect {
  /** Design path of the piece (`c1/sideL`, `c1/col0/sec0/top`), linking it to its part line. */
  source: string;
  x: number;
  z: number;
  w: number;
  h: number;
}

/** An adjustable, glass or pull-out shelf or a rail, drawn as a dashed line across its opening. */
export interface ElevationShelf {
  source: string;
  kind: "shelf" | "glass" | "pullout" | "rail";
  x1: number;
  x2: number;
  z: number;
}

/** A door leaf, flap, fixed panel or drawer front, with the handle and, for hinged fronts, the swing lines towards the hinges. */
export interface ElevationFront extends ElevationRect {
  kind: "door" | "flap" | "panel" | "drawer";
  /** Board of the front, for its colour; null when it has none (glass without a glass board). */
  boardId: string | null;
  glass: boolean;
  /** Swing: from the free edge's corners to the middle of the hinge edge. */
  swing?: Array<[number, number]>;
  /** Absent for push-to-open fronts, fronts without a handle and panels. */
  handle?: { x1: number; z1: number; x2: number; z2: number };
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
  carcass: ElevationRect[];
  /** Fixed shelves and dividers between compartments. */
  inner: ElevationRect[];
  shelves: ElevationShelf[];
  fronts: ElevationFront[];
  cutouts: ElevationCutout[];
  openings: ElevationOpening[];
}

/** Handle length and its distance from a drawer front's top edge, in mm. */
const HANDLE_HALF = 80;
const DRAWER_HANDLE_DROP = 45;
/** Inset of a door's handle from its free edge. */
const DOOR_HANDLE_INSET = 40;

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

export function elevationGeometry(c: ResolvedCabinet, _doorGap?: number): ElevationGeometry {
  const t = c.thickness;
  const B = c.baseHeight;
  const topZ = c.top.kind === "none" ? c.height : c.height - t;
  const carcass: ElevationRect[] = [
    { source: `${c.id}/sideL`, x: 0, z: B, w: t, h: c.top.kind === "on" ? c.carcassHeight - t : c.carcassHeight },
    { source: `${c.id}/sideR`, x: c.width - t, z: B, w: t, h: c.top.kind === "on" ? c.carcassHeight - t : c.carcassHeight },
    ...(c.top.kind === "between" ? [{ source: `${c.id}/top`, x: t, z: c.height - t, w: c.width - 2 * t, h: t }] : []),
    ...(c.top.kind === "on" ? [{ source: `${c.id}/top`, x: -c.top.overhang.left, z: c.height - t, w: c.width + c.top.overhang.left + c.top.overhang.right, h: t }] : []),
    { source: `${c.id}/bottom`, x: t, z: B, w: c.width - 2 * t, h: t },
    ...c.columns.slice(1).map((col, i) => ({ source: `${c.id}/upright${i + 1}`, x: col.x - t, z: B + t, w: t, h: topZ - B - t })),
    ...(c.base.kind === "plinth" && B > 0 ? [{ source: `${c.id}/plinthFront`, x: 0, z: 0, w: c.width, h: B }] : []),
    ...(c.fillers.left > 0 ? [{ source: `${c.id}/fillerL`, x: -c.fillers.left, z: B, w: c.fillers.left, h: c.carcassHeight }] : []),
    ...(c.fillers.right > 0 ? [{ source: `${c.id}/fillerR`, x: c.width, z: B, w: c.fillers.right, h: c.carcassHeight }] : []),
  ];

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
        inner.push(n.split!.along === "height"
          ? { source: `${k.path}/top`, x: n.x, z: k.z + k.height, w: n.width, h: n.split!.thickness }
          : { source: `${k.path}/right`, x: k.x + k.width, z: n.z, w: n.split!.thickness, h: n.height });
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
          const handle = e.handle.kind === "model" || e.handle.kind === "predrill"
            ? { x1: f.x + f.width / 2 - HANDLE_HALF, z1: f.z + f.height - DRAWER_HANDLE_DROP, x2: f.x + f.width / 2 + HANDLE_HALF, z2: f.z + f.height - DRAWER_HANDLE_DROP }
            : undefined;
          fronts.push({ source: `${e.path}/drawer${k}`, kind: "drawer", boardId: e.boardId, glass: false, x: f.x, z: f.z, w: f.width, h: f.height, ...(handle ? { handle } : {}) });
        });
      } else if (e.type === "cutout" && e.panel === "back" && e.panelSource) {
        cutouts.push({ source: e.path, shape: e.shape, x: n.x + e.u - e.width / 2, z: n.z + e.v - e.height / 2, w: e.width, h: e.height });
      }
    }
    const f = n.front;
    if (f) {
      const kind = f.kind === "panel" ? "panel" : f.kind === "lift_up" || f.kind === "drop_down" ? "flap" : "door";
      const withHandle = f.handle.kind === "model" || f.handle.kind === "predrill";
      for (const leaf of f.leaves) {
        const x = leaf.x;
        const w = leaf.width;
        const z = f.z;
        const h = f.height;
        const out: ElevationFront = { source: `${f.path}/${kind === "door" ? `door${leaf.suffix}` : kind}`, kind, boardId: f.boardId, glass: f.glass, x, z, w, h };
        if (leaf.hinge === "left" || leaf.hinge === "right") {
          const hingeX = leaf.hinge === "left" ? x : x + w;
          const freeX = leaf.hinge === "left" ? x + w : x;
          out.swing = [[freeX, z + h], [hingeX, z + h / 2], [freeX, z]];
          const hx = freeX + (leaf.hinge === "left" ? -DOOR_HANDLE_INSET : DOOR_HANDLE_INSET);
          if (withHandle) out.handle = { x1: hx, z1: z + h / 2 + HANDLE_HALF, x2: hx, z2: z + h / 2 - HANDLE_HALF };
        } else if (leaf.hinge === "top" || leaf.hinge === "bottom") {
          const hingeZ = leaf.hinge === "top" ? z + h : z;
          const freeZ = leaf.hinge === "top" ? z : z + h;
          out.swing = [[x, freeZ], [x + w / 2, hingeZ], [x + w, freeZ]];
          const hz = freeZ + (leaf.hinge === "top" ? DOOR_HANDLE_INSET : -DOOR_HANDLE_INSET);
          if (withHandle) out.handle = { x1: x + w / 2 - HANDLE_HALF, z1: hz, x2: x + w / 2 + HANDLE_HALF, z2: hz };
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
  return { carcass, inner, shelves, fronts, cutouts, openings };
}
