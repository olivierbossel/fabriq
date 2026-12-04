/** Part roles, in the order parts are listed within a cabinet. */
export const PART_ROLES = [
  "side",
  "top",
  "bottom",
  "upright",
  "fixed_shelf",
  "adjustable_shelf",
  "back",
  "plinth",
  "door",
  "drawer_front",
  "drawer_side",
  "drawer_box_end",
  "drawer_bottom",
] as const;
export type PartRole = (typeof PART_ROLES)[number];

/**
 * Edge band per side, or null. `length1`/`length2` are the two long sides (along `length`),
 * `width1`/`width2` the two short sides. `length1` is the visible front edge of carcass parts.
 */
export interface PartEdges {
  length1: string | null;
  length2: string | null;
  width1: string | null;
  width2: string | null;
}

export interface PartOperations {
  /** Drilled holes: connectors, shelf pins, hinge plates, slide screws, handles. */
  holes: number;
  /** 35 mm hinge cup holes. */
  hingeCups: number;
  /** Grooves (back panels, drawer bottoms). */
  grooves: number;
}

/** One physical piece, before merging. */
export interface RawPart {
  cabinetId: string;
  role: PartRole;
  boardId: string;
  /** Main axis in mm: the grain direction when the board has one. */
  length: number;
  width: number;
  thickness: number;
  grain: "length" | "none";
  edges: PartEdges;
  operations: PartOperations;
  /** Design path the part comes from, for example "c1/col0/sec1/door". */
  source: string;
}

/** A parts-list line: identical raw parts merged with a quantity. */
export interface PartLine extends Omit<RawPart, "source"> {
  /** Stable line id, "P01", "P02", ... */
  id: string;
  quantity: number;
  sources: string[];
}

export const HARDWARE_ORDER = ["hinge", "slide", "shelf_pin", "connector", "foot", "handle", "other"] as const;

export interface HardwareLine {
  cabinetId: string;
  hardwareId: string;
  kind: (typeof HARDWARE_ORDER)[number];
  quantity: number;
  sources: string[];
}
