import { GENERIC_PANELS } from "./standard-boards.ts";
import { z } from "zod";
import { CORNER_METHODS, EdgeRuleSchema, FinishSchema, ThicknessesSchema } from "./design.ts";
import { PART_ROLES } from "./parts.ts";
import { isValidIban } from "./iban.ts";
import { DIMENSION_SYSTEMS } from "./standards.ts";

/**
 * Company profile: everything that is specific to one workshop.
 * The engine knows nothing about a company except what is in this object.
 * All lengths in mm, all prices in `pricing.costCurrency`, all times in minutes.
 */

/** How many times a strip may be cut again after its crosscuts (see `NestingInput`). */
export const MaxRecutsSchema = z.union([z.number().int().min(0).max(3), z.literal("unlimited")]);
export type MaxRecuts = z.infer<typeof MaxRecutsSchema>;
/** Between plans with the fewest sheets: the largest offcut, or the simplest sawing. */
export const CuttingPrioritySchema = z.enum(["waste", "simple"]);
export type CuttingPriority = z.infer<typeof CuttingPrioritySchema>;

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
  /** Panel saws: width of the cut (blade kerf, mm), kept between pieces by sheet optimisation. */
  kerf: z.number().nonnegative().optional(),
  /** Panel saws: the most recuts a cutting plan may need (one when absent), and what decides between plans. */
  maxRecuts: MaxRecutsSchema.optional(),
  cutPriority: CuttingPrioritySchema.optional(),
  /**
   * CNC machines: the program format their software reads ("mpr" Homag woodWOP, "cix" Biesse bSolid, "dxf" DXF with
   * machining layers). Only names the machine beside the export; the three formats can always be exported.
   */
  exportFormat: z.enum(["mpr", "cix", "dxf"]).optional(),
});
export type Machine = z.infer<typeof MachineSchema>;

export const BoardSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(["chipboard", "mdf", "plywood", "hdf", "solid", "glass", "other"]),
  supplierRef: z.string().optional(),
  /** A generic panel (standard-boards.ts): its type. Its look comes from textures. */
  generic: z.enum(GENERIC_PANELS).optional(),
  /** Decor colour (#rrggbb) shown on the board's chip in the UI. */
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  /** How the board looks in the 3D view (texture, roughness, tint). */
  finish: FinishSchema.optional(),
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
  /**
   * For slides: screw holes of the cabinet rail, as distances from the carcass front edge (mm). Without them the
   * machining has no slide holes (the rail is then screwed on assembly).
   */
  mountHoles: z.array(z.number().nonnegative()).optional(),
  /** For slides: height of the rail's hole line above the bottom edge of the drawer box (mm). */
  mountHeight: z.number().nonnegative().optional(),
  /** For handles: distance between the two screw holes (mm); without it the handle is a knob with one hole. */
  holeSpacing: z.number().positive().optional(),
  /** For slides: the runner type, matched with the drawers' `runner` (any slide fits when none matches). */
  runner: z.enum(["standard", "soft_close", "push"]).optional(),
  /** Maker, for display and filtering ("Blum", "Hettich", "Grass"). */
  brand: z.string().optional(),
  /** Product range ("CLIP top BLUMOTION", "Actro 5D"): slides of one series are picked by length within it. */
  series: z.string().optional(),
  /** What it does in a cabinet (see `HardwareRole`): narrows the choices offered for a piece. */
  role: z.string().optional(),
  /** Hinges: opening angle (°). */
  angle: z.number().positive().optional(),
  /** Hinges, slides, lift systems: closes softly. */
  softClose: z.boolean().optional(),
  /** Lift systems: how the front moves. */
  liftType: z.enum(["stay", "bifold", "parallel", "up_over"]).optional(),
  /** Slides: rated load per pair (kg). */
  maxLoadKg: z.number().positive().optional(),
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
  /** The thickness of each kind of piece (board-thickness.ts), over its board's. */
  thicknesses: ThicknessesSchema.optional(),
  /**
   * The edges each kind of piece gets (edging.ts), over the built-in rules: a kind or an edge left out keeps the
   * built-in one.
   */
  edging: z.object(Object.fromEntries(PART_ROLES.map((r) => [r, EdgeRuleSchema.optional()])) as Record<(typeof PART_ROLES)[number], z.ZodOptional<typeof EdgeRuleSchema>>).optional(),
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
    /**
     * Behind the plinth front: adjustable feet (`feet`: in the corners of each cabinet, and another row wherever two are
     * more than 500 mm apart, feet.ts), or a rear plinth board: one per cabinet (`cabinet`: each cabinet set up on its
     * own), or one behind every row of cabinets side by side on the same plinth (`row`, cut where the front board is cut,
     * where the backs are not on one line or the board differs).
     */
    rearPlinth: z.enum(["feet", "cabinet", "row"]).default("feet"),
  }),
  /**
   * Rounded corners between the top or the bottom and the sides (corners.ts): how they are made when the design does not
   * say (a solid block glued between the boards, the board kerf-bent, or a bent plywood shell); the board of the solid
   * blocks (omitted: the sides' board); and for kerf-bent boards, the distance between two kerfs and the skin left under
   * them, in mm.
   */
  corners: z.object({
    method: z.enum(CORNER_METHODS).default("block"),
    blockBoardId: z.string().optional(),
    kerfSpacing: z.number().positive().default(8),
    kerfSkin: z.number().positive().default(2),
  }).default({ method: "block", kerfSpacing: 8, kerfSkin: 2 }),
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
  /** Doors wider than `over` take `add` more hinges (makers' rule for wide or heavy doors). */
  hingeWidthExtra: z.object({ over: z.number().positive(), add: z.number().int().nonnegative() }).default({ over: 600, add: 1 }),
  hingeId: z.string(),
  shelfPinId: z.string(),
  connectorId: z.string(),
  connectorsPerJoint: z.number().int().nonnegative().default(2),
  footId: z.string().optional(),
  handleId: z.string().optional(),
  /** Board of glass shelves and glass doors when the design names none (else the first board of kind glass). */
  glassBoardId: z.string().optional(),
  /**
   * Hardware of the elements that need their own fittings. A fitting that is not set is not listed; the engine says so
   * with a `fitting_not_set` message.
   */
  fittings: z.object({
    rail: z.string().optional(),
    railFoldDown: z.string().optional(),
    railPullOut: z.string().optional(),
    /** Lift-up door mechanism, one set per door. */
    liftUpStay: z.string().optional(),
    /** Drop-down flap stay, one set per flap. */
    dropDownStay: z.string().optional(),
    /** Push-to-open latch, one per leaf or drawer. */
    pushLatch: z.string().optional(),
    /** Hinge of glass doors (no cup drilled in the glass). */
    glassHinge: z.string().optional(),
    /** Wide-opening hinge (165°). */
    wideHinge: z.string().optional(),
    /** Clip of a fixed front panel, four per panel. */
    panelClip: z.string().optional(),
    /** Hanger of a unit hung on the wall, two per unit. */
    wallHanger: z.string().optional(),
  }).optional(),
  /** Limits checked by the manufacturing rules. */
  limits: z.object({
    glassMaxWidth: z.number().positive().default(600),
    glassMaxHeight: z.number().positive().default(1000),
    glassMinWidth: z.number().nonnegative().default(200),
    glassMinHeight: z.number().nonnegative().default(300),
    flapMinWidth: z.number().nonnegative().default(200),
    flapMinHeight: z.number().nonnegative().default(120),
    flapMaxWidth: z.number().positive().default(1200),
    flapMaxHeight: z.number().positive().default(600),
    /** Largest overhang of a top on any side. */
    maxOverhang: z.number().nonnegative().default(300),
    /** Smallest distance from a cut-out to the edges of the compartment's face it is on. */
    cutoutEdgeDistance: z.number().nonnegative().default(30),
  }).prefault({}),
  drawer: z.object({
    minFrontHeight: z.number().positive().default(90),
    /** Box width = opening width - this (slide system dependent). */
    boxWidthDeduction: z.number().nonnegative().default(42),
    /** Box height = front height - this. */
    boxHeightDeduction: z.number().nonnegative().default(40),
    /** Clearance kept behind the slide. */
    rearClearance: z.number().nonnegative().default(10),
    /** Distance from the bottom edge of the box sides and ends to the bottom panel (its groove). */
    bottomOffset: z.number().nonnegative().default(10),
    /**
     * Inner drawers behind hinged doors: spacer on each side of the opening (the runners are screwed to it), so that the
     * fronts and boxes clear the hinges and the open door. Widened by the engine when the door's protrusion needs more.
     */
    innerSpacer: z.number().nonnegative().default(16),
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

/** How the workshop is reached; printed on quote documents and, for the address, on the QR-bill. All optional. */
export const ContactSchema = z.object({
  street: z.string().optional(),
  buildingNumber: z.string().optional(),
  postalCode: z.string().optional(),
  town: z.string().optional(),
  /** ISO 3166-1 alpha-2 code, for example "CH". */
  country: z.string().regex(/^[A-Z]{2}$/).optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  website: z.string().optional(),
  /** As printed on documents, for example "CHE-123.456.789 MWST". */
  vatNumber: z.string().optional(),
});
export type Contact = z.infer<typeof ContactSchema>;

export const PaymentSchema = z.object({
  /** IBAN or QR-IBAN of the account customers pay into; spaces allowed. */
  iban: z
    .string()
    .refine((v) => isValidIban(v), { message: "not a valid IBAN", params: { code: "invalid_iban" } })
    .optional(),
  /** Reference on a QR-bill paid to an ordinary IBAN (a QR-IBAN always uses a QR reference). */
  reference: z.enum(["creditor", "none"]).default("creditor"),
});
export type Payment = z.infer<typeof PaymentSchema>;

export const DOCUMENT_LANGUAGES = ["en", "fr", "de", "it"] as const;
export type DocumentLanguage = (typeof DOCUMENT_LANGUAGES)[number];

export const DocumentsSchema = z.object({
  /** A quote is valid this many days from its date. */
  quoteValidityDays: z.number().int().positive().default(30),
  /** Conditions printed on quotes, per document language. */
  conditions: z.object({ en: z.string().optional(), fr: z.string().optional(), de: z.string().optional(), it: z.string().optional() }).default({}),
  /** Print a Swiss QR-bill on quotes when the payment details allow it. */
  qrBill: z.boolean().default(true),
});
export type Documents = z.infer<typeof DocumentsSchema>;

/** How board material is costed, and the settings of sheet optimisation (nesting). */
export const NestingSchema = z.object({
  /**
   * "area": net part area plus the board's waste factor (sheet count estimated from the area);
   * "optimised": the sheets of the optimised cutting plan.
   */
  mode: z.enum(["area", "optimised"]).default("area"),
  /** A leftover is kept as reusable stock when its long side is at least this (mm)... */
  minOffcutLength: z.number().nonnegative().default(600),
  /** ...and its short side at least this (mm). */
  minOffcutWidth: z.number().nonnegative().default(300),
  /** Share of the value of reusable offcuts credited back on boards charged by area (0 to 1). */
  offcutCredit: z.number().min(0).max(1).default(0),
});
export type Nesting = z.infer<typeof NestingSchema>;

const bore = (diameter: number, depth: number) => ({
  diameter: z.number().positive().default(diameter),
  depth: z.number().positive().default(depth),
});

/**
 * Where and how parts are drilled and grooved: the data of the machining programs (machining.ts). Positions follow
 * the construction standards; diameters, depths and distances come from here. All lengths in mm.
 */
export const MachiningSchema = z.object({
  shelfPins: z.object({
    /** "shelves": holes only under each adjustable shelf; "rows": full system-32 rows over every section with shelves. */
    layout: z.enum(["shelves", "rows"]).default("shelves"),
    ...bore(5, 10),
    /** Front row: distance of the hole centres from the front edge of the side. */
    frontDistance: z.number().nonnegative().default(37),
    /** Rear row: distance of the hole centres from the back of the inner depth (the front face of an inset back). */
    rearDistance: z.number().nonnegative().default(37),
    /** Rows: the first and last holes stay at least this far from the boards that close the section. */
    rowMargin: z.number().nonnegative().default(64),
  }).prefault({}),
  hinges: z.object({
    cupDiameter: z.number().positive().default(35),
    cupDepth: z.number().positive().default(13),
    /** Cup centre from the hinge-side edge of the door. */
    cupEdgeDistance: z.number().nonnegative().default(21.5),
    /** Cup centre of the first and last hinge from the door's ends; the others are spread evenly between. */
    endDistance: z.number().nonnegative().default(100),
    /** Screw holes of one mounting plate on the side (0 to 2), on a vertical line. */
    plateHoles: z.number().int().min(0).max(2).default(2),
    plateHoleSpacing: z.number().nonnegative().default(32),
    /** Plate holes: distance from the front edge of the side. */
    plateFrontDistance: z.number().nonnegative().default(37),
  }).prefault({}),
  connectors: z.object({
    /** First and last connector of a joint: distance from the joint's ends. */
    edgeDistance: z.number().nonnegative().default(50),
    camDiameter: z.number().positive().default(15),
    camDepth: z.number().positive().default(12.5),
    /** Cam housing centre from the end of the part that carries it. */
    camDistance: z.number().positive().default(24),
    /** Bolt bore in the face of the mating part. */
    boltDiameter: z.number().positive().default(5),
    boltDepth: z.number().positive().default(11),
    /** Edge bore that takes the bolt to the cam. */
    edgeBoreDiameter: z.number().positive().default(8),
    edgeBoreDepth: z.number().positive().default(34),
    /** Dowels beside each connector (0 to 2), placed towards the middle of the joint. */
    dowels: z.number().int().min(0).max(2).default(1),
    dowelSpacing: z.number().positive().default(32),
    dowelDiameter: z.number().positive().default(8),
    dowelFaceDepth: z.number().positive().default(12),
    dowelEdgeDepth: z.number().positive().default(22),
  }).prefault({}),
  /** Pilot holes for system screws: hinge plates, slide rails, drawer-front fixing. */
  screwHoles: z.object(bore(5, 11)).prefault({}),
  handles: z.object({
    diameter: z.number().positive().default(5),
    /** Door handles: hole line from the opening edge of the door. */
    edgeDistance: z.number().nonnegative().default(40),
  }).prefault({}),
  /** Drawer-front fixing holes: distance from the inner faces of the box sides. */
  frontFixingInset: z.number().nonnegative().default(32),
  /** Groove width = thickness of the panel it holds (back, drawer bottom) + this. */
  grooveClearance: z.number().nonnegative().default(1),
  /**
   * Layer names of the DXF with machining layers. Placeholders: {d} diameter, {t} depth, {w} groove width, {edge}
   * X0, XL, Y0 or YW. Decimal points become "p" (DXF R12 layer names allow letters, digits, "_", "-" and "$").
   */
  dxfLayers: z.object({
    outline: z.string().min(1).default("CONTOUR"),
    bore: z.string().min(1).default("DRILL_V_D{d}_T{t}"),
    boreBack: z.string().min(1).default("DRILL_V2_D{d}_T{t}"),
    edgeBore: z.string().min(1).default("DRILL_H_{edge}_D{d}_T{t}"),
    groove: z.string().min(1).default("GROOVE_W{w}_T{t}"),
    grooveBack: z.string().min(1).default("GROOVE2_W{w}_T{t}"),
  }).prefault({}),
});
export type Machining = z.infer<typeof MachiningSchema>;

/** At most this many rules are active: more would crowd the drawing-reading prompt. */
export const MAX_INTAKE_RULES = 60;
export const MAX_RULE_LENGTH = 300;

/**
 * A rule the AI follows when it reads a drawing, written or approved by the workshop (DESIGN.md: Drawing rules). Rules
 * override the industry defaults and the habits learned from past jobs; what a drawing writes overrides them.
 */
export const IntakeRuleSchema = z.object({
  /** `r1`, `r2`…: stable, the model reports the rules it applied by id. */
  id: z.string().min(1),
  text: z.string().trim().min(1).max(MAX_RULE_LENGTH),
  enabled: z.boolean().default(true),
  /** ISO date the rule was added. */
  created: z.string().optional(),
  /** The conversion the rule was suggested in. */
  source: z.object({ fileName: z.string(), version: z.number().int().positive() }).optional(),
  /** Added from the starter rules (the industry defaults written as rules), not by the workshop's people. */
  starter: z.boolean().optional(),
  /** The group it is listed in (one of `intakeRuleGroups`); none, or a group that is gone: ungrouped. Display only. */
  group: z.string().regex(/^[a-z][a-z0-9_]*$/).optional(),
  /**
   * Key of the rule of a pack (see `IntakePackSchema`) this one is: it ranks below the workshop's habits and its own
   * rules. Profiles written before packs were applied hold copies of them, `changed` once reworded; they are converted
   * when read.
   */
  base: z.string().min(1).optional(),
  /** An industry rule reworded by the workshop: it is then one of its own. */
  changed: z.boolean().optional(),
});
export type IntakeRule = z.infer<typeof IntakeRuleSchema>;
export type IntakeRuleInput = z.input<typeof IntakeRuleSchema>;

/** A value rules refer to as `{key}` (DESIGN.md: Values): lowercase letters, digits and "_", starting with a letter. */
export const TOKEN_KEY = /^[a-z][a-z0-9_]*$/;
export const TOKEN_UNITS = ["mm", "°", "%"] as const;

/**
 * A named value of the workshop (DESIGN.md: Values). With the key of a built-in value (an industry default, see
 * `@timbr/ai` tokens) it overrides it; any other key is the workshop's own value and needs a label. The same shape
 * will serve a project's overrides later.
 */
export const IntakeTokenSchema = z.object({
  key: z.string().regex(TOKEN_KEY),
  label: z.string().trim().min(1).optional(),
  /** Needed by the workshop's own values; a built-in value without one keeps its standard (only its group moved). */
  value: z.union([z.number(), z.string().trim().min(1)]).optional(),
  unit: z.enum(TOKEN_UNITS).optional(),
  /** The group it is listed in (a built-in group or one of `intakeTokenGroups`); none: its usual group. Display only. */
  group: z.string().regex(TOKEN_KEY).optional(),
});
export type IntakeToken = z.infer<typeof IntakeTokenSchema>;
export type IntakeTokenInput = z.input<typeof IntakeTokenSchema>;

/**
 * A group of values in Settings › Values, to organise them; it changes nothing else. The starting groups have the
 * ids of the built-in ones (`depth`, `height`, `thickness`, `module`, `custom`) and no label until renamed (the
 * interface names them); the workshop's new ones are `g1`, `g2`…
 */
export const IntakeTokenGroupSchema = z.object({
  id: z.string().regex(TOKEN_KEY),
  label: z.string().trim().min(1).max(60).optional(),
});
export type IntakeTokenGroup = z.infer<typeof IntakeTokenGroupSchema>;
export type IntakeTokenGroupInput = z.input<typeof IntakeTokenGroupSchema>;

/** A group of rules in Settings › Drawing rules: to organise them and switch them together; the AI never sees it. */
export const IntakeRuleGroupSchema = IntakeTokenGroupSchema;
export type IntakeRuleGroup = z.infer<typeof IntakeRuleGroupSchema>;
export type IntakeRuleGroupInput = z.input<typeof IntakeRuleGroupSchema>;

/**
 * A pack of rules the workshop applies (DESIGN.md: Rule packs). Only its choices are here: the rules, their texts and
 * the standard values come with the application, so an update of a pack reaches every profile that applies it. Names a
 * version of the application does not know are ignored.
 */
export const IntakePackSchema = z.object({
  id: z.string().regex(TOKEN_KEY),
  /** Off: none of its rules is used; its values stay. */
  enabled: z.boolean().default(true),
  /** The rules turned off, by key (names rather than a list, so that two people's changes add up). */
  off: z.record(z.string(), z.literal(true)).default({}),
  /** The workshop's own numbers for the pack's values, by key without the pack's prefix. */
  values: z.record(z.string(), z.union([z.number(), z.string().trim().min(1)])).default({}),
  /** The revision of the pack last looked at: rules added since are marked as new. */
  seen: z.number().int().nonnegative().default(0),
});
export type IntakePack = z.infer<typeof IntakePackSchema>;
export type IntakePackInput = z.input<typeof IntakePackSchema>;

/** The id of the group copies of a pack's rules and values were in, before packs were applied. */
export const BASE_GROUP = "base";

/** The groups of a profile that never changed them, in order. */
export const DEFAULT_TOKEN_GROUPS: readonly IntakeTokenGroup[] = [{ id: "depth" }, { id: "height" }, { id: "thickness" }, { id: "module" }, { id: "custom" }];

export const CompanyProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Bump on every change: stored in each quote snapshot for reproducibility. */
  version: z.number().int().nonnegative(),
  machines: z.array(MachineSchema),
  boards: z.array(BoardSchema),
  edgeBands: z.array(EdgeBandSchema),
  hardware: z.array(HardwareSchema),
  /**
   * Size grid the workshop builds to (SMS, SMS+, EURO), for every kind of furniture: default sizes when a drawing
   * leaves them out, and suggested sizes in the editor. None: no grid.
   */
  dimensionSystem: z.enum(DIMENSION_SYSTEMS).optional(),
  construction: ConstructionSchema,
  pricing: PricingSchema,
  contact: ContactSchema.default({}),
  payment: PaymentSchema.prefault({}),
  documents: DocumentsSchema.prefault({}),
  nesting: NestingSchema.prefault({}),
  machining: MachiningSchema.prefault({}),
  /** Rules for reading drawings (see `IntakeRuleSchema`). */
  intakeRules: z.array(IntakeRuleSchema).default([]),
  /** The packs of rules applied (see `IntakePackSchema`). */
  intakePacks: z.array(IntakePackSchema).default([]),
  /** The groups the rules are listed in, in order (see `IntakeRuleGroupSchema`). */
  intakeRuleGroups: z.array(IntakeRuleGroupSchema).default([]),
  /** Values the rules refer to, and overrides of the built-in ones (see `IntakeTokenSchema`). */
  intakeTokens: z.array(IntakeTokenSchema).default([]),
  /** The groups the values are listed in, in order (see `IntakeTokenGroupSchema`). */
  intakeTokenGroups: z.array(IntakeTokenGroupSchema).default(() => DEFAULT_TOKEN_GROUPS.map((g) => ({ ...g }))),
});
export type CompanyProfile = z.infer<typeof CompanyProfileSchema>;
export type CompanyProfileInput = z.input<typeof CompanyProfileSchema>;
