import { z } from "zod";

/**
 * Design schema version 1: a strict grid of cabinets → columns → sections. Kept to read stored designs and the answers
 * of drawing intake, which still describes furniture this way; `migrateDesign` turns it into version 2.
 * All lengths are in mm.
 */

export const DESIGN_V1_VERSION = 1 as const;

/** How handles are drawn: their direction and where on the front. */
export const HandleV1Schema = z.object({ orientation: z.enum(["vertical", "horizontal"]).optional(), position: z.enum(["top", "middle", "bottom"]).optional() });

export const SectionV1Schema = z
  .object({
    /** Clear height of the section (between boards). Omitted: shared equally. */
    height: z.number().positive().optional(),
    kind: z.enum(["open", "door", "drawers"]),
    /** Adjustable shelves inside the section (open or behind a door). */
    shelves: z.number().int().min(0).default(0),
    /** Required when kind = "door". */
    door: z.enum(["left", "right", "double"]).optional(),
    /** Required when kind = "drawers": number of stacked drawers. */
    drawers: z.number().int().min(1).optional(),
    /** The handles of this section's fronts, when drawn otherwise than the cabinet's. */
    handle: HandleV1Schema.optional(),
  })
  .superRefine((s, ctx) => {
    if (s.kind === "door" && !s.door) {
      ctx.addIssue({ code: "custom", message: "a door section needs a door type (left, right or double)", path: ["door"], params: { code: "door_required" } });
    }
    if (s.kind === "drawers" && !s.drawers) {
      ctx.addIssue({ code: "custom", message: "a drawers section needs a drawer count", path: ["drawers"], params: { code: "drawers_required" } });
    }
  });
export type SectionV1 = z.infer<typeof SectionV1Schema>;

export const ColumnV1Schema = z.object({
  /** Clear width of the column (between boards). Omitted: shared equally. */
  width: z.number().positive().optional(),
  /** Outside height from the floor of a column lower than the cabinet. Omitted: the cabinet's height. */
  height: z.number().positive().optional(),
  /** Outside depth of a column shallower than the cabinet (fronts aligned). Omitted: the cabinet's depth. */
  depth: z.number().positive().optional(),
  /** Sections from bottom to top, separated by fixed shelves. */
  sections: z.array(SectionV1Schema).min(1),
});
export type ColumnV1 = z.infer<typeof ColumnV1Schema>;

export const CabinetV1Schema = z.object({
  id: z.string().min(1),
  name: z.string().optional(),
  /** Overall outside dimensions: base included, doors excluded. */
  width: z.number(),
  height: z.number(),
  depth: z.number(),
  /**
   * A sloped top (under a roof slope): the top falls from the cabinet's height to `height` (outside, from the floor) at
   * the `low` side, seen from the front. Omitted: a level top.
   */
  slope: z.object({ low: z.enum(["left", "right"]), height: z.number().positive() }).optional(),
  /**
   * Where the cabinet stands, for a unit hung on the wall above others (a kitchen wall unit): `x`, its left side from
   * the left of the whole furniture; `z`, its bottom above the floor. Omitted: on the floor, after the previous cabinet.
   */
  placement: z.object({ x: z.number(), z: z.number().nonnegative().optional() }).optional(),
  /** Filler strips in the front plane, left and right of the cabinet (to close a gap to a wall or a tall unit). */
  fillers: z.object({ left: z.number().positive().optional(), right: z.number().positive().optional() }).optional(),
  /** A fascia board on the cabinet's top, flush with its front, up to the ceiling. Not counted in the height. */
  fascia: z.object({ height: z.number().positive() }).optional(),
  /** The handles of the cabinet's fronts. Omitted: vertical in the middle of doors, horizontal at the top of drawers. */
  handle: HandleV1Schema.optional(),
  /** Columns from left to right, separated by full-height uprights. */
  columns: z.array(ColumnV1Schema).min(1),
  /** Optional overrides of the company defaults. */
  carcassBoardId: z.string().optional(),
  frontBoardId: z.string().optional(),
});
export type CabinetV1 = z.infer<typeof CabinetV1Schema>;

export const DesignV1Schema = z.object({
  schemaVersion: z.literal(DESIGN_V1_VERSION),
  cabinets: z.array(CabinetV1Schema).min(1),
});
export type DesignV1 = z.infer<typeof DesignV1Schema>;
export type DesignV1Input = z.input<typeof DesignV1Schema>;

/** JSON Schema of design version 1, the form drawing intake asks models for. */
export function designV1JsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(DesignV1Schema, { io: "input" }) as Record<string, unknown>;
}
