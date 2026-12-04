import type { ResolvedCabinet } from "@timbr/engine";

/**
 * The front elevation of a resolved cabinet as shapes in mm (x from the left outer face, z up from the floor): what the
 * 2D view draws on screen and the quote PDF draws on paper, so both show the same thing.
 */

/** A board seen edge-on or face-on: carcass pieces, fixed shelves, the plinth front. */
export interface ElevationRect {
  /** Design path of the piece (`c1/sideL`, `c1/col0/sec0/top`), linking it to its part line. */
  source: string;
  x: number;
  z: number;
  w: number;
  h: number;
}

/** An adjustable shelf, drawn as a dashed line across its opening. */
export interface ElevationShelf {
  source: string;
  x1: number;
  x2: number;
  z: number;
}

/** A door leaf or a drawer front, with the handle and, for doors, the swing lines towards the hinge side. */
export interface ElevationFront extends ElevationRect {
  kind: "door" | "drawer";
  /** Door swing: from the free edge's top corner to the hinge side's middle to the free edge's bottom corner. */
  swing?: Array<[number, number]>;
  handle: { x1: number; z1: number; x2: number; z2: number };
}

/** An opening (section) of a column: clickable while editing. */
export interface ElevationOpening {
  path: string;
  column: number;
  section: number;
  x: number;
  z: number;
  w: number;
  h: number;
}

export interface ElevationGeometry {
  carcass: ElevationRect[];
  /** Fixed shelves between sections. */
  inner: ElevationRect[];
  shelves: ElevationShelf[];
  fronts: ElevationFront[];
  openings: ElevationOpening[];
}

/** Handle length and its distance from a drawer front's top edge, in mm. */
const HANDLE_HALF = 80;
const DRAWER_HANDLE_DROP = 45;
/** Inset of a door's handle from its free edge. */
const DOOR_HANDLE_INSET = 40;

export function elevationGeometry(c: ResolvedCabinet, doorGap: number): ElevationGeometry {
  const t = c.thickness;
  const carcass: ElevationRect[] = [
    { source: `${c.id}/sideL`, x: 0, z: c.baseHeight, w: t, h: c.carcassHeight },
    { source: `${c.id}/sideR`, x: c.width - t, z: c.baseHeight, w: t, h: c.carcassHeight },
    { source: `${c.id}/top`, x: t, z: c.height - t, w: c.width - 2 * t, h: t },
    { source: `${c.id}/bottom`, x: t, z: c.baseHeight, w: c.width - 2 * t, h: t },
    ...c.columns.slice(1).map((col, i) => ({ source: `${c.id}/upright${i + 1}`, x: col.x - t, z: c.baseHeight + t, w: t, h: c.carcassHeight - 2 * t })),
    ...(c.baseHeight > 0 ? [{ source: `${c.id}/plinthFront`, x: 0, z: 0, w: c.width, h: c.baseHeight }] : []),
  ];

  const inner: ElevationRect[] = [];
  const shelves: ElevationShelf[] = [];
  const fronts: ElevationFront[] = [];
  const openings: ElevationOpening[] = [];

  for (const col of c.columns) {
    col.sections.forEach((sec, si) => {
      openings.push({ path: sec.path, column: col.index, section: si, x: col.x, z: sec.z, w: col.width, h: sec.height });
      if (si < col.sections.length - 1) inner.push({ source: `${sec.path}/top`, x: col.x, z: sec.z + sec.height, w: col.width, h: t });
      if (sec.kind !== "drawers") {
        for (let k = 0; k < sec.shelves; k++) {
          shelves.push({ source: `${sec.path}/shelf${k}`, x1: col.x + 4, x2: col.x + col.width - 4, z: sec.z + ((k + 1) * sec.height) / (sec.shelves + 1) });
        }
      }
      // Full overlay: fronts cover half the board around the opening, less half the gap on each side.
      const fx = col.x - t / 2 + doorGap / 2;
      const fw = col.width + t - doorGap;
      const fz = sec.z - t / 2 + doorGap / 2;
      if (sec.kind === "door") {
        const fh = sec.height + t - doorGap;
        const leaves = sec.door === "double"
          ? [{ x: fx, w: (fw - doorGap) / 2, hinge: "left", suffix: "L" }, { x: fx + (fw + doorGap) / 2, w: (fw - doorGap) / 2, hinge: "right", suffix: "R" }]
          : [{ x: fx, w: fw, hinge: sec.door ?? "left", suffix: "" }];
        for (const leaf of leaves) {
          const hingeX = leaf.hinge === "left" ? leaf.x : leaf.x + leaf.w;
          const freeX = leaf.hinge === "left" ? leaf.x + leaf.w : leaf.x;
          const handleX = freeX + (leaf.hinge === "left" ? -DOOR_HANDLE_INSET : DOOR_HANDLE_INSET);
          fronts.push({
            source: `${sec.path}/door${leaf.suffix}`, kind: "door", x: leaf.x, z: fz, w: leaf.w, h: fh,
            swing: [[freeX, fz + fh], [hingeX, fz + fh / 2], [freeX, fz]],
            handle: { x1: handleX, z1: fz + fh / 2 + HANDLE_HALF, x2: handleX, z2: fz + fh / 2 - HANDLE_HALF },
          });
        }
      }
      if (sec.kind === "drawers") {
        const n = sec.drawers ?? 1;
        const fh = (sec.height + t) / n - doorGap;
        for (let k = 0; k < n; k++) {
          const z = fz + k * (fh + doorGap);
          fronts.push({
            source: `${sec.path}/drawer${k}`, kind: "drawer", x: fx, z, w: fw, h: fh,
            handle: { x1: fx + fw / 2 - HANDLE_HALF, z1: z + fh - DRAWER_HANDLE_DROP, x2: fx + fw / 2 + HANDLE_HALF, z2: z + fh - DRAWER_HANDLE_DROP },
          });
        }
      }
    });
  }
  return { carcass, inner, shelves, fronts, openings };
}
