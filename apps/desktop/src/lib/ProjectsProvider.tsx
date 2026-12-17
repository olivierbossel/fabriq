import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { sampleProject } from "../sample-project";
import { platform, type RecentFile } from "./platform";
import { ProjectsContext } from "./projects-context";
import type { ProjectSummary } from "./projects";
import { forgetUnsaved } from "./unsaved";
import { itemsPulled } from "./workspace/events";

/** The sample project is added once, on the first start with a never-seeded store. */
let seeding: Promise<unknown> | null = null;
function ensureSeeded() {
  seeding ??= platform.projects.seed(sampleProject).catch((e) => {
    seeding = null;
    throw e;
  });
  return seeding;
}

/** One project list for the sidebar tree, the Projects screen and the command palette. */
export function ProjectsProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<ProjectSummary[] | undefined>(undefined);
  const [recent, setRecent] = useState<RecentFile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      await ensureSeeded();
      const [list, files] = await Promise.all([platform.projects.list(), platform.files.recent()]);
      setProjects(list);
      setRecent(files);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  useEffect(() => itemsPulled.on((keys) => {
    const changed = [...keys].filter((k) => k.startsWith("project."));
    for (const k of changed) forgetUnsaved(k.slice("project.".length));
    if (changed.length) void reload();
  }), [reload]);
  const value = useMemo(() => ({ projects, recent, error, reload }), [projects, recent, error, reload]);
  return <ProjectsContext.Provider value={value}>{children}</ProjectsContext.Provider>;
}
