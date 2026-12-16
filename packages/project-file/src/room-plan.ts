import { z } from "zod";

/**
 * The plan of a real room, seen from above, as it was drawn (a sketch read by the AI, or drawn in Fabriq). Lengths in mm,
 * X to the right and Y down the page; turns in degrees, counter-clockwise as seen on the page, 0 facing down the page.
 * The 3D room is made from it (the desktop app's lib/scene/plan-layout.ts).
 */

/** Where a piece of the plan comes from: the sketch, Fabriq (to complete the room), or the user's hand. */
export const PLAN_ORIGINS = ["drawn", "added", "edited"] as const;
export type PlanOrigin = (typeof PLAN_ORIGINS)[number];

const id = z.string().min(1).max(64);
const origin = z.enum(PLAN_ORIGINS).default("drawn");
const mm = z.number().min(-100000).max(100000);
const size = z.number().min(1).max(50000);

/** A wall of the outline: from its corner (inside face) to the next wall's corner. */
export const PlanWallSchema = z.object({
  id,
  x: mm,
  y: mm,
  thickness: z.number().min(20).max(1500).default(160),
  origin,
});
export type PlanWall = z.infer<typeof PlanWallSchema>;

/** A wall standing inside the room, by its middle line. */
export const PlanInnerWallSchema = z.object({
  id,
  x1: mm,
  y1: mm,
  x2: mm,
  y2: mm,
  thickness: z.number().min(20).max(1500).default(100),
  /** null: up to the ceiling. */
  height: size.nullable().default(null),
  origin,
});
export type PlanInnerWall = z.infer<typeof PlanInnerWallSchema>;

export const OPENING_KINDS = ["window", "door", "opening"] as const;
export type OpeningKind = (typeof OPENING_KINDS)[number];

export const PlanOpeningSchema = z.object({
  id,
  kind: z.enum(OPENING_KINDS),
  /** The wall it is in (of the outline, or an inner one). */
  wall: id,
  /** From the start of the wall to the opening's nearest side. */
  at: mm,
  width: size,
  /** Bottom of the opening above the floor (0 for doors). */
  sill: z.number().min(0).max(5000).default(0),
  height: size,
  /** Doors: the side of the hinges along the wall, and whether the leaf opens into the room. */
  hinge: z.enum(["start", "end"]).default("start"),
  swing: z.enum(["in", "out"]).default("in"),
  origin,
});
export type PlanOpening = z.infer<typeof PlanOpeningSchema>;

export const OBSTACLE_KINDS = ["pillar", "beam", "radiator", "chimney", "slope"] as const;
export type ObstacleKind = (typeof OBSTACLE_KINDS)[number];

/** Something built in. A slope belongs to a wall; the others are a box, by the middle of its footprint. */
export const PlanObstacleSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.enum(["pillar", "beam", "radiator", "chimney"]),
    id,
    x: mm,
    y: mm,
    width: size,
    depth: size,
    rotation: z.number().min(-360).max(360).default(0),
    /** Bottom above the floor; null: on the floor, or under the ceiling for a beam. */
    base: z.number().min(0).max(10000).nullable().default(null),
    /** null: up to the ceiling. */
    height: size.nullable().default(null),
    origin,
  }),
  z.object({
    kind: z.literal("slope"),
    id,
    wall: id,
    /** Height of the slope at its wall, and how far from the wall it reaches the ceiling. */
    low: z.number().min(0).max(10000),
    depth: size,
    origin,
  }),
]);
export type PlanObstacle = z.infer<typeof PlanObstacleSchema>;
export type PlanBoxObstacle = Exclude<PlanObstacle, { kind: "slope" }>;
export type PlanSlope = Extract<PlanObstacle, { kind: "slope" }>;

/** A box with a cross on the sketch: where a unit stands. Its front faces its turn. */
export const PlanSpotSchema = z.object({
  id,
  x: mm,
  y: mm,
  width: size,
  depth: size,
  rotation: z.number().min(-360).max(360).default(0),
  /** The unit that stands there; null: none (it stays on the plan only). */
  meuble: id.nullable().default(null),
  origin,
});
export type PlanSpot = z.infer<typeof PlanSpotSchema>;

/** Something the reading is not sure of, shown on the plan until the piece is changed or the note dismissed. */
export const PlanNoteSchema = z.object({
  /** The piece concerned; null: the whole plan. */
  item: id.nullable().default(null),
  /** Two written dimensions that contradict each other, or a value guessed by the reading. */
  kind: z.enum(["conflict", "guess"]),
  /** Conflict: the dimension as written and what the rest of the plan gives. */
  written: z.number().nullable().default(null),
  plan: z.number().nullable().default(null),
  text: z.string().max(300).default(""),
});
export type PlanNote = z.infer<typeof PlanNoteSchema>;

export const RoomPlanSchema = z.object({
  /** Shown in 3D; false: the standard room is back and the plan is kept. */
  active: z.boolean().default(true),
  /** The outline, closed: each wall ends where the next one starts. */
  walls: z.array(PlanWallSchema).min(3).max(80),
  inner: z.array(PlanInnerWallSchema).max(80).default([]),
  openings: z.array(PlanOpeningSchema).max(80).default([]),
  obstacles: z.array(PlanObstacleSchema).max(80).default([]),
  spots: z.array(PlanSpotSchema).max(80).default([]),
  /** The outline wall seen at the back in 3D; null: the first unit's. */
  back: id.nullable().default(null),
  /** Hides the walls between the camera and the furniture. */
  cutaway: z.boolean().default(true),
  /** The sketch it was read from, an asset of the project with role "other"; null: drawn in Fabriq. */
  sourceSha: z.string().regex(/^[0-9a-f]{64}$/).nullable().default(null),
  notes: z.array(PlanNoteSchema).max(80).default([]),
});
export type RoomPlan = z.infer<typeof RoomPlanSchema>;
export type RoomPlanInput = z.input<typeof RoomPlanSchema>;
