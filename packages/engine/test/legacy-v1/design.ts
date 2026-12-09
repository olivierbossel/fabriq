// Frozen copy of the engine before design schema v2 (engine 0.3.0), for the migration parity tests. Do not edit.
import { z } from "zod";

/**
 * Furniture description: what the customer wants, independent of how a workshop builds it.
 * It is also the schema the AI fills when reading a drawing, so keep it small and explicit.
 * All lengths are in mm.
 */

export const SUPPORTED_SCHEMA_VERSION = 1 as const;

export const SectionSchema = z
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
  })
  .superRefine((s, ctx) => {
    if (s.kind === "door" && !s.door) {
      ctx.addIssue({ code: "custom", message: "a door section needs a door type (left, right or double)", path: ["door"], params: { code: "door_required" } });
    }
    if (s.kind === "drawers" && !s.drawers) {
      ctx.addIssue({ code: "custom", message: "a drawers section needs a drawer count", path: ["drawers"], params: { code: "drawers_required" } });
    }
  });
export type Section = z.infer<typeof SectionSchema>;

export const ColumnSchema = z.object({
  /** Clear width of the column (between boards). Omitted: shared equally. */
  width: z.number().positive().optional(),
  /** Sections from bottom to top, separated by fixed shelves. */
  sections: z.array(SectionSchema).min(1),
});
export type Column = z.infer<typeof ColumnSchema>;

export const CabinetSchema = z.object({
  id: z.string().min(1),
  name: z.string().optional(),
  /** Overall outside dimensions: base included, doors excluded. */
  width: z.number(),
  height: z.number(),
  depth: z.number(),
  /** Columns from left to right, separated by full-height uprights. */
  columns: z.array(ColumnSchema).min(1),
  /** Optional overrides of the company defaults. */
  carcassBoardId: z.string().optional(),
  frontBoardId: z.string().optional(),
});
export type Cabinet = z.infer<typeof CabinetSchema>;

export const DesignSchema = z.object({
  schemaVersion: z.literal(SUPPORTED_SCHEMA_VERSION),
  cabinets: z.array(CabinetSchema).min(1),
});
export type Design = z.infer<typeof DesignSchema>;
export type DesignInput = z.input<typeof DesignSchema>;

/** JSON Schema of the design, used to constrain external producers (UI, AI models). */
export function designJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(DesignSchema, { io: "input" }) as Record<string, unknown>;
}
