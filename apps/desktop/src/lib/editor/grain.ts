import { canTurn, pruneTurned, setTurned, type Build, type CompanyProfile, type Design, type EngineMessage, type PartLine, type PartRole, type PieceRef } from "@timbr/engine";

/**
 * Turning the grain of pieces from the 3D view and the parts list. A piece's length is its grain direction, so turning
 * it swaps its length and width (`grain.ts` in the engine); these choose the pieces, and say what they are now.
 */

/** What "All fronts" turns: everything seen from the front with the fronts shut. */
export const GRAIN_FRONTS: ReadonlySet<PartRole> = new Set<PartRole>(["door", "flap", "front_panel", "drawer_front", "filler", "fascia"]);

type Shown = Pick<Build, "parts" | "layout" | "messages">;
type Boards = Pick<CompanyProfile, "boards">;

export interface GrainTarget {
  pieces: PieceRef[];
  /** The parts-list line of the first one: its length, width and grain. */
  line: PartLine;
  /** False for glass and a sloped top, whose direction is fixed. */
  turnable: boolean;
  /** The line no longer fits its board's sheet (the engine's message, with the sheet's size). */
  oversize: EngineMessage | null;
}

export const pieceKey = (p: PieceRef) => `${p.role}|${p.source}`;
const lineOf = (build: Pick<Build, "parts">, p: PieceRef) => build.parts.find((l) => l.role === p.role && l.sources.includes(p.source));
const turnableLine = (line: PartLine, profile: Boards) => canTurn(line, profile.boards.find((b) => b.id === line.boardId)?.kind);

function targetOf(pieces: PieceRef[], build: Shown, profile: Boards): GrainTarget | null {
  const line = pieces[0] && lineOf(build, pieces[0]);
  if (!line) return null;
  return { pieces, line, turnable: turnableLine(line, profile), oversize: build.messages.find((m) => m.code === "part_exceeds_sheet" && m.partId === line.id) ?? null };
}

/**
 * The piece clicked in 3D (`picked`), or else what the selection names: its front when it has one (both leaves of a
 * double door, not a drawer's box), or its board. Null when there is none.
 */
export function grainTarget(build: Shown, profile: Boards, picked: PieceRef | null, isSelected: ((source: string) => boolean) | null): GrainTarget | null {
  const own = picked && targetOf([picked], build, profile);
  if (own) return own;
  if (!isSelected) return null;
  const hit = build.layout.parts.filter((p) => isSelected(p.source));
  const role = (hit.find((p) => GRAIN_FRONTS.has(p.role)) ?? hit[0])?.role;
  const pieces = new Map(hit.filter((p) => p.role === role).map((p) => [pieceKey(p), { source: p.source, role: p.role }]));
  return targetOf([...pieces.values()], build, profile);
}

const apply = (design: Design, build: Shown, pieces: readonly PieceRef[], on: boolean) => {
  const next = setTurned(design, pieces, on);
  return next === design ? design : pruneTurned(next, build.parts);
};

/** Turns the grain of a target or of a whole line of the parts list, or turns it back. */
export function turnLine(design: Design, build: Shown, profile: Boards, line: PartLine, pieces: readonly PieceRef[] = line.sources.map((source) => ({ source, role: line.role }))): Design {
  return turnableLine(line, profile) ? apply(design, build, pieces, !line.turned) : design;
}

/** Turns the fronts of a cabinet (all of them without one); turns them back when every one is turned already. */
export function turnFronts(design: Design, build: Shown, profile: Boards, cabinetId: string | null): Design {
  const fronts = new Map<string, { piece: PieceRef; turned: boolean }>();
  for (const p of build.layout.parts) {
    if (!GRAIN_FRONTS.has(p.role) || (cabinetId !== null && p.cabinetId !== cabinetId)) continue;
    const line = lineOf(build, p);
    if (line && turnableLine(line, profile)) fronts.set(pieceKey(p), { piece: { source: p.source, role: p.role }, turned: !!line.turned });
  }
  const list = [...fronts.values()];
  return apply(design, build, list.map((f) => f.piece), list.some((f) => !f.turned));
}
