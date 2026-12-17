import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ContextMenuProvider } from "./components/context-menu/ContextMenu";
import { TipLayer } from "./components/TipLayer";
import { ProjectDialog } from "./components/ProjectDialog";
import { ScreenLoading } from "./components/ScreenLoading";
import { CommandPalette } from "./components/shell/CommandPalette";
import { Overlay } from "./components/shell/Overlay";
import { Welcome } from "./components/shell/Welcome";
import { ShortcutsDialog } from "./components/shell/ShortcutsDialog";
import { TextureBrowserProvider, useTextureBrowser } from "./components/textures/TextureBrowser";
import { TextureImportProvider, useTextureImport } from "./components/textures/TextureImport";
import { useI18n } from "./i18n";
import { AiSettingsProvider } from "./lib/AiSettingsProvider";
import { LIBRARY_UI } from "./lib/features";
import { NavContext, shownTab, toggledOverlay, type LibraryPage, type LibraryView, type Nav, type OverlayTab, type ProjectView, type ProjectsView } from "./lib/nav";
import { menuUndo } from "./lib/menu-undo";
import { platform } from "./lib/platform";
import { isSampleProfile, useProfile } from "./lib/profile-context";
import { fileErrorText, importProjectFile } from "./lib/project-files";
import { ProfileProvider } from "./lib/ProfileProvider";
import { useProjects } from "./lib/projects-context";
import { ProjectsProvider } from "./lib/ProjectsProvider";
import { shownProfileSection } from "./lib/sections";
import {
  DEFAULT_SESSION, parseSession, restoreProject, SESSION_SETTINGS, SessionContext, sessionProject, sessionSaver, type ProfileSectionKey, type Session, type SettingsTab,
} from "./lib/session";
import { KEYMAP, ShortcutsProvider, useShortcuts, type ShortcutDef } from "./lib/shortcuts";
import { refreshTextureFolders } from "./lib/textures/folders";
import { sampleDesign } from "./sample-project";
import { projectOf } from "@timbr/engine";
import { ProjectHost } from "./screens/ProjectHost";
import { useOutside } from "./components/project/useOutside";
import { WorkspaceRoot } from "./components/workspace/WorkspaceRoot";
import { foldersApi } from "./lib/folders/api";
import { useWorkspace } from "./lib/workspace/context";
import { leaving } from "./lib/workspace/events";
import { UpdatesProvider } from "./components/updates/UpdatesProvider";
import { askToLeave } from "./lib/leave";
import { flushPendingSaves, usePendingSave } from "./lib/pending-saves";
import { requireFree } from "./lib/project-names";
import { freshProjects, sendBeforeClosing } from "./lib/workspace/service";
import { ConversionProvider } from "./components/conversion/ConversionProvider";

// Overlay tabs load on first use, each in a chunk of its own (start-up bundle).
const ProjectList = lazy(() => import("./screens/ProjectsSection").then((m) => ({ default: m.ProjectList })));
const TexturesScreen = lazy(() => import("./screens/library/TexturesScreen").then((m) => ({ default: m.TexturesScreen })));
const MtexturTab = lazy(() => import("./components/textures/MtexturTab").then((m) => ({ default: m.MtexturTab })));
const LibrarySection = lazy(() => import("./screens/LibrarySection").then((m) => ({ default: m.LibrarySection })));
const ProfileScreen = lazy(() => import("./screens/ProfileScreen").then((m) => ({ default: m.ProfileScreen })));
const SettingsScreen = lazy(() => import("./screens/SettingsScreen").then((m) => ({ default: m.SettingsScreen })));

export default function App() {
  return (
    <TooltipProvider delayDuration={400}>
      <TipLayer />
      <ShortcutsProvider>
        <ContextMenuProvider>
        <WorkspaceRoot>
          <ProfileProvider>
            <ProjectsProvider>
              <AiSettingsProvider>
                <Shell />
              </AiSettingsProvider>
            </ProjectsProvider>
          </ProfileProvider>
        </WorkspaceRoot>
        </ContextMenuProvider>
      </ShortcutsProvider>
    </TooltipProvider>
  );
}

/** Where the app reopens: read once before the first screen, so it never shows the projects list first. */
interface Restored {
  saver: ReturnType<typeof sessionSaver>;
  project: ProjectView | null;
  overlayTab: OverlayTab;
  profileSection: ProfileSectionKey;
  settingsTab: SettingsTab;
}

function Shell() {
  const [restored, setRestored] = useState<Restored | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      let session: Session = DEFAULT_SESSION;
      try {
        session = parseSession(await platform.readSettings(SESSION_SETTINGS));
      } catch {
        // Unreadable: start from the defaults.
      }
      const project = await restoreProject(session, platform.projects);
      const saver = sessionSaver((s) => (leaving.now ? undefined : platform.writeSettings(SESSION_SETTINGS, s)), session);
      if (live) setRestored({ saver, project, overlayTab: session.overlayTab, profileSection: session.profileSection, settingsTab: session.settingsTab });
    })();
    return () => {
      live = false;
    };
  }, []);
  // The texture browser opens the overlay's mtextur tab, which the shell below owns.
  const showMtextur = useRef<() => void>(() => {});
  return restored && (
    <TextureImportProvider>
      <TextureBrowserProvider onShow={() => showMtextur.current()}>
        <RestoredShell restored={restored} showMtextur={showMtextur} />
      </TextureBrowserProvider>
    </TextureImportProvider>
  );
}

function RestoredShell({ restored, showMtextur }: { restored: Restored; showMtextur: React.RefObject<() => void> }) {
  const { t } = useI18n();
  const projects = useProjects();
  const { profile, published, error: profileError, generation } = useProfile();
  const workspace = useWorkspace();
  const { saver } = restored;
  const textureImport = useTextureImport();
  const textureBrowser = useTextureBrowser();
  // The project in the main window, and the overlay over it (Projects, and not dismissible, while there is none).
  const [project, setProject] = useState<ProjectView | null>(restored.project);
  const [overlay, setOverlay] = useState<OverlayTab | null>(restored.project ? null : "projects");
  const [lastTab, setLastTab] = useState<OverlayTab>(shownTab(restored.overlayTab));
  const [libraryView, setLibraryView] = useState<LibraryPage>({ kind: "list" });
  const [textureId, setTextureId] = useState<string | undefined>(undefined);
  const [profileSection, setProfileSection] = useState<ProfileSectionKey>(shownProfileSection(restored.profileSection));
  const [settingsTab, setSettingsTab] = useState<SettingsTab>(restored.settingsTab);
  const hasProject = project !== null;
  const hasProjectRef = useRef(hasProject);
  hasProjectRef.current = hasProject;

  useEffect(() => saver.update({ project: sessionProject(project), overlayTab: lastTab, profileSection, settingsTab }), [saver, project, lastTab, profileSection, settingsTab]);
  // The texture folders are read a moment after launch, so their textures are there when they are wanted.
  useEffect(() => {
    const timer = setTimeout(() => void refreshTextureFolders(), 3000);
    return () => clearTimeout(timer);
  }, []);
  // A texture's sheet never stays over another tab.
  useEffect(() => {
    if (overlay !== "textures") setTextureId(undefined);
  }, [overlay]);
  const onCanvas = hasProject && overlay === null;
  // Quitting or reloading must not lose the last change still waiting to be written.
  useEffect(() => {
    const flush = () => void saver.flush();
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
    };
  }, [saver]);
  usePendingSave(async () => {
    await saver.flush();
    return null; // where the app was is not worth stopping a restart
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);

  const openOverlay = useCallback((tab: OverlayTab) => {
    setOverlay(tab);
    setLastTab(tab);
  }, []);
  const toggleOverlay = useCallback((tab: OverlayTab) => {
    setOverlay((current) => toggledOverlay(current, tab, hasProjectRef.current));
    setLastTab(tab);
  }, []);
  const closeOverlay = useCallback(() => {
    if (hasProjectRef.current) setOverlay(null);
  }, []);
  const projectRef = useRef(project);
  projectRef.current = project;
  const openProject = useCallback((view: ProjectView) => {
    const open = () => {
      hasProjectRef.current = true;
      setProject(view);
      setOverlay(null);
    };
    // The project that is open already (its file or a drawing read into it) keeps its changes.
    if (!projectRef.current || projectRef.current.id === view.id) return open();
    void askToLeave().then((ok) => ok && open());
  }, []);
  const projectGone = useCallback(() => {
    hasProjectRef.current = false;
    setProject(null);
    setOverlay("projects");
  }, []);
  const closeProject = useCallback(() => void askToLeave().then((ok) => ok && projectGone()), [projectGone]);
  // The window's close button and Quit, with something to save.
  useEffect(() => platform.closing.onRequest(() => void (async () => {
    if (!(await askToLeave())) return;
    await flushPendingSaves();
    await sendBeforeClosing();
    await platform.closing.quit();
  })()), []);
  const openProjects = useCallback((view: ProjectsView) => {
    if (view.kind === "list") return openOverlay("projects");
    const { kind: _kind, ...rest } = view;
    openProject(rest);
  }, [openOverlay, openProject]);
  const openLibrary = useCallback((view: LibraryView) => {
    if (view.kind === "textures") {
      setTextureId(view.id);
      return openOverlay("textures");
    }
    if (!LIBRARY_UI) return;
    setLibraryView(view);
    openOverlay("library");
  }, [openOverlay]);
  const openProfile = useCallback((section: ProfileSectionKey) => {
    setProfileSection(shownProfileSection(section));
    openOverlay("profile");
  }, [openOverlay]);
  const openSettings = useCallback((tab: SettingsTab) => {
    setSettingsTab(tab);
    openOverlay("settings");
  }, [openOverlay]);
  const openModels = useCallback(() => openSettings("models"), [openSettings]);
  showMtextur.current = () => openOverlay("mtextur");

  // The native menu (File › Close ⌘W, or the mtextur webview has the focus): close the overlay or the project, or a tab key.
  const overlayRef = useRef(overlay);
  overlayRef.current = overlay;
  useEffect(() => platform.textureBrowser.onOverlayCommand((c) => {
    if (c.action === "close") closeOverlay();
    else if (c.action === "closeProject") closeProject();
    else if (c.action === "undo" || c.action === "redo") menuUndo(c.action);
    else if (c.action === "convert" || c.action === "workspace") return; // the conversion provider's, the workspace's
    else if (c.tab === "mtextur" && overlayRef.current !== "mtextur") textureBrowser.show();
    else toggleOverlay(shownTab(c.tab));
  }), [closeOverlay, closeProject, toggleOverlay, textureBrowser]);
  const menuLabels = useMemo(() => ({
    closePanel: t.overlay.closePanel,
    close: t.overlay.close,
    // In the native menu's order (`menu.rs` TABS), which has no Library item while the library is out of the interface.
    tabs: [t.keys.a.projects, ...(LIBRARY_UI ? [t.keys.a.library] : []), t.keys.a.textures, t.keys.a.browseMtextur, t.keys.a.profile, t.keys.a.settings],
    convert: t.conversion.convert,
    workspace: t.workspace.open,
    quit: t.keys.a.quit,
    undo: t.history.undo,
    redo: t.history.redo,
  }), [t]);
  useEffect(() => {
    void platform.textureBrowser.overlayState(overlay !== null, hasProject, menuLabels).catch(() => {});
  }, [overlay, hasProject, menuLabels]);

  // Project files: Open… (dialog or file picker), recent files, and files the system asks to open.
  const opening = useRef(0);
  const showAgain = useCallback((id: string) => openProject({ id, opened: ++opening.current }), [openProject]);
  const outside = useOutside({ open: showAgain, current: useCallback(() => projectRef.current?.id ?? null, []), profile: profile ?? null });
  const { openAt: openFileAt, add: addToWorkspace } = outside;
  const openFile = useCallback(async () => {
    if (platform.files.native) {
      const path = await platform.files.pickOpen();
      if (path) await openFileAt(path);
      return;
    }
    const file = await platform.files.upload();
    if (!file || !(await askToLeave())) return;
    try {
      const p = await importProjectFile(file);
      await projects.reload();
      openProject({ id: p.id, opened: ++opening.current });
      toast.success(t.files.opened(file.name));
    } catch (e) {
      toast.error(t.files.openFailed(file.name, fileErrorText(t, e)));
    }
  }, [openFileAt, projects, openProject, t]);
  // The system's requests (double-click, drop on the window or the dock) are queued by the shell; each event drains
  // the queue, and so does the start (a file double-clicked while timbr was closed).
  const openFileAtRef = useRef(openFileAt);
  openFileAtRef.current = openFileAt;
  useEffect(() => {
    const drain = async () => {
      for (const path of await platform.files.pending()) await openFileAtRef.current(path);
    };
    const stop = platform.files.onOpen(() => void drain());
    void drain();
    return stop;
  }, []);

  const nav = useMemo<Nav>(() => ({
    project,
    overlay,
    libraryView,
    textureId,
    profileSection,
    settingsTab,
    openOverlay,
    toggleOverlay,
    closeOverlay,
    openProject,
    closeProject,
    projectGone,
    openProjects,
    openLibrary,
    openProfile,
    openSettings,
    go: openOverlay,
    openPalette: () => setPaletteOpen(true),
    openShortcuts: () => setShortcutsOpen(true),
    openNewProject: () => setNewProjectOpen(true),
    openFile: () => void openFile(),
    openFileAt: (path) => void openFileAt(path),
    addToWorkspace: (id) => void addToWorkspace(id),
  }), [project, overlay, libraryView, textureId, profileSection, settingsTab, openOverlay, toggleOverlay, closeOverlay, openProject, closeProject, projectGone, openProjects,
    openLibrary, openProfile, openSettings, openFile, openFileAt, addToWorkspace]);

  // Everywhere, also over the overlay and dialogs: the palette, the shortcuts, files, import and the overlay's tabs.
  const g = KEYMAP.global;
  const a = t.keys.a;
  const globals: ShortcutDef[] = [
    { id: "palette", keys: g.palette, label: a.palette, group: "general", inDialog: true, noPalette: true, run: () => setPaletteOpen((v) => !v) },
    { id: "shortcuts", keys: g.shortcuts, label: a.shortcuts, group: "general", inDialog: true, run: () => setShortcutsOpen((v) => !v) },
    { id: "newProject", keys: g.newProject, label: a.newProject, group: "file", inDialog: true, run: () => setNewProjectOpen(true) },
    { id: "open", keys: g.open, label: a.open, group: "file", inDialog: true, run: () => void openFile() },
    { id: "goProjects", keys: g.projects, label: a.projects, group: "goTo", inDialog: true, run: () => toggleOverlay("projects") },
    ...(LIBRARY_UI ? [{ id: "goLibrary", keys: g.library, label: a.library, group: "goTo" as const, inDialog: true, run: () => toggleOverlay("library") }] : []),
    { id: "goTextures", keys: g.textures, label: a.textures, group: "goTo", inDialog: true, run: () => toggleOverlay("textures") },
    { id: "browseMtextur", keys: g.browseMtextur, label: a.browseMtextur, group: "goTo", inDialog: true,
      run: () => (overlay === "mtextur" ? closeOverlay() : textureBrowser.show()) },
    { id: "goProfile", keys: g.profile, label: a.profile, group: "goTo", inDialog: true, run: () => toggleOverlay("profile") },
    { id: "goSettings", keys: g.settings, label: a.settings, group: "goTo", inDialog: true, run: () => toggleOverlay("settings") },
    ...(foldersApi.available ? [
      { id: "workspaceOpen", keys: [], label: t.workspace.open, group: "file" as const, inDialog: true, run: () => workspace.show("open") },
      { id: "workspaceNew", keys: [], label: t.workspace.create, group: "file" as const, inDialog: true, run: () => workspace.show("new") },
      { id: "workspaceClose", keys: [], label: t.workspace.leave, group: "file" as const, inDialog: true, run: () => workspace.goTo(null) },
    ] : []),
    { id: "importTexture", keys: g.importTexture, label: a.importTexture, group: "file", inDialog: true, run: () => textureImport.choose() },
  ];
  useShortcuts("global", globals, t.keys.scopes.global);

  const profileTip = published && (
    <span className="grid">
      <span>{published.name.replace(/\s*\(.*\)$/, "")}</span>
      {isSampleProfile(published.profileId) && <span>{t.rail.sampleData}</span>}
    </span>
  );

  const tabBody = (tab: OverlayTab) => {
    if (tab === "settings") return <SettingsScreen />;
    if (tab === "mtextur") return <MtexturTab />;
    if (profileError) return <p className="panel m-3 px-5 py-4 font-medium" role="alert">{t.profileEditor.loadError(profileError)}</p>;
    if (!profile) return null;
    switch (tab) {
      case "projects": return <ProjectList onOpen={(id) => openProject({ id })} profile={profile} />;
      case "library": return <LibrarySection view={libraryView} onView={openLibrary} profile={profile} onOpenModels={openModels} />;
      case "textures": return <TexturesScreen openId={textureId} onView={openLibrary} />;
      case "profile": return <ProfileScreen key={generation} />;
    }
  };

  return (
    <SessionContext.Provider value={saver}>
    <NavContext.Provider value={nav}>
    <UpdatesProvider>
    <ConversionProvider profile={profile ?? null} onOpenModels={openModels}>
      <div className="flex h-svh min-h-0 min-w-0 flex-col overflow-hidden">
        <Suspense fallback={<ScreenLoading />}>
          {profileError ? (
            <p className="panel m-3 px-5 py-4 font-medium" role="alert">{t.profileEditor.loadError(profileError)}</p>
          ) : !profile ? null : project ? (
            <ProjectHost view={project} onGone={projectGone} profile={profile} />
          ) : (
            <Welcome />
          )}
        </Suspense>
      </div>

      <Overlay tab={overlay} dismissible={hasProject} onTab={openOverlay} onClose={closeOverlay} render={tabBody}
        tabHints={profileTip ? { profile: profileTip } : undefined} />
      {outside.dialogs}
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <ProjectDialog open={newProjectOpen} onOpenChange={setNewProjectOpen} primary
        title={t.projects.new} description={t.projects.newHint} submitLabel={t.projects.create}
        initial={{ name: "", customer: "", notes: "" }}
        onSubmit={async (input) => {
          requireFree(await freshProjects(), input.name);
          if (!(await askToLeave())) return;
          const p = await platform.projects.create({ ...input, design: projectOf(sampleDesign, input.name) });
          await projects.reload();
          openProject({ id: p.id });
        }} />
      {/* On the project toasts sit bottom left over the canvas, above its floating 3D toolbar, never over the
          inspector's controls (960 px); over the overlay and the welcome canvas bottom centre, and on the mtextur tab in
          its footer row (the site is a native view: anything over it is hidden). */}
      <Toaster position={onCanvas ? "bottom-left" : "bottom-center"}
        offset={onCanvas ? { left: 16, bottom: 68 } : overlay === "mtextur" ? { bottom: 16 } : undefined} />
    </ConversionProvider>
    </UpdatesProvider>
    </NavContext.Provider>
    </SessionContext.Provider>
  );
}
