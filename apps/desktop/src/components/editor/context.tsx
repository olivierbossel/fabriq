import type { Build, CabinetSide, CompanyProfile, Design, DesignRef, HandleRef, MaterialRef } from "@timbr/engine";
import { createContext, useContext, type RefObject } from "react";
import type { Selection } from "../../lib/editor/selection";

export type EditorTab = "interior" | "fronts" | "back";

/** The cabinet menu's panels, in the order of the menu. */
export const CABINET_PANELS = ["dimensions", "top", "base", "corners", "options", "hardware", "colours", "handles"] as const;
export type CabinetPanel = (typeof CABINET_PANELS)[number];

/** Everything the editor's panels share: the design and its build, the selection and the ways to change them. */
export interface EditorApi {
  /** The design shown (a drag's live design while one is under way). */
  design: Design;
  profile: CompanyProfile;
  build: Build;
  /** The cabinet being edited. */
  cabinetId: string;
  selection: Selection;
  select: (s: Selection) => void;
  /** The piece of the unit selected instead (a fascia, a filler or a plinth front: its trim id), or null. */
  trim: string | null;
  selectTrim: (id: string | null) => void;
  /** Deletes a piece of the unit; for a plinth front, asks first what its cabinets stand on. */
  removePiece: (id: string) => void;
  /** The very board picked in a view (a side, the bottom), by source; null without one. */
  picked: string | null;
  /** Picks a board of the cabinet itself: Delete, the grain and the texture act on it. */
  pickBoard: (source: string) => void;
  /** Records a change as one undo step and optionally selects something. */
  apply: (next: Design, select?: Selection) => void;
  /** A drag under way: shows `next` without recording it; null cancels. */
  preview: (next: Design | null) => void;
  /** Ends a drag: records the live design as one step. */
  commit: () => void;
  tab: EditorTab;
  /** The side panel with the cabinet selected: its menu, or one of its panels. */
  panel: CabinetPanel | "menu";
  setPanel: (p: CabinetPanel | "menu") => void;
  setTab: (t: EditorTab) => void;
  /** The side whose "+" menu is open around the selected cabinet (also opened from the palette). */
  addSide: CabinetSide | null;
  setAddSide: (side: CabinetSide | null) => void;
  /** Asks how the columns share a width change, then applies it. */
  changeWidth: (cabinetId: string, width: number) => void;
  recentBoards: string[];
  recentHandles: HandleRef[];
  rememberBoard: (m: MaterialRef) => void;
  rememberHandle: (h: HandleRef) => void;
  /** Puts generic panels in the company profile (from the panel picker). */
  addGenericPanels: (ids: ReadonlySet<string>) => Promise<void>;
  /** Lights a cabinet in the views while it is pointed at in a list of cabinets; null when none is. */
  pointCabinet: (cabinetId: string | null) => void;
  /** The profile has a glass board (glass shelves and doors can be added). */
  hasGlass: boolean;
  /** True while a pointer drag is under way in the elevation (set by the elevation editor). */
  dragging: RefObject<boolean>;
  /** Values a drawing conversion was unsure of, still to check (schema paths), and how to confirm one. */
  guesses?: { paths: ReadonlySet<string>; onConfirm: (path: string) => void } | undefined;
}

export const EditorContext = createContext<EditorApi | null>(null);

export function useEditor(): EditorApi {
  const api = useContext(EditorContext);
  if (!api) throw new Error("useEditor outside the editor");
  return api;
}

export const refEquals = (a: DesignRef, b: DesignRef) =>
  a.cabinetId === b.cabinetId && a.columnId === b.columnId && a.nodeId === b.nodeId && a.elementId === b.elementId && !!a.front === !!b.front;

/** Whether a schema path is still to check in this editor, and its confirm control (DESIGN.md: guess mark). */
export function useGuess(path: string | null | undefined): { marked: boolean; confirm: () => void } {
  const api = useContext(EditorContext);
  const marked = !!path && !!api?.guesses?.paths.has(path);
  return { marked, confirm: () => path && api?.guesses?.onConfirm(path) };
}
