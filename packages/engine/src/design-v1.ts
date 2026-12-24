import { z } from "zod";
import { CornersSchema, PlanCornersSchema, PlanEdgesSchema, SideEdgesSchema } from "./design.ts";

/**
 * Design schema version 1: a strict grid of cabinets → columns → sections. Kept to read stored designs and the answers
 * of drawing intake, which still describes furniture this way; `migrateDesign` turns it into version 2.
 * All lengths are in mm.
 */

export const DESIGN_V1_VERSION = 1 as const;

/** How handles are drawn: their direction and where on the front. */
export const HandleV1Schema = z.object({ orientation: z.enum(["vertical", "horizontal"]).optional(), position: z.enum(["top", "middle", "bottom"]).optional() });

/** One part of a split section (see `SectionV1.inside`): shelves, drawers, or a further split. */
export interface PartV1 {
  size?: number;
  shelves?: number;
  drawers?: number;
  inside?: InsideV1;
}
export interface InsideV1 {
  along: "height" | "width";
  parts: PartV1[];
}

export const PartV1Schema: z.ZodType<PartV1, PartV1> = z.lazy(() =>
  z
    .object({
      /** Clear size along the split (between boards). Omitted: shared equally. */
      size: z.number().positive().optional(),
      /** Adjustable shelves in this part. */
      shelves: z.number().int().min(0).optional(),
      /** Stacked drawers filling this part (behind the section's door: inner drawers). */
      drawers: z.number().int().min(1).optional(),
      /** This part split again. */
      inside: InsideV1Schema.optional(),
    })
    .superRefine((p, ctx) => {
      if ((p.drawers !== undefined || p.inside !== undefined) && (p.shelves ?? 0) > 0) {
        ctx.addIssue({ code: "custom", message: "a part with drawers or a split has no shelves of its own", path: ["shelves"], params: { code: "part_exclusive" } });
      }
      if (p.drawers !== undefined && p.inside !== undefined) {
        ctx.addIssue({ code: "custom", message: "a part holds drawers or a split, not both", path: ["inside"], params: { code: "part_exclusive" } });
      }
    }),
);

/**
 * A section split by boards inside it: along `height` (parts bottom to top, e.g. inner drawers under shelves in a
 * wardrobe) or `width` (parts left to right, e.g. a partial upright behind one door). A door section's door covers
 * every part.
 */
export const InsideV1Schema: z.ZodType<InsideV1, InsideV1> = z.lazy(() => z.object({ along: z.enum(["height", "width"]), parts: z.array(PartV1Schema).min(2) }));

export const SectionV1Schema = z
  .object({
    /** Clear height of the section (between boards). Omitted: shared equally. */
    height: z.number().positive().optional(),
    kind: z.enum(["open", "door", "drawers"]),
    /** Adjustable shelves inside the section (open or behind a door). */
    shelves: z.number().int().min(0).default(0),
    /** Required when kind = "door": hinged on the left or right, two leaves, or a flap opening up (lift-up) or down (drop-down). */
    door: z.enum(["left", "right", "double", "up", "down"]).optional(),
    /** Required when kind = "drawers": number of stacked drawers. */
    drawers: z.number().int().min(1).optional(),
    /** The handles of this section's fronts, when drawn otherwise than the cabinet's. */
    handle: HandleV1Schema.optional(),
    /** Boards inside an open or door section splitting it into parts; the section's shelves then stay 0. */
    inside: InsideV1Schema.optional(),
  })
  .superRefine((s, ctx) => {
    if (s.kind === "door" && !s.door) {
      ctx.addIssue({ code: "custom", message: "a door section needs a door type (left, right or double)", path: ["door"], params: { code: "door_required" } });
    }
    if (s.kind === "drawers" && !s.drawers) {
      ctx.addIssue({ code: "custom", message: "a drawers section needs a drawer count", path: ["drawers"], params: { code: "drawers_required" } });
    }
    if (s.inside && (s.kind === "drawers" || s.shelves > 0)) {
      ctx.addIssue({ code: "custom", message: "a split section is open or a door, and its shelves go in its parts", path: ["inside"], params: { code: "inside_exclusive" } });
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
   * Rounded corners seen from the front, where the top or the bottom meets a side (a console whose top bends down into
   * its sides): the outside radius in mm, and how it is made (a solid `block`, the board `kerf`-bent, a `bent` plywood
   * shell; omitted: the workshop's way). Top corners need a level top between the sides; bottom corners, a base of feet
   * or none. Omitted: square corners.
   */
  corners: CornersSchema.optional(),
  /** Rounded corners of the overhanging top seen from above, radius in mm (only with `overhang`). */
  planCorners: PlanCornersSchema.optional(),
  /**
   * Rounded corners of the whole cabinet seen from above, where a side curves into the front or the back: outside radius
   * in mm, and how it is made, as in `corners`. Not to be confused with `planCorners`, the overhanging top's alone.
   */
  verticalCorners: PlanEdgesSchema.optional(),
  /** Rounded corners of the whole cabinet seen from the side, where the top or the bottom curves into the front or the back. */
  sideCorners: SideEdgesSchema.optional(),
  /**
   * Where the cabinet stands, for a unit hung on the wall above others (a kitchen wall unit): `x`, its left side from
   * the left of the whole furniture; `z`, its bottom above the floor. Omitted: on the floor, after the previous cabinet.
   */
  placement: z.object({ x: z.number(), z: z.number().nonnegative().optional() }).optional(),
  /** Filler strips in the front plane, left and right of the cabinet (to close a gap to a wall or a tall unit). */
  fillers: z.object({ left: z.number().positive().optional(), right: z.number().positive().optional() }).optional(),
  /**
   * A fascia board on the cabinet's top, flush with its front, up to the ceiling; with `span`, one board over `span`
   * cabinets along its top line (this one, then the next ones to its right that touch it with the same top). Not counted in the height.
   */
  fascia: z.object({ height: z.number().positive(), span: z.number().int().min(1).optional() }).optional(),
  /** What the cabinet stands on: a plinth (front board set back by `setback`), feet, or none. Omitted: the workshop's. */
  base: z.object({ kind: z.enum(["plinth", "feet", "none"]), height: z.number().nonnegative().optional(), setback: z.number().nonnegative().optional() }).optional(),
  /** A top board on the sides, overhanging them by these amounts (a desk top, a worktop of its own). Not with a slope. */
  overhang: z.object({ front: z.number().nonnegative().optional(), left: z.number().nonnegative().optional(), right: z.number().nonnegative().optional(), back: z.number().nonnegative().optional() }).optional(),
  /**
   * A worktop on this cabinet and the next ones: one board over `span` cabinets (this one first, in order), on the
   * highest of them, overhanging the carcasses. Not counted in any height.
   */
  worktop: z.object({
    span: z.number().int().min(1).optional(),
    thickness: z.number().positive().optional(),
    overhang: z.object({ front: z.number().nonnegative().optional(), left: z.number().nonnegative().optional(), right: z.number().nonnegative().optional(), back: z.number().nonnegative().optional() }).optional(),
    /** Rounded corners of the worktop seen from above, radius in mm. */
    plan: PlanCornersSchema.optional(),
  }).optional(),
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
