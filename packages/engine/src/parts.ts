import type { Bend, Rounded } from "./corners.ts";
import type { CornerCuts } from "./depth-corners.ts";
/** Part roles, in the order parts are listed within a cabinet. */
export const PART_ROLES = [
  "side",
  "top",
  "bottom",
  "upright",
  "corner_block",
  "bent_corner",
  "hinge_post",
  "divider",
  "fixed_shelf",
  "adjustable_shelf",
  "glass_shelf",
  "pullout_shelf",
  "back",
  "plinth",
  "filler",
  "fascia",
  "worktop",
  "door",
  "front_panel",
  "flap",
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
  /** Cut-outs through the part (holes for sockets or cables, the skirting notch); only present when there are any. */
  cutouts?: number;
}

/**
 * A cut at an angle instead of square (shaped-units). The piece's `length` and `width` stay its long-point sizes: the
 * rectangle it is cut from.
 * - `at`: across the length at one end (`end`), at both ends, parallel (`ends`), or along one long edge (`edge`);
 * - `kind`: `face`, the edge runs at the angle across the face (the piece is a trapezoid); `bevel`, the edge is tilted
 *   through the thickness (the faces stay rectangles);
 * - `angle`: degrees off square, to 0.1°;
 * - `short`: the size left at the short side of the cut: the length along the shorter long edge (a face cut at an end),
 *   the width at the shorter end (a face cut along an edge), or the length of the shorter face (a bevel).
 */
export interface AngledCut {
  at: "end" | "ends" | "edge";
  kind: "face" | "bevel";
  angle: number;
  short: number;
}

/** One physical piece, before merging. */
export interface RawPart {
  cabinetId: string;
  role: PartRole;
  boardId: string;
  /** Texture the piece is cut in, when the design gives it another one than its board's (`partDecor`). */
  decor?: string;
  /** Main axis in mm: the grain direction when the board has one. */
  length: number;
  width: number;
  thickness: number;
  grain: "length" | "none";
  /** The piece's grain was turned in the design: its length and width are swapped from its role's usual ones (grain.ts). */
  turned?: true;
  edges: PartEdges;
  operations: PartOperations;
  /** Cuts at an angle (a piece under a sloped top); absent on rectangular pieces. */
  cuts?: AngledCut[];
  /**
   * A kerf-bent piece (corners.ts): the boards that meet in kerf-bent corners, one flat piece, bent where it says;
   * `length` is its flat length. Absent on flat pieces.
   */
  bends?: Bend[];
  /** Rounded corners of the piece seen on its face, radius by corner in its own frame (corners.ts `Rounded`). */
  rounded?: Rounded;
  /** Corners cut away to clear the curves of a cabinet rounded in its depth, in the piece's own frame (depth-corners.ts). */
  cornerCuts?: CornerCuts;
  /** A rounded corner piece (a solid block or a bent plywood shell): its outside radius. */
  curve?: { radius: number };
  /** Design path the part comes from, for example "c1/col0/sec1/door" (cabinet / column / compartment / piece). */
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
  /** What the item does (hinge, slide, foot…), when the engine knows it. */
  role?: string;
  /** Per piece (a door, a drawer, the cabinet): its quantity, and the rule's when the design overrides it. */
  pieces?: Array<{ source: string; quantity: number; rule?: number }>;
}
