import { materialsOf } from "./textures.ts";
import type { PartLine } from "./parts.ts";
import type { CompanyProfile, CuttingPriority, MaxRecuts } from "./profile.ts";

/**
 * Sheet optimisation (nesting) for a panel saw: the pieces of each board are placed on its sheets with guillotine cuts
 * (every cut runs from edge to edge of the piece being cut), the saw kerf between pieces, the sheet trim on every edge,
 * and no rotation for pieces that follow a grain. Pure and deterministic: the same input gives the same layout, so a
 * stored quote can be reproduced.
 *
 * Coordinates are millimetres on the sheet: x along the sheet length (the grain direction of the board), y along the
 * sheet width, origin at a corner of the raw sheet (the trim is inside the sheet: pieces start at x = y = trim).
 */

/** Identifies the algorithm and its settings: stored with every result, part of the input key. */
export const NESTING_ALGORITHM = "timbr-guillotine/2";

export interface NestingPart {
  /** Part line id (P01...). */
  id: string;
  /** Along the part's grain when it has one. */
  length: number;
  width: number;
  quantity: number;
  /** False when the part must keep its length along the sheet length (grain). */
  rotatable: boolean;
}

export interface NestingBoardInput {
  boardId: string;
  /** The texture of these sheets, when it is not the board's own. */
  decor?: string;
  sheetLength: number;
  sheetWidth: number;
  /** Lost on every sheet edge before cutting. */
  trim: number;
  parts: NestingPart[];
}

/** Everything the layout depends on, and nothing else: its hash is the result's key. */
export interface NestingInput {
  /** Saw blade width removed by every cut. */
  kerf: number;
  /** An offcut is kept as reusable stock when its long side is at least this... */
  minOffcutLength: number;
  /** ...and its short side at least this. */
  minOffcutWidth: number;
  /**
   * How many times a strip may be turned and cut again after the crosscuts (0: strips, then crosscuts, and nothing
   * more); null: no limit.
   */
  maxRecuts: number | null;
  /** What decides between plans with the fewest sheets: the largest offcut, or the simplest sawing. */
  priority: CuttingPriority;
  boards: NestingBoardInput[];
}

/** One piece on a sheet. `length` is its extent along x, `width` along y. */
export interface Placement {
  partId: string;
  /** 1...quantity: which piece of the line. */
  copy: number;
  x: number;
  y: number;
  length: number;
  width: number;
  /** The part's length runs along y (across the sheet). */
  rotated: boolean;
}

export interface SheetRect {
  x: number;
  y: number;
  length: number;
  width: number;
}

/** A saw cut, in cutting order: the kerf is [pos, pos + kerf) across the piece being cut. */
export interface Cut {
  /** "x": a cut at constant x (across the sheet width); "y": at constant y (along the sheet length). */
  axis: "x" | "y";
  /** Where the kerf starts. */
  pos: number;
  /** Extent of the cut along the other axis. */
  from: number;
  to: number;
  /** 1: cuts through the whole sheet, 2: through a strip cut at stage 1, ... */
  stage: number;
}

export interface NestedSheet {
  placements: Placement[];
  cuts: Cut[];
  /** Leftover pieces large enough to keep as stock. */
  offcuts: SheetRect[];
  /** Area of the pieces, m². */
  partArea: number;
  /** Area of the reusable offcuts, m². */
  offcutArea: number;
  /** Part area ÷ sheet area. */
  usage: number;
  /** Cutting stages the layout needs. */
  stages: number;
}

export interface BoardNesting {
  boardId: string;
  /** As in the input: each decor of a board has its own sheets. */
  decor?: string;
  sheetLength: number;
  sheetWidth: number;
  trim: number;
  sheets: NestedSheet[];
  /** Pieces that fit no sheet (larger than the usable area in every allowed orientation). */
  unplaced: Array<{ partId: string; copy: number }>;
  /** Totals over the sheets, m². */
  partArea: number;
  offcutArea: number;
  /** Fewest sheets the part area alone needs: ⌈part area ÷ usable sheet area⌉. */
  lowerBound: number;
  /** Saw cuts over all sheets. */
  cuts: number;
  /** The most recuts a sheet needs. */
  recuts: number;
  /** Sheets the same pieces need without a recut limit: fewer than `sheets` when the limit costs some. */
  sheetsWithoutLimit: number;
}

export interface NestingResult {
  algorithm: string;
  /** Hash of the algorithm and the input: a result is only used for the input it was computed from. */
  key: string;
  kerf: number;
  minOffcutLength: number;
  minOffcutWidth: number;
  maxRecuts: number | null;
  priority: CuttingPriority;
  boards: BoardNesting[];
}

/** Supplies the nesting of an input, or null while it is not computed yet (the app computes it off the main thread). */
export type NestingResolver = (input: NestingInput, key: string) => NestingResult | null;

/* Input ------------------------------------------------------------------------------------------ */

/** The kerf of the profile's first panel saw that states one; 0 without one. */
export function profileKerf(profile: Pick<CompanyProfile, "machines">): number {
  return profile.machines.find((m) => m.kind === "panel_saw" && m.kerf !== undefined)?.kerf ?? 0;
}

/** How the sheets are cut: a project's own choices, each one absent when it follows the workshop's. */
export interface CuttingChoice {
  maxRecuts?: MaxRecuts | undefined;
  priority?: CuttingPriority | undefined;
}

/** The recut limit of a workshop that states none. */
export const DEFAULT_MAX_RECUTS = 1;

/** The workshop's cutting settings, on the saw whose kerf is used (the first panel saw when none states a kerf). */
export function profileCutting(profile: Pick<CompanyProfile, "machines">): Required<{ maxRecuts: MaxRecuts; priority: CuttingPriority }> {
  const saws = profile.machines.filter((m) => m.kind === "panel_saw");
  const saw = saws.find((m) => m.kerf !== undefined) ?? saws[0];
  return { maxRecuts: saw?.maxRecuts ?? DEFAULT_MAX_RECUTS, priority: saw?.cutPriority ?? "waste" };
}

/** Recuts of a sheet with that many cutting stages: the turns after the strips and their crosscuts. */
export const recutsOf = (stages: number) => Math.max(0, stages - 2);

/**
 * The nesting input of a parts list: per board and decor in profile order, its valid parts in parts-list order. Parts on
 * a board with a grain, or with a grain of their own, keep their length along the sheet length. `cutting`: the choices of
 * the project, over the workshop's.
 */
/** Pieces not cut from sheets: a solid block is cut from a bar, a bent shell pressed or bought. */
export const NOT_NESTED: ReadonlySet<PartLine["role"]> = new Set(["corner_block", "bent_corner"]);

export function nestingInput(parts: readonly PartLine[], profile: Pick<CompanyProfile, "machines" | "boards" | "nesting">, cutting?: CuttingChoice): NestingInput {
  const boards: NestingBoardInput[] = [];
  // Solid corner blocks and bent shells are not cut from sheets (corners.ts).
  const sheet = parts.filter((p) => p.length > 0 && p.width > 0 && p.quantity > 0 && !NOT_NESTED.has(p.role));
  for (const { board: b, decor, parts: used } of materialsOf(sheet, profile.boards)) {
    boards.push({
      boardId: b.id, ...(decor ? { decor } : {}), sheetLength: b.sheetLength, sheetWidth: b.sheetWidth, trim: b.sheetTrim,
      parts: used.map((p) => ({ id: p.id, length: p.length, width: p.width, quantity: p.quantity, rotatable: !b.grain && p.grain !== "length" })),
    });
  }
  const workshop = profileCutting(profile);
  const maxRecuts = cutting?.maxRecuts ?? workshop.maxRecuts;
  return {
    kerf: profileKerf(profile), minOffcutLength: profile.nesting.minOffcutLength, minOffcutWidth: profile.nesting.minOffcutWidth,
    maxRecuts: maxRecuts === "unlimited" ? null : maxRecuts, priority: cutting?.priority ?? workshop.priority, boards,
  };
}

/** cyrb53: a fast 53-bit string hash; enough to tell inputs apart, not a security measure. */
function hash53(s: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}

/** Stable key of an input: the algorithm and the input's fields in a fixed order. */
export function nestingKey(input: NestingInput): string {
  const canonical = JSON.stringify([
    NESTING_ALGORITHM, input.kerf, input.minOffcutLength, input.minOffcutWidth, input.maxRecuts, input.priority,
    input.boards.map((b) => [b.boardId, b.sheetLength, b.sheetWidth, b.trim, b.parts.map((p) => [p.id, p.length, p.width, p.quantity, p.rotatable]), ...(b.decor ? [b.decor] : [])]),
  ]);
  return hash53(canonical);
}

/* Packing ---------------------------------------------------------------------------------------- */

/** Work in tenths of a millimetre: integers, no floating-point drift. */
const SCALE = 10;
const toInt = (mm: number) => Math.round(mm * SCALE);
const toMm = (v: number) => v / SCALE;

interface Item {
  /** Position in the canonical order (parts-list order, then copy): the final tie-break everywhere. */
  idx: number;
  partId: string;
  copy: number;
  /** Size with the part's length along x. */
  l: number;
  w: number;
  rot: boolean;
  area: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  /** With a recut limit: the cutting stage that cuts this rectangle next, and the direction of its cuts. */
  stage?: number;
  axis?: "x" | "y";
}

interface Placed {
  item: Item;
  x: number;
  y: number;
  /** Extents along x and y. */
  w: number;
  h: number;
  rotated: boolean;
}

type Order = (a: Item, b: Item) => number;
type Fit = (r: Rect, w: number, h: number) => [number, number];
/** True: cut along x at y + h across the whole free rectangle (the leftover above spans its full length). */
type Split = (r: Rect, w: number, h: number) => boolean;

const tie = (a: Item, b: Item) => a.idx - b.idx;
const ORDERS: Order[] = [
  (a, b) => b.area - a.area || tie(a, b),
  (a, b) => Math.max(b.l, b.w) - Math.max(a.l, a.w) || b.area - a.area || tie(a, b),
  (a, b) => Math.min(b.l, b.w) - Math.min(a.l, a.w) || b.area - a.area || tie(a, b),
  (a, b) => b.l + b.w - (a.l + a.w) || tie(a, b),
  (a, b) => b.l - a.l || b.w - a.w || tie(a, b),
  (a, b) => b.w - a.w || b.l - a.l || tie(a, b),
];

const FITS: Fit[] = [
  // Best area fit.
  (r, w, h) => [r.w * r.h - w * h, Math.min(r.w - w, r.h - h)],
  // Best short side fit.
  (r, w, h) => [Math.min(r.w - w, r.h - h), Math.max(r.w - w, r.h - h)],
  // Best long side fit.
  (r, w, h) => [Math.max(r.w - w, r.h - h), Math.min(r.w - w, r.h - h)],
  // Bottom-left: fills strips along the sheet length first.
  (r) => [r.y, r.x],
];

const SPLITS: Split[] = [
  (r, w, h) => r.w - w <= r.h - h, // shorter leftover axis
  (r, w, h) => r.w - w > r.h - h, // longer leftover axis
  (r, w, h) => w * (r.h - h) > (r.w - w) * h, // minimise the smaller leftover
  (r, w, h) => w * (r.h - h) <= (r.w - w) * h, // maximise it
  (r) => r.w <= r.h, // shorter axis
  (r) => r.w > r.h, // longer axis
  () => true, // always along the sheet length: strips
  () => false, // always across: columns
];

/** Items in an order, each in its best free rectangle by a fit rule, the leftover split by a split rule. */
interface Strategy {
  order: Order;
  fit: Fit;
  split: Split;
  /**
   * Plans within a number of cutting stages: the direction of the first cuts. Every free rectangle then knows the stage
   * and the direction that cut it, which decide the split, and a piece goes only where its own cuts stay within `stages`.
   */
  staged?: { first: "x" | "y"; stages: number };
}

const STRATEGIES: Strategy[] = ORDERS.flatMap((order) => FITS.flatMap((fit) => SPLITS.map((split) => ({ order, fit, split }))));

/** Fit rules that look at the strip a free rectangle belongs to. */
const STRIP_FITS: Fit[] = [
  // The strip whose thickness the piece fills best.
  (r, w, h) => (r.axis === "y" ? [r.h - h, r.w - w] : [r.w - w, r.h - h]),
  // Strips already started before a new one, and the reverse, each then the fullest.
  (r, w, h) => [r.stage === 1 ? 1 : 0, r.axis === "y" ? r.w - w : r.h - h],
  (r, w, h) => [-(r.stage ?? 1), r.axis === "y" ? r.w - w : r.h - h],
];

/** The deepest limit with strategies of its own: beyond it, plans without a limit are rarely better. */
const MAX_STAGED_RECUTS = 3;
const STAGED_STRATEGIES: Strategy[][] = Array.from({ length: MAX_STAGED_RECUTS + 1 }, (_, recuts) =>
  ORDERS.flatMap((order) => [...FITS, ...STRIP_FITS].flatMap((fit) => (["y", "x"] as const).map((first): Strategy => ({ order, fit, split: SPLITS[0]!, staged: { first, stages: recuts + 2 } })))));

/** Whether the cuts that free a w × h piece from a rectangle stay within the stages allowed. */
function withinStages(r: Rect, w: number, h: number, s: Strategy): boolean {
  if (!s.staged || !r.stage) return true;
  const fillsLength = r.axis === "y" ? w === r.w : h === r.h;
  const fillsThickness = r.axis === "y" ? h === r.h : w === r.w;
  if (fillsLength && fillsThickness) return true;
  return (fillsLength ? r.stage : r.stage + 1) <= s.staged.stages;
}

interface Fill {
  /** The strategy that filled it: pieces added later follow the same stages. */
  by: Strategy;
  placed: Placed[];
  free: Rect[];
  area: number;
  /** Largest free rectangle: the offcut quality of a sheet. */
  largestFree: number;
}

/** Lexicographic comparison of fit scores. */
const better = (a: [number, number], b: [number, number] | null) => b === null || a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);

/** Fills one sheet (the usable rectangle `area`) with items in the given strategy. */
function fillSheet(items: readonly Item[], area: Rect, kerf: number, s: Strategy): Fill {
  let free: Rect[] = [s.staged ? { ...area, stage: 1, axis: s.staged.first } : area];
  const placed: Placed[] = [];
  let minSide = Infinity;
  for (const it of items) minSide = Math.min(minSide, it.l, it.w);

  const place = (it: Item, fi: number, rotated: boolean) => {
    const r = free[fi]!;
    const w = rotated ? it.w : it.l;
    const h = rotated ? it.l : it.w;
    placed.push({ item: it, x: r.x, y: r.y, w, h, rotated });
    free = splitFree(free, fi, w, h, kerf, s.split(r, w, h), minSide);
  };

  /** Best free rectangle and orientation for an item. */
  const bestFor = (it: Item): { fi: number; rotated: boolean; score: [number, number] } | null => {
    let best: { fi: number; rotated: boolean; score: [number, number] } | null = null;
    for (let fi = 0; fi < free.length; fi++) {
      const r = free[fi]!;
      if (it.l <= r.w && it.w <= r.h && withinStages(r, it.l, it.w, s)) {
        const score = s.fit(r, it.l, it.w);
        if (better(score, best?.score ?? null)) best = { fi, rotated: false, score };
      }
      if (it.rot && it.l !== it.w && it.w <= r.w && it.l <= r.h && withinStages(r, it.w, it.l, s)) {
        const score = s.fit(r, it.w, it.l);
        if (better(score, best?.score ?? null)) best = { fi, rotated: true, score };
      }
    }
    return best;
  };

  for (const it of [...items].sort(s.order)) {
    const b = bestFor(it);
    if (b) place(it, b.fi, b.rotated);
  }
  let a = 0;
  for (const p of placed) a += p.item.area;
  let largestFree = 0;
  for (const r of free) largestFree = Math.max(largestFree, r.w * r.h);
  return { by: s, placed, free, area: a, largestFree };
}

/** Splits free rectangle `fi` of a fill around a piece of extents w × h placed at its corner. */
function splitFree(free: Rect[], fi: number, w: number, h: number, kerf: number, along: boolean, minSide: number): Rect[] {
  const r = free[fi]!;
  // Within a number of stages, the piece's strip is cut first (this stage), then cut across (the next one).
  if (r.axis) along = r.axis === "y";
  const top: Rect = along ? { x: r.x, y: r.y + h + kerf, w: r.w, h: r.h - h - kerf } : { x: r.x, y: r.y + h + kerf, w, h: r.h - h - kerf };
  const right: Rect = along ? { x: r.x + w + kerf, y: r.y, w: r.w - w - kerf, h } : { x: r.x + w + kerf, y: r.y, w: r.w - w - kerf, h: r.h };
  if (r.axis && r.stage) {
    const [strip, rest] = along ? [right, top] : [top, right];
    Object.assign(strip, { stage: r.stage + 1, axis: along ? "x" : "y" });
    Object.assign(rest, { stage: r.stage, axis: r.axis });
  }
  const next = free.slice(0, fi);
  for (const n of [right, top]) if (n.w >= minSide && n.h >= minSide) next.push(n);
  for (let k = fi + 1; k < free.length; k++) next.push(free[k]!);
  return next;
}

/** Places an item in the free space of a filled sheet (best area fit), or returns false. */
function insert(f: Fill, it: Item, kerf: number): boolean {
  let best: { fi: number; rotated: boolean; score: [number, number] } | null = null;
  f.free.forEach((r, fi) => {
    if (it.l <= r.w && it.w <= r.h && withinStages(r, it.l, it.w, f.by)) {
      const score = FITS[0]!(r, it.l, it.w);
      if (better(score, best?.score ?? null)) best = { fi, rotated: false, score };
    }
    if (it.rot && it.l !== it.w && it.w <= r.w && it.l <= r.h && withinStages(r, it.w, it.l, f.by)) {
      const score = FITS[0]!(r, it.w, it.l);
      if (better(score, best?.score ?? null)) best = { fi, rotated: true, score };
    }
  });
  if (!best) return false;
  const { fi, rotated } = best as { fi: number; rotated: boolean };
  const r = f.free[fi]!;
  const w = rotated ? it.w : it.l;
  const h = rotated ? it.l : it.w;
  f.placed.push({ item: it, x: r.x, y: r.y, w, h, rotated });
  f.free = splitFree(f.free, fi, w, h, kerf, SPLITS[0]!(r, w, h), 0);
  f.area += it.area;
  f.largestFree = Math.max(0, ...f.free.map((x) => x.w * x.h));
  return true;
}

/** The best last sheet for items that must all go on one sheet: every item placed, the largest free rectangle. */
function lastSheet(items: readonly Item[], area: Rect, kerf: number, strategies: readonly Strategy[]): Fill | null {
  let best: Fill | null = null;
  for (const s of strategies) {
    const f = fillSheet(items, area, kerf, s);
    if (f.placed.length === items.length && (!best || f.largestFree > best.largestFree)) best = f;
  }
  return best;
}

/** How much a sheet's pieces are worth filling first: area, or area weighted towards large pieces. */
const WEIGHTS: Array<(it: Item) => number> = [(it) => it.area, (it) => it.area * Math.sqrt(it.area), (it) => it.area * Math.max(it.l, it.w), (it) => it.area * it.area];

/**
 * Sheet after sheet, the most valuable fill any strategy finds for the pieces left (by `weight`); on the last sheet
 * (every piece placed), the one leaving the largest free rectangle. Then the pieces of the last sheet are moved into
 * the free space of the earlier sheets where they fit, which can save the last sheet or enlarge its offcut. Ties go to
 * the earlier strategy, so the result is deterministic.
 */
function packWith(items: readonly Item[], area: Rect, kerf: number, weight: (it: Item) => number, strategies: readonly Strategy[]): Fill[] {
  const sheets: Fill[] = [];
  let left: readonly Item[] = items;
  while (left.length > 0) {
    let best: Fill | null = null;
    let bestValue = -1;
    let bestAll: Fill | null = null;
    for (const s of strategies) {
      const f = fillSheet(left, area, kerf, s);
      if (f.placed.length === 0) continue;
      if (f.placed.length === left.length) {
        if (!bestAll || f.largestFree > bestAll.largestFree) bestAll = f;
        continue;
      }
      let value = 0;
      for (const p of f.placed) value += weight(p.item);
      if (value > bestValue || (value === bestValue && f.largestFree > best!.largestFree)) {
        best = f;
        bestValue = value;
      }
    }
    const chosen = bestAll ?? best;
    if (!chosen) break; // cannot happen: every item fits an empty sheet
    sheets.push(chosen);
    const used = new Set(chosen.placed.map((p) => p.item.idx));
    left = left.filter((it) => !used.has(it.idx));
  }

  if (sheets.length >= 2) {
    const last = sheets[sheets.length - 1]!;
    const earlier = sheets.slice(0, -1).map((f) => ({ ...f, placed: [...f.placed], free: [...f.free] }));
    const stay: Item[] = [];
    for (const p of [...last.placed].sort((a, b) => b.item.area - a.item.area || a.item.idx - b.item.idx)) {
      if (!earlier.some((f) => insert(f, p.item, kerf))) stay.push(p.item);
    }
    if (stay.length < last.placed.length) {
      const repacked = stay.length ? lastSheet([...stay].sort((a, b) => a.idx - b.idx), area, kerf, strategies) : null;
      if (stay.length === 0) return earlier;
      if (repacked) return [...earlier, repacked];
    }
  }
  return sheets;
}

const lastFree = (sheets: Fill[]) => sheets[sheets.length - 1]?.largestFree ?? 0;

/** How hard a plan is to saw, the most telling first: recuts, cuts, then saw settings (strip sizes) over the sheets. */
type Effort = [recuts: number, cuts: number, settings: number];

/** A board's plan with the fewest sheets within the recut limit, and the sheets it would need without one. */
function packBoard(items: Item[], area: Rect, kerf: number, maxRecuts: number | null, priority: CuttingPriority, lowerBound: number, effortOf: (sheets: Fill[]) => Effort): { sheets: Placed[][]; withoutLimit: number } {
  let best: Fill[] | null = null;
  let bestEffort: Effort | null = null;
  let withoutLimit = Infinity;
  const take = (sheets: Fill[]) => {
    if (best && sheets.length > best.length) return;
    const fewer = !best || sheets.length < best.length;
    if (priority === "waste") {
      if (fewer || lastFree(sheets) > lastFree(best!)) best = sheets;
      return;
    }
    const effort = effortOf(sheets);
    const diff = fewer ? -1 : effort.map((v, i) => v - bestEffort![i]!).find((d) => d !== 0) ?? lastFree(best!) - lastFree(sheets);
    if (diff < 0) {
      best = sheets;
      bestEffort = effort;
    }
  };
  // A looser limit also tries the plans of the tighter ones, so loosening it never costs a sheet.
  for (const [recuts, strategies] of [...STAGED_STRATEGIES.entries(), [Infinity, STRATEGIES] as const]) {
    const allowed = maxRecuts === null || recuts <= maxRecuts;
    // Plans beyond the limit only tell what it costs: nothing, once no plan can do better.
    if (!allowed && withoutLimit <= lowerBound) break;
    for (const weight of WEIGHTS) {
      const sheets = packWith(items, area, kerf, weight, strategies);
      withoutLimit = Math.min(withoutLimit, sheets.length);
      if (allowed) take(sheets);
    }
  }
  return { sheets: (best ?? ([] as Fill[])).map((f) => f.placed), withoutLimit };
}

/* Cut plan --------------------------------------------------------------------------------------- */

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface IntCut {
  axis: "x" | "y";
  pos: number;
  from: number;
  to: number;
  stage: number;
  /** Size of the piece the cut frees: what the saw is set to. */
  size: number;
}

/**
 * The cut plan of a guillotine layout, found from the placements alone: in each piece, all the cuts along one direction
 * that cross no part (stage 1 prefers cuts along the sheet length), then each resulting strip in turn with the other
 * direction. Where both directions can cut, both plans are tried (within a fixed budget, so the result stays
 * deterministic): a plan within `maxStages` wins over one beyond it, then (`simple`) the one with fewer stages and cuts,
 * then the one leaving the better reusable offcuts (Σ area², so one large offcut beats several narrow ones), then the
 * one with the largest leftover piece.
 * Returns the cuts in cutting order and the empty leftover pieces. Throws when the layout is not guillotine.
 */
function cutPlan(placed: readonly Placed[], area: Box, kerf: number, minL: number, minW: number, maxStages: number, simple: boolean): { cuts: IntCut[]; leftovers: Box[] } {
  interface Plan {
    cuts: IntCut[];
    leftovers: Box[];
    /** Reusable offcut score, and the largest leftover piece: what makes a plan better. */
    reusable: number;
    largest: number;
  }
  const size = (b: Box) => (b.x1 - b.x0) * (b.y1 - b.y0);
  /** A reusable offcut scores its area (m²) squared: one large offcut beats several narrow ones of the same total. */
  const reusable = (b: Box) => {
    const l = b.x1 - b.x0;
    const w = b.y1 - b.y0;
    const m2 = (l * w) / (SCALE * SCALE * 1e6);
    return Math.max(l, w) >= minL && Math.min(l, w) >= minW ? m2 * m2 : 0;
  };
  const NONE: Plan = { cuts: [], leftovers: [], reusable: 0, largest: 0 };
  const depth = (p: Plan) => p.cuts.reduce((m, c) => Math.max(m, c.stage), 0);
  /** Branchings left: past it, the first direction that can cut is taken. */
  let budget = 512;

  const plan = (box: Box, ps: readonly Placed[], stage: number, axis: "x" | "y"): Plan => {
    if (box.x1 <= box.x0 || box.y1 <= box.y0) return NONE;
    if (ps.length === 0) return { cuts: [], leftovers: [box], reusable: reusable(box), largest: size(box) };
    if (ps.length === 1) {
      const p = ps[0]!;
      if (p.x === box.x0 && p.y === box.y0 && p.x + p.w === box.x1 && p.y + p.h === box.y1) return NONE;
    }
    const order = axis === "y" ? (["y", "x"] as const) : (["x", "y"] as const);
    const options = order.map((a) => ({ a, steps: strips(box, ps, a) })).filter((o): o is { a: "x" | "y"; steps: Step[] } => o.steps !== null);
    if (options.length === 0) throw new Error("layout is not guillotine");

    const build = (a: "x" | "y", steps: Step[]): Plan => {
      const out: Plan = { cuts: [], leftovers: [], reusable: 0, largest: 0 };
      const from = a === "y" ? box.x0 : box.y0;
      const to = a === "y" ? box.x1 : box.y1;
      const span = (lo: number, hi: number): Box => (a === "y" ? { ...box, y0: lo, y1: hi } : { ...box, x0: lo, x1: hi });
      for (const step of steps) {
        if (step.kind === "cut") out.cuts.push({ axis: a, pos: step.pos, from, to, stage, size: step.size });
        else {
          const sub = step.kind === "waste" ? plan(span(step.lo, step.hi), [], stage + 1, a) : plan(span(step.lo, step.hi), step.ps, stage + 1, a === "y" ? "x" : "y");
          out.cuts.push(...sub.cuts);
          out.leftovers.push(...sub.leftovers);
          out.reusable += sub.reusable;
          out.largest = Math.max(out.largest, sub.largest);
        }
      }
      return out;
    };

    if (options.length === 1 || budget <= 0) return build(options[0]!.a, options[0]!.steps);
    budget--;
    const [p, q] = options.map((o) => build(o.a, o.steps)) as [Plan, Plan];
    const [dp, dq] = [depth(p), depth(q)];
    if (dp !== dq && (simple || Math.max(dp, dq) > maxStages)) return dp < dq ? p : q;
    if (simple && p.cuts.length !== q.cuts.length) return p.cuts.length < q.cuts.length ? p : q;
    return q.reusable > p.reusable || (q.reusable === p.reusable && q.largest > p.largest) ? q : p;
  };

  type Step = { kind: "cut"; pos: number; size: number } | { kind: "waste"; lo: number; hi: number } | { kind: "strip"; lo: number; hi: number; ps: Placed[] };

  /**
   * Parts grouped along `a` into strips separated by at least a kerf, as cutting steps in order: for each strip, the cut
   * that frees it from the waste before it, the cut after it, then the strip; then the trailing waste. Null when the parts
   * cannot be separated along `a` (one strip filling the whole piece).
   */
  function strips(box: Box, ps: readonly Placed[], a: "x" | "y"): Step[] | null {
    const lo = (p: Placed) => (a === "y" ? p.y : p.x);
    const hi = (p: Placed) => (a === "y" ? p.y + p.h : p.x + p.w);
    const boxLo = a === "y" ? box.y0 : box.x0;
    const boxHi = a === "y" ? box.y1 : box.x1;
    const sorted = [...ps].sort((p, q) => lo(p) - lo(q) || hi(p) - hi(q) || p.item.idx - q.item.idx);
    const groups: Array<{ lo: number; hi: number; ps: Placed[] }> = [];
    for (const p of sorted) {
      const g = groups[groups.length - 1];
      if (!g || lo(p) >= g.hi + kerf) groups.push({ lo: lo(p), hi: hi(p), ps: [p] });
      else {
        g.ps.push(p);
        g.hi = Math.max(g.hi, hi(p));
      }
    }
    if (groups.length === 1 && groups[0]!.lo === boxLo && groups[0]!.hi === boxHi) return null;
    const steps: Step[] = [];
    let start = boxLo; // where the material of the next strip begins
    for (const g of groups) {
      if (g.lo > start) {
        // Space left empty before the strip: cut so that the kerf ends at the strip.
        const pos = g.lo - kerf;
        if (pos > start) steps.push({ kind: "waste", lo: start, hi: pos });
        const prev = steps[steps.length - 1];
        if (!(prev?.kind === "cut" && prev.pos === pos)) steps.push({ kind: "cut", pos, size: pos - start });
      }
      // The cut that frees the strip comes before the strip's own cuts.
      if (g.hi < boxHi) steps.push({ kind: "cut", pos: g.hi, size: g.hi - g.lo });
      steps.push({ kind: "strip", lo: g.lo, hi: g.hi, ps: g.ps });
      start = g.hi + kerf;
    }
    if (start < boxHi) steps.push({ kind: "waste", lo: start, hi: boxHi });
    return steps;
  }

  const best = plan(area, placed, 1, "y");
  return { cuts: best.cuts, leftovers: best.leftovers };
}

/* Result ----------------------------------------------------------------------------------------- */

const m2 = (a: number) => Math.round((a / (SCALE * SCALE * 1e6)) * 1e6) / 1e6;
const ratio = (v: number) => Math.round(v * 1e4) / 1e4;

/** Nests every board of the input. Deterministic: the same input gives the same result. */
export function nestParts(input: NestingInput): NestingResult {
  const kerf = toInt(input.kerf);
  const minL = toInt(input.minOffcutLength);
  const minW = toInt(input.minOffcutWidth);
  const boards = input.boards.map((b): BoardNesting => {
    const L = toInt(b.sheetLength);
    const W = toInt(b.sheetWidth);
    const t = toInt(b.trim);
    const area: Rect = { x: t, y: t, w: L - 2 * t, h: W - 2 * t };
    const items: Item[] = [];
    const unplaced: BoardNesting["unplaced"] = [];
    for (const p of b.parts) {
      const l = toInt(p.length);
      const w = toInt(p.width);
      const fits = (l <= area.w && w <= area.h) || (p.rotatable && w <= area.w && l <= area.h);
      for (let c = 1; c <= p.quantity; c++) {
        if (fits && area.w > 0 && area.h > 0) items.push({ idx: items.length, partId: p.id, copy: c, l, w, rot: p.rotatable, area: l * w });
        else unplaced.push({ partId: p.id, copy: c });
      }
    }
    const partArea = items.reduce((s, it) => s + it.area, 0);
    const usable = area.w * area.h;
    const lowerBound = usable > 0 ? Math.ceil(partArea / usable - 1e-9) : 0;
    const planOf = (placed: readonly Placed[]) => {
      const ordered = [...placed].sort((p, q) => p.y - q.y || p.x - q.x || p.item.idx - q.item.idx);
      const maxStages = input.maxRecuts === null ? Infinity : input.maxRecuts + 2;
      return { ordered, ...cutPlan(ordered, { x0: area.x, y0: area.y, x1: area.x + area.w, y1: area.y + area.h }, kerf, minL, minW, maxStages, input.priority === "simple") };
    };
    const stagesOf = (cuts: readonly IntCut[]) => cuts.reduce((s, c) => Math.max(s, c.stage), 0);
    const effortOf = (fills: Fill[]): Effort => {
      const effort: Effort = [0, 0, 0];
      for (const f of fills) {
        const { cuts } = planOf(f.placed);
        effort[0] = Math.max(effort[0], recutsOf(stagesOf(cuts)));
        effort[1] += cuts.length;
        effort[2] += new Set(cuts.map((c) => `${c.stage}:${c.size}`)).size;
      }
      return effort;
    };
    const { sheets: packed, withoutLimit } = items.length
      ? packBoard(items, area, kerf, input.maxRecuts, input.priority, lowerBound, effortOf) : { sheets: [], withoutLimit: 0 };
    const sheetArea = L * W;
    const sheets = packed.map((placed): NestedSheet => {
      const { ordered, cuts, leftovers } = planOf(placed);
      const offcuts = leftovers
        .map((r) => ({ l: r.x1 - r.x0, w: r.y1 - r.y0, r }))
        .filter(({ l, w }) => Math.max(l, w) >= minL && Math.min(l, w) >= minW && l > 0 && w > 0)
        .map(({ r }) => r);
      const partArea = ordered.reduce((s, p) => s + p.item.area, 0);
      const offArea = offcuts.reduce((s, r) => s + (r.x1 - r.x0) * (r.y1 - r.y0), 0);
      return {
        placements: ordered.map((p) => ({ partId: p.item.partId, copy: p.item.copy, x: toMm(p.x), y: toMm(p.y), length: toMm(p.w), width: toMm(p.h), rotated: p.rotated })),
        cuts: cuts.map((c) => ({ axis: c.axis, pos: toMm(c.pos), from: toMm(c.from), to: toMm(c.to), stage: c.stage })),
        offcuts: offcuts.map((r) => ({ x: toMm(r.x0), y: toMm(r.y0), length: toMm(r.x1 - r.x0), width: toMm(r.y1 - r.y0) })),
        partArea: m2(partArea),
        offcutArea: m2(offArea),
        usage: ratio(partArea / sheetArea),
        stages: stagesOf(cuts),
      };
    });
    return {
      boardId: b.boardId, ...(b.decor ? { decor: b.decor } : {}), sheetLength: b.sheetLength, sheetWidth: b.sheetWidth, trim: b.trim,
      sheets, unplaced,
      partArea: m2(partArea),
      offcutArea: m2(sheets.reduce((s, x) => s + x.offcutArea * SCALE * SCALE * 1e6, 0)),
      lowerBound,
      cuts: sheets.reduce((s, x) => s + x.cuts.length, 0),
      recuts: sheets.reduce((s, x) => Math.max(s, recutsOf(x.stages)), 0),
      sheetsWithoutLimit: withoutLimit,
    };
  });
  return {
    algorithm: NESTING_ALGORITHM, key: nestingKey(input),
    kerf: input.kerf, minOffcutLength: input.minOffcutLength, minOffcutWidth: input.minOffcutWidth,
    maxRecuts: input.maxRecuts, priority: input.priority, boards,
  };
}
