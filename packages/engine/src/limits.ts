import type { Column, Design } from "./design.ts";
import type { CompanyProfile } from "./profile.ts";
import { nodesOf } from "./tree.ts";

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
  return minColumnWidth(profile, columnContent(col), boardThickness(profile, carcass));
}
