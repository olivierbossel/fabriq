import { addFascia, addWorktop, dimensionStandard, fasciasOf, worktopOver, type Build, type CompanyProfile, type Design } from "@timbr/engine";

/** A new fascia's height, mm (the industry's usual band up to the ceiling). */
export const FASCIA_HEIGHT = 100;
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
