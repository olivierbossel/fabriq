import type { Design, FasciaTrim, FillerTrim, Trim } from "./design.ts";

/**
 * Pieces of the unit (`Design.trims`, and the plinth front boards): helpers shared by the engine, drawing intake and the
 * editor. Their parts are named `@unit/<trim id>`, never after a cabinet.
 */

/** The prefix of a unit piece's source: `@unit/<trim id>`. No cabinet path starts with it (`@` starts no cabinet id). */
export const UNIT_PREFIX = "@unit/";
export const unitSource = (trimId: string) => `${UNIT_PREFIX}${trimId}`;
/** The trim id a source names (`@unit/fascia1` → `fascia1`), or null for a cabinet's part. */
export const trimIdOfSource = (source: string): string | null => (source.startsWith(UNIT_PREFIX) ? source.slice(UNIT_PREFIX.length) : null);
/** The id of the plinth front board starting under cabinet `cabinetId`. */
export const plinthId = (cabinetId: string) => `plinth-${cabinetId}`;
/** The cabinet a plinth board id starts under, or null when it names no plinth board. */
export const plinthCabinet = (trimId: string): string | null => (trimId.startsWith("plinth-") ? trimId.slice("plinth-".length) : null);

type TrimsOf = { trims?: readonly Trim[] | undefined };

/** The filler widths beside a cabinet (0 without one). */
export function fillersOf(design: TrimsOf, cabinetId: string): { left: number; right: number } {
  let left = 0;
  let right = 0;
  for (const t of design.trims ?? []) {
    if (t.kind !== "filler" || t.cabinet !== cabinetId) continue;
    if (t.side === "left") left = t.width;
    else right = t.width;
  }
  return { left, right };
}

/** The filler trim beside a cabinet on one side. */
export const fillerOf = (design: TrimsOf, cabinetId: string, side: "left" | "right"): FillerTrim | undefined =>
  design.trims?.find((t): t is FillerTrim => t.kind === "filler" && t.cabinet === cabinetId && t.side === side);

/** The fascias of a design. */
export const fasciasOf = (design: TrimsOf): FasciaTrim[] => (design.trims ?? []).filter((t): t is FasciaTrim => t.kind === "fascia");

/** A trim id not used yet: `<base>`, else `<base>2`, `<base>3`… */
export function freeTrimId(design: TrimsOf, base: string): string {
  const used = new Set((design.trims ?? []).map((t) => t.id));
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) if (!used.has(`${base}${n}`)) return `${base}${n}`;
}

/** A cabinet's extent in the front view, fillers included, and its top line (mm from the floor). */
export interface FrontEdge { left: number; right: number; top: number; turned: boolean }

type CabinetLike = { id: string; width: number; height: number; placement?: { x: number; z?: number | undefined; rotation?: number | undefined } | undefined };

/** The front edges of a design's cabinets where the layout puts them (side by side in design order, or where placed). */
export function frontEdges(design: { cabinets: readonly CabinetLike[] } & TrimsOf): FrontEdge[] {
  let cursor = 0;
  return design.cabinets.map((c) => {
    const f = fillersOf(design, c.id);
    const z = c.placement?.z ?? 0;
    const x = c.placement ? c.placement.x : cursor + f.left;
    if (!c.placement || ((c.placement.rotation ?? 0) === 0 && !z)) cursor = x + c.width + f.right;
    return { left: x - f.left, right: x + c.width + f.right, top: z + c.height, turned: !!c.placement?.rotation };
  });
}

/**
 * The band cabinet `i` belongs to along its top line: the cabinets side by side (each one's left edge on the last one's
 * right edge, the same top, not turned), from the leftmost to the rightmost, whatever the design order.
 */
export function topBand(edges: readonly FrontEdge[], i: number): number[] {
  const level = (a: number, b: number) => Math.abs(edges[a]!.top - edges[b]!.top) < 1;
  const next = (j: number, dir: 1 | -1) => edges.findIndex((e, k) => k !== j && !e.turned && level(j, k)
    && Math.abs(dir === 1 ? e.left - edges[j]!.right : edges[j]!.left - e.right) < 1);
  let first = i;
  for (let k = next(first, -1), seen = 0; k >= 0 && seen < edges.length; k = next(first, -1), seen++) first = k;
  const run = [first];
  for (let k = next(first, 1); k >= 0 && !run.includes(k); k = next(run[run.length - 1]!, 1)) run.push(k);
  return run;
}

/**
 * A fascia is ONE board over the whole band it stands on: the cabinets side by side along its top line. Fascias on
 * the same band become one, from the band's leftmost cabinet to its rightmost, with the id and height of the first
 * one given; a fascia on a turned cabinet stays as it is.
 *
 * Drawing intake applies it to every reading: a band is drawn across the whole top line, and a model gives it over
 * fewer cabinets, or once per cabinet.
 */
export function mergeFascias(design: Design): Design {
  const fascias = fasciasOf(design);
  if (!fascias.length) return design;
  const edges = frontEdges(design);
  const index = new Map(design.cabinets.map((c, k) => [c.id, k]));
  const bands = new Map<string, FasciaTrim>();
  const kept: Trim[] = [];
  for (const t of design.trims ?? []) {
    const k = t.kind === "fascia" ? index.get(t.from) : undefined;
    if (t.kind !== "fascia" || k === undefined || edges[k]!.turned) {
      kept.push(t);
      continue;
    }
    const band = topBand(edges, k);
    const key = band.join();
    if (bands.has(key)) continue;
    const from = design.cabinets[band[0]!]!.id;
    const to = design.cabinets[band[band.length - 1]!]!.id;
    const merged: FasciaTrim = { id: t.id, kind: "fascia", from, ...(from === to ? {} : { to }), height: t.height, ...(t.turned ? { turned: true } : {}), ...(t.finish ? { finish: t.finish } : {}) };
    bands.set(key, merged);
    kept.push(merged);
  }
  return JSON.stringify(kept) === JSON.stringify(design.trims) ? design : { ...design, trims: kept };
}

/**
 * A design whose cabinets still carry their fillers and fascia (files written before trims) with them lifted into
 * `trims`: each filler a `filler` trim (`<cabinet>-fillerL` / `-fillerR`), each fascia a `fascia` trim (`<cabinet>-fascia`)
 * over the `span` cabinets it covered along its top line. Pure and total on any shape; the same object when there is
 * nothing to lift.
 */
export function liftTrims<T>(input: T): T {
  const d = input as { cabinets?: unknown; trims?: unknown } | null;
  if (!d || !Array.isArray(d.cabinets)) return input;
  type Legacy = CabinetLike & { fillers?: { left?: number; right?: number }; fascia?: { height?: number; span?: number } };
  const cabinets = d.cabinets as Legacy[];
  if (!cabinets.some((c) => c && typeof c === "object" && ("fillers" in c || "fascia" in c))) return input;
  const trims: Trim[] = Array.isArray(d.trims) ? [...(d.trims as Trim[])] : [];
  const used = new Set(trims.map((t) => t.id));
  const id = (base: string) => {
    let s = base;
    for (let n = 2; used.has(s); n++) s = `${base}${n}`;
    used.add(s);
    return s;
  };
  for (const c of cabinets) {
    const f = c?.fillers;
    if (f?.left !== undefined && f.left > 0) trims.push({ id: id(`${c.id}-fillerL`), kind: "filler", cabinet: c.id, side: "left", width: f.left });
    if (f?.right !== undefined && f.right > 0) trims.push({ id: id(`${c.id}-fillerR`), kind: "filler", cabinet: c.id, side: "right", width: f.right });
  }
  // The span is counted along the top line, with the fillers just lifted.
  const edges = frontEdges({ cabinets: cabinets.filter((c) => c && typeof c === "object"), trims });
  cabinets.forEach((c, i) => {
    const f = c?.fascia;
    if (!f || typeof f.height !== "number") return;
    let last = i;
    for (let n = 1; n < (f.span ?? 1); n++) {
      const at = edges[last]!;
      const k = edges.findIndex((e, j) => j !== last && !e.turned && Math.abs(e.top - edges[i]!.top) < 1 && Math.abs(e.left - at.right) < 1);
      if (k < 0) break;
      last = k;
    }
    const to = cabinets[last]!.id;
    trims.push(to === c.id ? { id: id(`${c.id}-fascia`), kind: "fascia", from: c.id, height: f.height } : { id: id(`${c.id}-fascia`), kind: "fascia", from: c.id, to, height: f.height });
  });
  const out = cabinets.map((c) => {
    if (!c || typeof c !== "object" || !("fillers" in c || "fascia" in c)) return c;
    const { fillers: _f, fascia: _a, ...rest } = c;
    return rest;
  });
  return { ...(input as object), cabinets: out, ...(trims.length ? { trims } : {}) } as T;
}

/**
 * The trims once cabinet `cabinetId` is gone: its fillers go, a fascia starting or ending on it starts or ends on its
 * neighbour in the fascia's band (`neighbour`), and goes when it covered that cabinet alone.
 */
export function trimsWithout(design: { cabinets: readonly CabinetLike[] } & TrimsOf, cabinetId: string): Trim[] | undefined {
  if (!design.trims) return undefined;
  const edges = frontEdges(design);
  const index = new Map(design.cabinets.map((c, k) => [c.id, k]));
  const out: Trim[] = [];
  for (const t of design.trims) {
    if (t.kind === "filler") {
      if (t.cabinet !== cabinetId) out.push(t);
      continue;
    }
    const to = t.to ?? t.from;
    if (t.from !== cabinetId && to !== cabinetId) {
      out.push(t);
      continue;
    }
    if (t.from === to) continue;
    const band = topBand(edges, index.get(t.from) ?? 0).map((k) => design.cabinets[k]!.id);
    const a = band.indexOf(t.from);
    const b = band.indexOf(to);
    if (a < 0 || b < 0) continue;
    const span = band.slice(a, b + 1).filter((id) => id !== cabinetId);
    if (!span.length) continue;
    const from = span[0]!;
    const last = span[span.length - 1]!;
    out.push(from === last ? { id: t.id, kind: "fascia", from, height: t.height } : { id: t.id, kind: "fascia", from, to: last, height: t.height });
  }
  return out;
}

/** The trims with every cabinet id renamed (`rename(old)`), and each trim id too (`renameTrim`). */
export function renameTrims(trims: readonly Trim[], rename: (cabinetId: string) => string, renameTrim: (id: string) => string = (x) => x): Trim[] {
  return trims.map((t) => t.kind === "filler"
    ? { ...t, id: renameTrim(t.id), cabinet: rename(t.cabinet) }
    : { ...t, id: renameTrim(t.id), from: rename(t.from), ...(t.to !== undefined ? { to: rename(t.to) } : {}) });
}
