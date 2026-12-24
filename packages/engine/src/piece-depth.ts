import { resolvedY } from "./depth-position.ts";
import type { BaseSpec, Design, FasciaTrim, FillerTrim } from "./design.ts";
import { cabinetNodes, type ResolvedCabinet } from "./normalize.ts";
import type { CompanyProfile } from "./profile.ts";
import { plinthCabinet } from "./trims.ts";
import { round1 } from "./units.ts";

/**
 * Where a fascia, a filler or a plinth front board stands front to back: the distance from the carcass front of the
 * cabinet that carries it to the piece's front face, in mm, positive towards the wall. `fronts`: in the plane of the
 * fronts, a choice that is kept when the front board changes.
 *
 * A piece without a choice stays where it always was: a fascia level with the carcass, a filler before it, a plinth at
 * its setback.
 */
export type PieceDepth = "fronts" | number;

/** How far a plinth front can be set back, mm. */
export const PLINTH_SETBACK_MAX = 200;

type Built = readonly ResolvedCabinet[];
type Covered = { carrier: ResolvedCabinet; over: ResolvedCabinet[] };

const boardThickness = (profile: Pick<CompanyProfile, "boards">, id: string | undefined): number => profile.boards.find((b) => b.id === id)?.thickness ?? 0;

/** The thickest front standing before a cabinet's carcass (0: they are all inset); null for a cabinet without fronts. */
function overlayFront(c: ResolvedCabinet, profile: CompanyProfile): number | null {
  let out: number | null = null;
  for (const n of cabinetNodes(c)) {
    if (n.front) out = Math.max(out ?? 0, n.front.position === "overlay" ? n.front.thickness : 0);
    if (n.elements.some((e) => e.type === "drawers" && !e.inner)) out = Math.max(out ?? 0, boardThickness(profile, c.frontBoardId));
  }
  return out;
}

/**
 * The plane of the fronts of cabinets `over`, from the carrier's carcass front (negative: before it, 0 when every front
 * is inset). Without a front anywhere, where one of the carrier's front board would be.
 */
export function frontPlane({ carrier, over }: Covered, profile: CompanyProfile): number {
  const fronts = over.flatMap((c) => overlayFront(c, profile) ?? []);
  const t = fronts.length ? Math.max(...fronts) : boardThickness(profile, carrier.frontBoardId);
  return t ? -t : 0;
}

/**
 * What a fascia or plinth at `y` loses in height: the workshop's gap between doors, when it stands before the carcass of
 * a cabinet whose overlay fronts would rub on it.
 */
export function clearanceOf({ carrier, over }: Covered, y: number, profile: CompanyProfile): number {
  const line = resolvedY(carrier) + y;
  return over.some((c) => line < resolvedY(c) && (overlayFront(c, profile) ?? 0) > 0) ? profile.construction.doorGap : 0;
}

/** As far forward as a piece goes: the plane of the fronts, or for a plinth under a bottom that curves up to the front, where it is flat (depth-corners.ts). */
function foremost(covered: Covered, id: string, profile: CompanyProfile): number {
  const curve = plinthCabinet(id) === null ? 0 : Math.max(...covered.over.map((c) => c.sideCorners?.bottomFront?.radius ?? 0));
  return curve || frontPlane(covered, profile);
}

/** The cabinet that carries a piece, and those it runs along. */
function coveredBy(design: Pick<Design, "trims">, cabinets: Built, id: string): Covered | null {
  const by = (carrier: ResolvedCabinet | undefined, over: ResolvedCabinet[]) => (carrier ? { carrier, over: over.length ? over : [carrier] } : null);
  if (plinthCabinet(id) !== null) return by(cabinets.find((c) => c.plinthFront?.id === id), cabinets.filter((c) => c.plinthId === id));
  const t = design.trims?.find((x) => x.id === id);
  if (t?.kind === "filler") return by(cabinets.find((c) => c.id === t.cabinet), []);
  if (t?.kind === "fascia") return by(cabinets.find((c) => c.id === t.from), cabinets.filter((c) => c.fasciaOver?.id === id));
  return null;
}

type Placeable = FasciaTrim | FillerTrim;
const trimOf = (design: Pick<Design, "trims">, id: string) => design.trims?.find((t): t is Placeable => t.id === id && t.kind !== "worktop");

/** The choice a piece carries; undefined without one (and for a plinth set back, whose setback is the cabinets'). */
function storedDepth(design: Pick<Design, "cabinets" | "trims">, id: string): PieceDepth | undefined {
  const cab = plinthCabinet(id);
  if (cab === null) return trimOf(design, id)?.depth;
  const base = design.cabinets.find((c) => c.id === cab)?.base;
  return base?.align ?? ((base?.setback ?? 0) < 0 ? base!.setback : undefined);
}

/** Puts on every cabinet the place of the pieces along it that have a choice (`pieceDepths`). */
export function resolvePieceDepths(design: Pick<Design, "cabinets" | "trims">, cabinets: Built, profile: CompanyProfile): void {
  const ids = [...(design.trims ?? []).map((t) => t.id), ...cabinets.flatMap((c) => c.plinthFront?.id ?? [])];
  for (const id of ids) {
    const depth = storedDepth(design, id);
    const covered = depth === undefined ? null : coveredBy(design, cabinets, id);
    if (depth === undefined || !covered) continue;
    // Never before the fronts, even once they are thinner or inset.
    const plane = foremost(covered, id, profile);
    const y = depth === "fronts" ? plane : Math.max(plane, depth);
    // A filler stands beside the doors, not over or under them.
    const clear = trimOf(design, id)?.kind === "filler" ? 0 : clearanceOf(covered, y, profile);
    for (const c of new Set([covered.carrier, ...covered.over])) c.pieceDepths = { ...c.pieceDepths, [id]: { y, clear } };
  }
}

/** Where a piece stands, as the editor shows it. */
export interface PieceDepthState {
  /** In the plane of the fronts, level with the carcass, or somewhere else. */
  choice: "fronts" | "carcass" | "set";
  /** Its front face from the carcass front, mm. */
  at: number;
  /** As far forward as it goes: the plane of the fronts, or for a plinth the end of a curve under the front. */
  fronts: number;
  /** As far back as it goes. */
  max: number;
}

/** Where fascia, filler or plinth front `id` stands, and how far it can go. Null for any other piece. */
export function unitPieceDepth(design: Design, cabinets: Built, profile: CompanyProfile, id: string): PieceDepthState | null {
  const covered = coveredBy(design, cabinets, id);
  if (!covered) return null;
  const { carrier, over } = covered;
  const plinth = plinthCabinet(id) !== null;
  const trim = trimOf(design, id);
  const board = trim ? boardThickness(profile, trim.material?.boardId ?? carrier.frontBoardId) : 0;
  const fronts = foremost(covered, id, profile);
  const at = carrier.pieceDepths?.[id]?.y ?? (plinth ? carrier.base.setback : trim?.kind === "filler" ? -board : 0);
  const max = plinth ? Math.max(PLINTH_SETBACK_MAX, fronts) : Math.max(0, round1(Math.min(...over.map((c) => c.depth)) - board));
  const choice = storedDepth(design, id) === "fronts" || (at === fronts && fronts < 0) ? "fronts" : at === 0 ? "carcass" : "set";
  return { choice, at, fronts, max };
}

/** Puts fascia, filler or plinth front `id` at `depth`; a plinth front with the plinth of every cabinet over it. */
export function setUnitPieceDepth(design: Design, cabinets: Built, profile: CompanyProfile, id: string, depth: PieceDepth): Design {
  const now = unitPieceDepth(design, cabinets, profile, id);
  if (!now) return design;
  const next: PieceDepth = depth === "fronts" ? depth : round1(Math.min(now.max, Math.max(now.fronts, depth)));
  if (next === "fronts" ? storedDepth(design, id) === "fronts" : next === now.at && now.choice !== "fronts") return design;
  if (plinthCabinet(id) === null) return { ...design, trims: design.trims!.map((t) => (t.id === id && t.kind !== "worktop" ? { ...t, depth: next } : t)) };
  const over = new Set(cabinets.filter((c) => c.plinthId === id).map((c) => c.id));
  return { ...design, cabinets: design.cabinets.map((c) => (over.has(c.id) ? { ...c, base: plinthBaseAt(c.base, next) } : c)) };
}

/** A plinth's base with its front board at `depth`. */
export function plinthBaseAt(base: BaseSpec | undefined, depth: PieceDepth): BaseSpec {
  const { align: _, setback: __, ...own } = base ?? { kind: "plinth" as const };
  return { ...own, kind: "plinth", ...(depth === "fronts" ? { align: depth } : { setback: depth }) };
}
