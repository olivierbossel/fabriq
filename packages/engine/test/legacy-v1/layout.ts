// Frozen copy of the engine before design schema v2 (engine 0.3.0), for the migration parity tests. Do not edit.
import type { ResolvedCabinet } from "./normalize.ts";
import type { PartLine, PartRole } from "../../src/parts.ts";
import type { CompanyProfile } from "../../src/profile.ts";

/**
 * Part layout: where every piece of the parts list sits, in millimetres.
 *
 * Coordinates (right-handed, the engine's own names: a section's `z` is already its height above the floor):
 * - x: width, from the left outer face of the first cabinet to the right;
 * - y: depth, from the front face of the carcass (0) towards the wall; fronts sit at negative y;
 * - z: height, from the floor (0) up.
 *
 * Sizes always come from the part lines; positions follow the construction standards the parts were derived with
 * (same formulas as `derive.ts` and the front elevation).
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
}

export interface CabinetPlacement {
  cabinetId: string;
  /** Origin of the cabinet: its left outer face, carcass front face, floor. */
  x: number;
  y: number;
  z: number;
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
 * Cabinets stand side by side in design order, touching, front faces aligned (the design has no positions).
 * Deterministic: same input, same layout.
 */
export function layoutParts(input: { cabinets: ResolvedCabinet[]; parts: PartLine[] }, profile: CompanyProfile): PartLayout {
  const c = profile.construction;
  const gap = c.doorGap;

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
  let ox = 0;

  for (const cab of input.cabinets) {
    const t = cab.thickness;
    const W = cab.width;
    const H = cab.height;
    const D = cab.depth;
    const B = cab.baseHeight;
    const backBoard = profile.boards.find((b) => b.id === c.backBoardId);
    const bt = backBoard?.thickness ?? 0;
    const backType = c.back.type;
    const gd = c.back.grooveDepth;
    const sideDepth = backType === "overlay" ? D - bt : D;
    const innerDepth = backType === "inset" ? D - c.back.insetFromRear - bt : sideDepth;

    const peek = (role: PartRole, source: string) => pool.get(key(cab.id, role, source))?.[0];
    /** Takes the next piece of `role` from `source` and places it; `at` gets the oriented size. */
    const place = (role: PartRole, source: string, axes: Axes, at: (s: Size) => [number, number, number]) => {
      const line = pool.get(key(cab.id, role, source))?.shift();
      if (!line) return;
      const s = { x: 0, y: 0, z: 0 } as Size;
      s[axes.length] = line.length;
      s[axes.width] = line.width;
      s[axes.thickness] = line.thickness;
      const [x, y, z] = at(s);
      parts.push({
        partId: line.id, role, cabinetId: cab.id, boardId: line.boardId, source,
        x: ox + x, y, z, dx: s.x, dy: s.y, dz: s.z, axes,
      });
    };

    // Carcass.
    place("side", `${cab.id}/sideL`, VERTICAL_X, () => [0, 0, B]);
    place("side", `${cab.id}/sideR`, VERTICAL_X, (s) => [W - s.x, 0, B]);
    place("top", `${cab.id}/top`, HORIZONTAL, (s) => [t, 0, H - s.z]);
    place("bottom", `${cab.id}/bottom`, HORIZONTAL, () => [t, 0, B]);
    for (const col of cab.columns.slice(1)) {
      place("upright", `${cab.id}/upright${col.index}`, VERTICAL_X, () => [col.x - t, 0, B + t]);
    }
    if (backType === "inset") {
      place("back", `${cab.id}/back`, FACING, (s) => [t - gd, D - c.back.insetFromRear - s.y, B + t - gd]);
    } else if (backType === "overlay") {
      place("back", `${cab.id}/back`, FACING, (s) => [0, D - s.y, B]);
    }
    place("plinth", `${cab.id}/plinthFront`, FACING, () => [0, 0, 0]);
    place("plinth", `${cab.id}/plinthRear`, FACING, (s) => [0, D - s.y, 0]);

    for (const col of cab.columns) {
      col.sections.forEach((sec, si) => {
        if (si < col.sections.length - 1) {
          place("fixed_shelf", `${sec.path}/top`, HORIZONTAL, () => [col.x, 0, sec.z + sec.height]);
        }
        if (sec.kind !== "drawers") {
          for (let k = 0; k < sec.shelves; k++) {
            // Spaced evenly as the elevation draws them, centred in the width, flush with the back.
            const mid = sec.z + ((k + 1) * sec.height) / (sec.shelves + 1);
            place("adjustable_shelf", `${sec.path}/shelf${k}`, HORIZONTAL, (s) => [col.x + (col.width - s.x) / 2, innerDepth - s.y, mid - s.z / 2]);
          }
        }

        // Fronts (updated with the current engine): all of an outer board, half of an inner one, less half the gap.
        const reach = (outer: boolean) => (outer ? t - gap / 2 : (t - gap) / 2);
        const rl = reach(col.index === 0);
        const fx = col.x - rl;
        const fw = col.width + rl + reach(col.index === cab.columns.length - 1);
        const rb = reach(si === 0);
        const fz = sec.z - rb;
        const fhAll = sec.height + rb + reach(si === col.sections.length - 1);
        if (sec.kind === "door") {
          if (sec.door === "double") {
            place("door", `${sec.path}/doorL`, DOOR, (s) => [fx, -s.y, fz]);
            place("door", `${sec.path}/doorR`, DOOR, (s) => [fx + (fw + gap) / 2, -s.y, fz]);
          } else {
            place("door", `${sec.path}/door`, DOOR, (s) => [fx, -s.y, fz]);
          }
        }
        if (sec.kind === "drawers") {
          const n = sec.drawers ?? 1;
          const fh = (fhAll - (n - 1) * gap) / n;
          for (let k = 0; k < n; k++) {
            const path = `${sec.path}/drawer${k}`;
            const frontZ = fz + k * (fh + gap);
            place("drawer_front", path, FACING, (s) => [fx, -s.y, frontZ]);
            const side = peek("drawer_side", path);
            if (!side) continue; // no slide fits: the engine derived no box
            const len = side.length;
            const boxH = side.width;
            const st = side.thickness;
            const boxW = col.width - c.drawer.boxWidthDeduction;
            const x0 = col.x + c.drawer.boxWidthDeduction / 2;
            // Centred on its front, kept inside the opening.
            const z0 = Math.min(Math.max(frontZ + (fh - boxH) / 2, sec.z), sec.z + sec.height - boxH);
            place("drawer_side", path, DRAWER_SIDE, () => [x0, 0, z0]);
            place("drawer_side", path, DRAWER_SIDE, (s) => [x0 + boxW - s.x, 0, z0]);
            place("drawer_box_end", path, FACING, () => [x0 + st, 0, z0]);
            place("drawer_box_end", path, FACING, (s) => [x0 + st, len - s.y, z0]);
            place("drawer_bottom", path, HORIZONTAL, (s) => [x0 + st - gd, st - gd, z0 + Math.min(c.drawer.bottomOffset ?? 10, Math.max(0, boxH - s.z))]);
          }
        }
      });
    }

    cabinets.push({ cabinetId: cab.id, x: ox, y: 0, z: 0, width: W, depth: D, height: H });
    ox += W;
  }

  return { cabinets, parts };
}
