import type { Cabinet, Design, EdgeRule, Finish, MaterialSlot, PieceEdges, PieceFinish, Trim } from "./design.ts";
import type { PartLine, PartRole } from "./parts.ts";
import { refOfPath, type DesignRef } from "./tree.ts";
import { plinthCabinet, plinthId, trimIdOfSource, unitSource } from "./trims.ts";

/**
 * What the design says of single pieces: the ones whose grain is turned (grain.ts) and the ones with a texture of their
 * own. A cabinet lists its own pieces (`turned`, `finishes`), their sources without the cabinet's id, so a copy or a new
 * id keeps them; a fascia or a filler carries its own flag and finish. Both lists live and die with the pieces: a mirror
 * swaps their sides, a rework by a model carries them over, and the entries of pieces that are gone are dropped.
 */

/** The pieces one source and role name: the piece itself, or both sides of a drawer box. */
export interface PieceRef {
  /** Design path of the piece, as in the parts list ("c1/col0/sec1/door"). */
  source: string;
  role: PartRole;
}

const PLINTH_FRONT = "plinthFront";
export const pieceKey = (p: PieceRef): string => `${p.role}|${p.source}`;

/** The entry of a cabinet's piece in its lists, with the cabinet's id. Null for a trim or a foreign source. */
function cabinetEntry(p: PieceRef): { cabinetId: string; entry: PieceRef } | null {
  const unit = trimIdOfSource(p.source);
  if (unit !== null) {
    const cabinetId = plinthCabinet(unit);
    return cabinetId === null ? null : { cabinetId, entry: { source: PLINTH_FRONT, role: p.role } };
  }
  const slash = p.source.indexOf("/");
  return slash < 0 ? null : { cabinetId: p.source.slice(0, slash), entry: { source: p.source.slice(slash + 1), role: p.role } };
}

/** The piece an entry of cabinet `cabinetId` names, with its full source. */
export const pieceOfEntry = (cabinetId: string, e: PieceRef): PieceRef =>
  ({ source: e.source === PLINTH_FRONT ? unitSource(plinthId(cabinetId)) : `${cabinetId}/${e.source}`, role: e.role });

/** Pieces sorted by what owns them: the entries of each cabinet, and the trims. */
export function ownersOf(pieces: readonly PieceRef[]): { cabinets: Map<string, PieceRef[]>; trims: Set<string> } {
  const trims = new Set<string>();
  const cabinets = new Map<string, PieceRef[]>();
  for (const p of pieces) {
    const own = cabinetEntry(p);
    if (own) cabinets.set(own.cabinetId, [...(cabinets.get(own.cabinetId) ?? []), own.entry]);
    else trims.add(trimIdOfSource(p.source) ?? "");
  }
  return { cabinets, trims };
}

const sorted = <T extends PieceRef>(entries: readonly T[]): T[] => [...entries].sort((a, b) => (pieceKey(a) < pieceKey(b) ? -1 : 1));

export function withTurned(c: Cabinet, entries: readonly PieceRef[]): Cabinet {
  const { turned: _, ...rest } = c;
  return entries.length ? { ...rest, turned: sorted(entries) } : rest;
}

function withFinishes(c: Cabinet, entries: readonly PieceFinish[]): Cabinet {
  const { finishes: _, ...rest } = c;
  return entries.length ? { ...rest, finishes: sorted(entries) } : rest;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Gives `pieces` a finish of their own, or (undefined) back their group's. The design itself when nothing changes. */
export function setPieceFinish(design: Design, pieces: readonly PieceRef[], finish: Finish | undefined): Design {
  const { cabinets: byCabinet, trims } = ownersOf(pieces);
  let changed = false;
  const cabinets = design.cabinets.map((c) => {
    const entries = byCabinet.get(c.id);
    if (!entries) return c;
    const after = new Map((c.finishes ?? []).map((e) => [pieceKey(e), e]));
    for (const e of entries) if (finish) after.set(pieceKey(e), { ...e, finish }); else after.delete(pieceKey(e));
    const next = withFinishes(c, [...after.values()]);
    if (same(next.finishes, c.finishes)) return c;
    changed = true;
    return next;
  });
  const nextTrims = design.trims?.map((t): Trim => {
    if (!trims.has(t.id) || same(t.finish, finish)) return t;
    changed = true;
    const { finish: _, ...rest } = t;
    return finish ? { ...rest, finish } : rest;
  });
  if (!changed) return design;
  return nextTrims ? { ...design, cabinets, trims: nextTrims } : { ...design, cabinets };
}

function withEdges(c: Cabinet, entries: readonly PieceEdges[]): Cabinet {
  const { edges: _, ...rest } = c;
  return entries.length ? { ...rest, edges: sorted(entries) } : rest;
}

/** Gives `pieces` edges of their own (edging.ts), or (null) back their kind's rule. The design itself when nothing changes. */
export function setPieceEdges(design: Design, pieces: readonly PieceRef[], edges: EdgeRule | null): Design {
  const { cabinets: byCabinet, trims } = ownersOf(pieces);
  const own = edges && Object.values(edges).some((v) => v !== undefined) ? edges : null;
  let changed = false;
  const cabinets = design.cabinets.map((c) => {
    const entries = byCabinet.get(c.id);
    if (!entries) return c;
    const after = new Map((c.edges ?? []).map((e) => [pieceKey(e), e]));
    for (const e of entries) if (own) after.set(pieceKey(e), { ...e, edges: own }); else after.delete(pieceKey(e));
    const next = withEdges(c, [...after.values()]);
    if (same(next.edges, c.edges)) return c;
    changed = true;
    return next;
  });
  const nextTrims = design.trims?.map((t): Trim => {
    if (!trims.has(t.id) || same(t.edges, own ?? undefined)) return t;
    changed = true;
    const { edges: _, ...rest } = t;
    return own ? { ...rest, edges: own } : rest;
  });
  if (!changed) return design;
  return nextTrims ? { ...design, cabinets, trims: nextTrims } : { ...design, cabinets };
}

/** The edges a piece has of its own, if any. */
export function pieceEdges(design: Pick<Design, "cabinets" | "trims">, p: PieceRef): EdgeRule | undefined {
  const own = cabinetEntry(p);
  if (!own) return design.trims?.find((t) => t.id === trimIdOfSource(p.source))?.edges;
  return design.cabinets.find((c) => c.id === own.cabinetId)?.edges?.find((e) => pieceKey(e) === pieceKey(own.entry))?.edges;
}

/** The finish a piece has of its own, if any. */
export function pieceFinish(design: Pick<Design, "cabinets" | "trims">, p: PieceRef): Finish | undefined {
  const own = cabinetEntry(p);
  if (!own) return design.trims?.find((t) => t.id === trimIdOfSource(p.source))?.finish;
  return design.cabinets.find((c) => c.id === own.cabinetId)?.finishes?.find((e) => pieceKey(e) === pieceKey(own.entry))?.finish;
}

/** Every piece with a finish of its own. */
export function finishedPieces(design: Pick<Design, "cabinets" | "trims">): PieceRef[] {
  return [
    ...design.cabinets.flatMap((c) => (c.finishes ?? []).map((e) => pieceOfEntry(c.id, e))),
    ...(design.trims ?? []).filter((t) => t.finish).map((t) => ({ source: unitSource(t.id), role: t.kind })),
  ];
}

/**
 * What a piece takes its board and finish from: what its source names, or for a piece of the unit the cabinet that
 * carries it (the fascia's or the worktop's first one, the filler's, the plinth board's).
 */
export function pieceCarrier(design: Pick<Design, "cabinets" | "trims">, source: string): DesignRef | null {
  const trimId = trimIdOfSource(source);
  if (trimId === null) return refOfPath(design, source);
  const t = design.trims?.find((x) => x.id === trimId);
  const cabinetId = t ? (t.kind === "fascia" ? t.from : t.kind === "worktop" ? t.cabinets[0]! : t.cabinet) : plinthCabinet(trimId);
  return cabinetId !== null && design.cabinets.some((c) => c.id === cabinetId) ? { cabinetId } : null;
}

/** The material slot a part role takes its board and finish from. */
export function slotOfRole(role: PartRole): MaterialSlot {
  switch (role) {
    case "door": case "front_panel": case "flap": case "drawer_front": case "filler": case "fascia": return "front";
    case "back": return "back";
    case "drawer_side": case "drawer_box_end": case "drawer_bottom": return "drawerBox";
    case "adjustable_shelf": case "pullout_shelf": return "shelf";
    case "glass_shelf": return "glass";
    default: return "carcass";
  }
}

/**
 * `to` with the turned pieces and the piece finishes of `from`, by cabinet and trim id: a rework by a model, which knows
 * nothing of them.
 */
export function carryPieces<T extends Pick<Design, "cabinets" | "trims">>(from: Pick<Design, "cabinets" | "trims">, to: T): T {
  const cabs = new Map(from.cabinets.filter((c) => c.turned?.length || c.finishes?.length || c.edges?.length).map((c) => [c.id, c]));
  const trims = new Map((from.trims ?? []).filter((t) => t.turned || t.finish || t.edges).map((t) => [t.id, t]));
  if (!trims.size && !cabs.size) return to;
  const own = (o: { turned?: unknown; finish?: unknown; finishes?: unknown; edges?: unknown } | undefined) =>
    Object.fromEntries((["turned", "finish", "finishes", "edges"] as const).flatMap((k) => (o?.[k] ? [[k, o[k]]] : [])));
  const out = { ...to, cabinets: to.cabinets.map((c) => (cabs.has(c.id) ? { ...c, ...own(cabs.get(c.id)) } : c)) };
  if (to.trims) out.trims = to.trims.map((t) => (trims.has(t.id) ? { ...t, ...own(trims.get(t.id)) } as Trim : t));
  return out;
}

/** `design` without its turned pieces, piece finishes and piece edges: how a model sees it. */
export function withoutPieces(design: Design): Design {
  if (!design.cabinets.some((c) => c.turned || c.finishes || c.edges) && !design.trims?.some((t) => t.turned || t.finish || t.edges)) return design;
  const out: Design = { ...design, cabinets: design.cabinets.map((c) => withEdges(withFinishes(withTurned(c, []), []), [])) };
  if (design.trims) out.trims = design.trims.map(({ turned: _, finish: __, edges: ___, ...t }) => t as Trim);
  return out;
}

/** Drops the entries no piece of `parts` (the design's own build) answers to: pieces removed by later edits. */
export function prunePieces(design: Design, parts: readonly Pick<PartLine, "role" | "sources">[]): Design {
  if (!design.cabinets.some((c) => c.turned || c.finishes || c.edges)) return design;
  const alive = new Set(parts.flatMap((p) => p.sources.map((source) => pieceKey({ source, role: p.role }))));
  let changed = false;
  const cabinets = design.cabinets.map((c) => {
    const lives = (e: PieceRef) => alive.has(pieceKey(pieceOfEntry(c.id, e)));
    let out = c;
    if (c.turned && !c.turned.every(lives)) out = withTurned(out, c.turned.filter(lives));
    if (c.finishes && !c.finishes.every(lives)) out = withFinishes(out, c.finishes.filter(lives));
    if (c.edges && !c.edges.every(lives)) out = withEdges(out, c.edges.filter(lives));
    if (out !== c) changed = true;
    return out;
  });
  return changed ? { ...design, cabinets } : design;
}

/** The entries of a mirrored cabinet: what was left is right. `uprights`: how many it has. */
export function mirrorPieces<T extends PieceRef>(entries: readonly T[], uprights: number): T[] {
  return entries.map((e) => ({
    ...e,
    source: e.source
      .replace(/^side([LR])$/, (_, s) => `side${s === "L" ? "R" : "L"}`)
      .replace(/\/door([LR])$/, (_, s) => `/door${s === "L" ? "R" : "L"}`)
      .replace(/^upright(\d+)$/, (_, n) => `upright${uprights + 1 - Number(n)}`),
  }));
}
