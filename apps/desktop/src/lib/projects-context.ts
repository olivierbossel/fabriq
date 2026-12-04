import { createContext, useContext } from "react";
import type { ProjectSummary } from "./projects";

export interface ProjectsState {
  /** Stored projects, most recently changed first; undefined until loaded. */
  projects: ProjectSummary[] | undefined;
  error: string | null;
  /** Reads the list again (after a change anywhere: list, sidebar, project screen). */
  reload: () => Promise<void>;
}

export const ProjectsContext = createContext<ProjectsState | null>(null);

export function useProjects(): ProjectsState {
  const ctx = useContext(ProjectsContext);
  if (!ctx) throw new Error("useProjects must be used inside <ProjectsProvider>");
  return ctx;
}
