import { EDGE_SIDES, pieceEdges, setPieceEdges, trimIdOfSource, type Build, type CompanyProfile, type Design, type EdgeChoice, type EdgeRule, type EdgeSide, type PartEdges, type PieceRef } from "@timbr/engine";

/**
 * The edges of single pieces, as the editor shows and changes them. They are named in the piece's own frame (before
 * any grain turn), as the engine keeps them, so a turned piece keeps the same physical edges.
 */

type Parts = Pick<Build, "parts">;
type Bands = Pick<CompanyProfile, "construction">;

/** The parts list's edges of a line, back in the piece's own frame. */
const ownFrame = (e: PartEdges, turned: boolean | undefined): PartEdges =>
  turned ? { length1: e.width1, length2: e.width2, width1: e.length1, width2: e.length2 } : e;

/** A band on an edge, as a choice: the workshop's carcass or front band when it is one of them. */
const choiceOfBand = (id: string | null, profile: Bands): EdgeChoice =>
  id === null ? "none" : id === profile.construction.carcassEdgeId ? "carcass" : id === profile.construction.frontEdgeId ? "front" : { band: id };

export interface PieceEdgeState {
  /** The choice on each edge now: the piece's own, else what the rules gave it. */
  choices: Record<EdgeSide, EdgeChoice>;
  /** The piece has edges of its own. */
  own: boolean;
}

/** What the first of `pieces` has on each edge, and whether it chose that itself. Null when it is not in the build. */
export function pieceEdgeState(design: Design, profile: Bands, build: Parts, pieces: readonly PieceRef[]): PieceEdgeState | null {
  const p = pieces[0];
  const line = p && build.parts.find((l) => l.role === p.role && l.sources.includes(p.source));
  if (!p || !line) return null;
  const edges = ownFrame(line.edges, line.turned);
  const own = pieceEdges(design, p);
  const choices = Object.fromEntries(EDGE_SIDES.map((s) => [s, own?.[s] ?? choiceOfBand(edges[s], profile)])) as Record<EdgeSide, EdgeChoice>;
  return { choices, own: !!own };
}

/** `pieces` with `choice` on edge `side`, and the others as they are now: all four become the pieces' own. */
export function setPieceEdge(design: Design, profile: Bands, build: Parts, pieces: readonly PieceRef[], side: EdgeSide, choice: EdgeChoice): Design {
  const state = pieceEdgeState(design, profile, build, pieces);
  if (!state) return design;
  const rule: EdgeRule = { ...state.choices, [side]: choice };
  return setPieceEdges(design, pieces, rule);
}

/** Gives `pieces` back the workshop's rules. */
export const followRules = (design: Design, pieces: readonly PieceRef[]): Design => setPieceEdges(design, pieces, null);

/**
 * Every piece of the same kind as `piece` in its cabinet (a piece of the unit has none beside itself): what "Every … of
 * the cabinet" applies to.
 */
export function kindInCabinet(build: Parts, piece: PieceRef): PieceRef[] {
  if (trimIdOfSource(piece.source) !== null) return [piece];
  const cabinet = piece.source.slice(0, piece.source.indexOf("/") + 1);
  const out = new Map<string, PieceRef>();
  for (const l of build.parts) {
    if (l.role !== piece.role) continue;
    for (const source of l.sources) if (source.startsWith(cabinet) && trimIdOfSource(source) === null) out.set(source, { source, role: l.role });
  }
  return [...out.values()];
}
