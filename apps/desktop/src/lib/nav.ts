import { createContext, useContext } from "react";
import type { SectionId } from "../sections";
import type { SettingsTab, Step } from "./session";

/** Tabs of the project inspector (Build step); "design" is kept for sessions saved before steps. */
export type InspectorTab = "parts" | "design" | "checks" | "similar" | "source";

/** Where the Projects section is: the list, or one project (its step and inspector tab). */
export type ProjectsView =
  | { kind: "list" }
  /** `opened` changes when the project was read again from its file or a drawing was applied, so that the screen loads it again. */
  | { kind: "project"; id: string; tab?: InspectorTab; step?: Step; opened?: number };

/** Where the Library section is: the list of past jobs, one job, a price list being imported, calibration, or the textures (one open in its sheet). */
export type LibraryView =
  | { kind: "list" }
  | { kind: "job"; id: string }
  | { kind: "priceList" }
  | { kind: "calibration" }
  | { kind: "textures"; id?: string };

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
  /** The sidebar, over the work area (⌘B). */
  openSidebar: () => void;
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
