import { EDGE_SIDES, type EdgeChoice, type EdgeSide, type PartRole } from "@timbr/engine";

/**
 * How the edges of a piece are named and grouped in the interface. The engine names them in the piece's own frame
 * (`length1` the front edge of a carcass board, `length2` its back edge, `width1` / `width2` its ends, left then right on
 * a board lying left to right).
 */

export type SideFamily = "standing" | "lying" | "other";

const STANDING: readonly PartRole[] = ["side", "upright", "divider"];
const LYING: readonly PartRole[] = ["top", "bottom", "fixed_shelf", "adjustable_shelf", "glass_shelf", "pullout_shelf", "worktop"];

export const sideFamily = (role: PartRole): SideFamily => (STANDING.includes(role) ? "standing" : LYING.includes(role) ? "lying" : "other");

/** The kinds of piece in the rules table, by group, in the order a workshop thinks of them. */
export const EDGING_GROUPS = {
  carcass: ["side", "top", "bottom", "upright", "corner_block", "bent_corner", "hinge_post", "divider", "back"],
  shelves: ["fixed_shelf", "adjustable_shelf", "glass_shelf", "pullout_shelf"],
  fronts: ["door", "front_panel", "flap", "drawer_front"],
  drawers: ["drawer_side", "drawer_box_end", "drawer_bottom"],
  unit: ["plinth", "filler", "fascia", "worktop"],
} as const satisfies Record<string, readonly PartRole[]>;

export { EDGE_SIDES };
export type { EdgeSide };

/** A choice as the value of a select: "none", "carcass", "front", or "band:<id>". */
export const choiceValue = (c: EdgeChoice): string => (typeof c === "object" ? `band:${c.band}` : c);
export const choiceOf = (v: string): EdgeChoice => (v.startsWith("band:") ? { band: v.slice(5) } : (v as "none" | "carcass" | "front"));
export const sameChoice = (a: EdgeChoice | undefined, b: EdgeChoice | undefined) => (a === undefined || b === undefined ? a === b : choiceValue(a) === choiceValue(b));

/** The band a choice puts on an edge, or null. */
export const bandIdOf = (c: EdgeChoice, construction: { carcassEdgeId: string; frontEdgeId: string }): string | null =>
  c === "none" ? null : c === "carcass" ? construction.carcassEdgeId : c === "front" ? construction.frontEdgeId : c.band;
