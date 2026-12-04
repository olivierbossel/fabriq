import { createContext, useContext } from "react";
import type { SectionId } from "../sections";

/** Tabs of the project inspector. */
export type InspectorTab = "parts" | "design" | "checks" | "quotes";

/** Where the Projects section is: the list, one project (and its inspector tab), one stored quote, or drawing intake. */
export type ProjectsView =
  | { kind: "list" }
  | { kind: "project"; id: string; tab?: InspectorTab }
  | { kind: "quote"; id: string; quoteId: string }
  | { kind: "intake"; id: string };

/** Navigation shared by the sidebar, the top bars and the command palette. */
export interface Nav {
  section: SectionId;
  projectsView: ProjectsView;
  go: (section: SectionId) => void;
  openProjects: (view: ProjectsView) => void;
  openPalette: () => void;
  openNewProject: () => void;
}

export const NavContext = createContext<Nav | null>(null);

export function useNav(): Nav {
  const ctx = useContext(NavContext);
  if (!ctx) throw new Error("useNav must be used inside <NavContext.Provider>");
  return ctx;
}
