import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { sampleProject } from "../sample-project";
import { platform } from "./platform";
import type { ProjectSummary } from "./projects";

/** The sample project is added once, on the first start with a never-seeded store. */
let seeding: Promise<unknown> | null = null;
function ensureSeeded() {
  seeding ??= platform.projects.seed(sampleProject).catch((e) => {
    seeding = null;
    throw e;
  });
  return seeding;
}

interface ProjectsState {
  /** Stored projects, most recently changed first; undefined until loaded. */
  projects: ProjectSummary[] | undefined;
  error: string | null;
  /** Reads the list again (after a change anywhere: list, sidebar, project screen). */
  reload: () => Promise<void>;
}

const ProjectsContext = createContext<ProjectsState | null>(null);

/** One project list for the sidebar tree, the Projects screen and the command palette. */
export function ProjectsProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<ProjectSummary[] | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      await ensureSeeded();
      setProjects(await platform.projects.list());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  const value = useMemo(() => ({ projects, error, reload }), [projects, error, reload]);
  return <ProjectsContext.Provider value={value}>{children}</ProjectsContext.Provider>;
}

export function useProjects(): ProjectsState {
  const ctx = useContext(ProjectsContext);
  if (!ctx) throw new Error("useProjects must be used inside <ProjectsProvider>");
  return ctx;
}
