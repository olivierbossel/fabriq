import { createContext, useContext } from "react";
import { z } from "zod";
import type { InspectorTab, ProjectsView } from "./nav";
import type { ProjectStore } from "./projects";

/**
 * Where the user was, saved as it changes and restored at launch: section, open project, inspector
 * tab, 2D/3D, Company profile section, Settings page. One small versioned document through the platform layer.
 */
export const SESSION_SETTINGS = "session";
export const SESSION_VERSION = 2;

/** Steps of a project (DESIGN.md: Project screen). */
export const STEPS = ["drawing", "design", "render", "build"] as const;
export type Step = (typeof STEPS)[number];
/** Projects whose step is remembered, most recent first. */
const STEPS_KEPT = 50;

const SECTIONS = ["projects", "library", "profile", "settings"] as const;
const TABS = ["parts", "design", "checks", "similar", "source"] as const;
export const PROFILE_SECTIONS = [
  "workshop", "machines", "boards", "edgeBands", "hardware", "construction", "machining", "pricing", "markets", "changes", "versions",
] as const;
/** Settings pages; AI models moved here from a section of its own. */
const SETTINGS_TABS = ["general", "models", "about"] as const;

const id = z.string().min(1).max(200);
const projectsSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("list") }),
  z.object({ kind: z.literal("project"), id }),
]);

/** Each field falls back to its own default, so one bad value does not lose the rest. */
const sessionSchema = z.object({
  version: z.literal(SESSION_VERSION),
  section: z.enum(SECTIONS).catch("projects"),
  projects: projectsSchema.catch({ kind: "list" }),
  inspectorTab: z.enum(TABS).catch("parts"),
  canvasView: z.enum(["2d", "3d", "sheets"]).catch("2d"),
  profileSection: z.enum(PROFILE_SECTIONS).catch("workshop"),
  settingsTab: z.enum(SETTINGS_TABS).catch("general"),
  /** The Library tab: past jobs or textures. */
  libraryTab: z.enum(["jobs", "textures"]).catch("jobs"),
  /** The step each project was left on. */
  steps: z.record(id, z.enum(STEPS)).catch({}),
  /** Sizes of resizable panels by layout: panel id → percentage of its group (0 when collapsed). */
  panes: z.record(z.string().min(1).max(60), z.record(z.string().min(1).max(60), z.number().min(0).max(100))).catch({}),
});

export type Session = z.infer<typeof sessionSchema>;
export type SessionProjects = Session["projects"];
export type SettingsTab = Session["settingsTab"];
export type ProfileSectionKey = Session["profileSection"];
export type LibraryTab = Session["libraryTab"];

export const DEFAULT_SESSION: Session = {
  version: SESSION_VERSION,
  section: "projects",
  projects: { kind: "list" },
  inspectorTab: "parts",
  canvasView: "2d",
  profileSection: "workshop",
  settingsTab: "general",
  libraryTab: "jobs",
  steps: {},
  panes: {},
};

/**
 * The saved document, or the defaults when it is missing, not an object or of an unknown version. Version 1 (before
 * project steps) keeps its fields; its project opens on Design when its inspector tab was the design tab, else Build.
 */
export function parseSession(raw: unknown): Session {
  if (typeof raw !== "object" || raw === null) return DEFAULT_SESSION;
  const version = (raw as { version?: unknown }).version;
  if (version !== SESSION_VERSION && version !== 1) return DEFAULT_SESSION;
  // AI models used to be a section of its own: it is now Settings › AI models.
  const moved = (raw as { section?: unknown }).section === "models" ? { section: "settings", settingsTab: "models" } : {};
  // Stored quotes are no longer shown (pricing is out of the interface): a saved quote reopens its project.
  const projects = (raw as { projects?: { kind?: unknown; id?: unknown } }).projects;
  const quote = projects?.kind === "quote" ? { projects: { kind: "project", id: projects.id } } : {};
  let v1 = {};
  if (version === 1) {
    const tab = (raw as { inspectorTab?: unknown }).inspectorTab;
    const step = tab === "design" ? "design" : "build";
    const pid = projects && (projects.kind === "project" || projects.kind === "quote") && typeof projects.id === "string" ? projects.id : null;
    v1 = { version: SESSION_VERSION, steps: pid ? { [pid]: step } : {}, ...(tab === "design" ? { inspectorTab: "parts" } : {}) };
  }
  const r = sessionSchema.safeParse({ ...DEFAULT_SESSION, ...raw, ...moved, ...quote, ...v1 });
  return r.success ? r.data : DEFAULT_SESSION;
}

/** The steps with this project's step first, at most 50 projects. */
export function withStep(steps: Session["steps"], projectId: string, step: Step): Session["steps"] {
  const rest = Object.entries(steps).filter(([k]) => k !== projectId).slice(0, STEPS_KEPT - 1);
  return Object.fromEntries([[projectId, step], ...rest]);
}

/** What to save for a projects view: the project (its step is saved by the project screen). */
export function sessionProjects(view: ProjectsView): SessionProjects {
  return view.kind === "list" ? { kind: "list" } : { kind: "project", id: view.id };
}

/** The projects view to open at launch; the projects list when the project is gone. */
export async function restoreProjectsView(session: Session, store: Pick<ProjectStore, "get">): Promise<ProjectsView> {
  const p = session.projects;
  if (p.kind === "list") return p;
  try {
    const project = await store.get(p.id);
    return project ? { kind: "project", id: p.id, tab: session.inspectorTab as InspectorTab, step: session.steps[p.id] ?? "design" } : { kind: "list" };
  } catch {
    return { kind: "list" };
  }
}

/** The session as last saved, and a way to change part of it (saved shortly after). */
export interface SessionState {
  current: () => Session;
  update: (patch: Partial<Omit<Session, "version">>) => void;
}

export const SessionContext = createContext<SessionState | null>(null);

/** Outside the shell (tests, isolated screens) nothing is remembered. */
const NONE: SessionState = { current: () => DEFAULT_SESSION, update: () => {} };

export function useSession(): SessionState {
  return useContext(SessionContext) ?? NONE;
}

/** A saver that writes the latest session at most every `delay` ms, and at once on `flush`. */
export function sessionSaver(write: (s: Session) => Promise<void> | void, initial: Session, delay = 300) {
  let latest = initial;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const flush = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    void Promise.resolve(write(latest)).catch(() => {});
  };
  return {
    current: () => latest,
    update(patch: Partial<Omit<Session, "version">>) {
      const next = { ...latest, ...patch };
      if (JSON.stringify(next) === JSON.stringify(latest)) return;
      latest = next;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(flush, delay);
    },
    flush() {
      if (timer !== null) flush();
    },
  };
}
