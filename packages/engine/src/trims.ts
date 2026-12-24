import type { Design, FasciaTrim, FillerTrim, Trim, WorktopTrim } from "./design.ts";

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

/** The worktops of a design. */
export const worktopsOf = (design: TrimsOf): WorktopTrim[] => (design.trims ?? []).filter((t): t is WorktopTrim => t.kind === "worktop");

/** The worktop resting on a cabinet. */
export const worktopOver = (design: TrimsOf, cabinetId: string): WorktopTrim | undefined => worktopsOf(design).find((t) => t.cabinets.includes(cabinetId));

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
    // A floor cabinet placed back in the row (behind another, or moved left) does not send the next ones back into it.
    if (!c.placement || ((c.placement.rotation ?? 0) === 0 && !z)) cursor = c.placement ? Math.max(cursor, x + c.width + f.right) : x + c.width + f.right;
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
    const merged: FasciaTrim = { id: t.id, kind: "fascia", from, ...(from === to ? {} : { to }), height: t.height, ...(t.depth !== undefined ? { depth: t.depth } : {}), ...(t.turned ? { turned: true } : {}), ...(t.finish ? { finish: t.finish } : {}) };
    bands.set(key, merged);
    kept.push(merged);
  }
  return JSON.stringify(kept) === JSON.stringify(design.trims) ? design : { ...design, trims: kept };
}

/** What cabinets carried before it was a trim. */
const LIFTED = ["fillers", "fascia", "worktop"] as const;
const entriesOf = <T>(list: readonly T[] | undefined): readonly T[] => (Array.isArray(list) ? list : []);

/**
 * A design whose cabinets still carry their fillers, fascia and worktop (files written before they were trims) with them
 * lifted into `trims`: each filler a `filler` trim (`<cabinet>-fillerL` / `-fillerR`), each fascia a `fascia` trim
 * (`<cabinet>-fascia`) over the `span` cabinets it covered along its top line, each worktop a `worktop` trim
 * (`<cabinet>-worktop`) over the `span` cabinets it covered in design order. Pure and total on any shape; the same object when there is
 * nothing to lift.
 */
export function liftTrims<T>(input: T): T {
  const d = input as { cabinets?: unknown; trims?: unknown } | null;
  if (!d || !Array.isArray(d.cabinets)) return input;
  type LegacyEntry = { source?: string };
  type Legacy = CabinetLike & { fillers?: { left?: number; right?: number }; fascia?: { height?: number; span?: number }; worktop?: Omit<WorktopTrim, "id" | "kind" | "cabinets"> & { span?: number }; turned?: LegacyEntry[]; finishes?: (LegacyEntry & { finish?: WorktopTrim["finish"] })[] };
  const cabinets = d.cabinets as Legacy[];
  if (!cabinets.some((c) => c && typeof c === "object" && LIFTED.some((k) => k in c))) return input;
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
  cabinets.forEach((c, i) => {
    const w = c?.worktop;
    if (!w || typeof w !== "object") return;
    const { span, ...own } = w;
    // Its turned grain and its finish were listed with the cabinet's pieces.
    const finish = entriesOf(c.finishes).find((e) => e.source === "worktop")?.finish;
    trims.push({
      id: id(`${c.id}-worktop`), kind: "worktop", cabinets: cabinets.slice(i, i + Math.max(1, span ?? 1)).map((x) => x.id), ...own,
      ...(entriesOf(c.turned).some((e) => e.source === "worktop") ? { turned: true } : {}), ...(finish ? { finish } : {}),
    });
  });
  const out = cabinets.map((c) => {
    if (!c || typeof c !== "object" || !LIFTED.some((k) => k in c)) return c;
    const { fillers: _f, fascia: _a, worktop, ...rest } = c;
    if (worktop) {
      for (const k of ["turned", "finishes"] as const) {
        if (!rest[k]) continue;
        const left = entriesOf<LegacyEntry>(rest[k]).filter((e) => e.source !== "worktop");
        if (left.length) (rest as Record<string, unknown>)[k] = left;
        else delete rest[k];
      }
    }
    return rest;
  });
  return { ...(input as object), cabinets: out, ...(trims.length ? { trims } : {}) } as T;
}

/**
 * The trims once cabinet `cabinetId` is gone: its fillers go, a fascia starting or ending on it starts or ends on its
 * neighbour in the fascia's band (`neighbour`), and goes when it covered that cabinet alone; so does a worktop.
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
    if (t.kind === "worktop") {
      const left = t.cabinets.filter((id) => id !== cabinetId);
      // Two worktops never start on one cabinet (the engine resolves each on its first).
      if (left.length && !out.some((o) => o.kind === "worktop" && o.cabinets[0] === left[0])) out.push(left.length === t.cabinets.length ? t : { ...t, cabinets: left });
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
    const { to: _to, ...own } = t;
    out.push(from === last ? { ...own, from } : { ...own, from, to: last });
  }
  return out;
}

/** The trims with every cabinet id renamed (`rename(old)`), and each trim id too (`renameTrim`). */
export function renameTrims(trims: readonly Trim[], rename: (cabinetId: string) => string, renameTrim: (id: string) => string = (x) => x): Trim[] {
  return trims.map((t) => t.kind === "filler"
    ? { ...t, id: renameTrim(t.id), cabinet: rename(t.cabinet) }
    : t.kind === "worktop" ? { ...t, id: renameTrim(t.id), cabinets: t.cabinets.map(rename) }
    : { ...t, id: renameTrim(t.id), from: rename(t.from), ...(t.to !== undefined ? { to: rename(t.to) } : {}) });
}

/* Where a piece runs ---------------------------------------------------------------------------- */

/** The cabinets a fascia or a worktop can run over, left to right, and the first and last it covers. */
export interface TrimRun { options: string[]; from: string; to: string }

type DesignLike = { cabinets: readonly CabinetLike[] } & TrimsOf;

/**
 * The run of a fascia or a worktop: the cabinets side by side along its top line, with the lower ones a worktop already
 * covers. A cabinet with another one standing on it is left out: the one above names the place. Null for a filler.
 */
export function trimRun(design: DesignLike, trim: Trim): TrimRun | null {
  if (trim.kind === "filler") return null;
  const edges = frontEdges(design);
  const at = (id: string) => design.cabinets.findIndex((c) => c.id === id);
  const covered = (trim.kind === "worktop" ? trim.cabinets : [trim.from, trim.to ?? trim.from]).map(at).filter((k) => k >= 0);
  if (!covered.length) return null;
  const highest = covered.reduce((a, b) => (edges[b]!.top > edges[a]!.top + 1 ? b : a));
  // A fascia may run across gaps between cases (cases set apart under one board): every case on its top line is a place
  // for its ends, not only those side by side.
  const level = (k: number) => !edges[k]!.turned && Math.abs(edges[k]!.top - edges[highest]!.top) < 1;
  const all = trim.kind === "fascia"
    ? edges.map((_, k) => k).filter(level)
    : [...new Set([...topBand(edges, highest), ...covered])];
  const overlap = (a: number, b: number) => Math.min(edges[a]!.right, edges[b]!.right) - Math.max(edges[a]!.left, edges[b]!.left) > 1;
  const run = all.filter((k) => !all.some((o) => o !== k && edges[o]!.top > edges[k]!.top + 1 && overlap(o, k))).sort((a, b) => edges[a]!.left - edges[b]!.left);
  const own = run.filter((k) => covered.includes(k));
  if (!own.length) return null;
  const id = (k: number) => design.cabinets[k]!.id;
  return { options: run.map(id), from: id(own[0]!), to: id(own[own.length - 1]!) };
}

/** The cabinets between `from` and `to` of a worktop's run, with those it covers under them, in design order. */
function cabinetsBetween(design: DesignLike, trim: WorktopTrim, run: TrimRun, from: string, to: string): string[] {
  const edges = new Map(frontEdges(design).map((e, k) => [design.cabinets[k]!.id, e]));
  const left = edges.get(from)!.left - 1;
  const right = edges.get(to)!.right + 1;
  return design.cabinets.map((c) => c.id).filter((id) => {
    const e = edges.get(id)!;
    return (run.options.includes(id) || trim.cabinets.includes(id)) && e.left >= left && e.right <= right;
  });
}

/** `trims` where no other worktop rests on `cabinets` any more; one left without a cabinet goes. */
const claimed = (trims: readonly Trim[], cabinets: readonly string[], except: string): Trim[] => trims.flatMap((t): Trim[] => {
  if (t.kind !== "worktop" || t.id === except) return [t];
  const left = t.cabinets.filter((id) => !cabinets.includes(id));
  return left.length === t.cabinets.length ? [t] : left.length ? [{ ...t, cabinets: left }] : [];
});

/** The trims with fascia or worktop `id` running from cabinet `from` to cabinet `to` of its run. Unchanged when it cannot. */
export function trimsWithRun<T extends DesignLike>(design: T, id: string, from: string, to: string): readonly Trim[] {
  const trims = design.trims ?? [];
  const trim = trims.find((t) => t.id === id);
  const run = trim && trimRun(design, trim);
  if (!trim || !run || trim.kind === "filler") return trims;
  const a = run.options.indexOf(from);
  const b = run.options.indexOf(to);
  if (a < 0 || b < a || (from === run.from && to === run.to)) return trims;
  if (trim.kind === "fascia") {
    const { to: _, ...own } = trim;
    return trims.map((t) => (t.id === id ? { ...own, from, ...(from === to ? {} : { to }) } : t));
  }
  const cabinets = cabinetsBetween(design, trim, run, from, to);
  return claimed(trims, cabinets, id).map((t) => (t.id === id ? { ...trim, cabinets } : t));
}

const withoutSide = (o: WorktopTrim["overhang"], side: "left" | "right"): WorktopTrim["overhang"] => {
  if (!o) return undefined;
  const { [side]: _, ...rest } = o;
  return Object.keys(rest).length ? rest : undefined;
};
const worktopWith = (t: WorktopTrim, patch: { cabinets: string[]; overhang: WorktopTrim["overhang"] }): WorktopTrim => {
  const { overhang: _, ...own } = t;
  return { ...own, cabinets: patch.cabinets, ...(patch.overhang ? { overhang: patch.overhang } : {}) };
};

/** The trims with fascia or worktop `id` cut in two after cabinet `after`: the left piece keeps the id. Unchanged when it cannot. */
export function trimsSplit(design: DesignLike, id: string, after: string): readonly Trim[] {
  const trims = design.trims ?? [];
  const trim = trims.find((t) => t.id === id);
  const run = trim && trimRun(design, trim);
  if (!trim || !run || trim.kind === "filler") return trims;
  const k = run.options.indexOf(after);
  if (k < run.options.indexOf(run.from) || k >= run.options.indexOf(run.to)) return trims;
  const next = run.options[k + 1]!;
  const other = freeTrimId(design, id);
  return trims.flatMap((t): Trim[] => {
    if (t.id !== id) return [t];
    if (t.kind === "fascia") {
      const { to: _, ...own } = t;
      return [{ ...own, ...(run.from === after ? {} : { to: after }) }, { ...own, id: other, from: next, ...(next === run.to ? {} : { to: run.to }) }];
    }
    if (t.kind !== "worktop") return [t];
    // Nothing sticks out where the two meet.
    return [
      worktopWith(t, { cabinets: cabinetsBetween(design, t, run, run.from, after), overhang: withoutSide(t.overhang, "right") }),
      worktopWith({ ...t, id: other }, { cabinets: cabinetsBetween(design, t, run, next, run.to), overhang: withoutSide(t.overhang, "left") }),
    ];
  });
}

/** The piece of the same kind that starts where `trim` ends, on the same line: the one it can be joined with. */
export function trimBeside(design: DesignLike, trim: Trim): Trim | null {
  const run = trimRun(design, trim);
  if (!run) return null;
  const edges = new Map(frontEdges(design).map((e, k) => [design.cabinets[k]!.id, e]));
  const end = edges.get(run.to)!;
  return (design.trims ?? []).find((t) => {
    if (t.id === trim.id || t.kind !== trim.kind) return false;
    const r = trimRun(design, t);
    const e = r && edges.get(r.from);
    return !!e && Math.abs(e.left - end.right) < 1 && Math.abs(e.top - end.top) < 1;
  }) ?? null;
}

/** The trims with `id` and the piece beside it (`trimBeside`) made one, as the left one is. Unchanged when there is none. */
export function trimsJoined(design: DesignLike, id: string): readonly Trim[] {
  const trims = design.trims ?? [];
  const trim = trims.find((t) => t.id === id);
  const other = trim && trimBeside(design, trim);
  if (!trim || !other) return trims;
  const rest = trims.filter((t) => t.id !== other.id);
  if (trim.kind === "fascia" && other.kind === "fascia") return rest.map((t) => (t.id === id ? { ...trim, to: other.to ?? other.from } : t));
  if (trim.kind !== "worktop" || other.kind !== "worktop") return trims;
  const right = other.overhang?.right;
  const overhang = { ...withoutSide(trim.overhang, "right"), ...(right ? { right } : {}) };
  const cabinets = design.cabinets.map((c) => c.id).filter((c) => trim.cabinets.includes(c) || other.cabinets.includes(c));
  return rest.map((t) => (t.id === id ? worktopWith(trim, { cabinets, overhang: Object.keys(overhang).length ? overhang : undefined }) : t));
}

/**
 * The free stretch of cabinet `cabinetId`'s top line, for a new piece of `kind`: the cabinets side by side around it
 * that have none yet. Empty when the cabinet has one, or is turned.
 */
export function freeRun(design: DesignLike, cabinetId: string, kind: "fascia" | "worktop"): string[] {
  const edges = frontEdges(design);
  const i = design.cabinets.findIndex((c) => c.id === cabinetId);
  if (i < 0 || edges[i]!.turned) return [];
  const taken = new Set((design.trims ?? []).flatMap((t) => {
    if (t.kind !== kind) return [];
    if (t.kind === "worktop") return t.cabinets;
    const r = trimRun(design, t);
    return r ? r.options.slice(r.options.indexOf(r.from), r.options.indexOf(r.to) + 1) : [];
  }));
  if (taken.has(cabinetId)) return [];
  const band = topBand(edges, i).map((k) => design.cabinets[k]!.id);
  const at = band.indexOf(cabinetId);
  let a = at;
  let b = at;
  while (a > 0 && !taken.has(band[a - 1]!)) a--;
  while (b < band.length - 1 && !taken.has(band[b + 1]!)) b++;
  return band.slice(a, b + 1);
}
