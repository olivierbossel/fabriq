import { missingPanel, thicknessesOf, type Board, type CompanyProfile, type CompanyProfileInput, type ThicknessKind } from "@timbr/engine";

/**
 * Thicknesses per kind of piece, as the profile and the Dimensions panel offer them (engine: board-thickness.ts). The
 * profile may be mid-edit: an unknown board offers nothing.
 */

type Boards = Pick<CompanyProfileInput, "boards" | "construction">;
const asProfile = (p: Boards) => p as unknown as Pick<CompanyProfile, "boards">;

/** The board a kind of piece is cut from without a thickness: the back board for the back, else the carcass board. */
export function kindBase(p: Boards, kind: ThicknessKind, boardId?: string): Board | undefined {
  const id = boardId ?? (kind === "back" ? p.construction.backBoardId : p.construction.carcassBoardId);
  return p.boards.find((b) => b.id === id) as Board | undefined;
}

export interface ThicknessChoice {
  mm: number;
  /** The generic panel choosing it adds to the profile, when the profile has no board of that panel at that thickness. */
  adds?: string;
}

/** The thicknesses on offer for `base`: the profile's of that panel and its generic type's, smallest first. */
export function thicknessChoices(p: Boards, base: Board | undefined): ThicknessChoice[] {
  if (!base) return [];
  return thicknessesOf(asProfile(p), base).map((mm) => {
    const add = missingPanel(asProfile(p), base, mm);
    return add ? { mm, adds: add.id } : { mm };
  });
}

/** The generic panel to add for `base` at `mm`, or undefined when the profile has it. */
export const panelToAdd = (p: Boards, base: Board | undefined, mm: number | undefined): string | undefined =>
  base && mm !== undefined ? missingPanel(asProfile(p), base, mm)?.id : undefined;
