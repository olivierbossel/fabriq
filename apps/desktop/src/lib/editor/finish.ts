import {
  GENERIC_PANELS, lookup, profileBoardOf, type Finish, resolveHandle, resolveMaterial, type Board, type CompanyProfile, type Design, type DesignRef, type HandleRef, type MaterialSlot,
  type ResolvedMaterial, type ValueSource,
} from "@timbr/engine";
import type { Selection } from "./selection";

/**
 * Colours (boards) and handles in the editor: which slots a selection shows, their effective value and where it comes
 * from (the "Default" badge), which boards a slot can take, and the recent choices.
 */

/** The profile has a board for glass shelves and doors. */
export const hasGlassBoard = (profile: Pick<CompanyProfile, "construction" | "boards">): boolean => profileBoardOf(profile, "glass") !== undefined;

/** The colour slots an inspector shows for a selection, in order. */
export function slotsOf(design: Pick<Design, "cabinets">, sel: Selection): MaterialSlot[] {
  const { hit, element } = lookup(design, sel.ref);
  switch (sel.kind) {
    case "element":
      if (!element) return [];
      if (element.type === "shelf") return [element.glass ? "glass" : "shelf"];
      if (element.type === "pullout_shelf") return ["shelf"];
      if (element.type === "drawers") return ["front", "drawerBox"];
      if (element.type === "back") return ["back"];
      return [];
    case "front":
      return hit?.node.front ? [hit.node.front.glass ? "glass" : "front"] : [];
    case "compartment":
    case "column":
    case "board":
      return ["carcass"];
    case "upright":
    case "cabinet":
      return ["carcass", "front", "shelf", "back", "drawerBox", "glass"];
  }
}

/** The reference a selection sets its colour on: boards between compartments belong to their parent's split. */
export function materialRef(design: Pick<Design, "cabinets">, sel: Selection): DesignRef {
  if (sel.kind === "upright") return { cabinetId: sel.ref.cabinetId };
  if (sel.kind === "board") {
    const { hit } = lookup(design, sel.ref);
    return hit?.parent ? { ...sel.ref, nodeId: hit.parent.id } : sel.ref;
  }
  return sel.ref;
}

export interface SlotValue {
  slot: MaterialSlot;
  boardId: string | null;
  board: Board | undefined;
  /** True when the value is not set on the selection itself (shown with a "Default" badge). */
  inherited: boolean;
  source: ValueSource | null;
  /** The finish the design sets with the board (a texture override), if any. */
  finish: Finish | undefined;
}

/** The effective board of one slot of a selection. */
export function slotValue(design: Design, sel: Selection, slot: MaterialSlot, profile: CompanyProfile): SlotValue {
  const ref = materialRef(design, sel);
  const r: ResolvedMaterial | undefined = resolveMaterial(design, ref, profile, slot);
  // The cabinet's own slots: anything set on the cabinet itself is its own, the design and profile are defaults.
  const inherited = !r ? true : sel.kind === "cabinet" || sel.kind === "upright" ? r.source.level !== "cabinet" : r.inherited;
  return { slot, boardId: r?.boardId ?? null, board: r ? profile.boards.find((b) => b.id === r.boardId) : undefined, inherited, source: r?.source ?? null, finish: r?.finish };
}

/** Boards a slot can take: glass boards for glass, every other board for the rest; thickest decors first within a kind. */
export function boardsForSlot(boards: readonly Board[], slot: MaterialSlot): Board[] {
  const list = boards.filter((b) => (slot === "glass" ? b.kind === "glass" : b.kind !== "glass"));
  return [...list].sort((a, b) => (a.kind === b.kind ? b.thickness - a.thickness || a.name.localeCompare(b.name) : a.kind.localeCompare(b.kind)));
}

/** Boards for the panel picker: the generic ones first, then the others by kind. */
export function boardGroups(boards: readonly Board[]): Array<{ kind: Board["kind"] | "generic"; boards: Board[] }> {
  const out: Array<{ kind: Board["kind"] | "generic"; boards: Board[] }> = [];
  const generic = GENERIC_PANELS.flatMap((type) => boards.filter((b) => b.generic === type).sort((a, b) => a.thickness - b.thickness));
  if (generic.length) out.push({ kind: "generic", boards: generic });
  for (const b of boards) {
    if (b.generic) continue;
    const g = out.find((x) => x.kind === b.kind);
    if (g) g.boards.push(b);
    else out.push({ kind: b.kind, boards: [b] });
  }
  return out;
}

/** The front or drawers a handle belongs to, for a selection; null when it has none. */
export function handleRef(design: Pick<Design, "cabinets">, sel: Selection): DesignRef | null {
  const { hit, element } = lookup(design, sel.ref);
  if (sel.kind === "front" && hit?.node.front && hit.node.front.kind !== "panel") return sel.ref;
  if (sel.kind === "element" && element?.type === "drawers") return sel.ref;
  return null;
}

/** The effective handle of a front or drawers, with whether it is inherited. */
export function handleValue(design: Design, ref: DesignRef, profile: CompanyProfile): { handle: HandleRef; inherited: boolean } | null {
  const r = resolveHandle(design, ref, profile);
  return r ? { handle: r.handle, inherited: r.inherited } : null;
}

/** A recent-choices list: the new value first, no duplicates, at most `max`. */
export function pushRecent<T>(list: readonly T[], value: T, max = 6, same: (a: T, b: T) => boolean = Object.is): T[] {
  return [value, ...list.filter((v) => !same(v, value))].slice(0, max);
}

/** Two handles are the same choice. */
export const sameHandle = (a: HandleRef, b: HandleRef): boolean => JSON.stringify(a) === JSON.stringify(b);
