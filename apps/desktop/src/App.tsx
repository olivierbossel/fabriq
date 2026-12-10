import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ProjectDialog } from "./components/ProjectDialog";
import { ScreenLoading } from "./components/ScreenLoading";
import { AppSidebar } from "./components/shell/AppSidebar";
import { CommandPalette } from "./components/shell/CommandPalette";
import { ShortcutsDialog } from "./components/shell/ShortcutsDialog";
import { TextureBrowserProvider, useTextureBrowser } from "./components/textures/TextureBrowser";
import { TextureImportProvider, useTextureImport } from "./components/textures/TextureImport";
import { useI18n } from "./i18n";
import { AiSettingsProvider } from "./lib/AiSettingsProvider";
import { NavContext, type LibraryView, type Nav, type ProjectsView } from "./lib/nav";
import { platform } from "./lib/platform";
import { useProfile } from "./lib/profile-context";
import { fileErrorText, fileName, importProjectFile, openProjectFile } from "./lib/project-files";
import { ProfileProvider } from "./lib/ProfileProvider";
import { useProjects } from "./lib/projects-context";
import { ProjectsProvider } from "./lib/ProjectsProvider";
import {
  DEFAULT_SESSION, parseSession, restoreProjectsView, SESSION_SETTINGS, SessionContext, sessionProjects, sessionSaver, type LibraryTab, type Session, type SettingsTab,
} from "./lib/session";
import { KEYMAP, ShortcutsProvider, useShortcuts, type ShortcutDef } from "./lib/shortcuts";
import { sampleProject } from "./sample-project";
import { ProjectsSection } from "./screens/ProjectsSection";
import type { SectionId } from "./sections";

// Sections other than Projects load on first use, each in a chunk of its own (start-up bundle).
const LibrarySection = lazy(() => import("./screens/LibrarySection").then((m) => ({ default: m.LibrarySection })));
const ProfileScreen = lazy(() => import("./screens/ProfileScreen").then((m) => ({ default: m.ProfileScreen })));
const SettingsScreen = lazy(() => import("./screens/SettingsScreen").then((m) => ({ default: m.SettingsScreen })));

export default function App() {
  return (
    <TooltipProvider delayDuration={400}>
      <ShortcutsProvider>
        <ProfileProvider>
          <ProjectsProvider>
            <AiSettingsProvider>
              <Shell />
            </AiSettingsProvider>
          </ProjectsProvider>
        </ProfileProvider>
      </ShortcutsProvider>
    </TooltipProvider>
  );
}

/** Where the app reopens: read once before the first screen, so it never shows the projects list first. */
interface Restored {
  saver: ReturnType<typeof sessionSaver>;
  section: SectionId;
  view: ProjectsView;
  settingsTab: SettingsTab;
  libraryTab: LibraryTab;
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
      const view = await restoreProjectsView(session, platform.projects);
      const saver = sessionSaver((s) => platform.writeSettings(SESSION_SETTINGS, s), session);
      if (live) setRestored({ saver, section: session.section, view, settingsTab: session.settingsTab, libraryTab: session.libraryTab });
    })();
    return () => {
      live = false;
    };
  }, []);
  return restored && <TextureImportProvider><TextureBrowserProvider><RestoredShell restored={restored} /></TextureBrowserProvider></TextureImportProvider>;
}

function RestoredShell({ restored }: { restored: Restored }) {
  const { t } = useI18n();
  const projects = useProjects();
  const { profile, published, error: profileError } = useProfile();
  const { saver } = restored;
  const textureImport = useTextureImport();
  const textureBrowser = useTextureBrowser();
  const [section, setSection] = useState<SectionId>(restored.section);
  const [projectsView, setProjectsView] = useState<ProjectsView>(restored.view);
  const [libraryView, setLibraryView] = useState<LibraryView>(restored.libraryTab === "textures" ? { kind: "textures" } : { kind: "list" });
  const [settingsTab, setSettingsTab] = useState<SettingsTab>(restored.settingsTab);

  const libraryTab = libraryView.kind === "textures" ? "textures" : "jobs";
  useEffect(() => saver.update({ section, projects: sessionProjects(projectsView), settingsTab, libraryTab }), [saver, section, projectsView, settingsTab, libraryTab]);
  const onCanvas = section === "projects" && projectsView.kind === "project";
  // Quitting or reloading must not lose the last change still waiting to be written.
  useEffect(() => {
    const flush = () => saver.flush();
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
    };
  }, [saver]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const openProjects = useCallback((view: ProjectsView) => {
    setSection("projects");
    setProjectsView(view);
  }, []);

  const openLibrary = useCallback((view: LibraryView) => {
    setSection("library");
    setLibraryView(view);
  }, []);

  const openSettings = useCallback((tab: SettingsTab) => {
    setSection("settings");
    setSettingsTab(tab);
  }, []);
  const openModels = useCallback(() => openSettings("models"), [openSettings]);

  // Project files: Open… (dialog or file picker), recent files, and files the system asks to open.
  const opening = useRef(0);
  const openFileAt = useCallback(async (path: string) => {
    try {
      const p = await openProjectFile(path);
      await projects.reload();
      openProjects({ kind: "project", id: p.id, opened: ++opening.current });
      toast.success(t.files.opened(fileName(path)));
    } catch (e) {
      toast.error(t.files.openFailed(fileName(path), fileErrorText(t, e)));
      await projects.reload();
    }
  }, [projects, openProjects, t]);
  const openFile = useCallback(async () => {
    if (platform.files.native) {
      const path = await platform.files.pickOpen();
      if (path) await openFileAt(path);
      return;
    }
    const file = await platform.files.upload();
    if (!file) return;
    try {
      const p = await importProjectFile(file);
      await projects.reload();
      openProjects({ kind: "project", id: p.id, opened: ++opening.current });
      toast.success(t.files.opened(file.name));
    } catch (e) {
      toast.error(t.files.openFailed(file.name, fileErrorText(t, e)));
    }
  }, [openFileAt, projects, openProjects, t]);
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
    section,
    projectsView,
    libraryView,
    settingsTab,
    go: setSection,
    openProjects,
    openLibrary,
    openSettings,
    openPalette: () => setPaletteOpen(true),
    openShortcuts: () => setShortcutsOpen(true),
    openSidebar: () => setSidebarOpen(true),
    openNewProject: () => setNewProjectOpen(true),
    openFile: () => void openFile(),
    openFileAt: (path) => void openFileAt(path),
  }), [section, projectsView, libraryView, settingsTab, openProjects, openLibrary, openSettings, openFile, openFileAt]);

  // Everywhere: the palette, the shortcuts, the sidebar, files and the sections.
  const g = KEYMAP.global;
  const a = t.keys.a;
  const globals: ShortcutDef[] = [
    { id: "palette", keys: g.palette, label: a.palette, group: "general", inDialog: true, noPalette: true, run: () => setPaletteOpen((v) => !v) },
    { id: "shortcuts", keys: g.shortcuts, label: a.shortcuts, group: "general", inDialog: true, run: () => setShortcutsOpen((v) => !v) },
    { id: "sidebar", keys: g.sidebar, label: a.sidebar, group: "general", inDialog: true, run: () => setSidebarOpen((v) => !v) },
    { id: "newProject", keys: g.newProject, label: a.newProject, group: "file", run: () => setNewProjectOpen(true) },
    { id: "open", keys: g.open, label: a.open, group: "file", run: () => void openFile() },
    { id: "goProjects", keys: g.projects, label: a.projects, group: "goTo", run: () => openProjects({ kind: "list" }) },
    { id: "goLibrary", keys: g.library, label: a.library, group: "goTo", run: () => openLibrary({ kind: "list" }) },
    { id: "goTextures", keys: g.textures, label: a.textures, group: "goTo", run: () => openLibrary({ kind: "textures" }) },
    { id: "importTexture", keys: g.importTexture, label: a.importTexture, group: "file", run: () => textureImport.choose() },
    { id: "browseMtextur", keys: g.browseMtextur, label: a.browseMtextur, group: "file", run: () => textureBrowser.open() },
    { id: "goProfile", keys: [], label: a.profile, group: "goTo", run: () => setSection("profile") },
    { id: "goSettings", keys: g.settings, label: a.settings, group: "goTo", run: () => openSettings("general") },
  ];
  useShortcuts("global", globals, t.keys.scopes.global);

  return (
    <SessionContext.Provider value={saver}>
    <NavContext.Provider value={nav}>
      <AppSidebar profile={published} open={sidebarOpen} onOpenChange={setSidebarOpen} />
      <div className="flex h-svh min-h-0 min-w-0 flex-col overflow-hidden">
          <Suspense fallback={<ScreenLoading />}>
          {profileError && section !== "settings" ? (
            <p className="panel m-3 px-5 py-4 font-medium" role="alert">{t.profileEditor.loadError(profileError)}</p>
          ) : !profile ? null : (
            <>
              {section === "projects" && (
                <ProjectsSection view={projectsView} onView={setProjectsView} profile={profile} onOpenModels={openModels} />
              )}
              {section === "library" && <LibrarySection view={libraryView} onView={setLibraryView} profile={profile} onOpenModels={openModels} />}
              {section === "profile" && <ProfileScreen />}
            </>
          )}
          {section === "settings" && <SettingsScreen />}
          </Suspense>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <ProjectDialog open={newProjectOpen} onOpenChange={setNewProjectOpen} primary
        title={t.projects.new} description={t.projects.newHint} submitLabel={t.projects.create}
        initial={{ name: "", customer: "", notes: "" }}
        onSubmit={async (input) => {
          const p = await platform.projects.create({ ...input, design: sampleProject.design });
          await projects.reload();
          openProjects({ kind: "project", id: p.id });
        }} />
      {/* On the project screen toasts sit bottom left over the canvas, above its floating 3D toolbar, never over the
          inspector's controls (960 px); elsewhere bottom centre. */}
      <Toaster position={onCanvas ? "bottom-left" : "bottom-center"} offset={onCanvas ? { left: 16, bottom: 68 } : undefined} />
    </NavContext.Provider>
    </SessionContext.Provider>
  );
}
