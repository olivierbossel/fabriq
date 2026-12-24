import { HARDWARE_ROLES } from "./hardware-catalog.ts";
import { z } from "zod";
import { PART_ROLES } from "./parts.ts";
import type { DesignV1Input } from "./design-v1.ts";

/**
 * Furniture description, version 2: what the customer wants, independent of how a workshop builds it.
 *
 * A design holds cabinets. Each cabinet has columns left to right, separated by full-height uprights, and each column
 * holds a tree of compartments: a compartment is a leaf (an opening that holds elements) or is split along the height
 * (children bottom to top, separated by fixed shelves) or along the width (children left to right, separated by
 * vertical dividers). A front (door, flap, panel) sits on any compartment and covers all of it, so a door spans several
 * slots by sitting on the compartment that holds them.
 *
 * Every column, compartment and element has an id, stable across edits: parts, messages and the editor's selection
 * point to them through design paths such as `c1/col0/sec1/shelf0` (cabinet id / column id / compartment id / element
 * id). Ids are unique among their siblings' kind: columns within a cabinet, compartments within a column, elements
 * within a compartment.
 *
 * Materials and handles are optional at every level (design defaults, cabinet, column, compartment, element or front)
 * and fall back to the level above, then to the company profile.
 *
 * All lengths are in mm. Version 1 designs (`design-v1.ts`) are migrated by `migrateDesign`.
 */

export const SUPPORTED_SCHEMA_VERSION = 2 as const;

/** Ids end up in design paths, which use "/" as separator. */
const IdSchema = z.string().min(1).regex(/^[^/]+$/, { message: "may not contain /" });

/* Materials and handles ------------------------------------------------------------------------- */

/** How a board looks in the 3D view: a texture, its roughness and a tint. */
export const FinishSchema = z.object({
  /**
   * Texture: a built-in set of the app (`oak`, `walnut`) or a texture of the user's library (`tex_` + 12 hex digits,
   * see `textures.ts`).
   */
  textureId: z.string().min(1).max(64).optional(),
  /** Quarter turn of the texture on the part (degrees), on top of the texture's grain direction. */
  rotation: z.union([z.literal(0), z.literal(90)]).optional(),
  /** Scale factor of the texture's tile (1 = its real size). */
  scale: z.number().min(0.1).max(10).optional(),
  /** PBR roughness, 0 (mirror) to 1 (matt). */
  roughness: z.number().min(0).max(1).optional(),
  /** Colour multiplied with the texture, #rrggbb. */
  tint: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  /**
   * The texture has a grain: its pieces keep their direction on the sheet. Stored when the texture is chosen, so that the
   * cutting plan is the same on a computer whose library does not have the texture.
   */
  grain: z.boolean().optional(),
});
export type Finish = z.infer<typeof FinishSchema>;

/** A board of the company profile, optionally with a finish that overrides the board's own for display. */
export const MaterialRefSchema = z.object({
  boardId: z.string().min(1),
  finish: FinishSchema.optional(),
});
export type MaterialRef = z.infer<typeof MaterialRefSchema>;

/** What a material applies to. */
export const MATERIAL_SLOTS = ["carcass", "shelf", "front", "back", "drawerBox", "glass"] as const;
export type MaterialSlot = (typeof MATERIAL_SLOTS)[number];

/**
 * Materials set at one level, by slot. `carcass`: sides, top, bottom, uprights, dividers, fixed shelves, plinth;
 * `shelf`: adjustable and pull-out shelves (falls back to `carcass` at the same level); `front`: doors, flaps, panels,
 * drawer fronts, fillers; `back`: backs; `drawerBox`: drawer box sides and ends; `glass`: glass shelves and doors.
 */
export const MaterialsSchema = z.object({
  carcass: MaterialRefSchema.optional(),
  shelf: MaterialRefSchema.optional(),
  front: MaterialRefSchema.optional(),
  back: MaterialRefSchema.optional(),
  drawerBox: MaterialRefSchema.optional(),
  glass: MaterialRefSchema.optional(),
});
export type Materials = z.infer<typeof MaterialsSchema>;

/**
 * Moves a handle from where its preset puts it, mm: on doors `x` goes from the free edge towards the hinges (a left and
 * a right door with the same offset are mirrored), on flaps and drawers it goes right; `z` goes up. The handle stays on
 * its front (see `placeHandle`).
 */
export const HandleOffsetSchema = z.object({
  x: z.number().min(-2000).max(2000).optional(),
  z: z.number().min(-2000).max(2000).optional(),
});
export type HandleOffset = z.infer<typeof HandleOffsetSchema>;

/**
 * What opens a front: a handle model (a `handle` hardware of the profile, the profile's default when omitted), push to
 * open (a latch, no handle), pre-drilled holes only (the customer fits the handle) or nothing.
 */
export const HandleRefSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("model"),
    hardwareId: z.string().min(1).optional(),
    /** Finish of the handle model (display only), for example "steel", "black", "brass". */
    finish: z.string().min(1).optional(),
    /** Shape shown in the 3D view and the drawing (display only): a bar, a knob or an edge pull. Default: bar. */
    style: z.enum(["bar", "knob", "edge"]).optional(),
    /** Direction of a bar handle. Default: vertical on doors, horizontal on drawers and flaps. */
    orientation: z.enum(["vertical", "horizontal"]).optional(),
    /** Where on the front. Default: middle on doors, top on drawers. */
    position: z.enum(["top", "middle", "bottom"]).optional(),
    offset: HandleOffsetSchema.optional(),
  }),
  z.object({ kind: z.literal("push") }),
  z.object({ kind: z.literal("predrill"), hardwareId: z.string().min(1).optional(), offset: HandleOffsetSchema.optional() }),
  z.object({ kind: z.literal("none") }),
]);
export type HandleRef = z.infer<typeof HandleRefSchema>;

/** A hardware model (an id of the workshop's catalog or the standard one) per role: hinges, slides, lift systems… */
export const HardwareChoicesSchema = z.partialRecord(z.enum(HARDWARE_ROLES), z.string().min(1));
export type HardwareChoices = z.infer<typeof HardwareChoicesSchema>;

/* Elements -------------------------------------------------------------------------------------- */

const at = z.number().nonnegative().optional();

/**
 * A shelf. `at`: height of its centre above the compartment's clear bottom; shelves without one are spread evenly over
 * the compartment. Adjustable shelves rest on pins; fixed ones are joined to the boards left and right of them.
 */
export const ShelfElementSchema = z.object({
  id: IdSchema,
  type: z.literal("shelf"),
  at,
  mount: z.enum(["adjustable", "fixed"]).optional(),
  /** Half: half the depth, at the back. */
  depth: z.enum(["full", "half"]).optional(),
  glass: z.boolean().optional(),
  material: MaterialRefSchema.optional(),
});

/** A shelf on drawer slides. */
export const PulloutShelfElementSchema = z.object({
  id: IdSchema,
  type: z.literal("pullout_shelf"),
  at,
  material: MaterialRefSchema.optional(),
});

/** A clothes rail: fixed, fold-down (wardrobe lift) or pull-out. `at`: height above the compartment's bottom. */
export const RailElementSchema = z.object({
  id: IdSchema,
  type: z.literal("rail"),
  kind: z.enum(["fixed", "fold_down", "pull_out"]).optional(),
  at,
});

/**
 * Drawers stacked in the whole compartment, with equal fronts. `inner`: the fronts sit inside the opening (inset); a
 * drawer covered by a door is always inner. `runner`: the slide type, matched with the profile's slides.
 */
export const DrawersElementSchema = z.object({
  id: IdSchema,
  type: z.literal("drawers"),
  count: z.number().int().min(1).max(12).optional(),
  runner: z.enum(["standard", "soft_close", "push"]).optional(),
  /** Slide model: any length of a series (the length that fits is picked within the series). Default: the workshop's slides. */
  slide: z.object({ hardwareId: z.string().min(1).optional() }).optional(),
  inner: z.boolean().optional(),
  /** Front material (slot `front`). */
  material: MaterialRefSchema.optional(),
  boxMaterial: MaterialRefSchema.optional(),
  handle: HandleRefSchema.optional(),
});

/** A back panel in this compartment only, at the rear, in the middle of the depth or at the front. */
export const BackElementSchema = z.object({
  id: IdSchema,
  type: z.literal("back"),
  position: z.enum(["rear", "middle", "front"]).optional(),
  material: MaterialRefSchema.optional(),
});

/**
 * A hole through one of the panels around the compartment. `u`, `v`: centre of the hole on that panel's face, from the
 * compartment's corner: for `back`, from its left (u) and bottom (v); for `left` and `right`, from its front (u) and
 * bottom (v); for `top` and `bottom`, from its left (u) and front (v). `width` is the diameter of a round hole.
 */
export const CutoutElementSchema = z.object({
  id: IdSchema,
  type: z.literal("cutout"),
  panel: z.enum(["back", "left", "right", "top", "bottom"]),
  shape: z.enum(["round", "rect"]),
  width: z.number().positive(),
  /** Required for rectangles. */
  height: z.number().positive().optional(),
  u: z.number(),
  v: z.number(),
});

export const ElementSchema = z.discriminatedUnion("type", [
  ShelfElementSchema, PulloutShelfElementSchema, RailElementSchema, DrawersElementSchema, BackElementSchema, CutoutElementSchema,
]);
export type Element = z.infer<typeof ElementSchema>;
export type ElementType = Element["type"];
export type ShelfElement = z.infer<typeof ShelfElementSchema>;
export type PulloutShelfElement = z.infer<typeof PulloutShelfElementSchema>;
export type RailElement = z.infer<typeof RailElementSchema>;
export type DrawersElement = z.infer<typeof DrawersElementSchema>;
export type BackElement = z.infer<typeof BackElementSchema>;
export type CutoutElement = z.infer<typeof CutoutElementSchema>;

/* Fronts ---------------------------------------------------------------------------------------- */

export const FRONT_KINDS = ["hinged_left", "hinged_right", "double", "panel", "lift_up", "drop_down"] as const;
export type FrontKind = (typeof FRONT_KINDS)[number];

/**
 * A front covering the whole compartment it sits on. Hinged doors (left or right hinges, or a pair), a fixed panel
 * (clipped on), a lift-up door or a drop-down flap; `glass` makes it a glass door (single or double). Overlay fronts
 * cover half of the boards around the opening; inset fronts sit inside it. `opening`: standard (110°) or wide (165°)
 * hinges.
 */
export const FrontSchema = z.object({
  kind: z.enum(FRONT_KINDS),
  glass: z.boolean().optional(),
  position: z.enum(["overlay", "inset"]).optional(),
  opening: z.enum(["standard", "wide"]).optional(),
  material: MaterialRefSchema.optional(),
  handle: HandleRefSchema.optional(),
  /** Hinges of a door or flap: their model and count per leaf (default: the furniture's model, the workshop's count rule). */
  hinges: z.object({ hardwareId: z.string().min(1).optional(), count: z.number().int().min(1).max(8).optional() }).optional(),
  /** Lift system or stay of a lift-up door or drop-down flap (default: the furniture's model). */
  mechanism: z.object({ hardwareId: z.string().min(1).optional() }).optional(),
  /**
   * Where the front reaches a rounded corner of its cabinet (corners.ts), its own corner follows the curve (default);
   * false keeps it square, and it is then refused there if the curve is round inside.
   */
  followCurve: z.boolean().optional(),
});
export type Front = z.infer<typeof FrontSchema>;

/* Compartment tree ------------------------------------------------------------------------------ */

export type SplitAxis = "height" | "width";

export interface Compartment {
  id: string;
  /** Clear size along the parent's split axis (between boards). Omitted: shares the remaining space equally. */
  size?: number;
  /** Children bottom to top (`height`) or left to right (`width`); at least two. */
  split?: {
    along: SplitAxis;
    children: Compartment[];
    /** Material of the boards between the children (slot `carcass` when omitted). */
    divider?: MaterialRef;
  };
  /** Only on leaves. */
  elements?: Element[];
  front?: Front;
  materials?: Materials;
  handle?: HandleRef;
}

export const CompartmentSchema: z.ZodType<Compartment, Compartment> = z.lazy(() =>
  z.object({
    id: IdSchema,
    size: z.number().positive().optional(),
    split: z.object({
      along: z.enum(["height", "width"]),
      children: z.array(CompartmentSchema).min(2),
      divider: MaterialRefSchema.optional(),
    }).optional(),
    elements: z.array(ElementSchema).optional(),
    front: FrontSchema.optional(),
    materials: MaterialsSchema.optional(),
    handle: HandleRefSchema.optional(),
  }),
);

export const ColumnSchema = z.object({
  id: IdSchema,
  /** Clear width of the column (between boards). Omitted: shared equally. */
  width: z.number().positive().optional(),
  /**
   * Outside height of the column from the floor (base included), like the cabinet's: a column lower than the cabinet
   * gets its own top. At most the cabinet's height. Omitted: the cabinet's height.
   */
  height: z.number().positive().optional(),
  /**
   * Outside depth of the column, like the cabinet's: fronts stay aligned and a shallower column ends further forward,
   * with its own back. At most the cabinet's depth. Omitted: the cabinet's depth.
   */
  depth: z.number().positive().optional(),
  materials: MaterialsSchema.optional(),
  handle: HandleRefSchema.optional(),
  root: CompartmentSchema,
});
export type Column = z.infer<typeof ColumnSchema>;

/* Cabinet --------------------------------------------------------------------------------------- */

/**
 * Where a cabinet stands in the room: its left, front, floor corner at (x, y) in mm (x to the right, y towards the
 * wall), turned by `rotation` degrees about that corner (counter-clockwise seen from above). Without a placement,
 * cabinets stand side by side in design order.
 */
export const PlacementSchema = z.object({
  x: z.number(),
  y: z.number(),
  /**
   * Height of the cabinet's bottom above the floor: a unit hung on the wall (a kitchen wall unit) above the others.
   * Omitted: on the floor. A raised cabinet does not move the cabinets after it, and has no base unless it says so.
   */
  z: z.number().nonnegative().optional(),
  rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
  against: z.enum(["wall", "free"]).optional(),
});
export type Placement = z.infer<typeof PlacementSchema>;

/** The base: plinth boards (front one set back), feet, or none (sides to the floor). Omitted: the profile's. */
export const BaseSpecSchema = z.object({
  kind: z.enum(["plinth", "feet", "none"]),
  height: z.number().nonnegative().optional(),
  /** Plinth: front board set back from the carcass front; negative before it, up to the fronts (piece-depth.ts). */
  setback: z.number().min(-100).optional(),
  /** Plinth: its front board in the plane of the fronts, whatever their thickness; `setback` does not count then. */
  align: z.literal("fronts").optional(),
  /** Plinth: false when no front board stands under this cabinet (the plinth keeps its height). Omitted: there is one. */
  front: z.literal(false).optional(),
  /** Plinth: a new front board starts under this cabinet, even beside one on the same plinth (plinths.ts). */
  split: z.literal(true).optional(),
  /** Plinth: the board of the front board named after this cabinet; omitted, the carcass board. The rear board keeps it. */
  material: MaterialRefSchema.optional(),
  /** A notch at the back of the sides' bottom for a skirting board. */
  skirting: z.object({ height: z.number().positive(), depth: z.number().positive() }).optional(),
});
export type BaseSpec = z.infer<typeof BaseSpecSchema>;

/** Rounded corners of a board seen from above, radius in mm per corner (corners.ts). */
export const PlanCornersSchema = z.object({
  frontLeft: z.number().nonnegative().optional(),
  frontRight: z.number().nonnegative().optional(),
  backLeft: z.number().nonnegative().optional(),
  backRight: z.number().nonnegative().optional(),
});
export type PlanCorners = z.infer<typeof PlanCornersSchema>;
export const PLAN_CORNERS = ["frontLeft", "frontRight", "backLeft", "backRight"] as const;
export type PlanCorner = (typeof PLAN_CORNERS)[number];
/** The corners of a cabinet seen from the side, where the top or the bottom meets the front or the back. */
export const SIDE_CORNERS = ["topFront", "topBack", "bottomFront", "bottomBack"] as const;
export type SideCorner = (typeof SIDE_CORNERS)[number];

/**
 * How a rounded corner between two carcass boards is made (corners.ts): a solid block glued between them (`block`), the
 * board itself bent with saw kerfs on its inner face, so both boards are one piece (`kerf`), or a bent plywood shell
 * pressed in a mould or bought (`bent`).
 */
export const CORNER_METHODS = ["block", "kerf", "bent"] as const;
export type CornerMethod = (typeof CORNER_METHODS)[number];
/** The corners of a cabinet seen from the front, where the top or the bottom meets a side. */
export const CABINET_CORNERS = ["topLeft", "topRight", "bottomLeft", "bottomRight"] as const;
export type CabinetCorner = (typeof CABINET_CORNERS)[number];
/** One rounded corner: its outside radius in mm, and how it is made (omitted: the workshop's way). */
export const CornerSpecSchema = z.object({ radius: z.number().positive(), method: z.enum(CORNER_METHODS).optional() });
export type CornerSpec = z.infer<typeof CornerSpecSchema>;
export const CornersSchema = z.object({
  topLeft: CornerSpecSchema.optional(),
  topRight: CornerSpecSchema.optional(),
  bottomLeft: CornerSpecSchema.optional(),
  bottomRight: CornerSpecSchema.optional(),
});
export type Corners = z.infer<typeof CornersSchema>;
/** Rounded corners of a carcass seen from above: its vertical edges, where a side meets the front or the back (depth-corners.ts). */
export const PlanEdgesSchema = z.object({
  frontLeft: CornerSpecSchema.optional(),
  frontRight: CornerSpecSchema.optional(),
  backLeft: CornerSpecSchema.optional(),
  backRight: CornerSpecSchema.optional(),
});
export type PlanEdges = z.infer<typeof PlanEdgesSchema>;
/** Rounded corners of a carcass seen from the side: its edges running across, at the top and the bottom (depth-corners.ts). */
export const SideEdgesSchema = z.object({
  topFront: CornerSpecSchema.optional(),
  topBack: CornerSpecSchema.optional(),
  bottomFront: CornerSpecSchema.optional(),
  bottomBack: CornerSpecSchema.optional(),
});
export type SideEdges = z.infer<typeof SideEdgesSchema>;

/**
 * The top: a board between the sides (default), no top, or a board on the sides that overhangs them (any overhang
 * given). A top between the sides, or no top, can slope from one side to the other.
 */
export const TopSpecSchema = z.object({
  kind: z.enum(["board", "none"]),
  overhang: z.object({
    front: z.number().nonnegative().optional(),
    left: z.number().nonnegative().optional(),
    right: z.number().nonnegative().optional(),
    back: z.number().nonnegative().optional(),
  }).optional(),
  /**
   * A sloped top, for example under a roof slope: the top falls from the cabinet's height on one side to `height` on
   * the other. `low`: the lower side, seen from the front. `height`: the outside height from the floor at that side's
   * outer face, base included, lower than the cabinet's. Omitted: a level top.
   */
  slope: z.object({ low: z.enum(["left", "right"]), height: z.number().positive() }).optional(),
  /**
   * Rounded corners of the top board seen from above (cut on the CNC), radius in mm per corner. Only on a top that
   * overhangs the sides (corners.ts). Omitted: square corners.
   */
  plan: PlanCornersSchema.optional(),
});
export type TopSpec = z.infer<typeof TopSpecSchema>;
export type TopSlope = NonNullable<TopSpec["slope"]>;

/** The full back of the cabinet: in a groove (inset), nailed on the back edges (overlay) or none. Omitted: the profile's. */
export const BackSpecSchema = z.object({ kind: z.enum(["inset", "overlay", "none"]) });
export type BackSpec = z.infer<typeof BackSpecSchema>;

/**
 * The kinds of piece with a thickness of their own (board-thickness.ts): the sides, the top, the bottom, the uprights
 * between columns, the dividers inside a column (across or along it), the shelves and the back.
 */
export const THICKNESS_KINDS = ["side", "top", "bottom", "upright", "divider", "shelf", "back"] as const;
export type ThicknessKind = (typeof THICKNESS_KINDS)[number];
const mm = z.number().min(1).max(100);
export const ThicknessesSchema = z.object({ side: mm, top: mm, bottom: mm, upright: mm, divider: mm, shelf: mm, back: mm }).partial();
export type Thicknesses = z.infer<typeof ThicknessesSchema>;

/** The four edges of a piece, in its own frame before any grain turn (parts.ts `PartEdges`). */
export const EDGE_SIDES = ["length1", "length2", "width1", "width2"] as const;
export type EdgeSide = (typeof EDGE_SIDES)[number];
/**
 * The band on one edge (edging.ts): none, the workshop's carcass or front band (they follow `construction`), or a band of
 * the profile by its id.
 */
export const EdgeChoiceSchema = z.union([z.enum(["none", "carcass", "front"]), z.object({ band: z.string().min(1) })]);
export type EdgeChoice = z.infer<typeof EdgeChoiceSchema>;
/** Some edges of a piece; the others keep what they had. */
export const EdgeRuleSchema = z.object({
  length1: EdgeChoiceSchema.optional(),
  length2: EdgeChoiceSchema.optional(),
  width1: EdgeChoiceSchema.optional(),
  width2: EdgeChoiceSchema.optional(),
});
export type EdgeRule = z.infer<typeof EdgeRuleSchema>;
export const PieceEdgesSchema = z.object({ source: z.string().min(1), role: z.enum(PART_ROLES), edges: EdgeRuleSchema });
export type PieceEdges = z.infer<typeof PieceEdgesSchema>;

/** One piece of a cabinet with a finish of its own. */
export const PieceFinishSchema = z.object({ source: z.string().min(1), role: z.enum(PART_ROLES), finish: FinishSchema });
export type PieceFinish = z.infer<typeof PieceFinishSchema>;

export const CabinetSchema = z.object({
  id: z.string().min(1).regex(/^[^/]+$/, { message: "may not contain /" }),
  name: z.string().optional(),
  /**
   * Overall outside dimensions of the carcass: base included, fronts, fillers and overhangs excluded. With columns of
   * their own height or depth, the height and depth of the tallest and deepest column.
   */
  width: z.number(),
  height: z.number(),
  depth: z.number(),
  placement: PlacementSchema.optional(),
  /**
   * Where it stands front to back (see depth-position.ts): its back on the furniture's back line (`back`), or set back
   * from the front line. Omitted: its front on the front line, or the `placement.y` it has.
   */
  depthPosition: z.union([z.literal("back"), z.object({ setBack: z.number().min(0).max(2000) })]).optional(),
  base: BaseSpecSchema.optional(),
  top: TopSpecSchema.optional(),
  /**
   * Rounded corners seen from the front, where the top or the bottom meets a side (corners.ts): the top between the
   * sides, the bottom on feet or without a base. Omitted: square corners.
   */
  corners: CornersSchema.optional(),
  /** Rounded corners of the carcass seen from above: a side curves into the front or the back. Omitted: square corners. */
  planCorners: PlanEdgesSchema.optional(),
  /** Rounded corners of the carcass seen from the side: the top or the bottom curves into the front or the back. */
  sideCorners: SideEdgesSchema.optional(),
  back: BackSpecSchema.optional(),
  /** Used from both sides (room divider): no back, rear edges banded. */
  doubleSided: z.boolean().optional(),
  /** Hardware model per role for this cabinet, over the design's and the workshop's. */
  hardware: HardwareChoicesSchema.optional(),
  /** Feet under a cabinet on feet: their count (default 4, and 2 more per extra column). */
  feet: z.object({ count: z.number().int().min(1).max(24).optional() }).optional(),
  /** Hangers of a cabinet hung on the wall: their count (default 2). */
  hangers: z.object({ count: z.number().int().min(1).max(8).optional() }).optional(),
  materials: MaterialsSchema.optional(),
  handle: HandleRefSchema.optional(),
  /**
   * Pieces whose grain is turned from their role's usual direction, so with length and width swapped (grain.ts).
   * `source`: the piece's path without the cabinet's id ("sideL", "col0/sec1/door", "plinthFront").
   */
  turned: z.array(z.object({ source: z.string().min(1), role: z.enum(PART_ROLES) })).optional(),
  /** Pieces with a finish of their own, over their group's (pieces.ts); `source` as in `turned`. */
  finishes: z.array(PieceFinishSchema).optional(),
  /** Thicknesses of its pieces, over the workshop's (board-thickness.ts). */
  thicknesses: ThicknessesSchema.optional(),
  /** Pieces whose edges are chosen here, over the workshop's rules (edging.ts); `source` as in `turned`. */
  edges: z.array(PieceEdgesSchema).optional(),
  /**
   * Carcass boards taken out (boards.ts), named as in `turned`: "sideL", "bottom", "plinthRear"; with columns of their
   * own size "top2", "back0"… The openings keep their sizes.
   */
  removed: z.array(z.string().min(1)).optional(),
  /** Columns from left to right. */
  columns: z.array(ColumnSchema).min(1),
});
export type Cabinet = z.infer<typeof CabinetSchema>;

/** Where the front face of a fascia or a filler stands: in the plane of the fronts, or mm behind the carcass front (piece-depth.ts). */
const PieceDepthSchema = z.union([z.literal("fronts"), z.number().min(-100).max(2000)]);
const TrimIdSchema = z.string().min(1).regex(/^[^/]+$/, { message: "may not contain /" });

/**
 * A piece of the furniture that belongs to no cabinet: it runs along them, and the cut list, the views and the editor
 * show it as a piece of the whole unit.
 *
 * - `fascia`: ONE board standing on the cabinets' top line, flush with the carcass fronts, closing the gap up to the
 *   ceiling: from the left of cabinet `from` to the right of cabinet `to` (default `from`), across the fillers at its
 *   ends. Not counted in any cabinet's height.
 * - `filler`: a strip in the front plane beside cabinet `cabinet`, on its `side` (for example to close a gap to a
 *   wall), from the cabinet's base to its top. It moves the cabinets after it like a cabinet's width does.
 * - `worktop`: ONE board resting on `cabinets` (any order; a unit standing on others counts with them), across them and
 *   their fillers, on the highest of them, overhanging the carcasses by `overhang`. `thickness`: its own (default: its
 *   board's); `material`: its board (default: the front board of its first cabinet). Not counted in any cabinet's height.
 *
 * `depth`: where a fascia or a filler stands front to back (piece-depth.ts; omitted: as said above).
 * `material`: the board of a fascia or a filler (default: the front board of its cabinet). `turned`: the board's grain is
 * turned, its length and width swapped (grain.ts). `finish`: the board's own finish, over that of its cabinet's fronts.
 *
 * The plinth's front board is a piece of the unit too, with no entry here: one board under every floor cabinet that
 * stands beside the next on the same plinth (`plinth-<first cabinet id>`). Where it was cut, made shorter or deleted is
 * said by the cabinets' `base` (`split`, `front`), its board by its first cabinet's `base.material`.
 */
export const TrimSchema = z.discriminatedUnion("kind", [
  z.object({ id: TrimIdSchema, kind: z.literal("fascia"), from: z.string().min(1), to: z.string().min(1).optional(), height: z.number().positive(), depth: PieceDepthSchema.optional(), material: MaterialRefSchema.optional(), turned: z.boolean().optional(), finish: FinishSchema.optional(), edges: EdgeRuleSchema.optional() }),
  z.object({ id: TrimIdSchema, kind: z.literal("filler"), cabinet: z.string().min(1), side: z.enum(["left", "right"]), width: z.number().positive(), depth: PieceDepthSchema.optional(), material: MaterialRefSchema.optional(), turned: z.boolean().optional(), finish: FinishSchema.optional(), edges: EdgeRuleSchema.optional() }),
  z.object({
    id: TrimIdSchema,
    kind: z.literal("worktop"),
    cabinets: z.array(z.string().min(1)).min(1),
    thickness: z.number().positive().optional(),
    overhang: z.object({ front: z.number().nonnegative().optional(), left: z.number().nonnegative().optional(), right: z.number().nonnegative().optional(), back: z.number().nonnegative().optional() }).optional(),
    material: MaterialRefSchema.optional(),
    turned: z.boolean().optional(),
    finish: FinishSchema.optional(),
    edges: EdgeRuleSchema.optional(),
    /** Rounded corners seen from above, radius in mm per corner (corners.ts). */
    plan: PlanCornersSchema.optional(),
  }),
]);
export type Trim = z.infer<typeof TrimSchema>;
export type FasciaTrim = Extract<Trim, { kind: "fascia" }>;
export type FillerTrim = Extract<Trim, { kind: "filler" }>;
export type WorktopTrim = Extract<Trim, { kind: "worktop" }>;
export const TrimsSchema = z.array(TrimSchema);

export const DesignSchema = z.object({
  schemaVersion: z.literal(SUPPORTED_SCHEMA_VERSION),
  /** Defaults of this design, between the cabinets and the company profile. */
  defaults: z.object({ materials: MaterialsSchema.optional(), handle: HandleRefSchema.optional(), hardware: HardwareChoicesSchema.optional() }).optional(),
  cabinets: z.array(CabinetSchema).min(1),
  /** The pieces of the unit that belong to no cabinet: fascias, fillers and worktops. */
  trims: TrimsSchema.optional(),
});
export type Design = z.infer<typeof DesignSchema>;
/** The same shape as `Design` (version 2 has no defaults filled in by the schema); kept for drafts being edited. */
export type DesignInput = z.input<typeof DesignSchema>;
/** A design of any version the engine reads (older ones are migrated when parsed). */
export type AnyDesignInput = DesignInput | DesignV1Input;

/** JSON Schema of the design (version 2), used to constrain external producers (UI, AI models). */
export function designJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(DesignSchema, { io: "input" }) as Record<string, unknown>;
}
