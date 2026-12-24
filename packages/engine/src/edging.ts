import { EDGE_SIDES, type Cabinet, type Design, type EdgeChoice, type EdgeRule, type EdgeSide } from "./design.ts";
import type { PartEdges, PartRole } from "./parts.ts";
import { pieceKey, pieceOfEntry } from "./pieces.ts";
import type { CompanyProfile } from "./profile.ts";
import { unitSource } from "./trims.ts";

/**
 * Which edges of a piece are banded, and with which band.
 *
 * An edge is named in the piece's own frame before any grain turn (`PartEdges`): `length1` is the front edge of a carcass
 * board, `length2` its back edge, `width1` / `width2` its two ends. Turning the grain swaps them with the sides
 * (grain.ts), so the same physical edges stay banded.
 *
 * What a piece gets, in this order:
 * 1. its kind's rule: the workshop's (`construction.edging`), else the built-in one below;
 * 2. the automatic cases: the back edge of a double-sided cabinet's boards, the overhanging sides of a top on the sides,
 *    and nothing on glass or on the rear plinth board;
 * 3. the piece's own choice in the design (`Cabinet.edges`, a trim's `edges`), edge by edge.
 */

const FRONT_EDGE: Record<EdgeSide, EdgeChoice> = { length1: "carcass", length2: "none", width1: "none", width2: "none" };
const ALL_FRONT: Record<EdgeSide, EdgeChoice> = { length1: "front", length2: "front", width1: "front", width2: "front" };
const NONE: Record<EdgeSide, EdgeChoice> = { length1: "none", length2: "none", width1: "none", width2: "none" };

/** The edges each kind of piece gets when the workshop says nothing. */
export const BUILT_IN_EDGING: Readonly<Record<PartRole, Readonly<Record<EdgeSide, EdgeChoice>>>> = {
  side: FRONT_EDGE,
  top: FRONT_EDGE,
  bottom: FRONT_EDGE,
  upright: FRONT_EDGE,
  corner_block: NONE,
  bent_corner: FRONT_EDGE,
  hinge_post: FRONT_EDGE,
  divider: FRONT_EDGE,
  fixed_shelf: FRONT_EDGE,
  adjustable_shelf: FRONT_EDGE,
  glass_shelf: NONE,
  pullout_shelf: FRONT_EDGE,
  back: NONE,
  plinth: FRONT_EDGE,
  filler: ALL_FRONT,
  fascia: ALL_FRONT,
  worktop: ALL_FRONT,
  door: ALL_FRONT,
  front_panel: ALL_FRONT,
  flap: ALL_FRONT,
  drawer_front: ALL_FRONT,
  drawer_side: FRONT_EDGE,
  drawer_box_end: FRONT_EDGE,
  drawer_bottom: NONE,
};

/** Carcass boards: a double-sided cabinet shows their back edge too. */
const CARCASS: ReadonlySet<PartRole> = new Set(["side", "top", "bottom", "upright", "divider", "fixed_shelf"]);

/** The rule of a kind of piece: the workshop's edges over the built-in ones. */
export function edgingRule(role: PartRole, profile: Pick<CompanyProfile, "construction">): Record<EdgeSide, EdgeChoice> {
  return { ...BUILT_IN_EDGING[role], ...definedOf(profile.construction.edging?.[role]) };
}

const definedOf = (rule: EdgeRule | undefined): EdgeRule =>
  Object.fromEntries(Object.entries(rule ?? {}).filter(([, v]) => v !== undefined)) as EdgeRule;

/** The band id a choice names, or null. */
export function bandOf(choice: EdgeChoice | undefined, profile: Pick<CompanyProfile, "construction">): string | null {
  if (choice === undefined || choice === "none") return null;
  if (choice === "carcass") return profile.construction.carcassEdgeId;
  if (choice === "front") return profile.construction.frontEdgeId;
  return choice.band;
}

/** What makes a piece's edges differ from its kind's rule. */
export interface EdgeCases {
  /** On a double-sided cabinet: carcass boards show their back edge. */
  doubleSided?: boolean;
  /** Sides of a top on the sides that stick out, banded as its front edge. */
  overhang?: Partial<Record<EdgeSide, boolean>>;
  /** Glass, or a board no one sees (the rear plinth): no band. */
  bare?: boolean;
}

/** The edges of a piece of kind `role`, from the rules and the automatic cases. */
export function edgesFor(role: PartRole, profile: Pick<CompanyProfile, "construction">, cases: EdgeCases = {}): PartEdges {
  if (cases.bare) return { length1: null, length2: null, width1: null, width2: null };
  const rule = edgingRule(role, profile);
  const out = Object.fromEntries(EDGE_SIDES.map((s) => [s, bandOf(rule[s], profile)])) as unknown as PartEdges;
  // The automatic edges take the band of the front edge, or the carcass band when the front edge has none.
  const auto = out.length1 ?? profile.construction.carcassEdgeId;
  if (cases.doubleSided && CARCASS.has(role) && out.length2 === null) out.length2 = auto;
  for (const s of EDGE_SIDES) if (cases.overhang?.[s] && out[s] === null) out[s] = auto;
  return out;
}

/** `edges` with the piece's own choice over them, edge by edge. */
export function withPieceEdges(edges: PartEdges, own: EdgeRule | undefined, profile: Pick<CompanyProfile, "construction">): PartEdges {
  if (!own) return edges;
  const out = { ...edges };
  for (const s of EDGE_SIDES) if (own[s] !== undefined) out[s] = bandOf(own[s], profile);
  return out;
}

/** The edges chosen for the pieces cabinet `cab` derives, by piece key: its own, and the trims' (any cabinet may carry one). */
export function pieceEdgesOf(design: Pick<Design, "trims">, cab: Pick<Cabinet, "id" | "edges">): Record<string, EdgeRule> {
  const out: Record<string, EdgeRule> = {};
  for (const e of cab.edges ?? []) out[pieceKey(pieceOfEntry(cab.id, e))] = e.edges;
  for (const t of design.trims ?? []) if (t.edges) out[pieceKey({ source: unitSource(t.id), role: t.kind })] = t.edges;
  return out;
}
