import { partFinish, pieceFinish, prunePieces, setPieceFinish, type Build, type CompanyProfile, type Design, type Finish, type PartLine, type PieceRef } from "@timbr/engine";

/**
 * The texture of single pieces, from the 3D view's piece bar and the parts list: over their group's (the fronts, the
 * carcass…), which they go back to on request.
 */

type Boards = Pick<CompanyProfile, "boards" | "construction">;

/** A change to the texture of pieces, made on a design and its own build. */
export type PieceEdit = (design: Design, build: Pick<Build, "parts">) => Design;

export interface PieceTexture {
  /** The texture shown now. */
  current: string | undefined;
  /** Their group's, which they would go back to. */
  group: string | undefined;
  /** One of them has a texture of its own. */
  own: boolean;
}

/** Every piece of a parts-list line. */
export const piecesOfLine = (line: Pick<PartLine, "role" | "sources">): PieceRef[] => line.sources.map((source) => ({ source, role: line.role }));

/** Glass takes no texture. */
export const takesTexture = (line: Pick<PartLine, "boardId">, profile: Pick<CompanyProfile, "boards">): boolean =>
  profile.boards.find((b) => b.id === line.boardId)?.kind !== "glass";

const shown = (design: Design, profile: Boards, line: Pick<PartLine, "boardId">, p: PieceRef) => partFinish(design, profile, { ...p, boardId: line.boardId })?.textureId;

export function pieceTexture(design: Design, profile: Boards, line: Pick<PartLine, "boardId">, pieces: readonly PieceRef[]): PieceTexture {
  const first = pieces[0]!;
  return {
    current: shown(design, profile, line, first),
    group: shown(setPieceFinish(design, pieces, undefined), profile, line, first),
    own: pieces.some((p) => pieceFinish(design, p) !== undefined),
  };
}

/**
 * Gives pieces a texture of their own; the one of their group takes it away again. No texture at all (the plain board)
 * is a choice of its own when the group has one.
 */
export function setPieceTexture(design: Design, build: Pick<Build, "parts">, profile: Boards, line: Pick<PartLine, "boardId">, pieces: readonly PieceRef[], finish: Finish | undefined): Design {
  const bare = setPieceFinish(design, pieces, undefined);
  const same = finish?.textureId === shown(bare, profile, line, pieces[0]!);
  const next = same ? bare : setPieceFinish(design, pieces, finish ?? {});
  return next === design ? design : prunePieces(next, build.parts);
}

/** Gives pieces back their group's texture. */
export const resetPieceTexture = (design: Design, pieces: readonly PieceRef[]): Design => setPieceFinish(design, pieces, undefined);
