import { createContext, useContext } from "react";
import type { SectionId } from "../sections";
import type { SettingsTab } from "./session";

/** Tabs of the project inspector. */
export type InspectorTab = "parts" | "design" | "checks" | "quotes" | "similar";

/** Where the Projects section is: the list, one project (and its inspector tab), one stored quote, or drawing intake. */
export type ProjectsView =
  | { kind: "list" }
  | { kind: "project"; id: string; tab?: InspectorTab }
  | { kind: "quote"; id: string; quoteId: string }
  | { kind: "intake"; id: string };

/** Where the Library section is: the list of past jobs, one job, a price list being imported, or calibration. */
export type LibraryView = { kind: "list" } | { kind: "job"; id: string } | { kind: "priceList" } | { kind: "calibration" };

/** Navigation shared by the sidebar, the top bars and the command palette. */
export interface Nav {
  section: SectionId;
  projectsView: ProjectsView;
  libraryView: LibraryView;
  /** The Settings page: General, AI models or About. */
  settingsTab: SettingsTab;
  go: (section: SectionId) => void;
  openProjects: (view: ProjectsView) => void;
  openLibrary: (view: LibraryView) => void;
  openSettings: (tab: SettingsTab) => void;
  openPalette: () => void;
  openNewProject: () => void;
}

export const NavContext = createContext<Nav | null>(null);

export function useNav(): Nav {
  const ctx = useContext(NavContext);
  if (!ctx) throw new Error("useNav must be used inside <NavContext.Provider>");
  return ctx;
}
