import {
  DesignSchema, SUPPORTED_SCHEMA_VERSION,
  type Cabinet, type Column, type Compartment, type Design, type EdgeRule, type Element, type Front, type FrontKind, type HandleOffset, type HandleRef, type HardwareChoices, type MaterialRef, type SplitAxis,
} from "./design.ts";
import type { FootAt } from "./feet.ts";
import { DESIGN_V1_VERSION, DesignV1Schema } from "./design-v1.ts";
import { EngineInputError, issuesFromZod, type InputIssue } from "./errors.ts";
import { chainOf, elementEntry, elementSlot, frontSlot, resolveHandleAlong, resolveSlot, type MaterialLevelEntry } from "./materials.ts";
import type { EngineMessage } from "./messages.ts";
import { migrateDesign } from "./migrate.ts";
import { CompanyProfileSchema, type Board, type CompanyProfile, type CompanyProfileInput } from "./profile.ts";
import { round1 } from "./units.ts";
import { machiningOf } from "./drilling.ts";
import { cabinetY } from "./depth-position.ts";
import { HANDLE_MACHINING } from "./handle-place.ts";
import { slopeMinHeight } from "./limits.ts";
import { boardFor, type CarcassKind, type CarcassPiece } from "./board-thickness.ts";
import { hardwareOf, ROLE_KIND, type HardwareRole } from "./hardware-catalog.ts";
import { ceilingAt, nodeRiseAt, slopeOf, type SlopeGeometry } from "./slope.ts";
import { CABINET_CORNERS, PLAN_CORNERS, type CabinetCorner, type PlanCorner, type PlanCorners, type SideCorner } from "./design.ts";
import { acrossViewsMax, cornerConflict, depthClashes, depthRadius, DEPTH_CORNERS, resolveDepthCorners, wallRadii, type OtherCorners, type WallSide } from "./depth-corners.ts";
import { bottomInset, cornerFrame, cornerRange, isLeft, isTop, leafCorners, planRadiusMax, roundInside, type ResolvedCorner, type ResolvedCorners } from "./corners.ts";
import { carcassThickness } from "./board-thickness.ts";
import { turnedKeys } from "./grain.ts";
import { pieceEdgesOf } from "./edging.ts";
import { fasciasOf, fillerOf, fillersOf, liftTrims, plinthId } from "./trims.ts";

/* Resolved design ------------------------------------------------------------------------------------ */

/** The effective handle of a front: a model (with its hardware), pre-drilled holes only, push to open, or none. */
export interface ResolvedHandle {
  kind: "model" | "predrill" | "push" | "none";
  /** Handle hardware of the profile (models and pre-drilling: for the hole spacing). */
  hardwareId?: string;
  orientation?: "vertical" | "horizontal";
  position?: "top" | "middle" | "bottom";
  /** Display only: shape and finish of a handle model. */
  style?: "bar" | "knob" | "edge";
  finish?: string;
  /** Moves the handle from its preset, mm (see `HandleOffsetSchema`). */
  offset?: HandleOffset;
  /** Of the handle hardware: distance between its two holes (none: a knob's single hole). */
  holeSpacing?: number;
  /** Of the profile's machining, when it is not the default: hole line from a door's opening edge, and hole diameter (mm). */
  inset?: number;
  holeDiameter?: number;
}

/** One leaf of a front: the whole front, or the left or right leaf of a pair. */
export interface ResolvedLeaf {
  /** Suffix of the part source: "" (`/door`), "L" or "R" (`/doorL`, `/doorR`). */
  suffix: "" | "L" | "R";
  x: number;
  width: number;
  /** Edge carrying the hinges; null for a fixed panel. */
  hinge: "left" | "right" | "top" | "bottom" | null;
  /** Its corners rounded to follow the cabinet's rounded corners (corners.ts `leafCorners`): radius by cabinet corner. */
  corners?: Partial<Record<CabinetCorner, number>>;
}

/** A front as built: its outline (x, z from the cabinet's left outer face and the floor), leaves, board and handle. */
export interface ResolvedFront {
  /** Path of the compartment it covers; parts are `<path>/door`, `/doorL`, `/doorR`, `/panel` or `/flap`. */
  path: string;
  kind: FrontKind;
  glass: boolean;
  position: "overlay" | "inset";
  opening: "standard" | "wide";
  /** Null when it is glass and the profile has no glass board. */
  boardId: string | null;
  thickness: number;
  handle: ResolvedHandle;
  x: number;
  z: number;
  width: number;
  height: number;
  /** Front face plane: overlay fronts stand in front of the carcass (y = −thickness), inset ones inside it (y = 0). */
  y: number;
  leaves: ResolvedLeaf[];
  /**
   * Under a sloped top: how much higher the front's top edge is than `z + height` at its left and right edges (can be
   * negative where an overlay front reaches past the compartment's lower corner). See `leafEdges` in slope.ts.
   */
  rise?: { left: number; right: number };
  /** Hinges as the design gives them for this front (model, count per leaf); else the furniture's and the rule. */
  hinges?: { hardwareId?: string; count?: number };
  /** Lift system or stay of a lift-up or drop-down front, as the design gives it. */
  mechanismId?: string;
  /** Kept square where it reaches a rounded corner of the cabinet (`Front.followCurve` false). */
  squareCorners?: true;
  /** Its hinge edges at the end of a curve in the depth, where a post stands to carry the hinges (depth-corners.ts `postBox`). */
  posts?: WallSide[];
}

export interface ResolvedShelf {
  type: "shelf";
  id: string;
  path: string;
  /** Height of the shelf's centre above the floor. */
  z: number;
  mount: "adjustable" | "fixed";
  depth: "full" | "half";
  glass: boolean;
  boardId: string | null;
  thickness: number;
}

export interface ResolvedPulloutShelf {
  type: "pullout_shelf";
  id: string;
  path: string;
  /** Height of the shelf's centre above the floor. */
  z: number;
  boardId: string;
  thickness: number;
}

export interface ResolvedRail {
  type: "rail";
  id: string;
  path: string;
  kind: "fixed" | "fold_down" | "pull_out";
  /** Height of the rail above the floor. */
  z: number;
}

/** One drawer front of a stack (x, z its lower left corner). */
export interface ResolvedDrawerFront {
  x: number;
  z: number;
  width: number;
  height: number;
}

export interface ResolvedDrawers {
  type: "drawers";
  id: string;
  /** Path of the compartment; parts are `<path>/drawer<k>`. */
  path: string;
  count: number;
  runner?: "standard" | "soft_close" | "push";
  /** Slide model the design names (its series is used, at the length that fits). */
  slideId?: string;
  /** Fronts inside the opening (behind a door, or set inset). */
  inner: boolean;
  boardId: string;
  thickness: number;
  boxBoardId: string;
  handle: ResolvedHandle;
  fronts: ResolvedDrawerFront[];
  /** Front face plane of the fronts and depth where the boxes start. */
  frontY: number;
  boxY: number;
  /** Behind hinged doors: spacer on each side of the opening that fronts and boxes keep clear of (mm). */
  spacer?: number;
}

export interface ResolvedBack {
  type: "back";
  id: string;
  path: string;
  position: "rear" | "middle" | "front";
  boardId: string;
  thickness: number;
  /** Front face plane of the panel. */
  y: number;
}

export interface ResolvedCutout {
  type: "cutout";
  id: string;
  path: string;
  panel: "back" | "left" | "right" | "top" | "bottom";
  shape: "round" | "rect";
  width: number;
  height: number;
  u: number;
  v: number;
  /** Source of the part the hole goes through; null when there is no panel there. */
  panelSource: string | null;
}

export type ResolvedElement = ResolvedShelf | ResolvedPulloutShelf | ResolvedRail | ResolvedDrawers | ResolvedBack | ResolvedCutout;

/** A compartment with its opening resolved. Sizes are clear sizes between boards. */
export interface ResolvedNode {
  id: string;
  /** `<cabinet>/<column>/<compartment>`. */
  path: string;
  columnId: string;
  /** Opening: x from the cabinet's left outer face, z from the floor. */
  x: number;
  z: number;
  width: number;
  height: number;
  /** Usable depth: from `y` (0 at the carcass front, more behind an inset front) to the back. */
  y: number;
  depth: number;
  /** Part sources of the boards around the opening; null when there is none (no top). */
  bounds: { left: string | null; right: string | null; below: string | null; above: string | null };
  split?: { along: SplitAxis; boardId: string; thickness: number; children: ResolvedNode[] };
  elements: ResolvedElement[];
  front?: ResolvedFront;
  /** Path of the front covering this compartment: its own or an ancestor's. */
  coveredBy?: string;
  /** Carcass board of this compartment (its dividers and fixed shelves). */
  carcassBoardId: string;
  /**
   * Under a sloped top: the compartment is the rectangle under its lower corner, and the slope is `left` and `right` mm
   * higher than its top at its left and right edges (slope.ts).
   */
  rise?: { left: number; right: number };
}

export interface ResolvedColumn {
  index: number;
  id: string;
  /** `<cabinet>/<column>`. */
  path: string;
  /** Clear width between boards. */
  width: number;
  /** Distance from the cabinet's left outer face to the opening. */
  x: number;
  /**
   * Outside height from the floor and outside depth: the cabinet's, or the column's own when it is lower or shallower
   * (see `carcass.ts`). Depth of its top and bottom, and depth in front of its back. Absent in snapshots of engines
   * before 0.6 (read them with `columnSize`).
   */
  height: number;
  depth: number;
  sideDepth: number;
  innerDepth: number;
  root: ResolvedNode;
}

export interface ResolvedCabinet {
  id: string;
  name?: string;
  width: number;
  height: number;
  depth: number;
  baseHeight: number;
  carcassHeight: number;
  /** Thickness of the sides (board-thickness.ts). */
  thickness: number;
  carcassBoardId: string;
  /** The sides, top, bottom and uprights that are not the carcass board at `thickness`: read them with `carcassPiece`. */
  pieces?: Partial<Record<CarcassKind, CarcassPiece>>;
  frontBoardId: string;
  base: { kind: "plinth" | "feet" | "none"; height: number; setback: number; skirting?: { height: number; depth: number } };
  /** `between`: a top between the sides; `on`: on the sides, overhanging; `none`: no top. */
  top: {
    kind: "between" | "on" | "none";
    overhang: { front: number; left: number; right: number; back: number };
    /** A sloped top (between the sides or none): the outside height at the low side. Absent when level (slope.ts). */
    slope?: { low: "left" | "right"; height: number };
    /** Rounded corners of a top on the sides, seen from above (corners.ts). Absent when square. */
    plan?: PlanCorners;
  };
  /** Rounded corners seen from the front, where the top or the bottom meets a side (corners.ts). Absent when square. */
  corners?: ResolvedCorners;
  /** Rounded corners in its depth, seen from above and from the side (depth-corners.ts). Absent when square. */
  planCorners?: Partial<Record<PlanCorner, ResolvedCorner>>;
  sideCorners?: Partial<Record<SideCorner, ResolvedCorner>>;
  back: { kind: "inset" | "overlay" | "none"; boardId: string; thickness: number };
  /** Depth of the sides, and depth in front of the back (the usable depth). */
  sideDepth: number;
  innerDepth: number;
  /** Widths of the filler trims beside the cabinet (0 without one), and their ids. */
  fillers: { left: number; right: number };
  fillerIds?: { left?: string; right?: string };
  /** The boards chosen for the fillers beside it, absent for the front board. */
  fillerBoardIds?: { left?: string; right?: string };
  /** Height of the fascia trim starting on this cabinet; absent without one. */
  fascia?: number;
  /** That fascia's id, and where it runs in this cabinet's frame: from `x` (its left end), `length` long (to its last cabinet). */
  fasciaId?: string;
  /** The board chosen for that fascia, absent for the front board. */
  fasciaBoardId?: string;
  fasciaRun?: { x: number; length: number };
  /**
   * The plinth front board starting under this cabinet, in its frame: from `x`, `length` long (under the next floor
   * cabinets on the same plinth too). Absent when the cabinet has no plinth, or stands on the board of a cabinet to its left.
   */
  plinthFront?: { id: string; x: number; length: number; boardId?: string };
  /** The plinth front board under this cabinet (its own, or one starting under a cabinet to its left). */
  plinthId?: string;
  /** The rear plinth board behind this cabinet and those after it in its row (engine.ts): its length from the left side. */
  plinthRearRun?: { length: number; x?: number };
  /** The cabinet whose rear plinth board runs behind this one: it has none of its own. */
  plinthRearIn?: string;
  /** On a plinth whose rear stands on adjustable feet instead of a board (engine.ts, feet.ts): where they are, and how many the rule gives. */
  plinthFeet?: { at: FootAt[]; rule: number };
  /**
   * The fascia, fillers and plinth front along this cabinet whose place front to back was chosen (piece-depth.ts), by id:
   * their front face from the carrier's carcass front, and what their height loses to clear the fronts.
   */
  pieceDepths?: Record<string, { y: number; clear: number }>;
  /** The fascia over this cabinet (starting on it, or on a cabinet to its left): its id and height. */
  fasciaOver?: { id: string; height: number };
  /**
   * The worktop this cabinet carries (over it and the next ones): its lower left front corner in the cabinet's frame
   * (x from its left outer face, y from its carcass front, z from its own floor), its sizes and board.
   */
  worktop?: { id: string; x: number; y: number; z: number; length: number; depth: number; thickness: number; boardId: string; plan?: PlanCorners };
  /** The worktop over this cabinet (its own, or one carried by another): its id, its underside from this cabinet's floor and its thickness. */
  worktopOver?: { id: string; z: number; thickness: number };
  /** Keys of the pieces whose grain is turned (grain.ts); absent when none is. */
  turned?: string[];
  /** The edges chosen for single pieces, by piece key (pieces.ts `pieceKey`), over the rules (edging.ts). */
  edges?: Record<string, EdgeRule>;
  /** Carcass boards taken out, by full source (`c1/sideL`). */
  removed?: string[];
  doubleSided: boolean;
  /** As given in the design; without one the layout puts the cabinet after the previous one. */
  placement?: { x: number; y: number; z?: number; rotation: 0 | 90 | 180 | 270; against: "wall" | "free" };
  /** Distance from the furniture's front line to its front, when its depth position gives one (see `resolvedY`). */
  y?: number;
  /** Hardware model per role chosen in the design (its defaults, then this cabinet's); absent when none is. */
  hardware?: HardwareChoices;
  /** Counts the design gives: feet under the cabinet, hangers of a hung cabinet. */
  feet?: number;
  hangers?: number;
  /** Hung on the wall (raised, resting on no other cabinet): it takes wall hangers. Set by the engine, which sees them all. */
  hung?: boolean;
  columns: ResolvedColumn[];
}

/** Every compartment of a resolved subtree, parents before children. */
export function resolvedNodes(root: ResolvedNode): ResolvedNode[] {
  const out: ResolvedNode[] = [];
  const visit = (n: ResolvedNode) => {
    out.push(n);
    for (const c of n.split?.children ?? []) visit(c);
  };
  visit(root);
  return out;
}

/** Every compartment of a resolved cabinet, column by column. */
export const cabinetNodes = (cab: ResolvedCabinet): ResolvedNode[] => cab.columns.flatMap((c) => resolvedNodes(c.root));


/** Reference and uniqueness problems of a schema-valid profile, with codes the interface translates. */
export function profileReferenceIssues(p: CompanyProfile): InputIssue[] {
  const issues: InputIssue[] = [];
  const lists = [
    ["machines", p.machines],
    ["boards", p.boards],
    ["edgeBands", p.edgeBands],
    ["hardware", p.hardware],
    ["intakeRules", p.intakeRules],
    ["intakePacks", p.intakePacks],
  ] as const;
  for (const [key, list] of lists) {
    const seen = new Set<string>();
    list.forEach((item, i) => {
      if (seen.has(item.id)) issues.push({ path: `${key}.${i}.id`, message: `duplicate code ${item.id}`, code: "duplicate_id", params: { id: item.id } });
      seen.add(item.id);
    });
  }
  const tokenKeys = new Set<string>();
  p.intakeTokens.forEach((t, i) => {
    if (tokenKeys.has(t.key)) issues.push({ path: `intakeTokens.${i}.key`, message: `duplicate key ${t.key}`, code: "duplicate_id", params: { id: t.key } });
    tokenKeys.add(t.key);
  });
  for (const key of ["intakeRuleGroups", "intakeTokenGroups"] as const) {
    const groupIds = new Set<string>();
    p[key].forEach((g, i) => {
      if (groupIds.has(g.id)) issues.push({ path: `${key}.${i}.id`, message: `duplicate id ${g.id}`, code: "duplicate_id", params: { id: g.id } });
      groupIds.add(g.id);
    });
  }
  const boards = new Set(p.boards.map((b) => b.id));
  const edges = new Set(p.edgeBands.map((e) => e.id));
  // Construction settings may name the workshop's items or the standard catalog's.
  const hw = { has: (id: string) => hardwareOf(p, id) !== undefined, get: (id: string) => hardwareOf(p, id) };
  const c = p.construction;
  for (const key of ["carcassBoardId", "frontBoardId", "backBoardId", "drawerBoxBoardId", "drawerBottomBoardId"] as const) {
    if (!boards.has(c[key])) issues.push({ path: `construction.${key}`, message: `unknown board ${c[key]}`, code: "unknown_board", params: { boardId: c[key] } });
  }
  if (c.glassBoardId !== undefined && !boards.has(c.glassBoardId)) {
    issues.push({ path: "construction.glassBoardId", message: `unknown board ${c.glassBoardId}`, code: "unknown_board", params: { boardId: c.glassBoardId } });
  }
  for (const key of ["carcassEdgeId", "frontEdgeId"] as const) {
    if (!edges.has(c[key])) issues.push({ path: `construction.${key}`, message: `unknown edge band ${c[key]}`, code: "unknown_edge_band", params: { edgeId: c[key] } });
  }
  for (const [role, rule] of Object.entries(c.edging ?? {})) {
    for (const [side, choice] of Object.entries(rule ?? {})) {
      if (typeof choice === "object" && !edges.has(choice.band)) {
        issues.push({ path: `construction.edging.${role}.${side}`, message: `unknown edge band ${choice.band}`, code: "unknown_edge_band", params: { edgeId: choice.band } });
      }
    }
  }
  const needHw: Array<[keyof typeof c, string | undefined, string]> = [
    ["hingeId", c.hingeId, "hinge"],
    ["shelfPinId", c.shelfPinId, "shelf_pin"],
    ["connectorId", c.connectorId, "connector"],
    ["footId", c.footId, "foot"],
    ["handleId", c.handleId, "handle"],
  ];
  for (const [key, id] of Object.entries(c.fittings ?? {})) {
    if (id === undefined) continue;
    if (!hw.has(id)) issues.push({ path: `construction.fittings.${key}`, message: `unknown hardware ${id}`, code: "unknown_hardware", params: { hardwareId: id } });
  }
  for (const [key, id, kind] of needHw) {
    if (id === undefined) continue;
    const item = hw.get(id);
    if (!item) issues.push({ path: `construction.${String(key)}`, message: `unknown hardware ${id}`, code: "unknown_hardware", params: { hardwareId: id } });
    else if (item.kind !== kind) {
      issues.push({ path: `construction.${String(key)}`, message: `hardware ${id} is a ${item.kind}, expected ${kind}`, code: "wrong_hardware_kind", params: { hardwareId: id, kind: item.kind, expected: kind } });
    }
  }
  if (c.base.type === "feet" && !c.footId) issues.push({ path: "construction.footId", message: "required when the base type is feet", code: "foot_required" });
  if (c.hingeTable.length === 0) issues.push({ path: "construction.hingeTable", message: "needs at least one row", code: "hinge_table_empty" });
  const markets = new Set<string>();
  p.pricing.markets.forEach((m, i) => {
    if (markets.has(m.code)) issues.push({ path: `pricing.markets.${i}.code`, message: `duplicate market ${m.code}`, code: "duplicate_market", params: { code: m.code } });
    markets.add(m.code);
  });
  return issues;
}

/** Validate and parse a profile, then check that every reference it makes exists and every code is unique. */
export function parseProfile(input: CompanyProfileInput): CompanyProfile {
  const parsed = CompanyProfileSchema.safeParse(input);
  if (!parsed.success) throw new EngineInputError("invalid company profile", issuesFromZod(parsed.error));
  const p = parsed.data;
  const issues = profileReferenceIssues(p);
  if (issues.length) throw new EngineInputError("invalid company profile references", issues);
  const c = p.construction;
  return { ...p, construction: { ...c, hingeTable: [...c.hingeTable].sort((a, b) => a.maxDoorHeight - b.maxDoorHeight) } };
}


/* Design parsing -------------------------------------------------------------------------------------- */

/** Structure checks zod cannot express: unique ids, elements only in leaves, one front per branch, drawers alone. */
export function designStructureIssues(d: Design): InputIssue[] {
  const issues: InputIssue[] = [];
  const dup = (path: string, id: string) => issues.push({ path, message: `duplicate id ${id}`, code: "duplicate_id", params: { id } });
  const cabIds = new Set<string>();
  d.cabinets.forEach((cab, ci) => {
    if (cabIds.has(cab.id)) dup(`cabinets.${ci}.id`, cab.id);
    cabIds.add(cab.id);
    const colIds = new Set<string>();
    cab.columns.forEach((col, coi) => {
      if (colIds.has(col.id)) dup(`cabinets.${ci}.columns.${coi}.id`, col.id);
      colIds.add(col.id);
      const nodeIds = new Set<string>();
      const visit = (n: Compartment, path: string, fronted: boolean) => {
        if (nodeIds.has(n.id)) dup(`${path}.id`, n.id);
        nodeIds.add(n.id);
        if (n.front && fronted) issues.push({ path: `${path}.front`, message: "a compartment under a front cannot have its own front", code: "nested_front" });
        const elements = n.elements ?? [];
        if (n.split && elements.length) issues.push({ path: `${path}.elements`, message: "elements go in compartments that are not split", code: "elements_on_split" });
        const ids = new Set<string>();
        const drawers = elements.filter((e) => e.type === "drawers").length;
        elements.forEach((e, k) => {
          if (ids.has(e.id)) dup(`${path}.elements.${k}.id`, e.id);
          ids.add(e.id);
          if ((e.type === "drawers" && drawers > 1) || (drawers > 0 && (e.type === "shelf" || e.type === "pullout_shelf" || e.type === "rail"))) {
            issues.push({ path: `${path}.elements.${k}`, message: "drawers fill their compartment: one drawers element and no shelves or rails beside it", code: "drawers_exclusive" });
          }
          if (e.type === "cutout" && e.shape === "rect" && e.height === undefined) {
            issues.push({ path: `${path}.elements.${k}.height`, message: "a rectangular cut-out needs a height", code: "cutout_height_required" });
          }
        });
        n.split?.children.forEach((c, k) => visit(c, `${path}.split.children.${k}`, fronted || !!n.front));
      };
      visit(col.root, `cabinets.${ci}.columns.${coi}.root`, false);
    });
    if (cab.id.startsWith("@")) issues.push({ path: `cabinets.${ci}.id`, message: "a cabinet id may not start with @", code: "reserved_id", params: { id: cab.id } });
  });
  const trimIds = new Set<string>();
  const sides = new Set<string>();
  const carriers = new Set<string>();
  const missing = (path: string, id: string) => issues.push({ path, message: `unknown cabinet ${id}`, code: "unknown_cabinet", params: { id } });
  (d.trims ?? []).forEach((t, k) => {
    const path = `trims.${k}`;
    if (trimIds.has(t.id)) dup(`${path}.id`, t.id);
    trimIds.add(t.id);
    if (t.id.startsWith("plinth-")) issues.push({ path: `${path}.id`, message: "plinth- names the plinth boards", code: "reserved_id", params: { id: t.id } });
    if (t.kind === "filler") {
      if (!cabIds.has(t.cabinet)) missing(`${path}.cabinet`, t.cabinet);
      const key = `${t.cabinet}|${t.side}`;
      if (sides.has(key)) issues.push({ path, message: `two fillers on the ${t.side} of ${t.cabinet}`, code: "duplicate_filler", params: { id: t.cabinet, side: t.side } });
      sides.add(key);
    } else if (t.kind === "worktop") {
      t.cabinets.forEach((id, n) => { if (!cabIds.has(id)) missing(`${path}.cabinets.${n}`, id); });
      if (carriers.has(t.cabinets[0]!)) issues.push({ path, message: `two worktops start on ${t.cabinets[0]}`, code: "duplicate_worktop", params: { id: t.cabinets[0]! } });
      carriers.add(t.cabinets[0]!);
    } else {
      if (!cabIds.has(t.from)) missing(`${path}.from`, t.from);
      if (t.to !== undefined && !cabIds.has(t.to)) missing(`${path}.to`, t.to);
    }
  });
  return issues;
}

/**
 * Validate a design and return it as version 2. Version 1 designs are validated as version 1 (issues name v1 paths),
 * then migrated. Other versions, newer ones included, are rejected explicitly.
 */
export function parseDesign(input: unknown): Design {
  const version = (input as { schemaVersion?: unknown } | null)?.schemaVersion;
  if (version === DESIGN_V1_VERSION) {
    const parsed = DesignV1Schema.safeParse(input);
    if (!parsed.success) throw new EngineInputError("invalid design", issuesFromZod(parsed.error));
    const ids = new Set<string>();
    const issues: InputIssue[] = [];
    parsed.data.cabinets.forEach((c, i) => {
      if (ids.has(c.id)) issues.push({ path: `cabinets.${i}.id`, message: `duplicate cabinet id ${c.id}`, code: "duplicate_id", params: { id: c.id } });
      ids.add(c.id);
    });
    if (issues.length) throw new EngineInputError("invalid design", issues);
    return parseDesign(migrateDesign(parsed.data));
  }
  if (version !== SUPPORTED_SCHEMA_VERSION) {
    throw new EngineInputError(`unsupported schema version ${String(version)} (supported: ${DESIGN_V1_VERSION} to ${SUPPORTED_SCHEMA_VERSION})`, [
      { path: "schemaVersion", message: "unsupported schema version", code: "unsupported_version", params: { version: String(version), supported: SUPPORTED_SCHEMA_VERSION } },
    ]);
  }
  // Files written before trims carry their fillers and fascias on the cabinets.
  const parsed = DesignSchema.safeParse(liftTrims(input));
  if (!parsed.success) throw new EngineInputError("invalid design", issuesFromZod(parsed.error));
  const issues = designStructureIssues(parsed.data);
  if (issues.length) throw new EngineInputError("invalid design", issues);
  return parsed.data;
}

/** Boards and handle hardware the design names that are not in the profile. */
export function designReferenceIssues(d: Design, profile: CompanyProfile): InputIssue[] {
  const boards = new Set(profile.boards.map((b) => b.id));
  const hw = { get: (id: string) => hardwareOf(profile, id) };
  const issues: InputIssue[] = [];
  /** A hardware model the design chooses: it exists and is of the kind its role takes. */
  const choice = (id: string | undefined, path: string, role: HardwareRole) => {
    if (id === undefined) return;
    const item = hardwareOf(profile, id);
    const expected = ROLE_KIND[role];
    if (!item) issues.push({ path, message: `unknown hardware ${id}`, code: "unknown_hardware", params: { hardwareId: id } });
    else if (item.kind !== expected) issues.push({ path, message: `hardware ${id} is a ${item.kind}, expected ${expected}`, code: "wrong_hardware_kind", params: { hardwareId: id, kind: item.kind, expected } });
  };
  const choices = (cs: Partial<Record<HardwareRole, string>> | undefined, path: string) => {
    for (const [role, id] of Object.entries(cs ?? {})) choice(id, `${path}.${role}`, role as HardwareRole);
  };
  const material = (m: MaterialRef | undefined, path: string) => {
    if (m && !boards.has(m.boardId)) issues.push({ path: `${path}.boardId`, message: `unknown board ${m.boardId}`, code: "unknown_board", params: { boardId: m.boardId } });
  };
  const materials = (ms: Partial<Record<string, MaterialRef>> | undefined, path: string) => {
    for (const [slot, m] of Object.entries(ms ?? {})) material(m, `${path}.${slot}`);
  };
  const handle = (h: HandleRef | undefined, path: string) => {
    if (!h || (h.kind !== "model" && h.kind !== "predrill") || h.hardwareId === undefined) return;
    const item = hw.get(h.hardwareId);
    if (!item) issues.push({ path: `${path}.hardwareId`, message: `unknown hardware ${h.hardwareId}`, code: "unknown_hardware", params: { hardwareId: h.hardwareId } });
    else if (item.kind !== "handle") issues.push({ path: `${path}.hardwareId`, message: `hardware ${h.hardwareId} is a ${item.kind}, expected handle`, code: "wrong_hardware_kind", params: { hardwareId: h.hardwareId, kind: item.kind, expected: "handle" } });
  };
  materials(d.defaults?.materials, "defaults.materials");
  handle(d.defaults?.handle, "defaults.handle");
  choices(d.defaults?.hardware, "defaults.hardware");
  (d.trims ?? []).forEach((t, k) => material(t.material, `trims.${k}.material`));
  d.cabinets.forEach((cab, ci) => {
    const cp = `cabinets.${ci}`;
    materials(cab.materials, `${cp}.materials`);
    material(cab.base?.material, `${cp}.base.material`);
    handle(cab.handle, `${cp}.handle`);
    choices(cab.hardware, `${cp}.hardware`);
    cab.columns.forEach((col, coi) => {
      materials(col.materials, `${cp}.columns.${coi}.materials`);
      handle(col.handle, `${cp}.columns.${coi}.handle`);
      const visit = (n: Compartment, path: string) => {
        materials(n.materials, `${path}.materials`);
        handle(n.handle, `${path}.handle`);
        material(n.split?.divider, `${path}.split.divider`);
        material(n.front?.material, `${path}.front.material`);
        handle(n.front?.handle, `${path}.front.handle`);
        choice(n.front?.hinges?.hardwareId, `${path}.front.hinges.hardwareId`, "hinge");
        choice(n.front?.mechanism?.hardwareId, `${path}.front.mechanism.hardwareId`, "liftUp");
        (n.elements ?? []).forEach((e, k) => {
          if ("material" in e) material(e.material, `${path}.elements.${k}.material`);
          if (e.type === "drawers") {
            material(e.boxMaterial, `${path}.elements.${k}.boxMaterial`);
            handle(e.handle, `${path}.elements.${k}.handle`);
            choice(e.slide?.hardwareId, `${path}.elements.${k}.slide.hardwareId`, "slide");
          }
        });
        n.split?.children.forEach((c, k) => visit(c, `${path}.split.children.${k}`));
      };
      visit(col.root, `${cp}.columns.${coi}.root`);
    });
  });
  return issues;
}

/* Resolution ------------------------------------------------------------------------------------------ */

/**
 * Share `available` between elements; given sizes are kept, omitted ones split the rest equally.
 * Rounded to 0.1 mm with the remainder on the last omitted element, so totals match exactly.
 */
function share(given: Array<number | undefined>, available: number): { sizes: number[]; overflow: boolean; adjusted?: { index: number; from: number; to: number } } {
  const fixed = given.reduce<number>((s, v) => s + (v ?? 0), 0);
  const omitted = given.map((v, i) => (v === undefined ? i : -1)).filter((i) => i >= 0);
  const rest = round1(available - fixed);
  if (omitted.length === 0) {
    const sizes = given.map((v) => v as number);
    if (rest < 0) return { sizes, overflow: true };
    if (rest > 0) {
      const last = sizes.length - 1;
      const from = sizes[last] as number;
      sizes[last] = round1(from + rest);
      return { sizes, overflow: false, adjusted: { index: last, from, to: sizes[last] as number } };
    }
    return { sizes, overflow: false };
  }
  const each = round1(rest / omitted.length);
  const sizes = given.map((v) => v ?? each);
  const lastOmitted = omitted[omitted.length - 1] as number;
  sizes[lastOmitted] = round1(rest - each * (omitted.length - 1));
  return { sizes, overflow: rest <= 0 || each <= 0 };
}

const boardOf = (profile: CompanyProfile, id: string): Board => {
  const b = profile.boards.find((x) => x.id === id);
  if (!b) throw new EngineInputError("invalid design", [{ path: "", message: `unknown board ${id}`, code: "unknown_board", params: { boardId: id } }]);
  return b;
};

function resolveHandleRef(h: HandleRef, profile: CompanyProfile): ResolvedHandle {
  if (h.kind === "push" || h.kind === "none") return { kind: h.kind };
  const hardwareId = h.hardwareId ?? profile.construction.handleId;
  const offset = h.offset && (h.offset.x || h.offset.z) ? { ...h.offset } : undefined;
  if (hardwareId === undefined) return h.kind === "model" ? { kind: "none" } : { kind: "predrill", ...(offset && { offset }) };
  const out: ResolvedHandle = { kind: h.kind, hardwareId };
  const spacing = hardwareOf(profile, hardwareId)?.holeSpacing;
  if (spacing) out.holeSpacing = spacing;
  const m = machiningOf(profile).handles;
  if (m.edgeDistance !== HANDLE_MACHINING.edgeDistance) out.inset = m.edgeDistance;
  if (m.diameter !== HANDLE_MACHINING.diameter) out.holeDiameter = m.diameter;
  if (offset) out.offset = offset;
  if (h.kind === "model") {
    if (h.orientation) out.orientation = h.orientation;
    if (h.position) out.position = h.position;
    if (h.style) out.style = h.style;
    if (h.finish) out.finish = h.finish;
  }
  return out;
}

interface Ctx {
  cab: Cabinet;
  design: Pick<Design, "defaults">;
  profile: CompanyProfile;
  messages: EngineMessage[];
  col: Column;
  colPath: string;
  /** Thickness of the sides: half of an inner board is covered by overlay fronts. */
  t: number;
  /** Thickness of the boards around the openings, by source (sides, top, bottom, uprights, dividers); `t` otherwise. */
  boards: Map<string, number>;
  gap: number;
  innerDepth: number;
  /** Source of the cabinet's full back, or null without one. */
  cabinetBack: string | null;
  /** Where the curves at the front end, by wall (x or z in the cabinet), when it has any (depth-corners.ts). */
  curved?: Partial<Record<WallSide, number>>;
}

/** The covering front of a compartment and what it means for the space behind it. */
interface Cover { path: string; inset: boolean; thickness: number; hinged: boolean }

const isFlap = (k: FrontKind) => k === "lift_up" || k === "drop_down";

/**
 * Spacer on each side of an opening behind a hinged door, for inner drawers: the profile's, or more when the door would
 * reach further into the opening. A leaf turns about its outer front edge (see the 3D view): open 90° or more, it
 * reaches its thickness less its overlay past the hinge-side board (overlay: half the board less half the gap); an
 * inset leaf reaches its thickness plus the gap. 1 mm is kept clear.
 */
function innerSpacer(cover: Cover, ctx: Ctx): number {
  const { t, gap, profile } = ctx;
  const protrusion = cover.inset ? cover.thickness + gap : cover.thickness - (t - gap) / 2;
  const base = profile.construction.drawer.innerSpacer ?? 16;
  return cover.inset ? Math.max(base + cover.thickness, protrusion + 1) : Math.max(base, protrusion + 1);
}

/**
 * How far an overlay front reaches past each edge of its opening: the whole of an outer board of the carcass (side, top,
 * bottom), half of an inner one (upright, fixed shelf), less half the door gap either way, so fronts of cabinets side by
 * side keep one gap between them, as inside a cabinet. Past an edge with no board (no top) it stops half a gap short.
 */
export function overlayReach(bounds: ResolvedNode["bounds"], ctx: Pick<Ctx, "cab" | "t" | "gap"> & Partial<Pick<Ctx, "boards">>): { left: number; right: number; below: number; above: number } {
  const { cab, t, gap } = ctx;
  const own = `${cab.id}/`;
  const outer = (b: string) => b.startsWith(own) && /^(sideL|sideR|bottom\d*|top\d*)$/.test(b.slice(own.length));
  const reach = (b: string | null) => {
    if (b === null) return -gap / 2;
    const bt = ctx.boards?.get(b) ?? t;
    return outer(b) ? bt - gap / 2 : (bt - gap) / 2;
  };
  return { left: reach(bounds.left), right: reach(bounds.right), below: reach(bounds.below), above: reach(bounds.above) };
}

const BOUND: Record<WallSide, keyof ResolvedNode["bounds"]> = { left: "left", right: "right", top: "above", bottom: "below" };
/** Where the curve at the front of the wall on side `w` of an opening ends (x or z in the cabinet); null without one. */
function curvedAt(bounds: ResolvedNode["bounds"], w: WallSide, ctx: Pick<Ctx, "cab" | "curved">): number | null {
  const at = ctx.curved?.[w];
  return at !== undefined && bounds[BOUND[w]] === `${ctx.cab.id}/${w === "left" ? "sideL" : w === "right" ? "sideR" : w}` ? at : null;
}
/** An opening as its fronts see it: less what the curves at the front take, and how far an overlay front reaches past each edge. */
function curvedOpening(q: { x: number; z: number; width: number; height: number }, bounds: ResolvedNode["bounds"], ctx: Ctx, posts: readonly WallSide[] = []): { x: number; z: number; width: number; height: number; reach: ReturnType<typeof overlayReach> } {
  const reach = overlayReach(bounds, ctx);
  if (!ctx.curved) return { ...q, reach };
  const past = (w: WallSide, usual: number, inward: 1 | -1) => {
    const at = curvedAt(bounds, w, ctx);
    if (at === null) return usual;
    reach[BOUND[w]] = -ctx.gap / 2;
    return at + (posts.includes(w) ? inward * ctx.t : 0);
  };
  const x0 = past("left", q.x, 1), x1 = past("right", q.x + q.width, -1), z0 = past("bottom", q.z, 1), z1 = past("top", q.z + q.height, -1);
  return { x: x0, z: z0, width: round1(x1 - x0), height: round1(z1 - z0), reach };
}

function resolveFront(f: Front, path: string, x: number, z: number, width: number, height: number, bounds: ResolvedNode["bounds"], chain: MaterialLevelEntry[], ctx: Ctx): ResolvedFront {
  const { gap, profile } = ctx;
  const glass = f.glass ?? false;
  const slot = frontSlot(f);
  const levels = [elementEntry(f, slot), ...chain];
  const board = resolveSlot(levels, slot, profile);
  const boardId = board?.boardId ?? null;
  const thickness = boardId ? boardOf(profile, boardId).thickness : 0;
  const position = f.position ?? "overlay";
  // Overlay: over the boards around the opening (see `overlayReach`). Inset: inside the opening, a gap all round.
  // Where a wall curves into the front, the opening starts at the end of the curve, or past the post its hinges need.
  const hinged: WallSide[] = f.kind === "double" ? ["left", "right"] : f.kind === "hinged_left" ? ["left"] : f.kind === "hinged_right" ? ["right"] : f.kind === "lift_up" ? ["top"] : f.kind === "drop_down" ? ["bottom"] : [];
  const posts = hinged.filter((w) => curvedAt(bounds, w, ctx) !== null);
  const q = curvedOpening({ x, z, width, height }, bounds, ctx, position === "inset" ? posts : []);
  const o = q.reach;
  const r = position === "overlay"
    ? { x: q.x - o.left, z: q.z - o.below, width: q.width + o.left + o.right, height: q.height + o.below + o.above }
    : { x: q.x + gap, z: q.z + gap, width: q.width - 2 * gap, height: q.height - 2 * gap };
  const leaves: ResolvedLeaf[] = f.kind === "double"
    ? [{ suffix: "L", x: r.x, width: (r.width - gap) / 2, hinge: "left" }, { suffix: "R", x: r.x + (r.width + gap) / 2, width: (r.width - gap) / 2, hinge: "right" }]
    : [{ suffix: "", x: r.x, width: r.width, hinge: f.kind === "hinged_left" ? "left" : f.kind === "hinged_right" ? "right" : f.kind === "lift_up" ? "top" : f.kind === "drop_down" ? "bottom" : null }];
  const handle = f.kind === "panel" ? { kind: "none" as const } : resolveHandleRef(resolveHandleAlong(levels, profile).handle, profile);
  const out: ResolvedFront = {
    path, kind: f.kind, glass, position, opening: f.opening ?? "standard", boardId, thickness, handle,
    ...r, y: position === "overlay" ? -thickness : 0, leaves,
  };
  if (isFlap(f.kind) && handle.kind === "model" && !handle.orientation) out.handle = { ...handle, orientation: "horizontal" };
  if (f.hinges && (f.hinges.hardwareId || f.hinges.count)) out.hinges = { ...f.hinges };
  if (f.mechanism?.hardwareId) out.mechanismId = f.mechanism.hardwareId;
  if (f.followCurve === false) out.squareCorners = true;
  if (posts.length) out.posts = posts;
  return out;
}

/** Positions of shelves (or pull-outs) inside an opening: `at` above its bottom, else spread evenly (as v1 did). */
function spread<T extends { at?: number | undefined }>(list: T[], z: number, height: number, path: (e: T) => string, ctx: Ctx): number[] {
  const free = list.filter((e) => e.at === undefined).length;
  let k = 0;
  return list.map((e) => {
    if (e.at === undefined) {
      const mid = z + ((k + 1) * height) / (free + 1);
      k++;
      return mid;
    }
    if (e.at > height) {
      ctx.messages.push({ code: "dimensions_adjusted", level: "info", cabinetId: ctx.cab.id, path: path(e), params: { axis: "height", from: e.at, to: height } });
      return z + height;
    }
    return z + e.at;
  });
}

function resolveElements(n: Compartment, path: string, node: Omit<ResolvedNode, "elements">, chain: MaterialLevelEntry[], cover: Cover | null, ctx: Ctx): ResolvedElement[] {
  const { profile, gap } = ctx;
  const out: ResolvedElement[] = [];
  const elements = n.elements ?? [];
  const at = (e: Element) => `${path}/${e.id}`;
  const shelves = elements.filter((e): e is Extract<Element, { type: "shelf" }> => e.type === "shelf");
  const shelfZ = spread(shelves, node.z, node.height, at, ctx);
  const pullouts = elements.filter((e): e is Extract<Element, { type: "pullout_shelf" }> => e.type === "pullout_shelf");
  const pulloutZ = spread(pullouts, node.z, node.height, at, ctx);
  for (const e of elements) {
    const slot = elementSlot(e);
    const levels = [elementEntry(e, slot), ...chain];
    const board = (s = slot) => resolveSlot(levels, s, profile);
    switch (e.type) {
      case "shelf": {
        const glass = e.glass ?? false;
        const b = board();
        // A shelf of a board of its own keeps its thickness; the others take the shelves' (board-thickness.ts).
        const boardId = b && !glass && b.inherited ? boardFor(profile, ctx.cab, "shelf", boardOf(profile, b.boardId), ctx.messages, at(e)).id : b?.boardId ?? null;
        out.push({
          type: "shelf", id: e.id, path: at(e), z: shelfZ[shelves.indexOf(e)]!, mount: glass ? "adjustable" : e.mount ?? "adjustable", depth: e.depth ?? "full", glass,
          boardId, thickness: boardId ? boardOf(profile, boardId).thickness : 0,
        });
        break;
      }
      case "pullout_shelf": {
        const boardId = board()!.boardId;
        out.push({ type: "pullout_shelf", id: e.id, path: at(e), z: pulloutZ[pullouts.indexOf(e)]!, boardId, thickness: boardOf(profile, boardId).thickness });
        break;
      }
      case "rail": {
        const z = e.at === undefined ? node.z + Math.max(0, node.height - 60) : node.z + Math.min(e.at, node.height);
        out.push({ type: "rail", id: e.id, path: at(e), kind: e.kind ?? "fixed", z });
        break;
      }
      case "drawers": {
        const count = e.count ?? 1;
        const boardId = board()!.boardId;
        const thickness = boardOf(profile, boardId).thickness;
        const boxBoardId = resolveSlot([e.boxMaterial ? { level: "element", materials: { drawerBox: e.boxMaterial } } : { level: "element" }, ...chain], "drawerBox", profile)!.boardId;
        const inner = !!cover || (e.inner ?? false);
        const fronts: ResolvedDrawerFront[] = [];
        // Behind a hinged door, the drawers keep clear of the hinges and of the door turning past 90° (see `innerSpacer`).
        const spacer = cover?.hinged ? innerSpacer(cover, ctx) : 0;
        if (inner) {
          const side = Math.max(gap, spacer);
          const q = curvedOpening(node, node.bounds, ctx);
          const fh = (q.height - (count + 1) * gap) / count;
          for (let k = 0; k < count; k++) fronts.push({ x: q.x + side, z: q.z + gap + k * (fh + gap), width: q.width - 2 * side, height: fh });
        } else {
          // Overlay: the stack covers the boards around the opening as a door would (see `overlayReach`).
          const q = curvedOpening(node, node.bounds, ctx);
          const o = q.reach;
          const fh = (q.height + o.below + o.above - (count - 1) * gap) / count;
          const fw = q.width + o.left + o.right;
          const fx = q.x - o.left;
          const fz = q.z - o.below;
          for (let k = 0; k < count; k++) fronts.push({ x: fx, z: fz + k * (fh + gap), width: fw, height: fh });
        }
        const frontY = inner ? node.y + (cover?.inset ? gap : 0) : -thickness;
        const r: ResolvedDrawers = {
          type: "drawers", id: e.id, path, count, inner, boardId, thickness, boxBoardId,
          handle: resolveHandleRef(resolveHandleAlong(levels, profile).handle, profile), fronts, frontY, boxY: inner ? frontY + thickness : 0,
        };
        if (e.runner) r.runner = e.runner;
        if (e.slide?.hardwareId) r.slideId = e.slide.hardwareId;
        if (spacer > 0) r.spacer = spacer;
        out.push(r);
        break;
      }
      case "back": {
        const boardId = board()!.boardId;
        const thickness = boardOf(profile, boardId).thickness;
        const position = e.position ?? "rear";
        const y = position === "rear" ? ctx.innerDepth - thickness : position === "middle" ? node.y + (node.depth - thickness) / 2 : node.y;
        out.push({ type: "back", id: e.id, path: at(e), position, boardId, thickness, y });
        break;
      }
      case "cutout": {
        const panelSource = e.panel === "left" ? node.bounds.left : e.panel === "right" ? node.bounds.right : e.panel === "top" ? node.bounds.above : e.panel === "bottom" ? node.bounds.below : null;
        out.push({ type: "cutout", id: e.id, path: at(e), panel: e.panel, shape: e.shape, width: e.width, height: e.shape === "round" ? e.width : e.height ?? e.width, u: e.u, v: e.v, panelSource });
        break;
      }
    }
  }
  // Cut-outs in the back: a back of this compartment, else the cabinet's back.
  for (const el of out) {
    if (el.type !== "cutout" || el.panel !== "back") continue;
    const own = out.find((x): x is ResolvedBack => x.type === "back");
    el.panelSource = own ? own.path : ctx.cabinetBack;
  }
  return out;
}

function resolveNode(n: Compartment, rect: { x: number; z: number; width: number; height: number }, ancestors: Compartment[], bounds: ResolvedNode["bounds"], cover: Cover | null, isRoot: boolean, ctx: Ctx): ResolvedNode {
  const { cab, col, profile, messages } = ctx;
  const path = `${ctx.colPath}/${n.id}`;
  const chain = chainOf(ctx.design, cab, col, [n, ...[...ancestors].reverse()]);
  const carcassBoardId = resolveSlot(chain, "carcass", profile)!.boardId;
  const front = n.front ? resolveFront(n.front, path, rect.x, rect.z, rect.width, rect.height, bounds, chain, ctx) : undefined;
  const covering: Cover | null = front
    ? { path, inset: front.position === "inset", thickness: front.thickness, hinged: front.leaves.some((l) => l.hinge === "left" || l.hinge === "right") }
    : cover;
  const y = covering?.inset ? covering.thickness : 0;
  const base: Omit<ResolvedNode, "elements"> = {
    id: n.id, path, columnId: col.id, x: rect.x, z: rect.z, width: rect.width, height: rect.height, y, depth: ctx.innerDepth - y, bounds, carcassBoardId,
  };
  const node: ResolvedNode = { ...base, elements: [] };
  if (front) node.front = front;
  if (covering) node.coveredBy = covering.path;

  if (n.split) {
    const s = n.split;
    // A divider of a board of its own keeps its thickness; one of the carcass board takes the dividers' (board-thickness.ts).
    const dividerBoardId = s.divider?.boardId ?? boardFor(profile, cab, "divider", boardOf(profile, carcassBoardId), messages, path).id;
    const dt = boardOf(profile, dividerBoardId).thickness;
    const kids = s.children;
    const along = s.along;
    const total = along === "height" ? rect.height : rect.width;
    const available = total - (kids.length - 1) * dt;
    const r = share(kids.map((k) => k.size), available);
    const overflowPath = isRoot ? ctx.colPath : path;
    if (r.overflow) messages.push({ code: "dimensions_overflow", level: "blocking", cabinetId: cab.id, path: overflowPath, params: { axis: along, available: round1(available) } });
    if (r.adjusted) messages.push({ code: "dimensions_adjusted", level: "info", cabinetId: cab.id, path: `${ctx.colPath}/${kids[r.adjusted.index]!.id}`, params: { axis: along, from: r.adjusted.from, to: r.adjusted.to } });
    let at = along === "height" ? rect.z : rect.x;
    const children: ResolvedNode[] = [];
    kids.forEach((k, i) => {
      const size = r.sizes[i] as number;
      const kidPath = `${ctx.colPath}/${k.id}`;
      const prev = i > 0 ? `${ctx.colPath}/${kids[i - 1]!.id}` : null;
      const last = i === kids.length - 1;
      const kidRect = along === "height" ? { x: rect.x, z: round1(at), width: rect.width, height: size } : { x: round1(at), z: rect.z, width: size, height: rect.height };
      const kidBounds = along === "height"
        ? { ...bounds, below: prev ? `${prev}/top` : bounds.below, above: last ? bounds.above : `${kidPath}/top` }
        : { ...bounds, left: prev ? `${prev}/right` : bounds.left, right: last ? bounds.right : `${kidPath}/right` };
      if (!last) ctx.boards.set(along === "height" ? `${kidPath}/top` : `${kidPath}/right`, dt);
      children.push(resolveNode(k, kidRect, [...ancestors, n], kidBounds, covering, false, ctx));
      at += size + dt;
    });
    node.split = { along, boardId: dividerBoardId, thickness: dt, children };
    return node;
  }

  node.elements = resolveElements(n, path, base, chain, covering, ctx);
  // What stands in front of a rear or middle back has less depth.
  const back = node.elements.find((e): e is ResolvedBack => e.type === "back");
  if (back) node.depth = round1(Math.max(0, back.y - node.y));
  return node;
}

/**
 * Compartments touching a sloped top get their rise, and so do their fronts. Drawers that are not behind a door and
 * flaps cannot follow the slope: they need a fixed shelf above them.
 */
function underSlope(cab: ResolvedCabinet, g: SlopeGeometry, messages: EngineMessage[]): void {
  const top = cab.top.kind === "none" ? null : `${cab.id}/top`;
  for (const node of cabinetNodes(cab)) {
    if (node.bounds.above !== top) continue;
    const rise = (x: number) => round1(nodeRiseAt(g, node, x)) + 0;
    node.rise = { left: rise(node.x), right: rise(node.x + node.width) };
    const f = node.front;
    if (f) {
      f.rise = { left: rise(f.x), right: rise(f.x + f.width) };
      if (isFlap(f.kind)) messages.push({ code: "sloped_top_unsupported", level: "blocking", cabinetId: cab.id, path: f.path, params: { with: "flap" } });
    }
    if (!node.coveredBy && node.elements.some((e) => e.type === "drawers")) {
      messages.push({ code: "sloped_top_unsupported", level: "blocking", cabinetId: cab.id, path: node.path, params: { with: "drawers" } });
    }
  }
}

/**
 * The rounded corners of a cabinet (corners.ts), checked: a corner that cannot be built is refused with a blocking
 * message and left square, so the rest still derives.
 */
function resolveCorners(cab: Cabinet, r: ResolvedCabinet, profile: CompanyProfile, messages: EngineMessage[], stepped: boolean): void {
  const given = cab.corners;
  const plan = cab.top?.plan;
  if (plan && PLAN_CORNERS.some((k) => (plan[k] ?? 0) > 0)) {
    if (r.top.kind !== "on") {
      messages.push({ code: "corner_unsupported", level: "blocking", cabinetId: cab.id, path: `${cab.id}/top`, params: { corner: "plan", with: "between" } });
    } else {
      const o = r.top.overhang;
      const max = planRadiusMax(r.width + o.left + o.right, r.sideDepth + o.front + o.back);
      const ok: PlanCorners = {};
      for (const k of PLAN_CORNERS) {
        const v = plan[k];
        if (!v) continue;
        if (v > max) messages.push({ code: "corner_radius", level: "blocking", cabinetId: cab.id, path: `${cab.id}/top`, params: { corner: k, radius: v, min: 0, max } });
        else ok[k] = v;
      }
      if (Object.keys(ok).length) r.top.plan = ok;
    }
  }
  if (!given) return;
  const removed = new Set(cab.removed ?? []);
  const t = r.thickness;
  const out: ResolvedCorners = {};
  const depth: OtherCorners = { ...r.planCorners, ...r.sideCorners };
  const refuse = (c: CabinetCorner, w: string) => messages.push({ code: "corner_unsupported", level: "blocking", cabinetId: cab.id, path: cab.id, params: { corner: c, with: w } });
  for (const c of CABINET_CORNERS) {
    const spec = given[c];
    if (!spec) continue;
    const method = spec.method ?? profile.construction.corners.method;
    if (isTop(c)) {
      if (r.top.kind === "none") { refuse(c, "no_top"); continue; }
      if (r.top.kind === "on") { refuse(c, "overhang"); continue; }
      if (r.top.slope) { refuse(c, "slope"); continue; }
    }
    if (stepped) { refuse(c, "column_sizes"); continue; }
    const conflict = cornerConflict(c, method, depth);
    if (conflict) { refuse(c, conflict); continue; }
    if (removed.has(isTop(c) ? "top" : "bottom") || removed.has(isLeft(c) ? "sideL" : "sideR")) { refuse(c, "removed"); continue; }
    if (roundInside({ radius: spec.radius, method }, t) && carcassThickness(r, isTop(c) ? "top" : "bottom") !== t) { refuse(c, "thickness"); continue; }
    out[c] = { radius: spec.radius, method };
  }
  // A closed loop of kerf-bent boards cannot be cut from one flat piece: the last corner stays square.
  if (CABINET_CORNERS.every((c) => out[c]?.method === "kerf")) {
    refuse("bottomRight", "closed");
    delete out.bottomRight;
  }
  // The radii, each against the others that stay.
  const frame = cornerFrame({ ...r, corners: out }, profile);
  for (const c of CABINET_CORNERS) {
    const k = out[c];
    if (!k) continue;
    const own = cornerRange(frame, c);
    const range = { min: own.min, max: Math.min(own.max, acrossViewsMax(r, c, Object.fromEntries(DEPTH_CORNERS.map((d) => [d, depthRadius(r, d)])), frame.minFlat)) };
    if (k.radius < range.min || k.radius > range.max) {
      messages.push({ code: "corner_radius", level: "blocking", cabinetId: cab.id, path: cab.id, params: { corner: c, radius: k.radius, min: range.min, max: range.max } });
      delete out[c];
    } else if (k.method === "kerf" && k.radius - t < 4 * t) {
      messages.push({ code: "kerf_radius_tight", level: "warning", cabinetId: cab.id, path: cab.id, params: { corner: c, radius: k.radius, min: 5 * t } });
    }
  }
  if (!Object.keys(out).length) return;
  r.corners = out;
  // Fronts that reach a curve follow it, unless kept square.
  const following = new Set<string>();
  for (const node of cabinetNodes(r)) {
    const f = node.front;
    if (!f || f.squareCorners) continue;
    following.add(f.path);
    for (const leaf of f.leaves) {
      const k = leafCorners(r, f, leaf);
      if (!k) continue;
      // A leaf narrower (or lower) than the curve cannot take it whole.
      const least = Math.min(leaf.width, f.height);
      for (const c of CABINET_CORNERS) {
        if ((k[c] ?? 0) <= least) continue;
        messages.push({ code: "corner_clash", level: "blocking", cabinetId: cab.id, path: f.path, params: { corner: c } });
      }
      leaf.corners = k;
    }
  }
  // A side stops where its curve starts: an adjustable shelf whose pins would be in the curve has none there.
  const pin = machiningOf(profile).shelfPins.diameter;
  for (const c of CABINET_CORNERS) {
    const k = out[c];
    if (!k) continue;
    const flat = isTop(c) ? r.height - k.radius : r.baseHeight + k.radius;
    const said = (z: number) => roundInside(k, t) && (isTop(c) ? z + 1 > flat + 1e-6 : z - 1 < flat - 1e-6);
    for (const node of cabinetNodes(r)) {
      if (node.bounds[isLeft(c) ? "left" : "right"] !== `${r.id}/${isLeft(c) ? "sideL" : "sideR"}`) continue;
      for (const e of node.elements) {
        if (e.type !== "shelf" || e.mount !== "adjustable") continue;
        const under = e.z - e.thickness / 2;
        // In a curve round inside, the shelf itself is in the way: said below.
        if ((isTop(c) ? under <= flat + 1e-6 : under - pin >= flat - 1e-6) || said(e.z)) continue;
        messages.push({ code: "corner_clash", level: "blocking", cabinetId: cab.id, path: e.path, params: { corner: c } });
      }
    }
  }
  // A corner round inside too (kerf-bent or bent) takes the inner corner of the opening: nothing may stand there.
  for (const c of CABINET_CORNERS) {
    const k = out[c];
    if (!k || !roundInside(k, t)) continue;
    const rad = k.radius;
    const zone = {
      x0: isLeft(c) ? 0 : r.width - rad, x1: isLeft(c) ? rad : r.width,
      z0: isTop(c) ? r.height - rad : r.baseHeight, z1: isTop(c) ? r.height : r.baseHeight + rad,
    };
    const inX = (x0: number, x1: number) => x1 > zone.x0 + 1e-6 && x0 < zone.x1 - 1e-6;
    const inZ = (z0: number, z1: number) => z1 > zone.z0 + 1e-6 && z0 < zone.z1 - 1e-6;
    const clash = (path: string) => messages.push({ code: "corner_clash", level: "blocking", cabinetId: cab.id, path, params: { corner: c } });
    const tu = carcassThickness(r, "upright");
    for (const col of r.columns.slice(1)) if (inX(col.x - tu, col.x)) clash(`${cab.id}/upright${col.index}`);
    for (const node of cabinetNodes(r)) {
      const touches = inX(node.x, node.x + node.width) && inZ(node.z, node.z + node.height);
      if (!touches) continue;
      // A front kept square: an overlay one stands in front of the curve; an inset one runs into it (a warning).
      if (node.front && !following.has(node.front.path) && node.front.position === "inset") {
        messages.push({ code: "front_in_curve", level: "warning", cabinetId: cab.id, path: node.front.path, params: { corner: c } });
      }
      if (node.split) {
        for (const kid of node.split.children.slice(0, -1)) {
          if (node.split.along === "height" ? inZ(kid.z + kid.height, kid.z + kid.height + node.split.thickness) && inX(node.x, node.x + node.width) : inX(kid.x + kid.width, kid.x + kid.width + node.split.thickness)) clash(`${kid.path}/${node.split.along === "height" ? "top" : "right"}`);
        }
      }
      for (const e of node.elements) {
        if ((e.type === "shelf" || e.type === "pullout_shelf") && inZ(e.z - 1, e.z + 1)) clash(e.path);
        if (e.type === "drawers" || e.type === "back") clash(e.path);
      }
    }
  }
}

/** The carcass pieces that are not `board` at `t`, as `ResolvedCabinet.pieces`. */
function piecesOf(board: Board, t: number, boards: Record<CarcassKind, Board>): Pick<ResolvedCabinet, "pieces"> {
  const pieces: Partial<Record<CarcassKind, CarcassPiece>> = {};
  for (const [kind, b] of Object.entries(boards) as [CarcassKind, Board][]) {
    if (b.id !== board.id || b.thickness !== t) pieces[kind] = { boardId: b.id, thickness: b.thickness };
  }
  return Object.keys(pieces).length ? { pieces } : {};
}

/** `index` is the cabinet's position in the design, used in the path of input issues. */
export function resolveCabinet(cab: Cabinet, profile: CompanyProfile, messages: EngineMessage[], index = 0, design: Pick<Design, "defaults" | "trims"> & Partial<Pick<Design, "cabinets">> = {}): ResolvedCabinet {
  const c = profile.construction;
  const cabChain = chainOf(design, cab, undefined, []);
  const slotBoard = (slot: "carcass" | "front" | "back") => {
    const id = resolveSlot(cabChain, slot, profile)!.boardId;
    const board = profile.boards.find((b) => b.id === id);
    if (!board) throw new EngineInputError("invalid design", [{ path: `cabinets.${index}.materials.${slot}.boardId`, message: `unknown board ${id}`, code: "unknown_board", params: { boardId: id } }]);
    return board;
  };
  const board = slotBoard("carcass");
  const frontBoard = slotBoard("front");
  const backBoard = boardFor(profile, cab, "back", slotBoard("back"), messages, `${cab.id}/back`);
  // Each kind of carcass piece: the carcass board at its own thickness (board-thickness.ts).
  const piece = (kind: CarcassKind): Board => boardFor(profile, cab, kind, board, messages, `${cab.id}/${kind === "side" ? "sideL" : kind === "upright" ? "upright1" : kind}`);
  const sideBoard = piece("side");
  const topBoard = piece("top");
  const bottomBoard = piece("bottom");
  // One column has no upright, but keeps the uprights' board for the one an edit adds (no message then).
  const uprightBoard = cab.columns.length > 1 ? piece("upright") : boardFor(profile, cab, "upright", board, [], "");
  const t = sideBoard.thickness;
  const tt = topBoard.thickness;
  const tb = bottomBoard.thickness;
  const tu = uprightBoard.thickness;

  // A cabinet hung on the wall stands on nothing: no base unless the design gives one.
  const baseKind = cab.base?.kind ?? ((cab.placement?.z ?? 0) > 0 ? "none" : c.base.type);
  const baseHeight = baseKind === "none" ? 0 : cab.base?.height ?? c.base.height;
  const carcassHeight = round1(cab.height - baseHeight);
  const oh = cab.top?.overhang ?? {};
  const overhang = { front: oh.front ?? 0, left: oh.left ?? 0, right: oh.right ?? 0, back: oh.back ?? 0 };
  const topKind: ResolvedCabinet["top"]["kind"] = cab.top?.kind === "none" ? "none" : Object.values(overhang).some((v) => v > 0) ? "on" : "between";
  const doubleSided = cab.doubleSided ?? false;
  const backKind = doubleSided ? "none" : cab.back?.kind ?? c.back.type;
  const bt = backBoard.thickness;
  const sideDepth = backKind === "overlay" ? cab.depth - bt : cab.depth;
  const innerDepth = backKind === "inset" ? cab.depth - c.back.insetFromRear - bt : sideDepth;

  // Column sizes: the cabinet's, or the column's own, never more than the cabinet's; none with a top on the sides.
  const own = (col: Column, axis: "height" | "depth"): number => {
    const given = col[axis];
    if (given === undefined) return cab[axis];
    if (given > cab[axis]) {
      messages.push({ code: "column_exceeds_cabinet", level: "blocking", cabinetId: cab.id, path: `${cab.id}/${col.id}`, params: { axis, size: given, max: cab[axis] } });
      return cab[axis];
    }
    return given;
  };
  let heights = cab.columns.map((col) => own(col, "height"));
  let depths = cab.columns.map((col) => own(col, "depth"));
  if (topKind === "on" && (heights.some((h) => h !== cab.height) || depths.some((d) => d !== cab.depth))) {
    messages.push({ code: "column_sizes_with_overhang", level: "blocking", cabinetId: cab.id, path: `${cab.id}/top`, params: {} });
    heights = heights.map(() => cab.height);
    depths = depths.map(() => cab.depth);
  }
  // A sloped top (slope.ts): between the sides or without a top, on columns of the cabinet's size.
  let slope: ResolvedCabinet["top"]["slope"];
  const sl = cab.top?.slope;
  if (sl) {
    const topPath = `${cab.id}/top`;
    const min = slopeMinHeight(profile, baseHeight, tb, topKind === "none", tt);
    if (topKind === "on") {
      messages.push({ code: "sloped_top_unsupported", level: "blocking", cabinetId: cab.id, path: topPath, params: { with: "overhang" } });
    } else if (heights.some((h) => h !== cab.height) || depths.some((d) => d !== cab.depth)) {
      messages.push({ code: "sloped_top_unsupported", level: "blocking", cabinetId: cab.id, path: topPath, params: { with: "column_sizes" } });
    } else if (sl.height >= cab.height || sl.height < min) {
      messages.push({ code: "sloped_top_height", level: "blocking", cabinetId: cab.id, path: topPath, params: { height: sl.height, min, max: cab.height } });
    } else {
      slope = { low: sl.low, height: sl.height };
    }
  }
  const g = slope ? slopeOf({ top: { kind: topKind, overhang, slope }, width: cab.width, height: cab.height, thickness: t, carcassBoardId: board.id, ...(tt !== t && { pieces: { top: { boardId: topBoard.id, thickness: tt } } }) } as ResolvedCabinet) : null;
  const sideDepthOf = (d: number) => (backKind === "overlay" ? d - bt : d);
  const innerDepthOf = (d: number) => (backKind === "inset" ? d - c.back.insetFromRear - bt : sideDepthOf(d));
  // Runs of columns of the same size share a top, a bottom and a back (one run: the cabinet's).
  const runStart = heights.map((h, i) => i === 0 || h !== heights[i - 1] || depths[i] !== depths[i - 1]);
  const stepped = runStart.some((v, i) => v && i > 0);
  const runFirst = runStart.map((_, i) => runStart.lastIndexOf(true, i));

  const innerWidth = cab.width - 2 * t - (cab.columns.length - 1) * tu;
  const cols = share(cab.columns.map((col) => col.width), innerWidth);
  if (cols.overflow) {
    messages.push({ code: "dimensions_overflow", level: "blocking", cabinetId: cab.id, path: `${cab.id}`, params: { axis: "width", available: round1(innerWidth) } });
  }
  if (cols.adjusted) {
    messages.push({ code: "dimensions_adjusted", level: "info", cabinetId: cab.id, path: `${cab.id}/${cab.columns[cols.adjusted.index]!.id}`, params: { axis: "width", from: cols.adjusted.from, to: cols.adjusted.to } });
  }

  const n = cab.columns.length;
  // Thickness of the boards around the openings, for the overlay fronts (`overlayReach`).
  const runs = new Set(runFirst.map((f) => (stepped ? String(f) : "")));
  const outerBoards = new Map<string, number>([
    [`${cab.id}/sideL`, t], [`${cab.id}/sideR`, t],
    ...[...runs].flatMap((run): [string, number][] => [[`${cab.id}/top${run}`, tt], [`${cab.id}/bottom${run}`, tb]]),
    ...cab.columns.slice(1).map((_, i): [string, number] => [`${cab.id}/upright${i + 1}`, tu]),
  ]);
  // Rounded corners in the depth (depth-corners.ts): the openings start where the curves at the front end.
  const fillers = fillersOf(design, cab.id);
  const rounded = resolveDepthCorners(cab, {
    id: cab.id, width: cab.width, height: cab.height, baseHeight, carcassHeight, thickness: t, sideDepth, fillers, stepped,
    ...piecesOf(board, t, { side: sideBoard, top: topBoard, bottom: bottomBoard, upright: uprightBoard }),
    top: { kind: topKind, ...(cab.top?.slope ? { slope: cab.top.slope } : {}) }, base: { skirting: cab.base?.skirting }, removed: cab.removed ?? [],
  }, profile, messages);
  const curved: NonNullable<Ctx["curved"]> = {};
  for (const [w, from, inward] of [["left", 0, 1], ["right", cab.width, -1], ["bottom", baseHeight, 1], ["top", cab.height, -1]] as const) {
    const rad = wallRadii(rounded, w).front;
    if (rad) curved[w] = round1(from + inward * rad);
  }
  let x = t;
  const columns: ResolvedColumn[] = cab.columns.map((col, ci) => {
    const width = cols.sizes[ci] as number;
    const colPath = `${cab.id}/${col.id}`;
    const colHeight = heights[ci]!;
    const colDepth = depths[ci]!;
    const colInnerDepth = innerDepthOf(colDepth);
    const run = stepped ? String(runFirst[ci]) : "";
    // Inner height of a column: between bottom and top, or up to the top of the sides without a top.
    const colCarcassHeight = round1(colHeight - baseHeight);
    // Under a sloped top: up to the slope at the column's lower edge.
    const innerHeight = g
      ? round1(ceilingAt(g, g.low === "left" ? x : x + width) - (baseHeight + tb))
      : topKind === "none" ? colCarcassHeight - tb : colCarcassHeight - (tb + tt);
    const ctx: Ctx = { cab, design, profile, messages, col, colPath, t, boards: new Map(outerBoards), gap: c.doorGap, innerDepth: colInnerDepth, ...(Object.keys(curved).length ? { curved } : {}), cabinetBack: backKind === "none" ? null : `${cab.id}/back${run}` };
    // The root stacks alone along the column's height: a given size is checked like a section height.
    let height = innerHeight;
    if (col.root.size !== undefined || !col.root.split) {
      const hs = share([col.root.size], innerHeight);
      if (hs.overflow) messages.push({ code: "dimensions_overflow", level: "blocking", cabinetId: cab.id, path: colPath, params: { axis: "height", available: round1(innerHeight) } });
      if (hs.adjusted) messages.push({ code: "dimensions_adjusted", level: "info", cabinetId: cab.id, path: `${colPath}/${col.root.id}`, params: { axis: "height", from: hs.adjusted.from, to: hs.adjusted.to } });
      height = hs.sizes[0] as number;
    }
    const bounds = {
      left: ci === 0 ? `${cab.id}/sideL` : `${cab.id}/upright${ci}`,
      right: ci === n - 1 ? `${cab.id}/sideR` : `${cab.id}/upright${ci + 1}`,
      below: `${cab.id}/bottom${run}`,
      above: topKind === "none" ? null : `${cab.id}/top${run}`,
    };
    const root = resolveNode(col.root, { x: round1(x), z: round1(baseHeight + tb), width, height }, [], bounds, null, true, ctx);
    const resolved: ResolvedColumn = {
      index: ci, id: col.id, path: colPath, width, x: round1(x),
      height: colHeight, depth: colDepth, sideDepth: sideDepthOf(colDepth), innerDepth: colInnerDepth, root,
    };
    x += width + tu;
    return resolved;
  });

  const r: ResolvedCabinet = {
    id: cab.id, width: cab.width, height: cab.height, depth: cab.depth, baseHeight, carcassHeight, thickness: t,
    carcassBoardId: board.id, frontBoardId: frontBoard.id,
    ...piecesOf(board, t, { side: sideBoard, top: topBoard, bottom: bottomBoard, upright: uprightBoard }),
    base: { kind: baseKind, height: baseHeight, setback: cab.base?.setback ?? 0 },
    top: slope ? { kind: topKind, overhang, slope } : { kind: topKind, overhang },
    back: { kind: backKind, boardId: backBoard.id, thickness: bt },
    sideDepth, innerDepth,
    ...rounded,
    fillers,
    doubleSided,
    columns,
  };
  if (g) underSlope(r, g, messages);
  resolveCorners(cab, r, profile, messages, heights.some((h) => h !== cab.height) || depths.some((d) => d !== cab.depth));
  depthClashes(r, messages, machiningOf(profile).shelfPins);
  // Under a bottom that curves up at the front, the plinth stands back where it is flat.
  if (baseKind === "plinth" && r.sideCorners?.bottomFront) r.base.setback = Math.max(r.base.setback, r.sideCorners.bottomFront.radius);
  if (cab.base?.skirting) r.base.skirting = cab.base.skirting;
  // Its place front to back follows the other cabinets (a back-flush one, the deepest's back).
  const y = "cabinets" in design && design.cabinets ? cabinetY(design as Pick<Design, "cabinets">, cab) : cab.placement?.y ?? 0;
  if (cab.depthPosition) r.y = y;
  if (cab.placement) {
    r.placement = { x: cab.placement.x, y, rotation: cab.placement.rotation ?? 0, against: cab.placement.against ?? "wall" };
    if (cab.placement.z) r.placement.z = cab.placement.z;
  }
  const fl = fillerOf(design, cab.id, "left");
  const fr = fillerOf(design, cab.id, "right");
  if (fl || fr) r.fillerIds = { ...(fl ? { left: fl.id } : {}), ...(fr ? { right: fr.id } : {}) };
  if (fl?.material || fr?.material) r.fillerBoardIds = { ...(fl?.material ? { left: fl.material.boardId } : {}), ...(fr?.material ? { right: fr.material.boardId } : {}) };
  // Alone, the fascia covers this cabinet and the plinth board runs under it; the engine, which sees every cabinet, extends them.
  const fascia = fasciasOf(design).find((f) => f.from === cab.id);
  if (fascia) {
    r.fascia = fascia.height;
    r.fasciaId = fascia.id;
    if (fascia.material) r.fasciaBoardId = fascia.material.boardId;
    r.fasciaRun = { x: -r.fillers.left, length: round1(r.fillers.left + cab.width + r.fillers.right) };
    r.fasciaOver = { id: fascia.id, height: fascia.height };
  }
  if (baseKind === "plinth" && baseHeight > 0 && cab.base?.front !== false) {
    // Under a rounded bottom corner (and no filler there) it starts where the bottom is flat, hidden by the curve.
    const il = r.fillers.left ? 0 : bottomInset(r, "left"), ir = r.fillers.right ? 0 : bottomInset(r, "right");
    r.plinthFront = { id: plinthId(cab.id), x: round1(il - r.fillers.left), length: round1(r.fillers.left + cab.width + r.fillers.right - il - ir) };
    if (cab.base?.material) r.plinthFront.boardId = cab.base.material.boardId;
    r.plinthId = r.plinthFront.id;
  }
  if (cab.name !== undefined) r.name = cab.name;
  const choices = { ...design.defaults?.hardware, ...cab.hardware };
  if (Object.keys(choices).length) r.hardware = choices;
  if (cab.feet?.count) r.feet = cab.feet.count;
  if (cab.hangers?.count) r.hangers = cab.hangers.count;
  const turned = turnedKeys(design, cab);
  if (turned.length) r.turned = turned;
  const edged = pieceEdgesOf(design, cab);
  if (Object.keys(edged).length) r.edges = edged;
  if (cab.removed?.length) r.removed = cab.removed.map((b) => `${cab.id}/${b}`);
  // Keep the v1 key order first (readable snapshots).
  return r;
}
