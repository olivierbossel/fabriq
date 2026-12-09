import type { Build, CompanyProfile, Design, DesignRef, HandleRef, MaterialRef } from "@timbr/engine";
import { createContext, useContext } from "react";
import type { Selection } from "../../lib/editor/selection";

export type EditorTab = "interior" | "fronts" | "back";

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
  /** Records a change as one undo step and optionally selects something. */
  apply: (next: Design, select?: Selection) => void;
  /** A drag under way: shows `next` without recording it; null cancels. */
  preview: (next: Design | null) => void;
  /** Ends a drag: records the live design as one step. */
  commit: () => void;
  tab: EditorTab;
  setTab: (t: EditorTab) => void;
  /** Asks how the columns share a width change, then applies it. */
  changeWidth: (cabinetId: string, width: number) => void;
  recentBoards: string[];
  recentHandles: HandleRef[];
  rememberBoard: (m: MaterialRef) => void;
  rememberHandle: (h: HandleRef) => void;
  /** Opens the colour picker or the handle catalogue for a reference. */
  hasGlass: boolean;
}

export const EditorContext = createContext<EditorApi | null>(null);

export function useEditor(): EditorApi {
  const api = useContext(EditorContext);
  if (!api) throw new Error("useEditor outside the editor");
  return api;
}

export const refEquals = (a: DesignRef, b: DesignRef) =>
  a.cabinetId === b.cabinetId && a.columnId === b.columnId && a.nodeId === b.nodeId && a.elementId === b.elementId && !!a.front === !!b.front;
