import type { Cabinet, Design, Trim } from "./design.ts";
import type { PartEdges, PartLine, PartRole, RawPart } from "./parts.ts";
import { plinthCabinet, plinthId, trimIdOfSource, unitSource } from "./trims.ts";

/**
 * The grain of a piece. A piece's length IS its grain direction, everywhere: the parts list, the cutting plan, the 3D
 * views and the exports. Every role has its usual one (a door's height, a drawer front's width); turning the grain of a
 * piece swaps its length and width, and the piece stays where it is.
 *
 * The design keeps the turned pieces with what owns them: a cabinet lists its own (`turned`, sources without the
 * cabinet's id, so a copy or a new id keeps them), a fascia or a filler has a flag.
 */

/** The pieces one source and role name: the piece itself, or both sides of a drawer box. */
export interface PieceRef {
  /** Design path of the piece, as in the parts list ("c1/col0/sec1/door"). */
  source: string;
  role: PartRole;
}

const PLINTH_FRONT = "plinthFront";
const key = (p: PieceRef) => `${p.role}|${p.source}`;

/** The entry of a cabinet's piece in its `turned` list, with the cabinet's id. Null for a trim or a foreign source. */
function cabinetEntry(p: PieceRef): { cabinetId: string; entry: PieceRef } | null {
  const unit = trimIdOfSource(p.source);
  if (unit !== null) {
    const cabinetId = plinthCabinet(unit);
    return cabinetId === null ? null : { cabinetId, entry: { source: PLINTH_FRONT, role: p.role } };
  }
  const slash = p.source.indexOf("/");
  return slash < 0 ? null : { cabinetId: p.source.slice(0, slash), entry: { source: p.source.slice(slash + 1), role: p.role } };
}

/** Keys of the turned pieces that cabinet `cab` derives (its own, and the trims, which any cabinet may carry). */
export function turnedKeys(design: Pick<Design, "trims">, cab: Pick<Cabinet, "id" | "turned">): string[] {
  return [
    ...(cab.turned ?? []).map((e) => key({ source: e.source === PLINTH_FRONT ? unitSource(plinthId(cab.id)) : `${cab.id}/${e.source}`, role: e.role })),
    ...(design.trims ?? []).filter((t) => t.turned).map((t) => key({ source: unitSource(t.id), role: t.kind })),
  ];
}

export const isTurned = (keys: readonly string[] | undefined, p: PieceRef): boolean => !!keys?.includes(key(p));

/** Glass has no grain, and a sloped top keeps its length along the slope (its two ends are cut at the angle). */
export const canTurn = (p: Pick<RawPart, "cuts">, boardKind: string | undefined): boolean =>
  boardKind !== "glass" && !p.cuts?.some((c) => c.at === "ends");

type Turnable = Pick<RawPart, "length" | "width" | "edges" | "cuts" | "turned">;

const swapEdges = (e: PartEdges): PartEdges => ({ length1: e.width1, length2: e.width2, width1: e.length1, width2: e.length2 });

/** The same piece with its length and width swapped, and all that refers to them. Applied twice, the piece itself. */
export function turnPart<T extends Turnable>(p: T): T {
  const { turned, ...rest } = p;
  const out = { ...rest, length: p.width, width: p.length, edges: swapEdges(p.edges) } as T;
  if (p.cuts) out.cuts = p.cuts.map((c) => (c.at === "ends" ? c : { ...c, at: c.at === "end" ? "edge" : "end" }));
  if (!turned) out.turned = true;
  return out;
}

/** A line with the length and width its role usually has: what the joints, the grooves and the drawer boxes go by. */
export const unturned = (line: PartLine): PartLine => (line.turned ? turnPart(line) : line);

/** Turns the grain of `pieces` (`on`), or gives them back their usual one. The design itself when nothing changes. */
export function setTurned(design: Design, pieces: readonly PieceRef[], on: boolean): Design {
  const trims = new Set<string>();
  const byCabinet = new Map<string, PieceRef[]>();
  for (const p of pieces) {
    const own = cabinetEntry(p);
    if (own) byCabinet.set(own.cabinetId, [...(byCabinet.get(own.cabinetId) ?? []), own.entry]);
    else trims.add(trimIdOfSource(p.source) ?? "");
  }
  let changed = false;
  const cabinets = design.cabinets.map((c) => {
    const entries = byCabinet.get(c.id);
    if (!entries) return c;
    const before = new Map((c.turned ?? []).map((e) => [key(e), e]));
    const after = new Map(before);
    for (const e of entries) if (on) after.set(key(e), e); else after.delete(key(e));
    if (after.size === before.size) return c;
    changed = true;
    return withTurned(c, [...after.values()]);
  });
  const nextTrims = design.trims?.map((t): Trim => {
    if (!trims.has(t.id) || !!t.turned === on) return t;
    changed = true;
    const { turned: _, ...rest } = t;
    return on ? { ...rest, turned: true } : rest;
  });
  if (!changed) return design;
  return nextTrims ? { ...design, cabinets, trims: nextTrims } : { ...design, cabinets };
}

function withTurned(c: Cabinet, entries: PieceRef[]): Cabinet {
  const { turned: _, ...rest } = c;
  return entries.length ? { ...rest, turned: entries.sort((a, b) => (key(a) < key(b) ? -1 : 1)) } : rest;
}

/** `to` with the turned pieces of `from`, by cabinet and trim id: a rework by a model, which knows nothing of them. */
export function carryTurned<T extends Pick<Design, "cabinets" | "trims">>(from: Pick<Design, "cabinets" | "trims">, to: T): T {
  const cabs = new Map(from.cabinets.map((c) => [c.id, c.turned]));
  const trims = new Set((from.trims ?? []).filter((t) => t.turned).map((t) => t.id));
  if (!trims.size && ![...cabs.values()].some((t) => t?.length)) return to;
  const out = { ...to, cabinets: to.cabinets.map((c) => { const t = cabs.get(c.id); return t?.length ? { ...c, turned: t } : c; }) };
  if (to.trims) out.trims = to.trims.map((t) => (trims.has(t.id) ? { ...t, turned: true } : t));
  return out;
}

/** `design` without its turned pieces: how a model sees it. */
export function withoutTurned(design: Design): Design {
  if (!design.cabinets.some((c) => c.turned) && !design.trims?.some((t) => t.turned)) return design;
  const out: Design = { ...design, cabinets: design.cabinets.map((c) => withTurned(c, [])) };
  if (design.trims) out.trims = design.trims.map(({ turned: _, ...t }) => t as Trim);
  return out;
}

/** Drops the entries no piece of `parts` (the design's own build) answers to: pieces removed by later edits. */
export function pruneTurned(design: Design, parts: readonly Pick<PartLine, "role" | "sources">[]): Design {
  if (!design.cabinets.some((c) => c.turned)) return design;
  const alive = new Set(parts.flatMap((p) => p.sources.map((source) => key({ source, role: p.role }))));
  let changed = false;
  const cabinets = design.cabinets.map((c) => {
    if (!c.turned) return c;
    const keys = turnedKeys({}, c);
    const kept = c.turned.filter((_, i) => alive.has(keys[i]!));
    if (kept.length === c.turned.length) return c;
    changed = true;
    return withTurned(c, kept);
  });
  return changed ? { ...design, cabinets } : design;
}

/** A mirrored cabinet's turned pieces: what was left is right. `uprights`: how many it has. */
export function mirrorTurned(turned: readonly PieceRef[], uprights: number): PieceRef[] {
  return turned.map((e) => ({
    ...e,
    source: e.source
      .replace(/^side([LR])$/, (_, s) => `side${s === "L" ? "R" : "L"}`)
      .replace(/\/door([LR])$/, (_, s) => `/door${s === "L" ? "R" : "L"}`)
      .replace(/^upright(\d+)$/, (_, n) => `upright${uprights + 1 - Number(n)}`),
  }));
}
