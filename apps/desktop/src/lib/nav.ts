import { createContext, useContext } from "react";
import { LIBRARY_UI } from "./features";
import { OVERLAY_TABS, type OverlayTab, type ProfileSectionKey, type SettingsTab, type Step } from "./session";

export { OVERLAY_TABS, type OverlayTab } from "./session";

/** The overlay's tabs as shown: the library's is left out while `LIBRARY_UI` is off. */
export const SHOWN_OVERLAY_TABS: readonly OverlayTab[] = OVERLAY_TABS.filter((t) => LIBRARY_UI || t !== "library");
/** A tab that is shown: a hidden one (a restored session) opens Projects instead. */
export const shownTab = (tab: OverlayTab): OverlayTab => (SHOWN_OVERLAY_TABS.includes(tab) ? tab : "projects");

/** Tabs of the project inspector (Build step); "design" is kept for sessions saved before steps. */
export type InspectorTab = "parts" | "hardware" | "design" | "checks" | "similar" | "source";

/**
 * The project in the main window: its step and inspector tab. `opened` changes when the project was read again from its
 * file or a drawing was applied, so that the screen loads it again.
 */
export interface ProjectView {
  id: string;
  tab?: InspectorTab | undefined;
  step?: Step | undefined;
  /** The meuble to open on (else the first). */
  meuble?: string | undefined;
  opened?: number | undefined;
}

/** The former Projects section's views: the list (now the Projects tab) or one project. */
export type ProjectsView = { kind: "list" } | ({ kind: "project" } & ProjectView);

/** Where the Library tab is: the list of past jobs, one job, a price list being imported or calibration. */
export type LibraryPage =
  | { kind: "list" }
  | { kind: "job"; id: string }
  | { kind: "priceList" }
  | { kind: "calibration" };

/** A Library page, or the Textures tab (one texture open in its sheet). */
export type LibraryView = LibraryPage | { kind: "textures"; id?: string | undefined };

/**
 * Navigation shared by the top bar, the overlay and the command palette: the project in the main window, and the
 * overlay over it with its tabs (DESIGN.md: Overlay).
 */
export interface Nav {
  /** The open project; null: the welcome canvas (the Projects tab shows over it and cannot be closed). */
  project: ProjectView | null;
  /** The overlay's tab, or null when the overlay is closed. */
  overlay: OverlayTab | null;
  libraryView: LibraryPage;
  /** The texture open in the Textures tab's sheet. */
  textureId: string | undefined;
  /** The Company profile section. */
  profileSection: ProfileSectionKey;
  /** The Settings page: General, SMB shares, AI models or About. */
  settingsTab: SettingsTab;
  /** Opens the overlay on a tab, or switches to it. */
  openOverlay: (tab: OverlayTab) => void;
  /** As `openOverlay`, but closes the overlay when it already shows this tab (the tab keys). */
  toggleOverlay: (tab: OverlayTab) => void;
  /** Closes the overlay (not while no project is open). */
  closeOverlay: () => void;
  /** Shows a project in the main window and closes the overlay, once the open one is saved or left (`leave.ts`). */
  openProject: (view: ProjectView) => void;
  /** Leaves the open project, once it is saved or left: the welcome canvas under the Projects tab. */
  closeProject: () => void;
  /** The open project is gone (deleted, removed from the list): as `closeProject`, without a question. */
  projectGone: () => void;
  /** Wrappers kept from the sections: the list opens the Projects tab, a project the main window. */
  openProjects: (view: ProjectsView) => void;
  /** Opens the Library tab on a page, or the Textures tab. */
  openLibrary: (view: LibraryView) => void;
  /** Opens the Company profile on a section. */
  openProfile: (section: ProfileSectionKey) => void;
  openSettings: (tab: SettingsTab) => void;
  /** Opens the tab of a former section ("profile": Company profile). */
  go: (tab: OverlayTab) => void;
  openPalette: () => void;
  /** The list of the shortcuts active now (⌘?). */
  openShortcuts: () => void;
  openNewProject: () => void;
  /** Open… a project file: the system dialog on the desktop, a file picker in the browser preview. */
  openFile: () => void;
  /** Opens the project file at this path (recent files). */
  openFileAt: (path: string) => void;
  /** A project outside the workspace becomes one of it, once its name is free; asks when the workspace has it already. */
  addToWorkspace: (id: string) => void;
}

export const NavContext = createContext<Nav | null>(null);

export function useNav(): Nav {
  const ctx = useContext(NavContext);
  if (!ctx) throw new Error("useNav must be used inside <NavContext.Provider>");
  return ctx;
}

/** The overlay after its tab key is pressed: open on it, switch to it, or close when it shows it (and may close). */
export function toggledOverlay(current: OverlayTab | null, tab: OverlayTab, canClose: boolean): OverlayTab | null {
  return current === tab && canClose ? null : tab;
}

/** The next or previous tab, round the list. */
export function cycledTab(tabs: readonly OverlayTab[], current: OverlayTab, by: 1 | -1): OverlayTab {
  const i = tabs.indexOf(current);
  return tabs[(i + by + tabs.length) % tabs.length]!;
}
