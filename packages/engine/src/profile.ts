import { z } from "zod";

/**
 * Company profile: everything that is specific to one workshop.
 * The engine knows nothing about a company except what is in this object.
 * All lengths in mm, all prices in `pricing.costCurrency`, all times in minutes.
 */

export const MachineSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(["panel_saw", "edge_bander", "cnc", "drill", "assembly", "other"]),
  hourlyRate: z.number().nonnegative(),
  /** Capacity limits; parts outside them cannot be produced on this machine. */
  maxPartLength: z.number().positive().optional(),
  maxPartWidth: z.number().positive().optional(),
  minPartLength: z.number().nonnegative().optional(),
  minPartWidth: z.number().nonnegative().optional(),
  /** Time model (minutes). Which quantity each factor applies to depends on `kind`. */
  perPartMin: z.number().nonnegative().default(0),
  perMeterMin: z.number().nonnegative().default(0),
  perOperationMin: z.number().nonnegative().default(0),
});
export type Machine = z.infer<typeof MachineSchema>;

export const BoardSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(["chipboard", "mdf", "plywood", "hdf", "solid", "other"]),
  supplierRef: z.string().optional(),
  /** Decor colour (#rrggbb) shown on the board's chip in the UI. */
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  thickness: z.number().positive(),
  sheetLength: z.number().positive(),
  sheetWidth: z.number().positive(),
  /** Trim lost on each sheet edge before cutting. */
  sheetTrim: z.number().nonnegative().default(10),
  sheetPrice: z.number().nonnegative(),
  /** Expected offcut loss on top of net part area (0.15 = 15 %). */
  wasteFactor: z.number().nonnegative().default(0.15),
  /** Charge whole sheets (rare decors, small orders) instead of net area + waste. */
  chargeFullSheets: z.boolean().default(false),
  /** Has a visible grain/decor direction: parts may not be rotated on the sheet. */
  grain: z.boolean().default(false),
  densityKgM3: z.number().positive().default(650),
});
export type Board = z.infer<typeof BoardSchema>;

export const EdgeBandSchema = z.object({
  id: z.string(),
  name: z.string(),
  thickness: z.number().positive(),
  pricePerMeter: z.number().nonnegative(),
});
export type EdgeBand = z.infer<typeof EdgeBandSchema>;

export const HardwareSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(["hinge", "slide", "shelf_pin", "foot", "handle", "connector", "other"]),
  supplierRef: z.string().optional(),
  unitPrice: z.number().nonnegative(),
  /** Assembly/mounting time per unit (minutes). */
  mountMin: z.number().nonnegative().default(0),
  /** For slides: nominal length (mm). */
  slideLength: z.number().positive().optional(),
});
export type Hardware = z.infer<typeof HardwareSchema>;

/** How this workshop builds a carcass. Different workshops => different parts lists. */
export const ConstructionSchema = z.object({
  carcassBoardId: z.string(),
  frontBoardId: z.string(),
  backBoardId: z.string(),
  drawerBoxBoardId: z.string(),
  drawerBottomBoardId: z.string(),
  carcassEdgeId: z.string(),
  frontEdgeId: z.string(),
  back: z.object({
    type: z.enum(["inset", "overlay", "none"]),
    /** Inset backs: depth of the groove in sides/top/bottom. */
    grooveDepth: z.number().nonnegative().default(8),
    /** Inset backs: distance from the rear edge to the groove. */
    insetFromRear: z.number().nonnegative().default(10),
  }),
  base: z.object({
    type: z.enum(["plinth", "feet", "none"]),
    height: z.number().nonnegative().default(80),
  }),
  doorGap: z.number().nonnegative().default(3),
  adjustableShelf: z.object({
    widthClearance: z.number().nonnegative().default(2),
    frontSetback: z.number().nonnegative().default(20),
    holePitch: z.number().positive().default(32),
  }),
  /** Maximum unsupported span per carcass thickness before a sag warning. */
  maxShelfSpan: z.number().positive().default(800),
  /** Recommended max door width for the hinges in use. */
  maxDoorWidth: z.number().positive().default(600),
  /** Number of hinges by door height (sorted ascending by maxDoorHeight). */
  hingeTable: z.array(z.object({ maxDoorHeight: z.number().positive(), count: z.number().int().positive() })),
  hingeId: z.string(),
  shelfPinId: z.string(),
  connectorId: z.string(),
  connectorsPerJoint: z.number().int().nonnegative().default(2),
  footId: z.string().optional(),
  handleId: z.string().optional(),
  drawer: z.object({
    minFrontHeight: z.number().positive().default(90),
    /** Box width = opening width - this (slide system dependent). */
    boxWidthDeduction: z.number().nonnegative().default(42),
    /** Box height = front height - this. */
    boxHeightDeduction: z.number().nonnegative().default(40),
    /** Clearance kept behind the slide. */
    rearClearance: z.number().nonnegative().default(10),
  }),
});
export type Construction = z.infer<typeof ConstructionSchema>;

export const MarketSchema = z.object({
  code: z.string(),
  name: z.string(),
  currency: z.string(),
  /** Explicit, versioned rate from cost currency to market currency (no live FX). */
  fxFromCost: z.number().positive().default(1),
  vatRate: z.number().nonnegative(),
  /** Rounding step for gross prices (CHF: 0.05, EUR: 0.01). */
  rounding: z.number().positive().default(0.01),
});
export type Market = z.infer<typeof MarketSchema>;

export const PricingSchema = z.object({
  costCurrency: z.string(),
  perOrderFixed: z.number().nonnegative().default(0),
  perCabinetFixed: z.number().nonnegative().default(0),
  /** Price (net) = cost x coefficient for the sales channel ("K" coefficient). */
  channels: z.record(z.string(), z.number().positive()),
  markets: z.array(MarketSchema).min(1),
});
export type Pricing = z.infer<typeof PricingSchema>;

export const CompanyProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Bump on every change: stored in each quote snapshot for reproducibility. */
  version: z.number().int().nonnegative(),
  machines: z.array(MachineSchema),
  boards: z.array(BoardSchema),
  edgeBands: z.array(EdgeBandSchema),
  hardware: z.array(HardwareSchema),
  construction: ConstructionSchema,
  pricing: PricingSchema,
});
export type CompanyProfile = z.infer<typeof CompanyProfileSchema>;
export type CompanyProfileInput = z.input<typeof CompanyProfileSchema>;
