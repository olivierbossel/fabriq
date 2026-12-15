import {
  addCabinetFromTemplate, freshId, trimsWithout, isLeaf, nextCabinetId, nodeIds, setMaterial, updateCabinet as engineUpdateCabinet, updateColumn as engineUpdateColumn,
  type Cabinet, type Column, type Compartment, type Design, type DesignInput, type Element, type FrontKind, type InputIssue, type TemplateId, type TemplateOptions,
} from "@timbr/engine";

/**
 * Edits of a design (version 2) as the design editor makes them, on top of the engine's pure edit operations. Every
 * function returns a new design and never changes its input, so the undo history can keep previous designs as they are.
 *
 * The form edits a column as a list of rows, bottom to top: the compartments of its root split along the height, or
 * the root itself when it is not split. A row has a kind (open, door, drawers), a clear height, adjustable shelves, a
 * front kind and a drawer count. Anything else inside a row (nested splits, other elements) is kept as it is; the
 * drawing shows it. Edits that would leave a cabinet, column or row list empty return the design unchanged.
 */

export type CabinetInput = Cabinet;
export type ColumnInput = Column;
export type RowKind = "open" | "door" | "drawers";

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

export { nextCabinetId };

/* Rows ------------------------------------------------------------------------------------------- */

/** The rows of a column, bottom to top. */
export function rowsOf(col: ColumnInput): Compartment[] {
  const r = col.root;
  return r.split?.along === "height" && !r.front ? r.split.children : [r];
}

/** Whether the column is stored as a height split (rows are its children) rather than a single compartment. */
const isSplit = (col: ColumnInput) => col.root.split?.along === "height" && !col.root.front;

/** A column with these rows: one row is the root, more are the children of a height split. */
function withRows(col: ColumnInput, rows: Compartment[]): ColumnInput {
  if (rows.length === 1) return { ...col, root: rows[0]! };
  if (isSplit(col)) return { ...col, root: { ...col.root, split: { ...col.root.split!, children: rows } } };
  const used = new Set(rows.map((r) => r.id));
  return { ...col, root: { id: freshId(used, "root"), split: { along: "height", children: rows } } };
}

/** The kind a row shows in the form. */
export function rowKind(n: Compartment): RowKind {
  if (n.front) return "door";
  if (n.elements?.some((e) => e.type === "drawers")) return "drawers";
  return "open";
}

/** Adjustable shelves (no fixed height, full depth, not glass) a row counts. */
const isPlainShelf = (e: Element) => e.type === "shelf" && e.at === undefined && (e.mount ?? "adjustable") === "adjustable" && !e.depth && !e.glass && !e.material;
export const rowShelves = (n: Compartment): number => (n.elements ?? []).filter(isPlainShelf).length;
export const rowDrawers = (n: Compartment) => (n.elements ?? []).find((e): e is Extract<Element, { type: "drawers" }> => e.type === "drawers");

/** Whether a row holds more than the form shows (nested compartments, other elements, a front other than a door). */
export function rowHasMore(n: Compartment): boolean {
  if (n.split) return true;
  return (n.elements ?? []).some((e) => !isPlainShelf(e) && e.type !== "drawers");
}

export const newRow = (id: string): Compartment => ({ id });
export const newColumn = (id: string): ColumnInput => ({ id, root: newRow("sec0") });

function updateRowNode(d: DesignInput, ci: number, col: number, k: number, f: (n: Compartment) => Compartment): DesignInput {
  const column = d.cabinets[ci]?.columns[col];
  if (!column || !rowsOf(column)[k]) return d;
  return mapColumn(d, ci, col, (c) => withRows(c, rowsOf(c).map((r, i) => (i === k ? f(r) : r))));
}

/** A row with `n` adjustable shelves: the others elements stay; extra shelves are removed from the top. */
function withShelfCount(n: Compartment, count: number): Compartment {
  const elements = [...(n.elements ?? [])];
  let have = elements.filter(isPlainShelf).length;
  while (have > count) {
    const last = elements.map((e, i) => (isPlainShelf(e) ? i : -1)).filter((i) => i >= 0).pop()!;
    elements.splice(last, 1);
    have--;
  }
  const used = new Set(elements.map((e) => e.id));
  for (; have < count; have++) {
    const id = freshId(used, "shelf");
    used.add(id);
    elements.push({ id, type: "shelf" });
  }
  return patched(n, { elements: elements.length ? elements : undefined });
}

/**
 * A row of another kind. Shelves stay between open and door; a door gets a front (hinged left) and drawers a drawers
 * element (2) when they had none; what no longer applies is dropped.
 */
export function withKind(n: Compartment, kind: RowKind): Compartment {
  if (rowKind(n) === kind) return n;
  const drawers = rowDrawers(n);
  const others = (n.elements ?? []).filter((e) => e.type !== "drawers");
  if (kind === "drawers") {
    const kept = others.filter((e) => e.type !== "shelf" && e.type !== "pullout_shelf" && e.type !== "rail");
    return patched(n, { front: undefined, elements: [...kept, drawers ?? { id: freshId(new Set(kept.map((e) => e.id)), "drawers"), type: "drawers", count: 2 }] });
  }
  const base = patched(n, { elements: others.length ? others : undefined });
  return kind === "door" ? { ...base, front: { kind: "hinged_left" } } : patched(base, { front: undefined });
}

export function setRowKind(d: DesignInput, ci: number, col: number, k: number, kind: RowKind): DesignInput {
  return updateRowNode(d, ci, col, k, (n) => withKind(n, kind));
}

export interface RowPatch {
  height?: number | undefined;
  shelves?: number | undefined;
  front?: FrontKind | undefined;
  drawers?: number | undefined;
}

/** Changes the fields the form shows. `height` undefined: shared; `shelves`: the number of adjustable shelves. */
export function updateRow(d: DesignInput, ci: number, col: number, k: number, patch: RowPatch): DesignInput {
  return updateRowNode(d, ci, col, k, (n) => {
    let out = n;
    if ("height" in patch) out = patched(out, { size: patch.height });
    if ("shelves" in patch) out = withShelfCount(out, Number.isInteger(patch.shelves) && patch.shelves! > 0 ? patch.shelves! : 0);
    if ("front" in patch && patch.front) out = { ...out, front: { ...out.front, kind: patch.front } };
    if ("drawers" in patch) {
      out = patched(out, { elements: (out.elements ?? []).map((e) => (e.type === "drawers" ? patched(e, { count: patch.drawers }) : e)) });
    }
    return out;
  });
}

/** A new open row above row `below` (rows run bottom to top); `below` = -1 adds it at the bottom. */
export function addRow(d: DesignInput, ci: number, col: number, below: number): { design: DesignInput; index: number } {
  const column = d.cabinets[ci]?.columns[col];
  if (!column) return { design: d, index: below };
  const rows = rowsOf(column);
  const index = Math.min(below + 1, rows.length);
  const id = freshId(nodeIds(column), "sec");
  return { design: mapColumn(d, ci, col, (c) => withRows(c, insertAt(rowsOf(c), index, newRow(id)))), index };
}

export function removeRow(d: DesignInput, ci: number, col: number, k: number): DesignInput {
  const column = d.cabinets[ci]?.columns[col];
  if (!column || rowsOf(column).length <= 1 || !rowsOf(column)[k]) return d;
  return mapColumn(d, ci, col, (c) => withRows(c, rowsOf(c).filter((_, i) => i !== k)));
}

/** Moves a row one place down (-1) or up (+1). Returns the design unchanged at the edges. */
export function moveRow(d: DesignInput, ci: number, col: number, k: number, by: -1 | 1): DesignInput {
  const column = d.cabinets[ci]?.columns[col];
  const rows = column && move(rowsOf(column), k, by);
  return rows ? mapColumn(d, ci, col, (c) => withRows(c, rows)) : d;
}

/* Cabinets --------------------------------------------------------------------------------------- */

/**
 * A new cabinet from a template after `after`; a free-form one takes the outside size of the cabinet it follows.
 * `options.glass: false` (no glass board in the profile) builds glass shelves and doors from boards.
 */
export function addCabinet(d: DesignInput, after: number, template: TemplateId = "free_form", options: TemplateOptions = {}): { design: DesignInput; index: number } {
  const like = d.cabinets[after] ?? d.cabinets[d.cabinets.length - 1];
  const r = addCabinetFromTemplate(d, template, like?.id, undefined, options);
  const index = r.design.cabinets.findIndex((c) => c.id === r.ref!.cabinetId);
  const design = template === "free_form" && like
    ? engineUpdateCabinet(r.design, r.ref!.cabinetId, { width: like.width, height: like.height, depth: like.depth })
    : r.design;
  return { design, index };
}

/** A copy of cabinet `ci` right after it, with the next free reference and the given name. */
export function duplicateCabinet(d: DesignInput, ci: number, name?: string): { design: DesignInput; index: number } {
  const source = d.cabinets[ci];
  if (!source) return { design: d, index: ci };
  const copy = patched(clone(source), { id: nextCabinetId(d), name, placement: undefined });
  return { design: withCabinets(d, insertAt(d.cabinets, ci + 1, copy)), index: ci + 1 };
}

export function removeCabinet(d: DesignInput, ci: number): DesignInput {
  if (d.cabinets.length <= 1 || !d.cabinets[ci]) return d;
  const next = withCabinets(d, d.cabinets.filter((_, i) => i !== ci));
  // Its fillers go with it; a fascia over it ends on its neighbour.
  const trims = trimsWithout(d as Design, d.cabinets[ci]!.id);
  if (trims === undefined) return next;
  const { trims: _, ...rest } = next;
  return trims.length ? { ...rest, trims } : rest;
}

export function updateCabinet(d: DesignInput, ci: number, patch: Patch<Omit<CabinetInput, "columns">>): DesignInput {
  const cab = d.cabinets[ci];
  if (!cab) return d;
  // The id is the key the engine finds the cabinet by: change it here.
  if ("id" in patch) return mapCabinet(d, ci, (c) => patched(c, patch as Patch<CabinetInput>));
  return engineUpdateCabinet(d, cab.id, patch);
}

/** The cabinet's own carcass or front board (`undefined`: the design's or workshop's). */
export function setCabinetBoard(d: DesignInput, ci: number, slot: "carcass" | "front", boardId: string | undefined): DesignInput {
  const cab = d.cabinets[ci];
  if (!cab) return d;
  const current = cab.materials?.[slot];
  return setMaterial(d, { cabinetId: cab.id }, boardId === undefined ? undefined : { ...current, boardId }, "element", slot);
}

/* Columns ---------------------------------------------------------------------------------------- */

const freshColumnId = (cab: CabinetInput) => freshId(new Set(cab.columns.map((c) => c.id)), "col");

/** A new column (automatic width, one open row) right of column `after`. */
export function addColumn(d: DesignInput, ci: number, after: number): { design: DesignInput; index: number } {
  const cab = d.cabinets[ci];
  if (!cab) return { design: d, index: after };
  const index = Math.min(after + 1, cab.columns.length);
  return { design: mapCabinet(d, ci, (c) => ({ ...c, columns: insertAt(c.columns, index, newColumn(freshColumnId(c))) })), index };
}

export function duplicateColumn(d: DesignInput, ci: number, col: number): { design: DesignInput; index: number } {
  const cab = d.cabinets[ci];
  const source = cab?.columns[col];
  if (!cab || !source) return { design: d, index: col };
  const copy = { ...clone(source), id: freshColumnId(cab) };
  return { design: mapCabinet(d, ci, (c) => ({ ...c, columns: insertAt(c.columns, col + 1, copy) })), index: col + 1 };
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

export function updateColumn(d: DesignInput, ci: number, col: number, patch: Patch<Omit<ColumnInput, "root" | "id">>): DesignInput {
  const cab = d.cabinets[ci];
  const column = cab?.columns[col];
  if (!cab || !column) return d;
  return engineUpdateColumn(d, { cabinetId: cab.id, columnId: column.id }, patch);
}

/* Paths, issues and numbers ---------------------------------------------------------------------- */

export interface Selection {
  cabinet: number;
  column: number;
  /** Row index (bottom to top), or null when only the column is selected. */
  section: number | null;
}

/**
 * What a design path from the engine names: `c1`, `c1/col2`, `c1/col2/sec0`, a compartment inside a row, or a part
 * source such as `c1/col2/sec0/doorL` or `c1/sideL`. Rows are found by the compartment ids. Null when the cabinet is not
 * in the design.
 */
export function selectionOfPath(d: DesignInput, path: string): { cabinet: number; column: number | null; section: number | null } | null {
  const [id, colId, nodeId] = path.split("/");
  const cabinet = d.cabinets.findIndex((c) => c.id === id);
  if (cabinet < 0) return null;
  const column = d.cabinets[cabinet]!.columns.findIndex((c) => c.id === colId);
  if (column < 0) return { cabinet, column: null, section: null };
  if (nodeId === undefined) return { cabinet, column, section: null };
  const col = d.cabinets[cabinet]!.columns[column]!;
  const rows = rowsOf(col);
  const contains = (n: Compartment): boolean => n.id === nodeId || (n.split?.children.some(contains) ?? false);
  const k = rows.findIndex(contains);
  return { cabinet, column, section: k >= 0 ? k : null };
}

/** Schema path of a cabinet, column or row, as `InputIssue.path` writes it. */
export function fieldPath(ci: number, col?: number, k?: number, d?: DesignInput): string {
  const head = ["cabinets", ci, ...(col === undefined ? [] : ["columns", col])].join(".");
  if (col === undefined || k === undefined) return head;
  const column = d?.cabinets[ci]?.columns[col];
  return column && isSplit(column) ? `${head}.root.split.children.${k}` : `${head}.root`;
}

/** Schema paths of the fields of row `k` (the same as drawing intake marks as guessed). */
export function rowFieldPaths(d: DesignInput, ci: number, col: number, k: number) {
  const path = fieldPath(ci, col, k, d);
  const n = d.cabinets[ci]?.columns[col] && rowsOf(d.cabinets[ci]!.columns[col]!)[k];
  const di = (n?.elements ?? []).findIndex((e) => e.type === "drawers");
  return {
    path,
    height: `${path}.size`,
    door: `${path}.front.kind`,
    shelves: `${path}.elements`,
    drawers: `${path}.elements.${Math.max(0, di)}.count`,
  };
}

/** The first issue at exactly this path. */
export function issueAt(issues: readonly InputIssue[], path: string): InputIssue | undefined {
  return issues.find((i) => i.path === path);
}

/** Paths of every field the editor shows, to list the issues no field shows. */
export function editorPaths(d: DesignInput): Set<string> {
  const paths = new Set<string>();
  d.cabinets.forEach((c, ci) => {
    for (const k of ["id", "name", "width", "height", "depth", "materials.carcass.boardId", "materials.front.boardId"]) paths.add(`${fieldPath(ci)}.${k}`);
    c.columns.forEach((col, coi) => {
      paths.add(`${fieldPath(ci, coi)}.width`);
      rowsOf(col).forEach((_, k) => {
        const f = rowFieldPaths(d, ci, coi, k);
        for (const p of [f.height, f.door, f.shelves, f.drawers]) paths.add(p);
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

export { isLeaf };

/**
 * The schema path of an element named by ids (a cabinet, a column, a compartment anywhere in its tree, an element of
 * it): the notation of input issues and of drawing intake's guesses. Null when it is not in the design.
 */
export function schemaPathOf(d: DesignInput, ref: { cabinetId: string; columnId?: string | undefined; nodeId?: string | undefined; elementId?: string | undefined }): string | null {
  const ci = d.cabinets.findIndex((c) => c.id === ref.cabinetId);
  if (ci < 0) return null;
  const head = `cabinets.${ci}`;
  if (!ref.columnId) return head;
  const cols = d.cabinets[ci]!.columns;
  const cj = cols.findIndex((c) => c.id === ref.columnId);
  if (cj < 0) return null;
  const colPath = `${head}.columns.${cj}`;
  if (!ref.nodeId) return colPath;
  const find = (n: Compartment, path: string): { n: Compartment; path: string } | null => {
    if (n.id === ref.nodeId) return { n, path };
    for (const [k, c] of (n.split?.children ?? []).entries()) {
      const hit = find(c, `${path}.split.children.${k}`);
      if (hit) return hit;
    }
    return null;
  };
  const hit = find(cols[cj]!.root, `${colPath}.root`);
  if (!hit) return null;
  if (!ref.elementId) return hit.path;
  const ei = (hit.n.elements ?? []).findIndex((e) => e.id === ref.elementId);
  return ei < 0 ? null : `${hit.path}.elements.${ei}`;
}
