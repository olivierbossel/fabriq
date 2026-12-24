import type { Cabinet, Design, Trim } from "./design.ts";
import type { PartEdges, PartLine, RawPart } from "./parts.ts";
import { ownersOf, pieceKey, pieceOfEntry, withTurned, type PieceRef } from "./pieces.ts";
import { unitSource } from "./trims.ts";
import { turnRounded } from "./corners.ts";
import { turnCuts } from "./depth-corners.ts";

/**
 * The grain of a piece. A piece's length IS its grain direction, everywhere: the parts list, the cutting plan, the 3D
 * views and the exports. Every role has its usual one (a door's height, a drawer front's width); turning the grain of a
 * piece swaps its length and width, and the piece stays where it is.
 *
 * The design keeps the turned pieces with what owns them (pieces.ts).
 */

/** Keys of the turned pieces that cabinet `cab` derives (its own, and the trims, which any cabinet may carry). */
export function turnedKeys(design: Pick<Design, "trims">, cab: Pick<Cabinet, "id" | "turned">): string[] {
  return [
    ...(cab.turned ?? []).map((e) => pieceKey(pieceOfEntry(cab.id, e))),
    ...(design.trims ?? []).filter((t) => t.turned).map((t) => pieceKey({ source: unitSource(t.id), role: t.kind })),
  ];
}

export const isTurned = (keys: readonly string[] | undefined, p: PieceRef): boolean => !!keys?.includes(pieceKey(p));

/** Glass has no grain, a sloped top keeps its length along the slope (its two ends are cut at the angle), and a bent piece along its bends. */
export const canTurn = (p: Pick<RawPart, "cuts"> & Partial<Pick<RawPart, "bends" | "curve">>, boardKind: string | undefined): boolean =>
  boardKind !== "glass" && !p.cuts?.some((c) => c.at === "ends") && !p.bends && !p.curve;

type Turnable = Pick<RawPart, "length" | "width" | "edges" | "cuts" | "turned"> & Partial<Pick<RawPart, "rounded" | "cornerCuts">>;

const swapEdges = (e: PartEdges): PartEdges => ({ length1: e.width1, length2: e.width2, width1: e.length1, width2: e.length2 });

/** The same piece with its length and width swapped, and all that refers to them. Applied twice, the piece itself. */
export function turnPart<T extends Turnable>(p: T): T {
  const { turned, ...rest } = p;
  const out = { ...rest, length: p.width, width: p.length, edges: swapEdges(p.edges) } as T;
  if (p.cuts) out.cuts = p.cuts.map((c) => (c.at === "ends" ? c : { ...c, at: c.at === "end" ? "edge" : "end" }));
  if (p.rounded) out.rounded = turnRounded(p.rounded);
  if (p.cornerCuts) out.cornerCuts = turnCuts(p.cornerCuts);
  if (!turned) out.turned = true;
  return out;
}

/** A line with the length and width its role usually has: what the joints, the grooves and the drawer boxes go by. */
export const unturned = (line: PartLine): PartLine => (line.turned ? turnPart(line) : line);

/** Turns the grain of `pieces` (`on`), or gives them back their usual one. The design itself when nothing changes. */
export function setTurned(design: Design, pieces: readonly PieceRef[], on: boolean): Design {
  const { cabinets: byCabinet, trims } = ownersOf(pieces);
  let changed = false;
  const cabinets = design.cabinets.map((c) => {
    const entries = byCabinet.get(c.id);
    if (!entries) return c;
    const before = new Map((c.turned ?? []).map((e) => [pieceKey(e), e]));
    const after = new Map(before);
    for (const e of entries) if (on) after.set(pieceKey(e), e); else after.delete(pieceKey(e));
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
