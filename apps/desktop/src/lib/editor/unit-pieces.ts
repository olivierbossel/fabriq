import { addFascia, addTrim, addWorktop, dimensionStandard, fasciasOf, fillerOf, frontEdges, updateCabinet, worktopOver, type Build, type CompanyProfile, type Design } from "@timbr/engine";

/** A new fascia's height, mm (the industry's usual band up to the ceiling). */
export const FASCIA_HEIGHT = 100;
/** A new filler's width, mm, where there is room for it. */
export const FILLER_WIDTH = 50;
/** How far a piece is set back when that is chosen, until a distance is given, mm. */
export const PIECE_SETBACK = 30;
/** A new worktop's thickness, and how far it sticks out past the fronts, without a size grid, mm. */
const WORKTOP = { thickness: 40, overhang: 20 };

/** A design with a piece of the unit on a cabinet, and that piece's id (to select). */
export interface Put { design: Design; id: string | null }

/** The worktop over a cabinet, or a new one of the workshop's usual size over it and the cabinets beside it that have none. */
export function putWorktop(design: Design, cabinetId: string, profile: CompanyProfile, build: Pick<Build, "cabinets">): Put {
  const there = worktopOver(design, cabinetId);
  if (there) return { design, id: there.id };
  const usual = profile.dimensionSystem ? dimensionStandard(profile.dimensionSystem).worktop : WORKTOP;
  // The overhang is counted from the carcass: the fronts stand before it.
  const front = profile.boards.find((b) => b.id === build.cabinets.find((c) => c.id === cabinetId)?.frontBoardId)?.thickness ?? 0;
  return addWorktop(design, cabinetId, { thickness: usual.thickness, overhang: { front: front + usual.overhang } });
}

/** The fascia over a cabinet, or a new one over it and the cabinets beside it that have none. */
export function putFascia(design: Design, cabinetId: string, build: Pick<Build, "cabinets">): Put {
  const there = build.cabinets.find((c) => c.id === cabinetId)?.fasciaOver;
  if (there && fasciasOf(design).some((f) => f.id === there.id)) return { design, id: there.id };
  return addFascia(design, cabinetId, FASCIA_HEIGHT);
}

/** The room beside a cabinet, mm: up to the cabinet next to it at the same height from the floor, or no end. */
function roomBeside(design: Design, cabinetId: string, side: "left" | "right"): number {
  const i = design.cabinets.findIndex((c) => c.id === cabinetId);
  const edges = frontEdges(design);
  const me = edges[i];
  if (!me || me.turned) return Infinity;
  const bottom = (k: number) => design.cabinets[k]!.placement?.z ?? 0;
  const gaps = edges.flatMap((e, k) => {
    if (k === i || e.turned || bottom(k) >= me.top - 1 || e.top <= bottom(i) + 1) return [];
    const gap = side === "right" ? e.left - me.right : me.left - e.right;
    return gap > -1 ? [gap] : [];
  });
  return Math.max(0, Math.min(...gaps));
}

/**
 * A new filler on the free side of a cabinet, the right one first, as wide as the room allows; once its free sides have
 * theirs, the one there. Null id between two cabinets: there is no gap to close. `sides`: where to look.
 */
export function putFiller(design: Design, cabinetId: string, sides: ReadonlyArray<"left" | "right"> = ["right", "left"]): Put {
  for (const side of sides) {
    const width = Math.min(FILLER_WIDTH, Math.floor(roomBeside(design, cabinetId, side)));
    if (width >= 1 && !fillerOf(design, cabinetId, side)) return addTrim(design, { kind: "filler", cabinet: cabinetId, side, width }, "filler");
  }
  return { design, id: sides.flatMap((side) => fillerOf(design, cabinetId, side) ?? [])[0]?.id ?? null };
}

/** The plinth of cabinets `ids` (those over one plinth front) given another height, the same for each. */
export function setPlinthBase(design: Design, ids: readonly string[], patch: { height: number }): Design {
  let next = design;
  for (const id of ids) {
    const cab = next.cabinets.find((x) => x.id === id);
    if (cab) next = updateCabinet(next, id, { base: { ...cab.base, kind: "plinth", ...patch } });
  }
  return next;
}
