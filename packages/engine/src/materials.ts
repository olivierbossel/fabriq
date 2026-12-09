import type { Cabinet, Column, Compartment, Design, Element, Finish, Front, HandleRef, MaterialRef, MaterialSlot, Materials } from "./design.ts";
import type { CompanyProfile } from "./profile.ts";
import { lookup, type DesignRef } from "./tree.ts";

/**
 * Material and handle inheritance. A value set on an element (or a front) wins; else the nearest compartment up the
 * tree, the column, the cabinet and the design defaults are asked in turn; else the company profile decides. At each
 * level the `shelf` slot falls back to `carcass`, so a niche in another decor also gets shelves in that decor.
 */

export type MaterialLevel = "element" | "compartment" | "column" | "cabinet" | "design" | "profile";

/** Where an effective material or handle comes from (the editor shows "Default" when it is not the element's own). */
export interface ValueSource {
  level: MaterialLevel;
  /** Id of the compartment, column or cabinet that sets it. */
  id?: string;
  /** Slot it was found in (materials only). */
  slot?: MaterialSlot;
}

export interface ResolvedMaterial {
  boardId: string;
  finish?: Finish;
  source: ValueSource;
  /** True unless the element itself sets it. */
  inherited: boolean;
}

/** One level of the chain: what it sets and who it is. */
export interface MaterialLevelEntry {
  level: MaterialLevel;
  id?: string;
  materials?: Materials;
  handle?: HandleRef;
}

const FALLBACK: Partial<Record<MaterialSlot, MaterialSlot>> = { shelf: "carcass" };

/** Board of a slot when nothing in the design sets it. Undefined: the profile has no glass board. */
export function profileBoardOf(profile: Pick<CompanyProfile, "construction" | "boards">, slot: MaterialSlot): string | undefined {
  const c = profile.construction;
  switch (slot) {
    case "carcass": case "shelf": return c.carcassBoardId;
    case "front": return c.frontBoardId;
    case "back": return c.backBoardId;
    case "drawerBox": return c.drawerBoxBoardId;
    case "glass": return c.glassBoardId ?? profile.boards.find((b) => b.kind === "glass")?.id;
  }
}

/** The effective material of `slot` along `levels` (nearest first), or undefined when even the profile has none. */
export function resolveSlot(levels: readonly MaterialLevelEntry[], slot: MaterialSlot, profile: Pick<CompanyProfile, "construction" | "boards">): ResolvedMaterial | undefined {
  const slots: MaterialSlot[] = FALLBACK[slot] ? [slot, FALLBACK[slot]!] : [slot];
  for (const lv of levels) {
    for (const s of slots) {
      const m: MaterialRef | undefined = lv.materials?.[s];
      if (!m) continue;
      const out: ResolvedMaterial = { boardId: m.boardId, source: { level: lv.level, slot: s }, inherited: lv.level !== "element" };
      if (lv.id !== undefined) out.source.id = lv.id;
      if (m.finish) out.finish = m.finish;
      return out;
    }
  }
  const boardId = profileBoardOf(profile, slot);
  if (boardId === undefined) return undefined;
  return { boardId, source: { level: "profile", slot: FALLBACK[slot] && slot === "shelf" ? "carcass" : slot }, inherited: true };
}

/** The effective handle model of a front along `levels` (nearest first): the profile's handle, else none. */
export function resolveHandleAlong(levels: readonly MaterialLevelEntry[], profile: Pick<CompanyProfile, "construction">): { handle: HandleRef; source: ValueSource; inherited: boolean } {
  for (const lv of levels) {
    if (!lv.handle) continue;
    const source: ValueSource = { level: lv.level };
    if (lv.id !== undefined) source.id = lv.id;
    return { handle: lv.handle, source, inherited: lv.level !== "element" };
  }
  const id = profile.construction.handleId;
  return { handle: id ? { kind: "model", hardwareId: id } : { kind: "none" }, source: { level: "profile" }, inherited: true };
}

/** The chain of a compartment: itself, its ancestors (nearest first), its column, cabinet and the design defaults. */
export function chainOf(design: Pick<Design, "defaults">, cabinet: Cabinet, column: Column | undefined, nodeAndAncestors: readonly Compartment[]): MaterialLevelEntry[] {
  const out: MaterialLevelEntry[] = [];
  for (const n of nodeAndAncestors) out.push(entry("compartment", n.id, n.materials, n.handle));
  if (column) out.push(entry("column", column.id, column.materials, column.handle));
  out.push(entry("cabinet", cabinet.id, cabinet.materials, cabinet.handle));
  out.push(entry("design", undefined, design.defaults?.materials, design.defaults?.handle));
  return out;
}

function entry(level: MaterialLevel, id: string | undefined, materials: Materials | undefined, handle: HandleRef | undefined): MaterialLevelEntry {
  const e: MaterialLevelEntry = { level };
  if (id !== undefined) e.id = id;
  if (materials) e.materials = materials;
  if (handle) e.handle = handle;
  return e;
}

/** The slot an element's own `material` fills. */
export function elementSlot(e: Element): MaterialSlot {
  switch (e.type) {
    case "shelf": return e.glass ? "glass" : "shelf";
    case "pullout_shelf": return "shelf";
    case "drawers": return "front";
    case "back": return "back";
    case "rail": case "cutout": return "carcass";
  }
}

/** The slot of a front. */
export const frontSlot = (f: Front): MaterialSlot => (f.glass ? "glass" : "front");

/** The level entry of an element (or a front) that sets its own material and handle. */
export function elementEntry(e: Element | Front, slot: MaterialSlot): MaterialLevelEntry {
  const own = "material" in e ? e.material : undefined;
  const handle = "handle" in e ? e.handle : undefined;
  const out: MaterialLevelEntry = { level: "element" };
  if ("id" in e) out.id = e.id;
  if (own) out.materials = { [slot]: own };
  if (handle) out.handle = handle;
  return out;
}

/** The slot a reference stands for when none is given: its element's, its front's, else `carcass`. */
export function slotOfRef(design: Pick<Design, "cabinets">, ref: DesignRef): MaterialSlot {
  const { hit, element } = lookup(design, ref);
  if (element) return elementSlot(element);
  if (ref.front && hit?.node.front) return frontSlot(hit.node.front);
  return "carcass";
}

/**
 * The effective material of what `ref` names, and where it comes from: an element or a front (its own slot unless
 * `slot` is given), a compartment, a column or a cabinet (slot `carcass` unless given). Undefined when the reference is
 * not in the design or the profile has no board for the slot (glass).
 */
export function resolveMaterial(design: Design, ref: DesignRef, profile: Pick<CompanyProfile, "construction" | "boards">, slot?: MaterialSlot): ResolvedMaterial | undefined {
  const { cabinet, column, hit, element } = lookup(design, ref);
  if (!cabinet) return undefined;
  const s = slot ?? slotOfRef(design, ref);
  const nodes = hit ? [hit.node, ...[...hit.ancestors].reverse()] : [];
  const chain = chainOf(design, cabinet, column, nodes);
  if (element) chain.unshift(elementEntry(element, elementSlot(element)));
  else if (ref.front && hit?.node.front) chain.unshift(elementEntry(hit.node.front, frontSlot(hit.node.front)));
  // The entry that is the target itself: what it sets is its own, anything else is inherited.
  const self = chain[0]!.level === "element" ? chain[0]! : hit ? chain[0]! : chain.find((e) => e.level === (column ? "column" : "cabinet"))!;
  for (const lv of chain) {
    for (const sl of FALLBACK[s] ? [s, FALLBACK[s]!] : [s]) {
      const m = lv.materials?.[sl];
      if (!m) continue;
      const source: ValueSource = { level: lv.level, slot: sl };
      if (lv.id !== undefined) source.id = lv.id;
      const out: ResolvedMaterial = { boardId: m.boardId, source, inherited: lv !== self };
      if (m.finish) out.finish = m.finish;
      return out;
    }
  }
  return resolveSlot([], s, profile);
}

/** The effective handle of a front or of a drawers element, and where it comes from. */
export function resolveHandle(design: Design, ref: DesignRef, profile: Pick<CompanyProfile, "construction">): { handle: HandleRef; source: ValueSource; inherited: boolean } | undefined {
  const { cabinet, column, hit, element } = lookup(design, ref);
  if (!cabinet) return undefined;
  const nodes = hit ? [hit.node, ...[...hit.ancestors].reverse()] : [];
  const chain = chainOf(design, cabinet, column, nodes);
  if (element?.type === "drawers") chain.unshift(elementEntry(element, "front"));
  else if (ref.front && hit?.node.front) chain.unshift(elementEntry(hit.node.front, "front"));
  return resolveHandleAlong(chain, profile);
}
