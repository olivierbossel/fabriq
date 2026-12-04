import type { DesignInput, InputIssue } from "@timbr/engine";

/**
 * Pure edits of a design, as the design editor makes them. Every function returns a new design and never changes its
 * input, so the undo history can keep previous designs as they are. Indexes follow the schema: columns left to right,
 * sections bottom to top. Edits that would leave a cabinet, column or section list empty return the design unchanged.
 */

export type CabinetInput = DesignInput["cabinets"][number];
export type ColumnInput = CabinetInput["columns"][number];
export type SectionInput = ColumnInput["sections"][number];
export type SectionKind = SectionInput["kind"];

/** A patch: a key set to `undefined` is removed (an optional size becomes automatic, a required one becomes missing). */
export type Patch<T> = { [K in keyof T]?: T[K] | undefined };

const clone = <T>(v: T): T => structuredClone(v);

function patched<T extends object>(value: T, patch: Patch<T>): T {
  const next = { ...value } as Record<string, unknown>;
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete next[k];
    else next[k] = v;
  }
  return next as T;
}

function insertAt<T>(list: readonly T[], index: number, item: T): T[] {
  const next = [...list];
  next.splice(Math.max(0, Math.min(index, next.length)), 0, item);
  return next;
}

function move<T>(list: readonly T[], from: number, by: -1 | 1): T[] | null {
  const to = from + by;
  if (from < 0 || from >= list.length || to < 0 || to >= list.length) return null;
  const next = [...list];
  [next[from], next[to]] = [next[to] as T, next[from] as T];
  return next;
}

const withCabinets = (d: DesignInput, cabinets: CabinetInput[]): DesignInput => ({ ...d, cabinets });

function mapCabinet(d: DesignInput, ci: number, f: (c: CabinetInput) => CabinetInput): DesignInput {
  if (!d.cabinets[ci]) return d;
  return withCabinets(d, d.cabinets.map((c, i) => (i === ci ? f(c) : c)));
}

function mapColumn(d: DesignInput, ci: number, col: number, f: (c: ColumnInput) => ColumnInput): DesignInput {
  if (!d.cabinets[ci]?.columns[col]) return d;
  return mapCabinet(d, ci, (c) => ({ ...c, columns: c.columns.map((x, i) => (i === col ? f(x) : x)) }));
}

/** First free reference of the form c1, c2, … */
export function nextCabinetId(d: DesignInput): string {
  const used = new Set(d.cabinets.map((c) => c.id));
  let n = 1;
  while (used.has(`c${n}`)) n++;
  return `c${n}`;
}

export const newSection = (): SectionInput => ({ kind: "open", shelves: 0 });
export const newColumn = (): ColumnInput => ({ sections: [newSection()] });

/* Cabinets --------------------------------------------------------------------------------------- */

/** A new cabinet after `after`, with the outside dimensions of that cabinet, one column and one open section. */
export function addCabinet(d: DesignInput, after: number): { design: DesignInput; index: number } {
  const like = d.cabinets[after] ?? d.cabinets[d.cabinets.length - 1];
  const cabinet: CabinetInput = {
    id: nextCabinetId(d),
    width: like?.width ?? 0,
    height: like?.height ?? 0,
    depth: like?.depth ?? 0,
    columns: [newColumn()],
  };
  const index = Math.min(after + 1, d.cabinets.length);
  return { design: withCabinets(d, insertAt(d.cabinets, index, cabinet)), index };
}

/** A copy of cabinet `ci` right after it, with the next free reference and the given name. */
export function duplicateCabinet(d: DesignInput, ci: number, name?: string): { design: DesignInput; index: number } {
  const source = d.cabinets[ci];
  if (!source) return { design: d, index: ci };
  const copy = patched(clone(source), { id: nextCabinetId(d), name });
  return { design: withCabinets(d, insertAt(d.cabinets, ci + 1, copy)), index: ci + 1 };
}

export function removeCabinet(d: DesignInput, ci: number): DesignInput {
  if (d.cabinets.length <= 1 || !d.cabinets[ci]) return d;
  return withCabinets(d, d.cabinets.filter((_, i) => i !== ci));
}

export function updateCabinet(d: DesignInput, ci: number, patch: Patch<Omit<CabinetInput, "columns">>): DesignInput {
  return mapCabinet(d, ci, (c) => patched(c, patch as Patch<CabinetInput>));
}

/* Columns ---------------------------------------------------------------------------------------- */

/** A new column (automatic width, one open section) right of column `after`. */
export function addColumn(d: DesignInput, ci: number, after: number): { design: DesignInput; index: number } {
  const cab = d.cabinets[ci];
  if (!cab) return { design: d, index: after };
  const index = Math.min(after + 1, cab.columns.length);
  return { design: mapCabinet(d, ci, (c) => ({ ...c, columns: insertAt(c.columns, index, newColumn()) })), index };
}

export function duplicateColumn(d: DesignInput, ci: number, col: number): { design: DesignInput; index: number } {
  const source = d.cabinets[ci]?.columns[col];
  if (!source) return { design: d, index: col };
  return { design: mapCabinet(d, ci, (c) => ({ ...c, columns: insertAt(c.columns, col + 1, clone(source)) })), index: col + 1 };
}

export function removeColumn(d: DesignInput, ci: number, col: number): DesignInput {
  const cab = d.cabinets[ci];
  if (!cab || cab.columns.length <= 1 || !cab.columns[col]) return d;
  return mapCabinet(d, ci, (c) => ({ ...c, columns: c.columns.filter((_, i) => i !== col) }));
}

/** Moves a column one place left (-1) or right (+1). Returns the design unchanged at the edges. */
export function moveColumn(d: DesignInput, ci: number, col: number, by: -1 | 1): DesignInput {
  const columns = d.cabinets[ci] && move(d.cabinets[ci].columns, col, by);
  return columns ? mapCabinet(d, ci, (c) => ({ ...c, columns })) : d;
}

export function updateColumn(d: DesignInput, ci: number, col: number, patch: Patch<Omit<ColumnInput, "sections">>): DesignInput {
  return mapColumn(d, ci, col, (c) => patched(c, patch as Patch<ColumnInput>));
}

/* Sections --------------------------------------------------------------------------------------- */

/** A new open section above section `below` (sections run bottom to top); `below` = -1 adds it at the bottom. */
export function addSection(d: DesignInput, ci: number, col: number, below: number): { design: DesignInput; index: number } {
  const column = d.cabinets[ci]?.columns[col];
  if (!column) return { design: d, index: below };
  const index = Math.min(below + 1, column.sections.length);
  return { design: mapColumn(d, ci, col, (c) => ({ ...c, sections: insertAt(c.sections, index, newSection()) })), index };
}

export function removeSection(d: DesignInput, ci: number, col: number, si: number): DesignInput {
  const column = d.cabinets[ci]?.columns[col];
  if (!column || column.sections.length <= 1 || !column.sections[si]) return d;
  return mapColumn(d, ci, col, (c) => ({ ...c, sections: c.sections.filter((_, i) => i !== si) }));
}

/** Moves a section one place down (-1) or up (+1). Returns the design unchanged at the edges. */
export function moveSection(d: DesignInput, ci: number, col: number, si: number, by: -1 | 1): DesignInput {
  const column = d.cabinets[ci]?.columns[col];
  const sections = column && move(column.sections, si, by);
  return sections ? mapColumn(d, ci, col, (c) => ({ ...c, sections })) : d;
}

export function updateSection(d: DesignInput, ci: number, col: number, si: number, patch: Patch<SectionInput>): DesignInput {
  if (!d.cabinets[ci]?.columns[col]?.sections[si]) return d;
  return mapColumn(d, ci, col, (c) => ({ ...c, sections: c.sections.map((s, i) => (i === si ? patched(s, patch) : s)) }));
}

/**
 * A section of another kind. Shelves stay between open and door; a door gets a door type (left) and drawers a drawer
 * count (2) when they had none; fields that no longer apply are dropped.
 */
export function withKind(s: SectionInput, kind: SectionKind): SectionInput {
  if (s.kind === kind) return s;
  const next: SectionInput = { kind, shelves: kind === "drawers" ? 0 : (s.shelves ?? 0) };
  if (s.height !== undefined) next.height = s.height;
  if (kind === "door") next.door = s.door ?? "left";
  if (kind === "drawers") next.drawers = s.drawers ?? 2;
  return next;
}

export function setSectionKind(d: DesignInput, ci: number, col: number, si: number, kind: SectionKind): DesignInput {
  const s = d.cabinets[ci]?.columns[col]?.sections[si];
  if (!s) return d;
  return mapColumn(d, ci, col, (c) => ({ ...c, sections: c.sections.map((x, i) => (i === si ? withKind(x, kind) : x)) }));
}

/* Paths, issues and numbers ---------------------------------------------------------------------- */

export interface Selection {
  cabinet: number;
  column: number;
  /** Section index (bottom to top), or null when only the column is selected. */
  section: number | null;
}

/**
 * What a design path from the engine names: `c1`, `c1/col2`, `c1/col2/sec0`, or a part source such as
 * `c1/col2/sec0/doorL` or `c1/sideL`. Null when the cabinet is not in the design.
 */
export function selectionOfPath(d: DesignInput, path: string): { cabinet: number; column: number | null; section: number | null } | null {
  const [id, ...rest] = path.split("/");
  const cabinet = d.cabinets.findIndex((c) => c.id === id);
  if (cabinet < 0) return null;
  const col = /^col(\d+)$/.exec(rest[0] ?? "");
  const sec = /^sec(\d+)$/.exec(rest[1] ?? "");
  const column = col ? Number(col[1]) : null;
  return { cabinet, column, section: column !== null && sec ? Number(sec[1]) : null };
}

/** Schema path of a field, as `InputIssue.path` writes it. */
export const fieldPath = (ci: number, col?: number, si?: number) =>
  ["cabinets", ci, ...(col === undefined ? [] : ["columns", col]), ...(si === undefined ? [] : ["sections", si])].join(".");

/** The first issue at exactly this path. */
export function issueAt(issues: readonly InputIssue[], path: string): InputIssue | undefined {
  return issues.find((i) => i.path === path);
}

/** Paths of every field the editor shows, to list the issues no field shows. */
export function editorPaths(d: DesignInput): Set<string> {
  const paths = new Set<string>();
  d.cabinets.forEach((c, ci) => {
    for (const k of ["id", "name", "width", "height", "depth", "carcassBoardId", "frontBoardId"]) paths.add(`${fieldPath(ci)}.${k}`);
    c.columns.forEach((col, coi) => {
      paths.add(`${fieldPath(ci, coi)}.width`);
      col.sections.forEach((_, si) => {
        for (const k of ["kind", "height", "shelves", "door", "drawers"]) paths.add(`${fieldPath(ci, coi, si)}.${k}`);
      });
    });
  });
  return paths;
}

/**
 * A number typed by the user: dot or comma as decimal mark, spaces and apostrophes ignored.
 * Empty text gives undefined (automatic or missing); text that is not a number gives NaN, which the schema rejects.
 */
export function parseNumber(text: string): number | undefined {
  const s = text.replace(/[\s'’]/g, "").replace(",", ".");
  if (s === "") return undefined;
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : Number.NaN;
}
