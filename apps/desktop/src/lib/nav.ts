import { createContext, useContext } from "react";
import type { SectionId } from "../sections";
import type { SettingsTab } from "./session";

/** Tabs of the project inspector. */
export type InspectorTab = "parts" | "design" | "checks" | "similar" | "source";

/** Where the Projects section is: the list, one project (and its inspector tab), or drawing intake. */
export type ProjectsView =
  | { kind: "list" }
  /** `opened` changes when the project was read again from its file, so that the screen loads it again. */
  | { kind: "project"; id: string; tab?: InspectorTab; opened?: number }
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
  /** The list of the shortcuts active now (⌘?). */
  openShortcuts: () => void;
  openNewProject: () => void;
  /** Open… a project file: the system dialog on the desktop, a file picker in the browser preview. */
  openFile: () => void;
  /** Opens the project file at this path (recent files). */
  openFileAt: (path: string) => void;
}

export const NavContext = createContext<Nav | null>(null);

export function useNav(): Nav {
  const ctx = useContext(NavContext);
  if (!ctx) throw new Error("useNav must be used inside <NavContext.Provider>");
  return ctx;
}
