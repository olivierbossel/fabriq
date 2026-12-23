import { columnRuns } from "./carcass.ts";
import type { Column, Design } from "./design.ts";
import { remove, resolvedCabinetOf, updateCabinet } from "./edit.ts";
import { cornersWithout } from "./corner-edits.ts";
import type { ResolvedCabinet } from "./normalize.ts";
import type { CompanyProfile } from "./profile.ts";
import { round1 } from "./units.ts";
import { carcassThickness } from "./board-thickness.ts";

/**
 * Taking single boards out of a cabinet, and putting them back. A board the design has a setting for uses it (no top, no
 * back, one column less for an upright); the others are listed in the cabinet's `removed`. The openings keep their sizes,
 * so a board put back fits where it was.
 */

const BOARD = /^(sideL|sideR|top\d*|bottom\d*|back\d*|plinthRear)$/;
const UPRIGHT = /^upright(\d+)$/;
const split = (source: string): [string, string] => [source.slice(0, source.indexOf("/")), source.slice(source.indexOf("/") + 1)];

/** A board the carcass needs to hold together. */
export const holdsCarcass = (board: string): boolean => /^(side|top|bottom)/.test(board);

/** Whether a part source names a board of the cabinet itself that can be taken out. */
export const isCabinetBoard = (source: string): boolean => {
  const board = split(source)[1];
  return BOARD.test(board) || UPRIGHT.test(board);
};

/** The boards taken out of a cabinet that it would have otherwise, without its id ("sideL", "back2"). */
export function missingBoards(cab: ResolvedCabinet): string[] {
  if (!cab.removed?.length) return [];
  const runs = columnRuns(cab);
  const own = new Set([
    `${cab.id}/sideL`, `${cab.id}/sideR`, ...(cab.top.kind === "on" ? [`${cab.id}/top`] : runs.flatMap((r) => r.top ?? [])),
    ...runs.flatMap((r) => [r.bottom, ...(r.back ? [r.back] : [])]), ...(cab.base.kind === "plinth" && cab.baseHeight > 0 && !cab.plinthFeet ? [`${cab.id}/plinthRear`] : []),
  ]);
  return cab.removed.filter((s) => own.has(s)).map((s) => split(s)[1]);
}

/** Takes the board `source` ("c1/sideL") out of its cabinet. The design itself when it names no such board. */
export function removeBoard(design: Design, source: string, profile: CompanyProfile): Design {
  const [cabinetId, board] = split(source);
  const cab = design.cabinets.find((c) => c.id === cabinetId);
  if (!cab) return design;
  const upright = UPRIGHT.exec(board);
  if (upright) return removeUpright(design, cabinetId, Number(upright[1]), profile);
  // A board taken out takes the rounded corners it meets with it (corners.ts).
  const square = cornersWithout(cab, board);
  if (square !== cab) design = { ...design, cabinets: design.cabinets.map((c) => (c.id === cabinetId ? square : c)) };
  if (board === "top") return updateCabinet(design, cabinetId, { top: { kind: "none", ...(cab.top?.slope ? { slope: cab.top.slope } : {}) } });
  if (board === "back") return updateCabinet(design, cabinetId, { back: { kind: "none" } });
  // On feet, the plinth has no rear board to take out.
  if (board === "plinthRear" && profile.construction.base.rearPlinth === "feet") return design;
  if (!BOARD.test(board) || cab.removed?.includes(board)) return design;
  return updateCabinet(design, cabinetId, { removed: [...(cab.removed ?? []), board].sort() });
}

/** Puts back a board taken out (`board`: "sideL"…). */
export function putBoardBack(design: Design, cabinetId: string, board: string): Design {
  const cab = design.cabinets.find((c) => c.id === cabinetId);
  if (!cab?.removed?.includes(board)) return design;
  const left = cab.removed.filter((b) => b !== board);
  return updateCabinet(design, cabinetId, { removed: left.length ? left : undefined });
}

/**
 * The upright left of column `index` gone: the column on its left takes the space of both and keeps its contents, those
 * on the right go. As high and as deep as the larger of the two.
 */
export function removeUpright(design: Design, cabinetId: string, index: number, profile: CompanyProfile): Design {
  const cab = design.cabinets.find((c) => c.id === cabinetId);
  const resolved = resolvedCabinetOf(design, cabinetId, profile);
  const [a, b] = [cab?.columns[index - 1], cab?.columns[index]];
  const [ra, rb] = [resolved?.columns[index - 1], resolved?.columns[index]];
  if (!cab || !resolved || !a || !b || !ra || !rb) return design;
  const larger = (x: number | undefined, y: number | undefined) => (x === undefined || y === undefined ? undefined : Math.max(x, y));
  const merged: Column = { ...a };
  // With every other column fixed, the shared one takes what is left.
  const shared = cab.columns.some((c) => c !== a && c !== b && c.width === undefined);
  if (shared || (a.width !== undefined && b.width !== undefined)) merged.width = round1(ra.width + carcassThickness(resolved, "upright") + rb.width);
  else delete merged.width;
  for (const axis of ["height", "depth"] as const) {
    const v = larger(a[axis], b[axis]);
    if (v === undefined) delete merged[axis];
    else merged[axis] = v;
  }
  // What is named by a column's or an upright's number moves with it.
  const renumber = (s: string): string | null => {
    const m = /^(top|bottom|back|upright)(\d+)$/.exec(s);
    const n = Number(m?.[2]);
    return !m || n < index ? s : n === index ? null : `${m[1]}${n - 1}`;
  };
  const entries = <T extends { source: string }>(list: readonly T[] | undefined): T[] | undefined => {
    const out = (list ?? []).flatMap((e) => {
      const source = renumber(e.source);
      return source === null ? [] : [{ ...e, source }];
    });
    return out.length ? out : undefined;
  };
  const removed = cab.removed?.flatMap((r) => renumber(r) ?? []);
  return updateCabinet(design, cabinetId, {
    columns: cab.columns.flatMap((c) => (c === a ? [merged] : c === b ? [] : [c])),
    turned: entries(cab.turned), finishes: entries(cab.finishes), edges: entries(cab.edges), removed: removed?.length ? removed : undefined,
  });
}

/** Cabinet `cabinetId` gone, and the one to show next. Null for the last one. */
export function removeCabinet(design: Design, cabinetId: string, profile: CompanyProfile): { design: Design; next: string } | null {
  const i = design.cabinets.findIndex((c) => c.id === cabinetId);
  if (i < 0 || design.cabinets.length < 2) return null;
  const out = remove(design, { cabinetId }, profile);
  return { design: out, next: out.cabinets[Math.min(i, out.cabinets.length - 1)]!.id };
}
