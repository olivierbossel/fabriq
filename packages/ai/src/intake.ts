import {
  profileReferences, withoutPieces, alignToRaised, carryPieces, deriveParts, handleDefaults, mergeFascias, DESIGN_V1_VERSION, downgradeDesign, downgradeDesignPath, EngineInputError, migrateDesignPath, parseDesign, parseProfile,
  valueAtPath, withValueAtPath, dimensionStandard, gridWidths, activeRules, isBaseRule, MAX_RULE_LENGTH, type IntakeRule, type IntakeTokenInput, type AnyDesignInput, type DimensionSystem, type CompanyProfile, type CompanyProfileInput, type Design, type InputIssue,
} from "@timbr/engine";
import { complete } from "./adapters.ts";
import { habitsText } from "./habits.ts";
import { packRules, type PackTexts } from "./packs.ts";
import { defaultsOf, resolveTokens, tokenText, tokenValues, type TokenValue } from "./tokens.ts";
import { ProviderError, type CompleteRequest, type ContentPart, type ProviderConfig, type TokenUsage, type Transport } from "./types.ts";

/**
 * Drawing intake: a drawing image goes to a vision model, which proposes a design.
 * The model answers in the simple version 1 shape (columns of stacked sections), which models read reliably from a
 * drawing; the engine validates it (issues name version 1 paths, which the model knows) and migrates it to version 2.
 * Its issues go back to the model for a corrected answer, a limited number of times.
 * The model never produces parts or prices: only the design, notes for the reviewer and the paths it guessed are kept.
 */

export type DrawingImage = Extract<ContentPart, { type: "image" }>;

/** A problem with an answer: an engine input issue, an overflow of given sizes, or an answer that is not JSON. */
export interface IntakeProblem {
  path: string;
  code: string;
  message: string;
  params?: Record<string, string | number | boolean>;
}

export interface IntakeAttempt {
  /** 1 for the first reading, 2 and up for repairs. */
  number: number;
  /** Raw answer text (empty when the request failed). */
  text: string;
  ms: number;
  problems: IntakeProblem[];
  /** Tokens billed for this attempt, when the provider reports them. */
  usage?: TokenUsage;
}

/** The furniture's outer outline in the drawing, in pixels: [left, top, right, bottom]. */
export type DrawingFrame = [number, number, number, number];

/**
 * Where each cabinet is drawn in the front view, by cabinet id: [left, top, right, bottom] in thousandths of the
 * image's width and height (0–1000, origin top left), so it holds whatever size the image is shown at.
 */
export type DrawingBoxes = Record<string, [number, number, number, number]>;

/** A workshop rule the model proposes from a correction (rework rounds): kept only when the person approves it. */
export interface RuleSuggestion {
  text: string;
  /** Id of the existing rule this one refines, in place of adding another. */
  replaces?: string;
}

export type IntakeResult =
  | {
    status: "ok"; design: Design; notes: string[]; uncertain: string[]; attempts: IntakeAttempt[]; frame?: DrawingFrame; boxes?: DrawingBoxes;
    /** Ids of the workshop rules the model says it followed (known ids only). */
    rulesApplied?: string[];
    /** Rework rounds: a general rule the correction teaches, to propose to the person. */
    rule?: RuleSuggestion;
    /** Rework rounds: the id of a rule that led to the mistake being corrected. */
    ruleConflict?: string;
  }
  | { status: "invalid"; problems: IntakeProblem[]; attempts: IntakeAttempt[] }
  | { status: "provider_error"; error: string; attempts: IntakeAttempt[] }
  | { status: "cancelled"; attempts: IntakeAttempt[] };

export interface IntakeProgress {
  attempt: number;
  maxAttempts: number;
  /** Problems of the previous answer being corrected (empty on the first attempt). */
  correcting: IntakeProblem[];
}

export interface IntakeOptions {
  transport: Transport;
  provider: ProviderConfig;
  model: string;
  image: DrawingImage;
  /** The workshop's profile: boards are offered to the model and checked by the engine. */
  profile: CompanyProfileInput | CompanyProfile;
  /** Corrections after the first reading. Default 2 (3 attempts in all). */
  maxRepairs?: number;
  signal?: AbortSignal;
  onProgress?: (p: IntakeProgress) => void;
  /** Clock for attempt durations (tests). */
  now?: () => number;
  /** Reviewed past jobs shown to the model as examples (at most two are used). */
  examples?: readonly IntakeExample[];
  /** The workshop's validated designs, from which its habits are learned (`habitsText`). */
  habits?: readonly AnyDesignInput[];
  /** The workshop's industry defaults. Default: the profile's values (`defaultsOf`). */
  defaults?: IntakeDefaults;
  /** The interface's locale ("fr", "de"…): the notes are written in its language. Default English. */
  locale?: string;
  /** What the person said about the drawing before its first reading (structure, decors…). Sent with every request. */
  instructions?: string;
  /**
   * Draws a reading as the software sees it (front views side by side, labelled c1, c2…). Given, every accepted
   * reading is shown back to the model next to the drawing, `checks` times, to compare and correct.
   */
  drawReading?: (design: Design) => Promise<DrawingImage | null>;
  /** Check rounds with `drawReading` or `overlay`. Default 1. */
  checks?: number;
  /**
   * Overlay check (in place of `drawReading`'s side by side): the model also gives the furniture's outline in the
   * drawing (`frame`, pixels of the `width` × `height` image), and `draw` lays the reading over the drawing in that
   * box, which is shown back to the model `checks` times to compare and correct.
   */
  overlay?: { width: number; height: number; draw: (design: Design, frame: DrawingFrame) => Promise<DrawingImage | null> };
  /** Reasoning effort for models that take it (Claude 5); high when absent. */
  effort?: CompleteRequest["effort"];
  /** Overrides of the profile's values, nearest last (a project's, later): see `tokenValues`. */
  tokenLayers?: ReadonlyArray<readonly IntakeTokenInput[]>;
  /** The texts of the packs' rules: without them the packs the profile applies are not followed. */
  packTexts?: PackTexts;
}

/** A past job of the workshop, read and checked by a person: a short description and its design. */
export interface IntakeExample {
  description: string;
  /** Any version; shown in the version 1 shape, and left out when version 1 cannot describe it. */
  design: AnyDesignInput;
}

/** At most this many examples go into the prompt: more cost tokens and pull the model towards copying. */
export const MAX_EXAMPLES = 2;

export const DEFAULT_MAX_REPAIRS = 2;
const MAX_TOKENS = 4096;
/** Reading a drawing is hard spatial reasoning: high effort read better than the medium default (bench, Opus 5.5: 158 → 163–165 of 431 fields). */
const INTAKE_EFFORT = "high";
/** Repairs run slightly warmer than the first reading, so that a model does not repeat a rejected answer word for word. */
const REPAIR_TEMPERATURE = 0.3;

/* ---------- prompt ---------- */

/**
 * What every field of the design means. Hand-written because the JSON Schema has the names and types but not the
 * meaning (outside sizes, bottom-to-top order, shared sizes). Tests compare the schema with a snapshot and check that
 * every property name appears here, so a schema change cannot silently leave the prompt behind.
 */
export const DESIGN_DESCRIPTION = `The design object (JSON):
{
  "schemaVersion": ${DESIGN_V1_VERSION},          // always ${DESIGN_V1_VERSION}
  "cabinets": [                  // one entry per cabinet (carcass) drawn; at least one
    {
      "id": "c1",                // short unique reference: "c1", "c2", …
      "name": "Sideboard",       // optional: the cabinet's title or label on the drawing
      "width": 1800,             // overall OUTSIDE width in mm
      "height": 900,             // overall OUTSIDE height in mm, base/plinth INCLUDED
      "depth": 450,              // overall OUTSIDE depth in mm, doors EXCLUDED (often in a side view or a note)
      "carcassBoardId": "…",     // optional, see boards below; omit to use the workshop default
      "frontBoardId": "…",       // optional, see boards below; omit to use the workshop default
      "slope": {                 // optional: a SLOPED top (under a roof slope, one side lower than the other in the front view); omit for a level top
        "low": "left",           // the LOWER side as seen from the front: "left" or "right"
        "height": 1400           // OUTSIDE height from the floor at that lower side, base INCLUDED; the cabinet's "height" is the higher side
      },
      "corners": {               // optional: ROUNDED corners in the front view, where the top or the bottom curves into a side (a console whose top bends down into its legs); omit for square corners
        "topLeft": {             // also "topRight", "bottomLeft", "bottomRight": only the corners drawn round
          "radius": 120,         // the OUTSIDE radius in mm: written, else estimated from the drawing (at least the board thickness)
          "method": "kerf"       // optional, only when the drawing says how: "block" (a solid wood block, "massif"), "kerf" (the board bent with saw kerfs, "cintré", "rainuré") or "bent" (bent plywood, "contreplaqué cintré", "moulé"); omit otherwise
        }
      },
      "planCorners": { "frontLeft": 40, "frontRight": 40, "backLeft": 0, "backRight": 0 },  // optional, with "overhang" only: the top's corners drawn ROUND in the top view (radius in mm); omit for square corners
      "verticalCorners": {       // optional: ROUNDED corners of the whole cabinet in the TOP view, where a side curves into the front or the back; omit for square corners
        "frontLeft": { "radius": 150, "method": "bent" }  // also "frontRight", "backLeft", "backRight"; "radius" and "method" as in "corners"
      },
      "sideCorners": {           // optional: ROUNDED corners in the SIDE view, where the top or the bottom curves into the front or the back; omit for square corners
        "topFront": { "radius": 100 }  // also "topBack", "bottomFront", "bottomBack"; "radius" and "method" as in "corners"
      },
      "placement": {             // optional: ONLY for a cabinet hung or standing ABOVE others (a kitchen wall unit); omit for cabinets on the floor
        "x": 2400,               // its left side from the left of the whole furniture: the widths (and fillers) of the floor cabinets to its left added up
        "z": 1644                // its bottom above the floor: for a wall unit under the same top line as tall units, the tall units' height minus its own
      },
      "fillers": { "left": 50, "right": 50 },  // optional: width of a filler strip (a narrow fixed strip in the front plane, no door) at the cabinet's left or right; omit when none
      "fascia": { "height": 110, "span": 3 },  // optional: a fascia board (band) drawn ON this cabinet's top, up to the ceiling or the run's top line; NOT part of "height". ONE board: "span" = how many cabinets it covers along that top line, this one (the leftmost) and the next ones to its right
      "base": {                  // optional: what the cabinet stands on, when the drawing shows or states it; omit for the workshop's usual plinth
        "kind": "plinth",        // "plinth" (a recessed board under the carcass), "feet" (adjustable feet, open under the carcass) or "none" (sides to the floor)
        "height": 100,           // its height in mm (INCLUDED in the cabinet's "height"); omit when not given
        "setback": 30            // plinth only: how far its front board is set back from the carcass front; omit when not given
      },
      "worktop": {               // optional: a worktop (plan de travail) drawn over this cabinet AND the next ones: one board on top of the run, often thicker and wider; give it on the FIRST cabinet it covers only
        "span": 3,               // how many cabinets it covers, this one first, in the order you list them
        "thickness": 36,         // its thickness (written, or the industry default); thicker than the carcass boards when drawn thicker
        "overhang": { "front": 40, "left": 20, "right": 20, "back": 0 },  // how far it sticks out past the carcasses; its overall length minus the cabinets' widths, split between the sides it sticks out of
        "plan": { "frontLeft": 50, "frontRight": 50 }  // optional: its corners drawn ROUND in the top view, radius in mm ("backLeft", "backRight" too); omit for square corners
      },
      "overhang": { "front": 20, "left": 0, "right": 0, "back": 0 },  // optional: the cabinet's OWN top board lies ON its sides and sticks out by these amounts (a desk top over its drawers); omit for a top between the sides. Not with "slope"
      "handle": {                // optional: how the handles are DRAWN on the cabinet's fronts; omit for the usual (vertical in the middle of doors)
        "orientation": "horizontal",  // "vertical" or "horizontal": the direction of the handle line drawn
        "position": "bottom"          // "top", "middle" or "bottom" of the front: where it is drawn (wall unit doors often have it at the bottom)
      },
      "columns": [               // LEFT TO RIGHT as seen from the front, separated by full-height uprights; at least one
        {
          "width": 600,          // optional: CLEAR width between boards in mm; omit when not given, the space is shared equally
          "height": 1200,        // optional: OUTSIDE height from the floor of a column LOWER than the cabinet (a step in the top); omit when as high as the cabinet
          "depth": 350,          // optional: OUTSIDE depth of a column SHALLOWER than the cabinet (fronts aligned, it ends further forward); omit when as deep as the cabinet
          "sections": [          // BOTTOM TO TOP inside the column, separated by fixed shelves; at least one
            {
              "kind": "door",    // "open" (no front), "door" (hinged door) or "drawers" (stacked drawers)
              "height": 700,     // optional: CLEAR height between boards in mm; omit when not given, the space is shared equally
              "shelves": 1,      // adjustable shelves inside this section (open or behind a door); 0 when none
              "door": "double",  // required when kind = "door": "left" (hinged on the left), "right" (hinged on the right), "double" (two leaves), "up" (a flap opening upwards, hinged at the top) or "down" (a flap opening downwards)
              "drawers": 3,      // required when kind = "drawers": number of stacked drawers
              "handle": { "orientation": "horizontal", "position": "bottom" },  // optional: like the cabinet's "handle", for this section's fronts only
              "inside": {        // optional, open or door sections only: boards INSIDE the section, behind its door, split it into parts; the section's "shelves" is then 0
                "along": "height",   // "height": parts BOTTOM TO TOP (inner drawers under shelves); "width": parts LEFT TO RIGHT (a partial upright)
                "parts": [           // at least two
                  { "size": 420, "drawers": 2 },  // "size": optional CLEAR size along the split; "drawers": stacked drawers filling the part (behind a door: inner drawers)
                  { "shelves": 2 }                // "shelves": adjustable shelves in the part; a part can also have its own "inside" (split again)
                ]
              }
            }
          ]
        }
      ]
    }
  ]
}`;

export const RULES = `Rules:
- All lengths are numbers in millimetres (convert cm or m). Write numbers, not strings.
- Sections are listed from the BOTTOM of the column to the TOP. Example: a column with drawers at the bottom and an open shelf space above is [{"kind":"drawers",…},{"kind":"open",…}].
- Columns are listed from LEFT to RIGHT as seen from the front.
- A horizontal board that divides a column into separate fronts or openings is a fixed shelf between two sections. Adjustable shelves inside one opening are counted in "shelves".
- Column "width" and section "height" are CLEAR sizes between boards, always smaller than the outside sizes. Give one when the drawing states that clear size (for example a dimension chain between the boards), or when the parts are drawn clearly unequal (a low drawer under a tall door): then estimate it from the proportions (see "How to get every size"). OMIT it when they are drawn about equal: the software then shares the space equally.
- Never put the cabinet's outside width into a column width.
- Give a column "height" or "depth" only when that column is visibly lower or shallower than the rest of the cabinet (a stepped top in the front view, a shallower part in the side or top view). They are OUTSIDE sizes like the cabinet's, never larger: the cabinet's "height" and "depth" are those of its tallest and deepest column.
- Give a cabinet "slope" only when its top visibly runs at an angle in the front view (one side lower than the other, as under a roof). The cabinet's "height" is then its HIGHER side and the slope's "height" its lower side. Do not combine a slope with column heights or depths.
- Give "corners" only when a corner of the cabinet is drawn ROUND in the front view: the top (or the bottom) and a side meet in a curve instead of a right angle, often with the grain or the edge line running on around it. The radius is written ("R 120", "r=120") or estimated from the drawing against a written size, never less than the board thickness; list an estimated radius in "uncertain". A top with rounded corners lies between the sides (no "overhang") A cabinet with rounded BOTTOM corners may stand on its sides, on feet or on a plinth (the plinth keeps clear of the curve). Give "method" only when a note says how the curve is made.
- Give "planCorners" (with "overhang") or a worktop's "plan" only when the top view draws the top's corners round.
- Give "verticalCorners" only when the top view draws a corner of the whole cabinet round (its side bends into its front or back, from the bottom to the top), and "sideCorners" only when the side view draws one round (its top or bottom bends into its front or back). A round corner drawn on an overhanging top alone is "planCorners". Two curves of different views never meet at the same corner of the cabinet: when the drawing shows that, keep the one with the larger radius and say so in "notes".
- If the drawing shows several separate cabinets, describe each one as its own cabinet.
- Do not compute parts, materials, hardware or prices. Only describe the furniture.
- If a value is not readable or cannot be deduced, take the workshop's habit, the industry default or the drawing's proportions (see "How to get every size") and list its path in "uncertain".

How to get every size:
- A size is WRITTEN on the drawing, DEDUCED from the written sizes by arithmetic, or else ESTIMATED from the proportions. Write down which in "units" ("width: 1438 written, minus two 19 end panels, halved"; "height: about a fifth of the 2400 overall, estimated 480").
- Estimating: a sketch is not to scale, but its proportions are about right. Compare the part with a WRITTEN size next to it along the same direction (its share of the overall height, of the run's width), round to 10 mm, and list the path in "uncertain". Use it for what has no written size and no standard size that fits: a low unit much lower than a base unit, a drawer much lower than the door above it, a short top unit. Never give equal shares or the default height to parts drawn clearly unequal or clearly off the standard.
- A unit or module without its own dimension is a multiple or simple ratio of the main module size: units are built in ROUND sizes ({module}). A module that is not such a ratio has its size written on the drawing.
- To deduce the units' widths from a written overall size: take away the end panels, then share what is left between the modules drawn alike. If that gives a round size, it is the answer (1438 − 2×19 = 1400, two equal units → 700 each). If it does not (3290 − 2×19 = 3252, four units drawn alike → 813, not round), the units are the standard round module (here 800) and the rest (52) is in filler strips at the ends of the runs (a narrow strip next to a wall or a tall unit): never spread the rest over the units.
- A height that is neither written nor deducible from written sizes, of a unit drawn as the standard kind (base units under a worktop when only the overall height is given, wall units over them), takes the workshop's habits, else the industry default below. A unit drawn clearly lower or higher than that standard is estimated from the proportions.

How furniture is built (read the drawing with this in mind):
- Panel furniture is built from separate units (carcasses), each with its own two sides, placed side by side or stacked. A run drawn as one long block is usually several units: split it at the vertical lines that run the full height of the run, into units of 300 to 1200 mm (a unit has one or two doors, or one stack of drawers, per column; one or two columns). Describe each unit as its own cabinet.
- Stacked units: a horizontal line that crosses the whole run, every column of it, with different fronts above and below (doors below and open shelves above, tall doors below and short doors above), separates two rows of units, one standing on the other. Describe the upper row as its own cabinet(s), not as sections of tall cabinets. When some unit of the run goes up through that line (a tall door from the floor to the top), the line does not split the units next to it: each of their columns is one tall cabinet with sections (a door, an open niche, a door).
- Wall units: units drawn high up with empty wall under them (above base units, a worktop or a sink) are wall units, NOT units standing on the floor. Give each one a "placement": "x" from the floor units below it (the widths and fillers of the floor cabinets to its left added up; a unit standing right over a floor unit has that unit's x, after the floor unit's left filler), "z" its bottom above the floor. A wall unit whose top lines up with the tall units' top has z = the tall units' height minus the wall unit's height. Its "height" is its own carcass only.
- Empty spaces: a tall area with NOTHING drawn in it (no front, no handle, no shelf, no hanging rail), between a low unit on the floor and a unit above it, is free space (for coats, a bench, a niche in the wall), not a cabinet and not an open section: do not describe it. The low unit is its own cabinet with its own height, and the unit above is a raised cabinet with its "placement" (x, and z its bottom above the floor). Only an opening with shelves drawn in it, or a short niche between fronts of one tall unit, is an "open" section.
- Order the cabinets: first those standing on the floor, from left to right; then those above them (wall units, units standing on other units, a desk or box fixed higher up), from left to right.
- An overall dimension often includes parts that are not units: a visible end panel at each free end of a run, filler strips, a worktop on top, a fascia board. A double line at the end of a run is an end panel. Subtract them: the cabinets' widths add up to the overall width minus these parts.
- Filler strips: a narrow strip without a door or handle at the end of a run of units (next to a wall, a tall unit or the run's end) is a filler: give it in that cabinet's "fillers" (on a wall unit too when the strip goes up beside it), never as a cabinet or a column.
- Fascia: a band drawn across the top of the units, from the units' top line up to the run's top line, is a fascia board: it is ONE board over the whole band: give "fascia" once, on the leftmost cabinet under it, with "span" the number of cabinets it covers (the tall units, and the wall units when it runs over them); not a cabinet and not part of any height.
- A worktop or top board drawn over the units is not part of their height: give it as "worktop" on the first cabinet it covers, with "span" the number of cabinets under it (count units standing on others too when it rests on them). A written overall width measured along the worktop is the worktop's length: its overhangs are that length minus the cabinets' widths. Only a top that belongs to ONE cabinet and lies on its sides (a desk top, a box's lid sticking out over its fronts) is that cabinet's "overhang", and then it is part of its height. In the front view it shows as a band across the unit's full width ABOVE its fronts (a strip between the unit's top line and the top edge of its drawers or doors, as thick as a board): that band is the top lying on the sides, so give "overhang" (front {desk_overhang} unless drawn otherwise, and left or right where it sticks out past the sides). It is the usual top of a desk and of a box. Fronts reaching the unit's top line have no such top.
- Base: a recessed band under the fronts at the floor is a plinth; its height when written goes in "base" (part of the cabinet's height, never added to it). Feet drawn under a unit (or "pieds", "Füsse" written) are "base": {"kind": "feet"}. A unit hung on the wall or standing on others has no base: do not give one.
- Inside a door: when the drawing or a note shows what is behind a door (dashed lines, "2 tiroirs intérieurs", "inner drawers", a vertical board in a view with the doors open), describe it in that section's "inside": inner drawers at the bottom of a wardrobe under shelves are "along": "height" with a drawers part then a shelves part; a vertical board splitting the space behind one door (two stacks of shelves) is "along": "width". A part with its own fixed boards above it is split again ("inside" in the part). Never make inner drawers a section of their own: they have no front of their own.
- Handles: a handle drawn as a horizontal line is "orientation": "horizontal"; a handle drawn near the bottom (or top) edge of the fronts is "position": "bottom" (or "top"). A door high up (a wall unit, or the top door of a tall unit) drawn with a horizontal handle along its bottom edge opens upwards: "door": "up" (it then needs no "handle"). Give "handle" on the cabinet when all its fronts are drawn that way, else on each section drawn that way (an upper door with a horizontal handle above a lower door with a vertical one).
- Sections whose split lines up with a line of a neighbouring unit (the underside of the wall units, a worktop, the top of the base units) are split at that height: the clear height of the lowest section is that line's height above the floor minus the plinth and one board (19). Give it; the section above takes the rest.`;

/**
 * Industry defaults for what a drawing does not state, in mm. Data rather than prose, so that a workshop can edit
 * them (settings) and the prompt is generated from them; learned habits and the drawing's own values override them.
 */
export interface IntakeDefaults {
  /** Depth without doors, by kind of furniture. */
  depth: { kitchen: number; wardrobe: number; sideboard: number; wall: number; shelving: number; desk: number };
  /** Kitchen base unit height on the floor, base included, when only the worktop height is drawn. */
  baseUnitHeight: number;
  /** Plinth height under floor units. */
  plinth: number;
  /** Wall unit height. */
  wallUnitHeight: number;
  /** Visible end panel thickness. */
  endPanel: number;
  /** Worktop thickness. */
  worktop: number;
  /** Height of a fascia board (bandeau) between tall units and the ceiling, when it is drawn but not dimensioned. */
  fascia: number;
  /** The most common unit width (module), without a size grid. */
  module: number;
  /** Units are built in multiples of this, without a size grid. */
  moduleStep: number;
  /** How far a desk top (a cabinet's own top on its sides) sticks out at the front, unless drawn otherwise. */
  deskOverhang: number;
  /** Size grid the workshop builds to (all furniture): unit widths and heights follow it. None: round sizes. */
  system?: DimensionSystem;
}

export const INDUSTRY_DEFAULTS: IntakeDefaults = {
  depth: { kitchen: 560, wardrobe: 580, sideboard: 450, wall: 320, shelving: 300, desk: 600 },
  baseUnitHeight: 870,
  plinth: 150,
  wallUnitHeight: 720,
  endPanel: 19,
  worktop: 40,
  fascia: 100,
  module: 600,
  moduleStep: 50,
  deskOverhang: 20,
};

/**
 * The defaults of a workshop that builds to a dimension system (SMS, SMS+, EURO): its plinth, unit heights and depths,
 * worktop; the other values stay the industry defaults. Without a system, `INDUSTRY_DEFAULTS`.
 */
export function defaultsFor(system: DimensionSystem | undefined): IntakeDefaults {
  if (!system) return INDUSTRY_DEFAULTS;
  const s = dimensionStandard(system);
  return {
    ...INDUSTRY_DEFAULTS,
    depth: { ...INDUSTRY_DEFAULTS.depth, kitchen: s.baseUnit.depth, wall: s.wallUnit.depth },
    baseUnitHeight: s.base.height + s.baseUnit.height,
    plinth: s.base.height,
    wallUnitHeight: s.wallUnit.heights[0]!,
    worktop: s.worktop.thickness,
    module: s.widths.main[0]!,
    system,
  };
}

const SYSTEM_NAMES: Record<DimensionSystem, string> = { sms: "SMS (Swiss)", sms_plus: "SMS+ (Swiss)", euro: "EURO (EN 1116)" };

/** How units are sized: the module phrase of the rules, for the workshop's grid or round sizes without one. */
export function moduleText(system: DimensionSystem | undefined, d: Pick<IntakeDefaults, "module" | "moduleStep"> = INDUSTRY_DEFAULTS): string {
  if (!system) return `multiples of ${d.moduleStep} mm; ${d.module} is the most common module, units drawn twice as wide are 2 modules = ${2 * d.module}`;
  const s = dimensionStandard(system);
  const main = s.widths.main[0]!;
  return `the workshop's ${SYSTEM_NAMES[system]} grid below; ${main} is the most common module, units drawn twice as wide are 2 modules = ${2 * main}`;
}

/** The size grid block of the prompt, or an empty string without a system. Applies to every kind of furniture. */
export function gridText(system: DimensionSystem | undefined): string {
  if (!system) return "";
  const s = dimensionStandard(system);
  const lines = [
    `Size grid: this workshop builds ALL its furniture (kitchens, wardrobes, sideboards, shelving…) to the ${SYSTEM_NAMES[system]} grid. A size that is not written takes the nearest grid size; a written size is kept as written.`,
    `- Unit widths: ${s.widths.main.join(" and ")} (main), ${s.widths.secondary.join(", ")}; the widths of all grid sizes: ${gridWidths(system).join(", ")}. End panels and fillers are outside the grid widths.`,
  ];
  if (s.heightStep) {
    lines.push(`- Heights above the plinth in sixths of ${s.heightStep} (${[1, 2, 3, 4, 5, 6].map((n) => n * s.heightStep!).join(", ")}…): base units ${s.baseUnit.height}, wall units ${s.wallUnit.heights.join(" or ")}, tall units ${s.tallUnit.heights.join(" or ")}. Door and drawer fronts take whole sixths${system === "sms_plus" ? ", the top drawer of a base unit 162 (one sixth + 35)" : ""}.`);
  } else {
    lines.push(`- Heights above the base: base units ${s.baseUnit.height}, wall units ${s.wallUnit.heights.join(" or ")}, tall units ${s.tallUnit.heights.join(" or ")}.`);
  }
  lines.push(`- Base: ${s.base.kind === "feet" ? "feet" : "plinth"} ${s.base.height} high, set back ${s.base.setback}. Worktops ${s.worktop.thickness} thick, ${s.worktop.overhang} over the fronts. Wall units at least ${s.wallUnit.depth} deep.`);
  return lines.join("\n");
}

/** The reading rules, with the module phrase of the workshop's grid and its desk top overhang. */
export function rulesText(system: DimensionSystem | undefined, d: IntakeDefaults = defaultsFor(system)): string {
  return RULES.replace("{module}", moduleText(system, d)).replace("{desk_overhang}", String(d.deskOverhang));
}

/** The defaults block of the intake prompt. */
export function defaultsText(d: IntakeDefaults = INDUSTRY_DEFAULTS): string {
  return `Industry defaults, for every value the drawing does not state (the workshop's habits and examples, when given, override them):
- Depth (doors excluded): kitchen base and tall units ${d.depth.kitchen}; wardrobes and dressing units ${d.depth.wardrobe}; sideboards and low units ${d.depth.sideboard}; wall units ${d.depth.wall}; shelving and bookcases ${d.depth.shelving}; desks ${d.depth.desk}.
- Kitchen base units standing on the floor: ${d.baseUnitHeight} high, base included (on a ${d.plinth} plinth), when only the worktop height is given.
- Wall units: ${d.wallUnitHeight} high.
- Visible end panels ${d.endPanel} thick; worktops ${d.worktop} thick; a fascia board drawn above tall units (a band up to the ceiling) ${d.fascia} high. A unit's height includes its plinth, never the fascia or worktop above it: a tall unit under a fascia is the overall height minus the fascia (the fascia goes in "fascia").
- Drawers: equal fronts unless drawn otherwise.${d.system ? `\n${gridText(d.system)}` : ""}`;
}

const ANSWER = `Answer with ONE JSON object and nothing else. Write "units" FIRST: survey the drawing before describing it.
{
  "units": [                     // every separate unit (carcass) you see, before writing the design
    {
      "what": "base unit with 3 drawers",          // short description
      "from": "left end of the run, first of two equal modules", // where it is in the drawing, in terms of the written dimensions
      "sizes": "width (1438 − 2×19) / 2 = 700; height 760 written, minus worktop 40 = 720; depth: habit", // how each size was written or deduced
      "on": "floor"              // "floor", or what it stands on or hangs above ("on the base units", "wall, above the worktop")
    }
  ],
  "outside": ["19 mm end panel at both ends", "worktop on top"],  // parts that are not units but are inside the overall dimensions
  "design": { …the design object: ONE cabinet per entry of "units", in the same order (floor units left to right, then the others)… },
  "notes": ["short sentences for the person who checks your reading: what was unclear, what you assumed"],
  "uncertain": ["paths of values you guessed or could not read clearly, e.g. \\"cabinets.0.depth\\", \\"cabinets.0.columns.1.sections.0.drawers\\""],
  "boxes": { "c1": [120, 300, 560, 910] }  // per cabinet id: the box of its outline in the drawing's front view, [left, top, right, bottom] in thousandths of the image's width and height (0–1000, origin top left); leave out a cabinet drawn in no front view
}
Paths use dots and zero-based indexes: cabinets.<i>.columns.<j>.sections.<k>.<field>. Values not listed in "uncertain" are taken as read from the drawing.`;

type PromptRule = Pick<IntakeRule, "id" | "text" | "base" | "changed"> & { enabled?: boolean };
type PromptValues = ReadonlyMap<string, Pick<TokenValue, "value" | "unit">>;
const ruleLine = (r: PromptRule, values: PromptValues) => `- [${r.id}] ${resolveTokens(r.text, values).replace(/\s+/g, " ").trim()}`;
const RULES_APPLIED = `Add "rulesApplied": ["r3", …] to your answer: the ids of the rules that changed your reading ([] when none did).`;

/**
 * The rules of the packs the workshop applies (and copies of them in a profile written before): they rank above the built-in defaults, below its habits and own rules. "" without any.
 */
export function baseRulesText(rules: readonly PromptRule[] | undefined, values: PromptValues = new Map()): string {
  const active = activeRules(rules);
  const base = active.filter(isBaseRule);
  if (!base.length) return "";
  return [
    "Industry rules this workshop builds to, for all its furniture, when the drawing does not say otherwise. They override the industry defaults above; the workshop's learned habits and its own rules, when given below, override them, and so do the values written on the drawing. Those about an appliance apply only when it is drawn or named.",
    ...base.map((r) => ruleLine(r, values)),
    // Asked once: with the workshop's own rules when there are some.
    ...(base.length === active.length ? [RULES_APPLIED] : []),
  ].join("\n");
}

/**
 * The workshop's own rules for reading drawings (settings, or approved from corrections): active rules only, the newest
 * when there are more than `MAX_INTAKE_RULES`; "" without any.
 */
export function workshopRulesText(rules: readonly PromptRule[] | undefined, values: PromptValues = new Map()): string {
  const active = activeRules(rules).filter((r) => !isBaseRule(r));
  if (!active.length) return "";
  return [
    "Rules of this workshop, set by its people. They override the industry defaults and the learned habits; the values written on the drawing override them. Follow each rule that applies to this drawing.",
    ...active.map((r) => ruleLine(r, values)),
    RULES_APPLIED,
  ].join("\n");
}

/**
 * The boards a model hears of: the workshop's own decors. The generic panels, which no drawing names, only when the
 * construction settings use them or there is nothing else.
 */
export function boardsToName(profile: CompanyProfile): CompanyProfile["boards"] {
  const named = profile.boards.filter((b) => !b.generic || profileReferences(profile, "board", b.id).length > 0);
  return named.some((b) => !b.generic) ? named : profile.boards;
}

export function boardsText(profile: CompanyProfile): string {
  const lines = boardsToName(profile).map((b) => `- "${b.id}": ${b.name}${b.supplierRef ? ` (${b.supplierRef})` : ""}, ${b.thickness} mm`);
  return `Boards of this workshop (use an id only if the drawing names that board or decor; otherwise omit carcassBoardId and frontBoardId):
${lines.join("\n")}`;
}

export const EXAMPLES_HEADING = "Examples of furniture this workshop has built (read and checked by a person).";

/** The examples block of the prompt, or an empty string without examples. */
export function examplesText(examples: readonly IntakeExample[] = []): string {
  const used = examples
    .map((e) => ({ description: e.description, design: downgradeDesign(e.design) }))
    .filter((e) => e.design !== null)
    .slice(0, MAX_EXAMPLES);
  if (!used.length) return "";
  return [
    `${EXAMPLES_HEADING} They show how this workshop's furniture is usually built and described. Their drawings are not shown. Read every dimension and the structure from THE DRAWING YOU ARE GIVEN; never copy an example's values.`,
    ...used.map((e, i) => `Example ${i + 1}: ${e.description.replace(/\s+/g, " ").trim()}\n${JSON.stringify(e.design)}`),
  ].join("\n\n");
}

/** What the prompt knows of the workshop beyond its profile: examples, designs to learn habits from, defaults. */
export interface WorkshopKnowledge {
  examples?: readonly IntakeExample[] | undefined;
  habits?: readonly AnyDesignInput[] | undefined;
  defaults?: IntakeDefaults | undefined;
  /** Overrides of the profile's values, nearest last (see `tokenValues`). */
  tokenLayers?: ReadonlyArray<readonly IntakeTokenInput[]> | undefined;
  /** The texts of the packs' rules (see `packRules`). */
  packTexts?: PackTexts | undefined;
}

/** The system prompt for a profile, with what is known of the workshop: defaults, learned habits, examples. */
export function intakeSystemPrompt(profileInput: CompanyProfileInput | CompanyProfile, knowledge: readonly IntakeExample[] | WorkshopKnowledge = {}): string {
  const k: WorkshopKnowledge = Array.isArray(knowledge) ? { examples: knowledge as readonly IntakeExample[] } : (knowledge as WorkshopKnowledge);
  const profile = parseProfile(profileInput as CompanyProfileInput);
  const layers = k.tokenLayers ?? [];
  const defaults = k.defaults ?? defaultsOf(profile, ...layers);
  // Together, so that the limit of rules counts them all.
  const rules = [...profile.intakeRules, ...packRules(profile, k.packTexts ?? {})];
  const values = tokenValues(profile, ...layers);
  return [
    "You read technical drawings and sketches of panel furniture (cabinets, wardrobes, sideboards, shelving) for a joinery workshop, and describe the furniture as a structured design. The workshop's software computes the parts and the price from your description; you never do.",
    DESIGN_DESCRIPTION,
    rulesText(defaults.system, defaults),
    defaultsText(defaults),
    baseRulesText(rules, values),
    habitsText(k.habits ?? []),
    workshopRulesText(rules, values),
    boardsText(profile),
    examplesText(k.examples),
    ANSWER,
  ].filter(Boolean).join("\n\n");
}

export const INTAKE_INSTRUCTION = "Read this drawing and describe the furniture as the design object. Answer with the JSON object only.";

/** Languages the notes and a suggested rule can be written in, by the interface's locale code. */
const RULE_LANGUAGES: Record<string, string> = { en: "English", fr: "French", de: "German", it: "Italian" };
const languageOf = (locale = "en") => RULE_LANGUAGES[locale.slice(0, 2).toLowerCase()] ?? "English";

/**
 * Asks for the notes in the interface's language: the person checking the reading reads them. In the user turn, so
 * the system prompt stays the same (and cached) whatever the language; nothing for English, the prompt's own language.
 */
export function notesLanguage(locale = "en"): string {
  const language = languageOf(locale);
  return language === "English" ? "" : `Write the "notes" in ${language}.`;
}
const withLanguage = (text: string, locale?: string) => { const l = notesLanguage(locale); return l ? `${text} ${l}` : text; };

/**
 * The person's instructions for a drawing, written before its first reading. In the user turn of every request: a
 * repair only carries the rejected answer, and would lose them.
 */
export function instructionsText(instructions = ""): string {
  const text = instructions.trim();
  if (!text) return "";
  return [
    `Instructions from the person for THIS drawing:\n${text}`,
    "Follow them. They come before the workshop's rules and habits, the defaults and your own reading; only a later correction from the person comes before them. Where they contradict a dimension written on the drawing, follow them and say so in \"notes\". When they name a decor or a material, use the board of the list that matches it best for \"carcassBoardId\" or \"frontBoardId\". When no board of the list matches, or the instruction is about something the design object cannot describe (a decor for the shelves only, or for a single door), do not guess: leave it out and say so in \"notes\".",
  ].join("\n\n");
}

/** The path of a rounded corner in the design as proposed (version 1 names the top's plan corners `planCorners`,
 * and those of the whole cabinet `verticalCorners`). Problems of a top's own corners name the top and are not asked again. */
function cornerPath(parsed: Design, cabinetId: string, corner: string, v1: boolean): string {
  const head = `cabinets.${Math.max(0, parsed.cabinets.findIndex((c) => c.id === cabinetId))}`;
  if (corner === "plan") return v1 ? `${head}.planCorners` : `${head}.top.plan`;
  if (corner.startsWith("front") || corner.startsWith("back")) return `${head}.${v1 ? "verticalCorners" : "planCorners"}.${corner}`;
  if (corner.endsWith("Front") || corner.endsWith("Back")) return `${head}.sideCorners.${corner}`;
  return `${head}.corners.${corner}`;
}

/** A hint on how to fix a problem, for the codes models most often get wrong. */
function hint(p: IntakeProblem): string {
  if (p.code === "dimensions_overflow") {
    return `The ${p.params?.axis === "width" ? "column widths" : "section heights"} you gave are larger than the space inside the cabinet. They are CLEAR sizes between boards, not outside sizes. Remove them (the software then shares the space equally) unless the drawing states them.`;
  }
  if (p.code === "sloped_top_height") {
    return `The slope's "height" is the OUTSIDE height at the LOWER side, from the floor: lower than the cabinet's "height" (the higher side) and at least ${p.params?.min ?? "the base plus two boards"} mm. Fix it, or omit "slope" when the top is level.`;
  }
  if (p.code === "corner_radius") {
    return `A rounded corner's "radius" is its OUTSIDE radius in mm, from ${p.params?.min ?? "the board thickness"} to ${p.params?.max ?? "what the cabinet leaves"} mm. Fix it, or omit the corner when the drawing shows it square.`;
  }
  if (p.code === "corner_unsupported") {
    const w = p.params?.with;
    return w === "overhang" || w === "no_top" ? "Rounded TOP corners need the top between the sides: omit \"overhang\" on that cabinet, or omit the corners."
      : w === "slope" ? "A sloped top cannot have rounded corners: omit \"slope\" or the corners."
      : w === "column_sizes" ? "A cabinet with rounded corners has columns of its own size: omit the columns' \"height\" and \"depth\", or the corners."
      : w === "between" ? "\"planCorners\" need a top lying on the sides (\"overhang\"); omit them otherwise."
      : w === "meets" ? "Two rounded corners of different views meet at the same corner of the cabinet: keep the one the drawing shows most clearly, omit the other."
      : w === "two_ways" ? "A \"kerf\" curve cannot be combined with a curve of another view: omit \"method\" on both corners, or omit one of them."
      : w === "filler" ? "A cabinet rounded at the front in the top view has no filler on that side: omit the filler or the corner."
      : w === "skirting" ? "Omit this corner: the cabinet's back is cut out for the skirting board."
      : "Omit this corner's \"method\", or the corner.";
  }
  if (p.code === "column_exceeds_cabinet") {
    return `A column's ${p.params?.axis === "depth" ? "depth" : "height"} is an OUTSIDE size and at most the cabinet's: the cabinet's ${p.params?.axis === "depth" ? "depth" : "height"} is that of its ${p.params?.axis === "depth" ? "deepest" : "tallest"} column. Fix the cabinet's size, or omit the column's when it is as large as the cabinet.`;
  }
  if (p.code === "invalid_type" && p.params?.expected === "array" && /sections$/.test(p.path)) return "Every column needs \"sections\": a list of at least one section (bottom to top).";
  if (p.code === "invalid_type" && p.params?.expected === "array" && /columns$/.test(p.path)) return "Every cabinet needs \"columns\": a list of at least one column (left to right).";
  if (p.code === "invalid_type" && p.params?.expected === "number") return "Write the value as a number in mm.";
  if (p.code === "unknown_board") return "Omit this board id: the workshop default is used.";
  if (p.code === "not_json") return "Answer with the JSON object only.";
  return "";
}

export function problemLines(problems: readonly IntakeProblem[]): string {
  return problems.map((p) => {
    const h = hint(p);
    return `- ${p.path || "(answer)"} · ${p.code} · ${p.message}${h ? `\n  Fix: ${h}` : ""}`;
  }).join("\n");
}

/** User-turn text of a repair request: the problems first, then the previous answer. */
export function repairText(previous: string, problems: readonly IntakeProblem[]): string {
  const notJson = problems.some((p) => p.code === "not_json");
  return [
    `Your previous answer was rejected by the software. Problems (path · code · message):\n${problemLines(problems)}`,
    notJson
      ? `Your previous answer (not a JSON object):\n${previous.slice(0, 4000)}`
      : `Your previous answer:\n${previous.slice(0, 8000)}`,
    "Look at the drawing again, fix every problem listed, and return the complete corrected JSON object (design, notes, uncertain). Do not repeat the same values that were rejected.",
  ].join("\n\n");
}

/* ---------- answer ---------- */

/** `cabinets[0].width` and `cabinets/0/width` become `cabinets.0.width`. */
export function normalisePath(path: string): string {
  return path.trim().replace(/^\$\.?/, "").replace(/^design\./, "").replace(/\[(\d+)\]/g, ".$1").replace(/[/]/g, ".").replace(/^\./, "").replace(/\.{2,}/g, ".");
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim()) : typeof v === "string" && v.trim() ? [v.trim()] : []);

/** The parts of an answer that are used: the design (as given), notes and uncertain paths. Everything else is dropped. */
export function extractAnswer(data: unknown): {
  design: unknown; notes: string[]; uncertain: string[]; frame?: DrawingFrame; boxes?: DrawingBoxes;
  rulesApplied?: string[]; rule?: RuleSuggestion; ruleConflict?: string;
} {
  const o = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as Record<string, unknown>;
  // A model may answer with the design itself.
  let design: unknown = "design" in o ? o.design : "cabinets" in o ? o : undefined;
  if (design && typeof design === "object" && !Array.isArray(design) && !("schemaVersion" in design)) {
    design = { schemaVersion: DESIGN_V1_VERSION, ...(design as object) };
  }
  design = tidyDesign(design);
  const f = o.frame;
  const frame = Array.isArray(f) && f.length === 4 && f.every((v) => typeof v === "number" && Number.isFinite(v)) && f[0] < f[2] && f[1] < f[3] ? (f as DrawingFrame) : undefined;
  const boxes = boxesOf(o.boxes);
  const rule = ruleOf(o.rule);
  const conflict = typeof o.ruleConflict === "string" && o.ruleConflict.trim() ? o.ruleConflict.trim() : undefined;
  const applied = [...new Set(strings(o.rulesApplied).map((s) => s.trim()))];
  return {
    design, notes: strings(o.notes), uncertain: strings(o.uncertain).map(normalisePath), ...(frame ? { frame } : {}), ...(boxes ? { boxes } : {}),
    ...(applied.length ? { rulesApplied: applied } : {}), ...(rule ? { rule } : {}), ...(conflict ? { ruleConflict: conflict } : {}),
  };
}

/** A rule suggestion from an answer: `{ text, replaces? }` or a bare string; anything else (null, empty) is none. */
function ruleOf(v: unknown): RuleSuggestion | undefined {
  const o = typeof v === "string" ? { text: v } : v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  const text = typeof o?.text === "string" ? o.text.replace(/\s+/g, " ").trim().slice(0, MAX_RULE_LENGTH) : "";
  if (!text) return undefined;
  const replaces = typeof o?.replaces === "string" && o.replaces.trim() ? o.replaces.trim() : undefined;
  return { text, ...(replaces ? { replaces } : {}) };
}

/** The rule fields of an answer, with only ids of the profile's rules and its packs'. */
function ruleFields(a: ReturnType<typeof extractAnswer>, profile: CompanyProfile, packTexts: PackTexts = {}): Pick<Extract<IntakeResult, { status: "ok" }>, "rulesApplied" | "rule" | "ruleConflict"> {
  const known = new Set([...profile.intakeRules, ...packRules(profile, packTexts)].map((r) => r.id));
  const rule = a.rule && a.rule.replaces !== undefined && !known.has(a.rule.replaces) ? { text: a.rule.text } : a.rule;
  return {
    ...(known.size ? { rulesApplied: (a.rulesApplied ?? []).filter((id) => known.has(id)) } : {}),
    ...(rule ? { rule } : {}),
    ...(a.ruleConflict && known.has(a.ruleConflict) ? { ruleConflict: a.ruleConflict } : {}),
  };
}

/**
 * Leaves out what a model writes for "none" where the design takes only a positive size: a filler of 0 mm (models
 * write `"fillers": {"left": 0}` for a side without one), and then an empty `fillers`. Saves a repair round for it.
 */
export function tidyDesign(design: unknown): unknown {
  const cabinets = (design as { cabinets?: unknown } | null)?.cabinets;
  if (!Array.isArray(cabinets)) return design;
  let changed = false;
  const tidy = cabinets.map((c) => {
    const f = (c as { fillers?: unknown } | null)?.fillers;
    if (!f || typeof f !== "object" || Array.isArray(f)) return c;
    const kept = Object.fromEntries(Object.entries(f as Record<string, unknown>).filter(([, v]) => !(typeof v === "number" && v <= 0)));
    if (Object.keys(kept).length === Object.keys(f).length) return c;
    changed = true;
    const { fillers: _, ...rest } = c as Record<string, unknown>;
    return Object.keys(kept).length ? { ...rest, fillers: kept } : rest;
  });
  return changed ? { ...(design as object), cabinets: tidy } : design;
}

/** The answer's "boxes", keeping only well-formed ones (four numbers within 0–1000, left < right, top < bottom). */
export function boxesOf(v: unknown): DrawingBoxes | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const out: DrawingBoxes = {};
  for (const [id, b] of Object.entries(v as Record<string, unknown>)) {
    if (!Array.isArray(b) || b.length !== 4 || !b.every((x) => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 1000)) continue;
    const [l, t, r, bt] = b as number[];
    if (l! < r! && t! < bt!) out[id] = [l!, t!, r!, bt!];
  }
  return Object.keys(out).length ? out : undefined;
}

/** The boxes of the cabinets the design has (a box under an id the design lost is dropped). */
function boxesFor(design: Design, boxes: DrawingBoxes | undefined): DrawingBoxes | undefined {
  if (!boxes) return undefined;
  const kept = Object.fromEntries(design.cabinets.filter((c) => boxes[c.id]).map((c) => [c.id, boxes[c.id]!]));
  return Object.keys(kept).length ? kept : undefined;
}

/** What the overlay check asks for besides the design: where the furniture is in the drawing. */
export function frameText(width: number, height: number): string {
  return `Also give "frame": [left, top, right, bottom], the box of the furniture's outer outline in the drawing, in pixels of the image (${width} × ${height} px, origin top left): everything the overall dimensions cover (end panels, plinth, fascia, worktop), not the dimension lines, notes or title.`;
}

/** Whether a dotted path names something in the design. */
export function pathExists(design: unknown, path: string): boolean {
  let v: unknown = design;
  for (const key of path.split(".")) {
    if (v === null || typeof v !== "object") return false;
    if (!(key in (v as object))) return false;
    v = (v as Record<string, unknown>)[key];
  }
  return true;
}

/**
 * The guessed paths of an answer that name something in it, as paths of the parsed (version 2) design. Paths of a
 * version 1 answer are carried over to the migrated design.
 */
export function uncertainPaths(answer: unknown, parsed: Design, paths: readonly string[]): string[] {
  const v1 = (answer as { schemaVersion?: unknown } | null)?.schemaVersion === DESIGN_V1_VERSION;
  return [...new Set(paths.filter((p) => pathExists(answer, p)).map((p) => (v1 ? migrateDesignPath(p, parsed) : p)))];
}

/** Engine path of an overflow message (`c1/col0`) as a design path (`cabinets.0.columns.0.sections`). */
function overflowPath(design: Design, path: string | undefined, axis: unknown): string {
  const [id, col] = (path ?? "").split("/");
  const ci = Math.max(0, design.cabinets.findIndex((c) => c.id === id));
  const m = /^col(\d+)$/.exec(col ?? "");
  if (m) return `cabinets.${ci}.columns.${m[1]}.sections`;
  return axis === "width" ? `cabinets.${ci}.columns` : `cabinets.${ci}`;
}

/** Engine path of a column (`c1/col0`) as a design path (`cabinets.0.columns.0`). */
function columnPath(design: Design, path: string | undefined): string {
  const [id, col] = (path ?? "").split("/");
  const ci = Math.max(0, design.cabinets.findIndex((c) => c.id === id));
  const j = Math.max(0, design.cabinets[ci]?.columns.findIndex((c) => c.id === col) ?? 0);
  return `cabinets.${ci}.columns.${j}`;
}

function problemOfIssue(i: InputIssue): IntakeProblem {
  const p: IntakeProblem = { path: i.path, code: i.code ?? "invalid", message: i.message };
  if (i.params) p.params = i.params;
  return p;
}

/**
 * The engine's verdict on a proposed design: the parsed design (unknown keys such as a price dropped, defaults applied,
 * version 1 migrated to version 2), or the problems to repair, named by paths of the design as proposed. Problems are input issues, `dimensions_overflow` (given sizes that do not fit), `column_exceeds_cabinet` (a column larger than its cabinet), `sloped_top_height` (a slope's low side out of range) and the rounded corners that cannot be built (`corner_unsupported`, `corner_radius`); other
 * engine messages are facts about the furniture, shown to the reviewer, not reading errors.
 */
export function validateProposal(design: unknown, profileInput: CompanyProfileInput | CompanyProfile): { design: Design; problems: [] } | { design: null; problems: IntakeProblem[] } {
  if (design === undefined || design === null) return { design: null, problems: [{ path: "design", code: "missing", message: "the answer has no design object" }] };
  try {
    const parsed = parseDesign(design);
    // The proposal itself, so that issues name its own (version 1) fields.
    const result = deriveParts(design, profileInput);
    const overflow = result.messages.filter((m) => m.code === "dimensions_overflow" || m.code === "column_exceeds_cabinet" || m.code === "sloped_top_height" || ((m.code === "corner_unsupported" || m.code === "corner_radius") && !m.path?.includes("/")));
    const v1 = (design as { schemaVersion?: unknown }).schemaVersion === DESIGN_V1_VERSION;
    if (overflow.length) {
      return {
        design: null,
        problems: overflow.map((m) => (m.code === "corner_unsupported" || m.code === "corner_radius"
          ? {
            path: cornerPath(parsed, m.cabinetId, String(m.params.corner), v1),
            code: m.code,
            message: m.code === "corner_radius"
              ? `the corner's radius ${m.params.radius} mm must be from ${m.params.min} to ${m.params.max} mm`
              : `this rounded corner cannot be built here (${m.params.with})`,
            params: m.params,
          }
          : m.code === "sloped_top_height"
          ? {
            path: `cabinets.${Math.max(0, parsed.cabinets.findIndex((c) => c.id === m.cabinetId))}.${v1 ? "slope" : "top.slope"}.height`,
            code: m.code,
            message: `the slope's low height ${m.params.height} mm must be lower than the cabinet's ${m.params.max} mm and at least ${m.params.min} mm`,
            params: m.params,
          }
          : m.code === "column_exceeds_cabinet"
          ? {
            path: `${columnPath(parsed, m.path)}.${m.params.axis}`,
            code: m.code,
            message: `the column's ${m.params.axis} ${m.params.size} mm is larger than the cabinet's ${m.params.max} mm`,
            params: m.params,
          }
          : {
            path: overflowPath(parsed, m.path, m.params.axis),
            code: m.code,
            message: `the given ${m.params.axis}s do not fit: only ${m.params.available} mm are available inside (boards subtracted); omit or reduce sizes`,
            params: m.params,
          })),
      };
    }
    return { design: parsed, problems: [] };
  } catch (e) {
    if (e instanceof EngineInputError) return { design: null, problems: (e.issues.length ? e.issues : [{ path: "", message: e.message }]).map(problemOfIssue) };
    throw e;
  }
}

/* ---------- loop ---------- */

export class Cancelled extends Error {}

/** Waits for a promise unless the signal fires first; the request itself cannot be aborted, its answer is ignored. */
export function abortable<T>(p: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return p;
  if (signal.aborted) return Promise.reject(new Cancelled());
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new Cancelled());
    signal.addEventListener("abort", onAbort, { once: true });
    p.then(
      (v) => { signal.removeEventListener("abort", onAbort); resolve(v); },
      (e) => { signal.removeEventListener("abort", onAbort); reject(e); },
    );
  });
}

const NOT_JSON: IntakeProblem = { path: "", code: "not_json", message: "the answer is not a JSON object" };

/** What every reading sends and reports, whatever it reads. */
export type AskOptions = Pick<IntakeOptions, "transport" | "provider" | "model" | "image" | "maxRepairs" | "signal" | "onProgress" | "now" | "instructions" | "effort">;

export type AskResult<T> =
  | { status: "ok"; value: T; attempts: IntakeAttempt[] }
  | Exclude<IntakeResult, { status: "ok" }>;

/**
 * The answer-and-repair loop: the first request carries `firstText`, then every rejected answer goes back with its
 * problems (`repair`), up to `maxRepairs` times. `accept` turns an answer into a value, or says what is wrong with it.
 * Shared by furniture and room readings.
 */
export async function askModel<T>(o: AskOptions, ask: {
  system: string;
  firstText: string;
  extra?: readonly DrawingImage[];
  repair: (previous: string, problems: readonly IntakeProblem[]) => string;
  accept: (data: unknown, last: boolean) => { value: T } | { problems: IntakeProblem[] };
}): Promise<AskResult<T>> {
  const maxAttempts = 1 + Math.max(0, o.maxRepairs ?? DEFAULT_MAX_REPAIRS);
  const now = o.now ?? (() => Date.now());
  const attempts: IntakeAttempt[] = [];
  let previous = "";
  let problems: IntakeProblem[] = [];

  for (let n = 1; n <= maxAttempts; n++) {
    if (o.signal?.aborted) return { status: "cancelled", attempts };
    o.onProgress?.({ attempt: n, maxAttempts, correcting: problems });
    const text = [n === 1 ? ask.firstText : ask.repair(previous, problems), instructionsText(o.instructions)].filter(Boolean).join("\n\n");
    const started = now();
    let answer: { text: string; data?: unknown; usage?: TokenUsage };
    try {
      answer = await abortable(
        complete(o.transport, o.provider, { model: o.model, system: ask.system, json: true, maxTokens: MAX_TOKENS, temperature: n === 1 ? 0 : REPAIR_TEMPERATURE, effort: o.effort ?? INTAKE_EFFORT, content: [o.image, ...(ask.extra ?? []), { type: "text", text }] }),
        o.signal,
      );
    } catch (e) {
      if (e instanceof Cancelled) return { status: "cancelled", attempts };
      if (e instanceof ProviderError && e.answer !== undefined) {
        answer = { text: e.answer, ...(e.usage ? { usage: e.usage } : {}) }; // answered, but not with JSON: repairable
      } else {
        const error = e instanceof Error ? e.message : String(e);
        attempts.push({ number: n, text: "", ms: now() - started, problems: [] });
        return { status: "provider_error", error, attempts };
      }
    }
    const attempt: IntakeAttempt = { number: n, text: answer.text, ms: now() - started, problems: [], ...(answer.usage ? { usage: answer.usage } : {}) };
    attempts.push(attempt);
    const r = answer.data === undefined ? { problems: [NOT_JSON] } : ask.accept(answer.data, n === maxAttempts);
    if ("value" in r) return { status: "ok", value: r.value, attempts };
    problems = r.problems;
    attempt.problems = problems;
    previous = answer.text;
  }
  return { status: "invalid", problems, attempts };
}

/** Asks the model for a design, validated by the engine. Shared by the first reading and by rework rounds. */
async function askDesign(o: IntakeOptions, system: string, firstText: string, extra: readonly DrawingImage[] = []): Promise<IntakeResult> {
  const profile = parseProfile(o.profile as CompanyProfileInput);
  const r = await askModel(o, {
    system, firstText, extra, repair: repairText,
    accept: (data): { value: Omit<Extract<IntakeResult, { status: "ok" }>, "status" | "attempts"> } | { problems: IntakeProblem[] } => {
      const a = extractAnswer(data);
      const v = validateProposal(a.design, profile);
      if (!v.design) return { problems: v.problems };
      const uncertain = uncertainPaths(a.design, v.design, a.uncertain);
      const boxes = boxesFor(v.design, a.boxes);
      // Splits lined up with the wall units' underside land exactly on it (the model cannot know the plinth and boards);
      // a fascia given on each cabinet of a run becomes one board over them.
      const design = mergeFascias(handleDefaults(alignToRaised(v.design, profile), profile));
      const kept = trimPathsAfter(uncertain, v.design, design);
      return { value: { design, notes: a.notes, uncertain: kept.filter((p) => pathExists(design, p)), ...(a.frame ? { frame: a.frame } : {}), ...(boxes ? { boxes } : {}), ...ruleFields(a, profile, o.packTexts) } };
    },
  });
  return r.status === "ok" ? { status: "ok", ...r.value, attempts: r.attempts } : r;
}

/**
 * Paths into the trims (`trims.2.height`) carried over a change of the trims list: each follows its trim by id, and
 * goes when its trim went (a fascia merged into another).
 */
export function trimPathsAfter(paths: readonly string[], before: Pick<Design, "trims">, after: Pick<Design, "trims">): string[] {
  const out: string[] = [];
  for (const p of paths) {
    const m = /^trims\.(\d+)(.*)$/.exec(p);
    if (!m) {
      out.push(p);
      continue;
    }
    const id = before.trims?.[Number(m[1])]?.id;
    const k = after.trims?.findIndex((t) => t.id === id) ?? -1;
    if (id !== undefined && k >= 0) out.push(`trims.${k}${m[2]}`);
  }
  return [...new Set(out)];
}

/** Reads a drawing into a validated design proposal, repairing rejected answers up to `maxRepairs` times. */
/** The check round's text: the previous answer and how the second image shows it. */
export function checkText(design: Design): string {
  const v1 = downgradeDesign(design);
  return [
    "The FIRST image is the drawing. The SECOND image is your previous reading, drawn by the software: the front view of every cabinet of your answer, side by side in the order of \"cabinets\", labelled under each one (c1, c2… with width × height). Cabinets you placed above others are drawn next to them, on the floor line.",
    `Your previous design:\n${JSON.stringify(v1 ?? design)}`,
    "Compare the two images carefully, unit by unit: how many units and where the drawing splits them, which stand on others, columns, fronts (doors and their leaves, drawers and their count, open spaces), fixed shelves, proportions, and every dimension written on the drawing. Then answer again with the complete corrected object, in the same format, units survey first. If your reading was right, give it again unchanged.",
  ].join("\n\n");
}

/** The overlay check round's text: the previous answer and how the second image lays it over the drawing. */
export function overlayCheckText(design: Design, width: number, height: number): string {
  const v1 = downgradeDesign(design);
  return [
    "The FIRST image is the drawing. The SECOND image is the same drawing with your previous reading drawn over it in RED by the software: the front view of every cabinet of your answer, stretched so that its outer outline fills the \"frame\" you gave.",
    `Your previous design:\n${JSON.stringify(v1 ?? design)}`,
    "A sketch is not to scale, so red and pencil lines never meet exactly, and a small offset everywhere only means the frame was a little off. Look for REAL differences, unit by unit: a red unit, column, split, front, drawer or shelf where the drawing has none, or a pencil one with no red over it; a red line far from the pencil line it stands for (more than about 5 % of the overall height or width), which means a size or a proportion is wrong; a unit drawn in red where the drawing has empty space. Fix those, keeping every written dimension. Where the red follows the pencil, keep your reading. Then answer again with the complete corrected object, in the same format, units survey first.",
    frameText(width, height),
  ].join("\n\n");
}

export async function runIntake(o: IntakeOptions): Promise<IntakeResult> {
  const system = intakeSystemPrompt(o.profile, o);
  const ov = o.overlay;
  const ask = withLanguage(INTAKE_INSTRUCTION, o.locale);
  let r = await askDesign(o, system, ov ? `${ask}\n\n${frameText(ov.width, ov.height)}` : ask);
  for (let k = 0; k < (o.drawReading || ov ? o.checks ?? 1 : 0) && r.status === "ok"; k++) {
    if (o.signal?.aborted) break;
    const frame = r.frame;
    const drawn = ov ? (frame ? await ov.draw(r.design, frame).catch(() => null) : null) : await o.drawReading!(r.design).catch(() => null);
    if (!drawn) break;
    const checked = await askDesign(o, system, ov ? overlayCheckText(r.design, ov.width, ov.height) : checkText(r.design), [drawn]);
    // A check that fails keeps the reading it was checking; its attempts are still listed (they were paid for).
    const attempts = [...r.attempts, ...checked.attempts];
    if (checked.status === "cancelled") return { ...checked, attempts };
    // A check answer without boxes keeps the reading's (for the cabinets it still has).
    const boxes = checked.status === "ok" ? checked.boxes ?? boxesFor(checked.design, r.boxes) : undefined;
    r = checked.status === "ok" ? { ...checked, attempts, ...(checked.frame ?? frame ? { frame: (checked.frame ?? frame)! } : {}), ...(boxes ? { boxes } : {}) } : { ...r, attempts };
  }
  return r;
}

/* ---------- rework ---------- */

/** A part the person pointed at: a version 2 path of the current design and a short description. */
export interface ReworkPart {
  path: string;
  label: string;
}

/** A value the person set by hand: a version 2 path of the current design and its value, to keep exactly. */
export interface KeptValue {
  path: string;
  value: unknown;
}

export interface ReworkOptions extends IntakeOptions {
  /** The version being reworked (version 2). */
  current: Design | AnyDesignInput;
  feedback: string;
  pointed?: readonly ReworkPart[];
  keep?: readonly KeptValue[];
  /** Feedback of the earlier rounds, oldest first; the last three are sent. */
  earlier?: readonly string[];
  /** The interface's locale ("fr", "de"…): a suggested rule is written in its language. Default English. */
  locale?: string;
}

/** A kept value the model's answer did not have: `kept` says whether it was written back. */
export interface KeptConflict {
  path: string;
  value: unknown;
  proposed: unknown;
  kept: boolean;
}

export type ReworkResult =
  | (Extract<IntakeResult, { status: "ok" }> & { conflicts: KeptConflict[] })
  | Exclude<IntakeResult, { status: "ok" }>;

export const MAX_EARLIER = 3;

/**
 * Asks a rework answer for a rule the workshop could keep, so the same correction is not needed on the next drawing.
 * The rule is written in the workshop's language (`locale`, e.g. "fr"): its people read and edit it.
 */
export function ruleAsk(locale = "en", values: ReadonlyMap<string, TokenValue> = new Map()): string {
  const language = languageOf(locale);
  const ask = `${RULE_ASK} Write the rule's "text" in ${language}.`;
  if (!values.size) return ask;
  const list = [...values.values()].map((v) => `{${v.key}} = ${tokenText(v)}`).join(", ");
  return `${ask} The workshop names some of its values; where the rule uses one of them, write its name in braces instead of the number, e.g. "{kitchen_depth}": ${list}.`;
}

export const RULE_ASK = `Also add "rule" to the object: when this correction shows a general habit or preference of the workshop that would apply to its other drawings too (how it builds, sizes or reads something), one short sentence stating it as a rule for reading its drawings, e.g. {"text": "End panels drawn at the ends of a run are 19 mm boards of the run, never separate cabinets."}; give "replaces": "<id>" when it refines one of the workshop's rules. Otherwise "rule": null: a value that only this drawing has is not a rule. When one of the workshop's rules led to the mistake, add "ruleConflict": "<id>".`;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * User-turn text of a rework round. The current design is shown in the version 1 shape the model knows, with paths in
 * that shape, when version 1 can describe it; otherwise in version 2, and the model is asked to keep that shape.
 */
export function reworkText(current: Design | AnyDesignInput, feedback: string, pointed: readonly ReworkPart[] = [], keep: readonly KeptValue[] = [], earlier: readonly string[] = [], locale = "en", values: ReadonlyMap<string, TokenValue> = new Map()): string {
  const v2 = (current.schemaVersion === DESIGN_V1_VERSION ? parseDesign(current) : withoutPieces(current as Design)) as Design;
  const v1 = downgradeDesign(v2);
  const path = (p: string) => (v1 ? downgradeDesignPath(p, v2) : p);
  const shown = (k: KeptValue) => {
    if (!v1) return k.value;
    const v = valueAtPath(v1, path(k.path));
    return v === undefined ? k.value : v;
  };
  const lines: string[] = [
    "You already read this drawing. A person checked your reading against the drawing and asks for a correction.",
    v1
      ? `Current design:\n${JSON.stringify(v1)}`
      : `Current design (an extended shape, "schemaVersion": 2, because it has details the simple shape cannot describe; answer in this same shape and keep every part the feedback does not mention):\n${JSON.stringify(v2)}`,
  ];
  const past = earlier.filter((e) => e.trim()).slice(-MAX_EARLIER);
  if (past.length) lines.push(`Earlier corrections, already applied (do not undo them):\n${past.map((e) => `- ${e.trim()}`).join("\n")}`);
  lines.push(`Correction asked now:\n${feedback.trim()}`);
  if (pointed.length) lines.push(`Parts the person pointed at:\n${pointed.map((p) => `- ${path(p.path)}: ${p.label}`).join("\n")}`);
  if (keep.length) lines.push(`Values the person set by hand: keep them exactly.\n${keep.map((k) => `- ${path(k.path)} = ${JSON.stringify(shown(k))}`).join("\n")}`);
  lines.push(withLanguage("Look at the drawing again, apply the correction, and return the complete corrected JSON object (design, notes, uncertain, boxes). Change only what the correction needs.", locale));
  lines.push(ruleAsk(locale, values));
  return lines.join("\n\n");
}

/**
 * Writes the kept values back into a valid answer. A value whose container is gone, or that would make the design
 * invalid, is not written and is reported with `kept: false`.
 */
export function enforceKept(design: Design, keep: readonly KeptValue[], profileInput: CompanyProfileInput | CompanyProfile): { design: Design; conflicts: KeptConflict[] } {
  let out = design;
  const conflicts: KeptConflict[] = [];
  for (const k of keep) {
    const proposed = valueAtPath(out, k.path);
    if (same(proposed, k.value)) continue;
    const next = withValueAtPath(out, k.path, k.value);
    const checked = next ? validateProposal(next, profileInput) : null;
    if (checked?.design) {
      out = checked.design;
      conflicts.push({ path: k.path, value: k.value, proposed, kept: true });
    } else {
      conflicts.push({ path: k.path, value: k.value, proposed, kept: false });
    }
  }
  return { design: out, conflicts };
}

/** Reworks a design from the person's feedback: same validation and repair as the first reading, then kept values. */
export async function runRework(o: ReworkOptions): Promise<ReworkResult> {
  const values = tokenValues(parseProfile(o.profile as CompanyProfileInput), ...(o.tokenLayers ?? []));
  const keep = (o.keep ?? []).filter((k) => !/\.(turned|finishes)(\.|$)/.test(k.path));
  const text = reworkText(o.current, o.feedback, o.pointed, keep, o.earlier, o.locale, values);
  const r = await askDesign(o, intakeSystemPrompt(o.profile, o), text);
  if (r.status !== "ok") return r;
  // The model knows nothing of the turned grains and the piece finishes: the pieces that are still there keep theirs.
  const from = o.current.schemaVersion === DESIGN_V1_VERSION ? null : (o.current as Design);
  const { design, conflicts } = enforceKept(from ? carryPieces(from, r.design) : r.design, keep, o.profile);
  return { ...r, design, uncertain: r.uncertain.filter((p) => pathExists(design, p)), conflicts };
}
