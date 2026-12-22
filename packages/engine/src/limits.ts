import type { Column, Design } from "./design.ts";
import type { CompanyProfile } from "./profile.ts";
import { nodesOf } from "./tree.ts";
import { MAX_SLOPE_ANGLE } from "./slope.ts";
import { kindThickness } from "./board-thickness.ts";

/**
 * Size limits of a design that follow from the company profile, for the editor's fields and drags. Pure. Lengths in mm.
 */

/** What a column holds that needs width: door leaves side by side across it, and drawers. */
export interface ColumnContent {
  /** Most hinged leaves side by side on one front of the column (0 none, 1 a door, 2 a pair). */
  leaves: number;
  drawers: boolean;
}

const boardThickness = (profile: CompanyProfile, boardId: string, fallback = 19) => profile.boards.find((b) => b.id === boardId)?.thickness ?? fallback;

/**
 * The smallest clear width of a column, from the profile. The largest of:
 * - two carcass boards (`thickness`, default the profile's carcass board);
 * - a shelf or fixed board across the column: its short side must pass every machine (the largest `minPartWidth`), after
 *   the adjustable shelf's clearance on each side;
 * - each hinged leaf carrying its hinge cups: twice the cup's reach from the hinge edge (edge distance plus radius),
 *   with the door gap around every leaf (inset reckoning, which also covers overlay doors);
 * - drawers: the runner deduction and two box boards, and a box no narrower inside than the smallest drawer front is
 *   high.
 * Rounded up to the next whole mm.
 */
export function minColumnWidth(profile: CompanyProfile, content: Partial<ColumnContent> = {}, thickness?: number): number {
  const c = profile.construction;
  const t = thickness ?? boardThickness(profile, c.carcassBoardId);
  const rules = [2 * t];
  const machineMin = Math.max(0, ...profile.machines.map((m) => m.minPartWidth ?? 0));
  rules.push(machineMin + 2 * c.adjustableShelf.widthClearance);
  const leaves = Math.max(0, Math.floor(content.leaves ?? 0));
  if (leaves > 0) {
    const leaf = 2 * (profile.machining.hinges.cupEdgeDistance + profile.machining.hinges.cupDiameter / 2);
    rules.push(leaves * leaf + (leaves + 1) * c.doorGap);
  }
  if (content.drawers) {
    const box = boardThickness(profile, c.drawerBoxBoardId, 16);
    rules.push(c.drawer.boxWidthDeduction + 2 * box + c.drawer.minFrontHeight);
  }
  return Math.ceil(Math.max(...rules) - 1e-9);
}

/** Door leaves and drawers anywhere in a column's tree. */
export function columnContent(column: Column): ColumnContent {
  let leaves = 0;
  let drawers = false;
  for (const n of nodesOf(column.root)) {
    const kind = n.front?.kind;
    if (kind === "double") leaves = Math.max(leaves, 2);
    else if (kind === "hinged_left" || kind === "hinged_right") leaves = Math.max(leaves, 1);
    if (n.elements?.some((e) => e.type === "drawers")) drawers = true;
  }
  return { leaves, drawers };
}

/** The smallest clear width of column `columnId` of cabinet `cabinetId`, for what it holds (0 when there is none). */
export function columnMinWidth(design: Design, ref: { cabinetId: string; columnId?: string | undefined }, profile: CompanyProfile): number {
  const cab = design.cabinets.find((c) => c.id === ref.cabinetId);
  const col = cab?.columns.find((c) => c.id === ref.columnId);
  if (!cab || !col) return 0;
  const carcass = cab.materials?.carcass?.boardId ?? design.defaults?.materials?.carcass?.boardId ?? profile.construction.carcassBoardId;
  return minColumnWidth(profile, columnContent(col), kindThickness(profile, cab, "side", boardThickness(profile, carcass)));
}

/**
 * The range of a column's outside height (from the floor) and depth, from the profile and the cabinet. At most the
 * cabinet's. At least:
 * - height: the base, the bottom and the top (none without a top) and a clear height that is the largest of two carcass
 *   boards, the machines' smallest part width and the heights given to the column's rows with the boards between them;
 * - depth: what the back takes (inset: its thickness and its distance from the rear; overlay: its thickness) and a clear
 *   depth that is the largest of two carcass boards and the machines' smallest part width, or for drawers and pull-out
 *   shelves the shortest slide and the clearance behind it.
 * Rounded up to the next whole mm. Both 0 when the column does not exist.
 */
export function columnSizeRange(design: Design, ref: { cabinetId: string; columnId?: string | undefined }, axis: "height" | "depth", profile: CompanyProfile): { min: number; max: number } {
  const cab = design.cabinets.find((c) => c.id === ref.cabinetId);
  const col = cab?.columns.find((c) => c.id === ref.columnId);
  if (!cab || !col) return { min: 0, max: 0 };
  const c = profile.construction;
  const carcass = cab.materials?.carcass?.boardId ?? design.defaults?.materials?.carcass?.boardId ?? c.carcassBoardId;
  const t = boardThickness(profile, carcass);
  const th = (kind: "side" | "top" | "bottom" | "divider") => kindThickness(profile, cab, kind, t);
  const machineMin = Math.max(0, ...profile.machines.map((m) => m.minPartWidth ?? 0));
  let min: number;
  if (axis === "height") {
    const baseKind = cab.base?.kind ?? c.base.type;
    const base = baseKind === "none" ? 0 : cab.base?.height ?? c.base.height;
    const boards = th("bottom") + (cab.top?.kind === "none" ? 0 : th("top"));
    const root = col.root;
    const rows = root.split?.along === "height" ? root.split.children : [root];
    const dt = root.split?.divider?.boardId ? boardThickness(profile, root.split.divider.boardId) : th("divider");
    const given = rows.reduce((s, r) => s + (r.size ?? 0), 0) + (rows.length - 1) * dt;
    min = base + boards + Math.max(2 * th("side"), machineMin, given);
  } else {
    const backBoard = cab.materials?.back?.boardId ?? design.defaults?.materials?.back?.boardId ?? c.backBoardId;
    const bt = kindThickness(profile, cab, "back", boardThickness(profile, backBoard, 8));
    const backKind = cab.doubleSided ? "none" : cab.back?.kind ?? c.back.type;
    const back = backKind === "inset" ? c.back.insetFromRear + bt : backKind === "overlay" ? bt : 0;
    const sliding = nodesOf(col.root).some((n) => n.elements?.some((e) => e.type === "drawers" || e.type === "pullout_shelf"));
    const slides = profile.hardware.filter((h) => h.kind === "slide" && h.slideLength !== undefined).map((h) => h.slideLength!);
    const slide = sliding && slides.length ? Math.min(...slides) + c.drawer.rearClearance : 0;
    min = back + Math.max(2 * th("side"), machineMin, slide);
  }
  const max = cab[axis];
  return { min: Math.min(max, Math.ceil(min - 1e-9)), max };
}

/**
 * The lowest outside height of a sloped top's low side (shaped-units): the base, the bottom (`thickness`) and the top
 * (`top`, none without a top) and a clear height that is the largest of two bottoms and the machines' smallest part
 * width. Not rounded.
 */
export function slopeMinHeight(profile: CompanyProfile, base: number, thickness: number, noTop: boolean, top = thickness): number {
  const machineMin = Math.max(0, ...profile.machines.map((m) => m.minPartWidth ?? 0));
  return base + thickness + (noTop ? 0 : top) + Math.max(2 * thickness, machineMin);
}

/**
 * The range of a sloped top's low height (outside, from the floor): at least `slopeMinHeight` and no steeper than
 * `MAX_SLOPE_ANGLE` (the cabinet's height less its width at 45°), at most 1 mm under the cabinet's height. Rounded up to
 * the next whole mm. Both 0 when the cabinet does not exist.
 */
export function slopeHeightRange(design: Design, cabinetId: string, profile: CompanyProfile): { min: number; max: number } {
  const cab = design.cabinets.find((c) => c.id === cabinetId);
  if (!cab) return { min: 0, max: 0 };
  const c = profile.construction;
  const carcass = cab.materials?.carcass?.boardId ?? design.defaults?.materials?.carcass?.boardId ?? c.carcassBoardId;
  const t = boardThickness(profile, carcass);
  const baseKind = cab.base?.kind ?? c.base.type;
  const base = baseKind === "none" ? 0 : cab.base?.height ?? c.base.height;
  const structural = slopeMinHeight(profile, base, kindThickness(profile, cab, "bottom", t), cab.top?.kind === "none", kindThickness(profile, cab, "top", t));
  const steepest = cab.height - cab.width * Math.tan((MAX_SLOPE_ANGLE * Math.PI) / 180);
  const max = Math.max(0, cab.height - 1);
  return { min: Math.min(max, Math.ceil(Math.max(structural, steepest) - 1e-9)), max };
}
