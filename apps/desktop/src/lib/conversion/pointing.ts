import type { Compartment, DesignInput } from "@timbr/engine";
import { fieldPath, rowsOf, selectionOfPath } from "../design-edit";

/**
 * Pointing at the model in the conversion workspace (DESIGN.md: Conversion workspace): a part source clicked in the 3D
 * view or the front view names a cabinet, a column or a section, by its schema path in the shown version's design.
 * The same paths outline pointed parts and, when comparing, the parts a change touched.
 */

export interface PointTarget {
  /** Schema path: `cabinets.0`, `cabinets.0.columns.1` or a row of that column. */
  path: string;
  cabinet: number;
  column: number | null;
  section: number | null;
}

/** What a clicked source names: its section, else its column, else its cabinet. */
export function pointOfSource(d: DesignInput, source: string): PointTarget | null {
  const s = selectionOfPath(d, source);
  if (!s) return null;
  const path = s.column === null ? fieldPath(s.cabinet) : s.section === null ? fieldPath(s.cabinet, s.column) : fieldPath(s.cabinet, s.column, s.section, d);
  return { path, ...s };
}

/** The cabinet, column and section paths a source lies in (outermost first). */
export function pathsOfSource(d: DesignInput, source: string): string[] {
  const s = selectionOfPath(d, source);
  if (!s) return [];
  const out = [fieldPath(s.cabinet)];
  if (s.column !== null) out.push(fieldPath(s.cabinet, s.column));
  if (s.column !== null && s.section !== null) out.push(fieldPath(s.cabinet, s.column, s.section, d));
  return out;
}

/** Whether a source lies in one of the pointed elements. */
export function isPointed(d: DesignInput, source: string, pointed: readonly string[]): boolean {
  if (!pointed.length) return false;
  return pathsOfSource(d, source).some((p) => pointed.includes(p));
}

const under = (p: string, base: string) => p === base || p.startsWith(`${base}.`);

/**
 * Whether a change touches the element a source lies in: a change inside its section, a value of its column itself
 * (width, materials) or a value of its cabinet itself (width, height, depth, base…).
 */
export function isChanged(d: DesignInput, source: string, changed: readonly string[]): boolean {
  if (!changed.length) return false;
  const [cab, col, sec] = pathsOfSource(d, source);
  if (!cab) return false;
  return changed.some((p) =>
    (sec !== undefined && under(p, sec))
    || (col !== undefined && under(p, col) && !p.startsWith(`${col}.root`))
    || (under(p, cab) && !p.startsWith(`${cab}.columns.`)));
}

/** What a row holds, for a pointed part's label. */
export function rowContent(row: Compartment): { front: string | null; drawers: number; shelves: number; split: boolean } {
  let drawers = 0;
  let shelves = 0;
  for (const e of row.elements ?? []) {
    if (e.type === "drawers") drawers += e.count ?? 1;
    else if (e.type === "shelf" || e.type === "pullout_shelf") shelves++;
  }
  return { front: row.front?.kind ?? null, drawers, shelves, split: !!row.split };
}

/** The row a target names, if it names one. */
export function rowOf(d: DesignInput, t: PointTarget): Compartment | null {
  if (t.column === null || t.section === null) return null;
  const col = d.cabinets[t.cabinet]?.columns[t.column];
  return col ? rowsOf(col)[t.section] ?? null : null;
}
