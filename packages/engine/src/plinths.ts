import { resolvedY } from "./depth-position.ts";
import type { BaseSpec, Cabinet, Design } from "./design.ts";
import type { ResolvedCabinet } from "./normalize.ts";
import { pieceKey } from "./pieces.ts";
import { frontEdges, plinthId, type TrimRun } from "./trims.ts";
import { round1 } from "./units.ts";

/**
 * The plinth front boards, edited like the other pieces of the unit. They have no entry in `Design.trims`: whether a
 * cabinet stands on a plinth, and how high, is the cabinet's (or the workshop's) base. The boards follow from it, and
 * the cabinets' `base` says only where they differ from one board under the whole row: no board (`front: false`) or a
 * new one starting (`split`).
 *
 * Every function takes the cabinets of the design's own build, and gives the board's new id with the design: a board is
 * named after its first cabinet.
 */
export interface PlinthEdit { design: Design; id: string | null }
type Built = readonly ResolvedCabinet[];

/** A cabinet on a plinth: a front board stands under it, or can. */
export const onPlinth = (c: ResolvedCabinet): boolean => c.base.kind === "plinth" && c.baseHeight > 0;

/** The floor cabinets side by side on the same plinth (height, setback, front line), left to right, with a front board or not. */
export function plinthRows(design: Pick<Design, "cabinets" | "trims">, cabinets: Built): string[][] {
  const edges = frontEdges(design);
  const floor = cabinets.map((c, k) => ({ c, e: edges[k]! })).filter(({ c }) => onPlinth(c) && !(c.placement?.z ?? 0) && !c.placement?.rotation).sort((a, b) => a.e.left - b.e.left);
  const aligned = (id: string) => design.cabinets.find((c) => c.id === id)?.base?.align;
  const rows: (typeof floor)[] = [];
  for (const x of floor) {
    const row = rows[rows.length - 1];
    const last = row?.[row.length - 1];
    if (last && Math.abs(x.e.left - last.e.right) < 1 && x.c.baseHeight === last.c.baseHeight && x.c.base.setback === last.c.base.setback && aligned(x.c.id) === aligned(last.c.id)
      && resolvedY(x.c) === resolvedY(last.c)) row.push(x);
    else rows.push([x]);
  }
  return rows.map((r) => r.map((x) => x.c.id));
}

/** The row a cabinet stands in (alone when it is turned or raised), and the board each of its cabinets has in front (null: none). */
function rowOf(design: Design, cabinets: Built, cabinetId: string | undefined): { row: string[]; boards: (string | null)[] } | null {
  const c = cabinets.find((x) => x.id === cabinetId);
  if (!c || !onPlinth(c)) return null;
  const row = plinthRows(design, cabinets).find((r) => r.includes(c.id)) ?? [c.id];
  return { row, boards: row.map((id) => cabinets.find((x) => x.id === id)?.plinthId ?? null) };
}
const rowOfBoard = (design: Design, cabinets: Built, id: string) => rowOf(design, cabinets, cabinets.find((c) => c.plinthId === id)?.id);

/** The cabinets a plinth board can run under, and the first and last it does. Null when there is no such board. */
export function plinthRun(design: Design, cabinets: Built, id: string): TrimRun | null {
  const r = rowOfBoard(design, cabinets, id);
  return r && { options: r.row, from: r.row[r.boards.indexOf(id)]!, to: r.row[r.boards.lastIndexOf(id)]! };
}

/** The board starting where `id` ends, which it can be joined with. */
export function plinthBeside(design: Design, cabinets: Built, id: string): string | null {
  const r = rowOfBoard(design, cabinets, id);
  return r ? r.boards[r.boards.lastIndexOf(id) + 1] ?? null : null;
}

/** A cabinet's `turned`, `finishes` and `edges` for its plinth board, and the board's own board. */
function boardEntries(c: Cabinet | undefined) {
  const own = (e: { source: string }) => e.source === "plinthFront";
  return { turned: c?.turned?.filter(own) ?? [], finishes: c?.finishes?.filter(own) ?? [], edges: c?.edges?.filter(own) ?? [], material: c?.base?.material };
}

/** The design with `boards` in front of the cabinets of `row`; each board keeps its grain and finish under a new name. */
function withBoards(design: Design, { row, boards: before }: { row: string[]; boards: (string | null)[] }, boards: (string | null)[]): Design {
  const entries = new Map<string, ReturnType<typeof boardEntries>>();
  boards.forEach((b, i) => {
    if (b === null || boards.indexOf(b) !== i) return;
    // A board that is new takes nothing over.
    const from = before.indexOf(b);
    if (from >= 0) entries.set(row[i]!, boardEntries(design.cabinets.find((c) => c.id === row[from])));
  });
  let changed = false;
  const cabinets = design.cabinets.map((c): Cabinet => {
    const i = row.indexOf(c.id);
    if (i < 0) return c;
    const { front: _, split: __, material: ___, ...own }: BaseSpec = c.base ?? { kind: "plinth" };
    const board = boards[i]!;
    const split = i > 0 && board !== null && boards[i - 1] !== null && boards[i - 1] !== board;
    const material = entries.get(c.id)?.material;
    const base: BaseSpec = { ...own, kind: "plinth", ...(board === null ? { front: false as const } : {}), ...(split ? { split: true as const } : {}), ...(material ? { material } : {}) };
    const next: Cabinet = { ...c };
    if (c.base || board === null || split || material) next.base = base;
    for (const key of ["turned", "finishes", "edges"] as const) {
      const list = [...(c[key] ?? []).filter((e) => e.source !== "plinthFront"), ...(entries.get(c.id)?.[key] ?? [])]
        .sort((a, b) => (pieceKey(a) < pieceKey(b) ? -1 : 1));
      if (list.length) (next as Record<string, unknown>)[key] = list;
      else delete next[key];
    }
    if (JSON.stringify(next) === JSON.stringify(c)) return c;
    changed = true;
    return next;
  });
  return changed ? { ...design, cabinets } : design;
}

/** The plinth board `id` from cabinet `from` to cabinet `to` of its row; what it leaves has none, what it takes over gets shorter. */
export function setPlinthRun(design: Design, cabinets: Built, id: string, from: string, to: string): PlinthEdit {
  const r = rowOfBoard(design, cabinets, id);
  const a = r ? r.row.indexOf(from) : -1;
  const b = r ? r.row.indexOf(to) : -1;
  if (!r || a < 0 || b < a) return { design, id };
  const next = withBoards(design, r, r.boards.map((x, i) => (i >= a && i <= b ? id : x === id ? null : x)));
  return { design: next, id: next === design ? id : plinthId(from) };
}

/** The plinth board `id` cut in two after cabinet `after`; the left board stays selected. */
export function splitPlinth(design: Design, cabinets: Built, id: string, after: string): PlinthEdit {
  const r = rowOfBoard(design, cabinets, id);
  const k = r ? r.row.indexOf(after) : -1;
  if (!r || r.boards[k] !== id || r.boards[k + 1] !== id) return { design, id };
  return { design: withBoards(design, r, r.boards.map((x, i) => (x === id && i > k ? plinthId(r.row[k + 1]!) : x))), id };
}

/** The plinth board `id` and the one starting where it ends made one. */
export function joinPlinth(design: Design, cabinets: Built, id: string): PlinthEdit {
  const r = rowOfBoard(design, cabinets, id);
  const next = plinthBeside(design, cabinets, id);
  return r && next ? { design: withBoards(design, r, r.boards.map((x) => (x === next ? id : x))), id } : { design, id };
}

/** A front board under a cabinet on a plinth without one, and under the cabinets beside it that have none either. */
export function addPlinth(design: Design, cabinets: Built, cabinetId: string): PlinthEdit {
  const r = rowOf(design, cabinets, cabinetId);
  const at = r ? r.row.indexOf(cabinetId) : -1;
  if (!r) return { design, id: null };
  if (r.boards[at] !== null) return { design, id: r.boards[at]! };
  let a = at;
  let b = at;
  while (a > 0 && r.boards[a - 1] === null) a--;
  while (b < r.row.length - 1 && r.boards[b + 1] === null) b++;
  const id = plinthId(r.row[a]!);
  return { design: withBoards(design, r, r.boards.map((x, i) => (i >= a && i <= b ? id : x))), id };
}

/**
 * The plinth board `id` gone. `keep`: the cabinets stay at their height, open underneath. `floor`: they stand on the
 * floor, lower by the plinth's height, their openings as they were; a unit standing on them comes down with them.
 */
export function removePlinth(design: Design, cabinets: Built, id: string, how: "keep" | "floor"): Design {
  const r = rowOfBoard(design, cabinets, id);
  if (!r) return design;
  const under = new Map(cabinets.filter((c) => c.plinthId === id).map((c) => [c.id, c.baseHeight]));
  const open = withBoards(design, r, r.boards.map((x) => (x === id ? null : x)));
  if (how === "keep") return open;
  // What stands on a lowered cabinet, or on its worktop, follows; a wall unit stays where it hangs.
  const edges = frontEdges(design);
  const drop = new Map(under);
  const order = design.cabinets.map((c, k) => ({ c, e: edges[k]!, z: c.placement?.z ?? 0 })).sort((x, y) => x.z - y.z);
  for (const top of order) {
    if (!top.z || drop.has(top.c.id)) continue;
    const below = order.find((o) => drop.has(o.c.id) && Math.min(o.e.right, top.e.right) - Math.max(o.e.left, top.e.left) > 1
      && [0, cabinets.find((x) => x.id === o.c.id)?.worktopOver?.thickness ?? 0].some((w) => Math.abs(o.e.top + w - top.z) < 1));
    if (below) drop.set(top.c.id, drop.get(below.c.id)!);
  }
  return {
    ...open,
    cabinets: open.cabinets.map((c): Cabinet => {
      const by = drop.get(c.id);
      if (by === undefined) return c;
      if (!under.has(c.id)) return { ...c, placement: { ...c.placement!, z: round1(c.placement!.z! - by) } };
      const { front: _, split: __, height: ___, setback: ____, align: _____, ...base } = c.base!;
      const lower = (h: number) => round1(h - by);
      return {
        ...c, height: lower(c.height), base: { ...base, kind: "none" },
        ...(c.top?.slope ? { top: { ...c.top, slope: { ...c.top.slope, height: lower(c.top.slope.height) } } } : {}),
        columns: c.columns.map((col) => (col.height === undefined ? col : { ...col, height: lower(col.height) })),
      };
    }),
  };
}
