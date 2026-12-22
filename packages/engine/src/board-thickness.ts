import type { Cabinet, ThicknessKind } from "./design.ts";
import type { EngineMessage } from "./messages.ts";
import type { Board, CompanyProfile } from "./profile.ts";
import { STANDARD_BOARDS, type GenericPanel } from "./standard-boards.ts";

/**
 * Thicknesses of the pieces of a cabinet. Each kind (`THICKNESS_KINDS`) takes the cabinet's thickness, else the
 * workshop's (`construction.thicknesses`), else that of the board it is cut from. A thickness other than its board's
 * takes the same panel at that thickness (`boardAt`): the board of the profile of the same supplier reference, else the
 * generic panel of its type once the profile has it (`missingPanel`).
 */

/** The generic type of a board: its own, else the one of its kind. Null for solid wood and glass. */
export function genericOf(b: Pick<Board, "generic" | "kind">): GenericPanel | null {
  if (b.generic) return b.generic;
  switch (b.kind) {
    case "chipboard": return "melamine";
    case "mdf": return "mdf";
    case "plywood": return "plywood";
    case "hdf": return "hdf";
    case "other": return "compact";
    default: return null;
  }
}

/** Boards of the same panel as `base`, at any thickness: same kind and supplier reference, then the generic panels of its type. */
function samePanel(profile: Pick<CompanyProfile, "boards">, base: Board): Board[] {
  const ref = base.supplierRef?.trim();
  const type = genericOf(base);
  const byRef = ref ? profile.boards.filter((b) => b.kind === base.kind && b.supplierRef?.trim() === ref) : [];
  const byType = type ? profile.boards.filter((b) => b.generic === type) : [];
  return [...byRef, ...byType.filter((b) => !byRef.includes(b))];
}

/**
 * The board of the same panel as `base` at `thickness`: `base` itself when it is that thick, else a board of the profile
 * of the same supplier reference, else the generic panel of its type. Null when the profile has none.
 */
export function boardAt(profile: Pick<CompanyProfile, "boards">, base: Board, thickness: number): Board | null {
  if (base.thickness === thickness) return base;
  const at = samePanel(profile, base).filter((b) => b.thickness === thickness);
  return at.find((b) => b.supplierRef?.trim() && b.supplierRef.trim() === base.supplierRef?.trim()) ?? at.find((b) => b.generic) ?? at[0] ?? null;
}

/** The generic panel `boardAt` would need for `base` at `thickness`, when the profile lacks it (to add it). */
export function missingPanel(profile: Pick<CompanyProfile, "boards">, base: Board, thickness: number): (Board & { generic: GenericPanel }) | null {
  if (boardAt(profile, base, thickness)) return null;
  const type = genericOf(base);
  return STANDARD_BOARDS.find((b) => b.generic === type && b.thickness === thickness) ?? null;
}

/** The thicknesses `base`'s panel comes in: those of the profile and those of its generic type, smallest first. */
export function thicknessesOf(profile: Pick<CompanyProfile, "boards">, base: Board): number[] {
  const type = genericOf(base);
  const all = [base.thickness, ...samePanel(profile, base).map((b) => b.thickness), ...STANDARD_BOARDS.filter((b) => b.generic === type).map((b) => b.thickness)];
  return [...new Set(all)].sort((a, b) => a - b);
}

/** The thickness a kind of piece of `cab` is asked to have, or undefined: its board's. */
export const askedThickness = (profile: Pick<CompanyProfile, "construction">, cab: Pick<Cabinet, "thicknesses"> | undefined, kind: ThicknessKind): number | undefined =>
  cab?.thicknesses?.[kind] ?? profile.construction.thicknesses?.[kind];

/** The thickness a kind of piece of `cab` has, from `base` (its board's) when nothing asks for another. */
export const kindThickness = (profile: Pick<CompanyProfile, "construction">, cab: Pick<Cabinet, "thicknesses"> | undefined, kind: ThicknessKind, base: number): number =>
  askedThickness(profile, cab, kind) ?? base;


/** The kinds of piece of the carcass itself: they share the carcass board, each at its own thickness. */
export type CarcassKind = "side" | "top" | "bottom" | "upright";
export interface CarcassPiece { boardId: string; thickness: number }

/** The board and thickness of a kind of carcass piece of a resolved cabinet. */
export const carcassPiece = (cab: { carcassBoardId: string; thickness: number; pieces?: Partial<Record<CarcassKind, CarcassPiece>> }, kind: CarcassKind): CarcassPiece =>
  cab.pieces?.[kind] ?? { boardId: cab.carcassBoardId, thickness: cab.thickness };

/** The thickness of a kind of carcass piece of a resolved cabinet. */
export const carcassThickness = (cab: Parameters<typeof carcassPiece>[0], kind: CarcassKind): number => carcassPiece(cab, kind).thickness;

/**
 * The board a piece of `kind` is cut from, `base` being the one it takes without a thickness: `base` at the thickness
 * asked for the cabinet or the workshop, else `base` with a blocking message when the profile has no such board.
 */
export function boardFor(
  profile: Pick<CompanyProfile, "construction" | "boards">, cab: Cabinet, kind: ThicknessKind, base: Board,
  messages: EngineMessage[], path: string,
): Board {
  const asked = askedThickness(profile, cab, kind);
  if (asked === undefined || asked === base.thickness) return base;
  const b = boardAt(profile, base, asked);
  if (b) return b;
  if (!messages.some((m) => m.code === "no_board_at_thickness" && m.cabinetId === cab.id && m.params.kind === kind && m.params.thickness === asked)) {
    messages.push({ code: "no_board_at_thickness", level: "blocking", cabinetId: cab.id, path, params: { kind, thickness: asked, boardId: base.id } });
  }
  return base;
}

/** The thickness of a piece of `kind` cut from `base` in cabinet `cab` (as `boardFor`, without the message). */
export function thicknessFor(profile: Pick<CompanyProfile, "construction" | "boards">, cab: Cabinet | undefined, kind: ThicknessKind, base: Board | undefined): number | undefined {
  if (!base) return undefined;
  const asked = askedThickness(profile, cab, kind);
  return asked === undefined ? base.thickness : boardAt(profile, base, asked)?.thickness ?? base.thickness;
}
