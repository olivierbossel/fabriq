import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ProjectDialog } from "./components/ProjectDialog";
import { ScreenLoading } from "./components/ScreenLoading";
import { AppSidebar } from "./components/shell/AppSidebar";
import { CommandPalette } from "./components/shell/CommandPalette";
import { useI18n } from "./i18n";
import { NavContext, type LibraryView, type Nav, type ProjectsView } from "./lib/nav";
import { platform } from "./lib/platform";
import { useProfile } from "./lib/profile-context";
import { ProfileProvider } from "./lib/ProfileProvider";
import { useProjects } from "./lib/projects-context";
import { ProjectsProvider } from "./lib/ProjectsProvider";
import {
  DEFAULT_SESSION, parseSession, restoreProjectsView, SESSION_SETTINGS, SessionContext, sessionProjects, sessionSaver, type Session,
} from "./lib/session";
import { sampleProject } from "./sample-project";
import { ProjectsSection } from "./screens/ProjectsSection";
import type { SectionId } from "./sections";

// Sections other than Projects load on first use, each in a chunk of its own (start-up bundle).
const LibrarySection = lazy(() => import("./screens/LibrarySection").then((m) => ({ default: m.LibrarySection })));
const ProfileScreen = lazy(() => import("./screens/ProfileScreen").then((m) => ({ default: m.ProfileScreen })));
const AiModelsScreen = lazy(() => import("./screens/AiModelsScreen").then((m) => ({ default: m.AiModelsScreen })));
const SettingsScreen = lazy(() => import("./screens/SettingsScreen").then((m) => ({ default: m.SettingsScreen })));

/** Below this width the sidebar starts collapsed to icons (DESIGN.md: Layout). */
const WIDE = 1200;
const isWide = () => typeof window === "undefined" || window.innerWidth >= WIDE;

/** The sidebar follows the window across 1200 px; in between, the user's toggle holds. */
function useSidebarOpen() {
  const [open, setOpen] = useState(isWide);
  useEffect(() => {
    let wide = isWide();
    const onResize = () => {
      const now = isWide();
      if (now !== wide) setOpen(now);
      wide = now;
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return [open, setOpen] as const;
}

export default function App() {
  return (
    <TooltipProvider delayDuration={400}>
      <ProfileProvider>
        <ProjectsProvider>
          <Shell />
        </ProjectsProvider>
      </ProfileProvider>
    </TooltipProvider>
  );
}

/** Where the app reopens: read once before the first screen, so it never shows the projects list first. */
interface Restored {
  saver: ReturnType<typeof sessionSaver>;
  section: SectionId;
  view: ProjectsView;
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
      if (live) setRestored({ saver, section: session.section, view });
    })();
    return () => {
      live = false;
    };
  }, []);
  return restored && <RestoredShell restored={restored} />;
}

function RestoredShell({ restored }: { restored: Restored }) {
  const { t } = useI18n();
  const projects = useProjects();
  const { profile, published, error: profileError } = useProfile();
  const { saver } = restored;
  const [section, setSection] = useState<SectionId>(restored.section);
  const [projectsView, setProjectsView] = useState<ProjectsView>(restored.view);
  const [libraryView, setLibraryView] = useState<LibraryView>({ kind: "list" });

  useEffect(() => saver.update({ section, projects: sessionProjects(projectsView) }), [saver, section, projectsView]);
  const onCanvas = section === "projects" && (projectsView.kind === "project" || projectsView.kind === "quote");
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
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useSidebarOpen();

  const openProjects = useCallback((view: ProjectsView) => {
    setSection("projects");
    setProjectsView(view);
  }, []);

  const openLibrary = useCallback((view: LibraryView) => {
    setSection("library");
    setLibraryView(view);
  }, []);

  const nav = useMemo<Nav>(() => ({
    section,
    projectsView,
    libraryView,
    go: setSection,
    openProjects,
    openLibrary,
    openPalette: () => setPaletteOpen(true),
    openNewProject: () => setNewProjectOpen(true),
  }), [section, projectsView, libraryView, openProjects, openLibrary]);

  // ⌘K / Ctrl+K opens the command palette from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <SessionContext.Provider value={saver}>
    <NavContext.Provider value={nav}>
      <SidebarProvider open={sidebarOpen} onOpenChange={setSidebarOpen} className="h-svh min-h-0 overflow-hidden">
        <AppSidebar profile={published} />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col p-3">
          <Suspense fallback={<ScreenLoading />}>
          {profileError && section !== "settings" && section !== "models" ? (
            <p className="panel px-5 py-4 font-medium" role="alert">{t.profileEditor.loadError(profileError)}</p>
          ) : !profile ? null : (
            <>
              {section === "projects" && (
                <ProjectsSection view={projectsView} onView={setProjectsView} profile={profile} onOpenModels={() => setSection("models")} />
              )}
              {section === "library" && <LibrarySection view={libraryView} onView={setLibraryView} profile={profile} onOpenModels={() => setSection("models")} />}
              {section === "profile" && <ProfileScreen />}
            </>
          )}
          {section === "models" && <AiModelsScreen />}
          {section === "settings" && <SettingsScreen />}
          </Suspense>
        </div>
      </SidebarProvider>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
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
      <Toaster position={onCanvas ? "bottom-left" : "bottom-center"} offset={onCanvas ? { left: sidebarOpen ? 265 : 87, bottom: 68 } : undefined} />
    </NavContext.Provider>
    </SessionContext.Provider>
  );
}
