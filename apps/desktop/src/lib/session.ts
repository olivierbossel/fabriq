import { createContext, useContext } from "react";
import { z } from "zod";
import type { InspectorTab, ProjectsView } from "./nav";
import type { ProjectStore } from "./projects";

/**
 * Where the user was, saved as it changes and restored at launch: section, open project or stored quote, inspector
 * tab, 2D/3D, Company profile section, Settings page. One small versioned document through the platform layer.
 */
export const SESSION_SETTINGS = "session";
export const SESSION_VERSION = 1;

const SECTIONS = ["projects", "library", "profile", "settings"] as const;
const TABS = ["parts", "design", "checks", "quotes", "similar"] as const;
export const PROFILE_SECTIONS = [
  "workshop", "machines", "boards", "edgeBands", "hardware", "construction", "machining", "pricing", "markets", "changes", "versions",
] as const;
/** Settings pages; AI models moved here from a section of its own. */
const SETTINGS_TABS = ["general", "models", "about"] as const;

const id = z.string().min(1).max(200);
const projectsSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("list") }),
  z.object({ kind: z.literal("project"), id }),
  z.object({ kind: z.literal("quote"), id, quoteId: id }),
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
});

export type Session = z.infer<typeof sessionSchema>;
export type SessionProjects = Session["projects"];
export type SettingsTab = Session["settingsTab"];
export type ProfileSectionKey = Session["profileSection"];

export const DEFAULT_SESSION: Session = {
  version: SESSION_VERSION,
  section: "projects",
  projects: { kind: "list" },
  inspectorTab: "parts",
  canvasView: "2d",
  profileSection: "workshop",
  settingsTab: "general",
};

/** The saved document, or the defaults when it is missing, not an object or of another version. */
export function parseSession(raw: unknown): Session {
  if (typeof raw !== "object" || raw === null || (raw as { version?: unknown }).version !== SESSION_VERSION) return DEFAULT_SESSION;
  // AI models used to be a section of its own: it is now Settings › AI models.
  const moved = (raw as { section?: unknown }).section === "models" ? { section: "settings", settingsTab: "models" } : {};
  const r = sessionSchema.safeParse({ ...DEFAULT_SESSION, ...raw, ...moved });
  return r.success ? r.data : DEFAULT_SESSION;
}

/** What to save for a projects view: drawing intake is not kept (the scan is not stored), its project is. */
export function sessionProjects(view: ProjectsView): SessionProjects {
  switch (view.kind) {
    case "list": return { kind: "list" };
    case "project":
    case "intake": return { kind: "project", id: view.id };
    case "quote": return { kind: "quote", id: view.id, quoteId: view.quoteId };
  }
}

/** The projects view to open at launch; the projects list when the project or the quote is gone. */
export async function restoreProjectsView(session: Session, store: Pick<ProjectStore, "get" | "getQuote">): Promise<ProjectsView> {
  const p = session.projects;
  if (p.kind === "list") return p;
  try {
    const project = await store.get(p.id);
    if (!project) return { kind: "list" };
    if (p.kind === "project") return { kind: "project", id: p.id, tab: session.inspectorTab as InspectorTab };
    const quote = await store.getQuote(p.quoteId);
    return quote && quote.projectId === p.id ? p : { kind: "list" };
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
