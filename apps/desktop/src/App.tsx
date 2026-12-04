import { useCallback, useEffect, useMemo, useState } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ProjectDialog } from "./components/ProjectDialog";
import { AppSidebar } from "./components/shell/AppSidebar";
import { CommandPalette } from "./components/shell/CommandPalette";
import { useI18n } from "./i18n";
import { NavContext, type Nav, type ProjectsView } from "./lib/nav";
import { platform } from "./lib/platform";
import { ProfileProvider, useProfile } from "./lib/profile-context";
import { ProjectsProvider, useProjects } from "./lib/projects-context";
import { sampleProject } from "./sample-project";
import { AiModelsScreen } from "./screens/AiModelsScreen";
import { ProfileScreen } from "./screens/ProfileScreen";
import { ProjectsSection } from "./screens/ProjectsSection";
import { SettingsScreen } from "./screens/SettingsScreen";
import type { SectionId } from "./sections";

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

function Shell() {
  const { t } = useI18n();
  const projects = useProjects();
  const { profile, published, error: profileError } = useProfile();
  const [section, setSection] = useState<SectionId>("projects");
  const [projectsView, setProjectsView] = useState<ProjectsView>({ kind: "list" });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useSidebarOpen();

  const openProjects = useCallback((view: ProjectsView) => {
    setSection("projects");
    setProjectsView(view);
  }, []);

  const nav = useMemo<Nav>(() => ({
    section,
    projectsView,
    go: setSection,
    openProjects,
    openPalette: () => setPaletteOpen(true),
    openNewProject: () => setNewProjectOpen(true),
  }), [section, projectsView, openProjects]);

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
    <NavContext.Provider value={nav}>
      <SidebarProvider open={sidebarOpen} onOpenChange={setSidebarOpen} className="h-svh min-h-0 overflow-hidden">
        <AppSidebar profile={published} />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col p-3">
          {profileError && section !== "settings" && section !== "models" ? (
            <p className="panel px-5 py-4 font-medium" role="alert">{t.profileEditor.loadError(profileError)}</p>
          ) : !profile ? null : (
            <>
              {section === "projects" && (
                <ProjectsSection view={projectsView} onView={setProjectsView} profile={profile} onOpenModels={() => setSection("models")} />
              )}
              {section === "profile" && <ProfileScreen />}
            </>
          )}
          {section === "models" && <AiModelsScreen />}
          {section === "settings" && <SettingsScreen />}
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
      <Toaster position="bottom-center" />
    </NavContext.Provider>
  );
}
