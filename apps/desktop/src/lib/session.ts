import { createContext, useContext } from "react";
import { z } from "zod";
import type { InspectorTab, ProjectView } from "./nav";
import type { ProjectStore } from "./projects";

/**
 * Where the user was, saved as it changes and restored at launch: the open project (or none), the last overlay tab,
 * each project's step, inspector tab, 2D/3D, panel sizes, Company profile section, Settings page. One small versioned
 * document through the platform layer.
 */
export const SESSION_SETTINGS = "session";
export const SESSION_VERSION = 3;

/** Steps of a project (DESIGN.md: Project screen). */
export const STEPS = ["drawing", "design", "scene", "render", "build"] as const;
export type Step = (typeof STEPS)[number];
/** From where the 2D drawings show the furniture. */
export type FlatView = "front" | "side" | "top";
/** Projects whose step is remembered, most recent first. */
const STEPS_KEPT = 50;

/** Tabs of the overlay over the project (DESIGN.md: Overlay). */
export const OVERLAY_TABS = ["projects", "library", "textures", "mtextur", "profile", "settings"] as const;
export type OverlayTab = (typeof OVERLAY_TABS)[number];

const TABS = ["parts", "hardware", "design", "checks", "similar", "source"] as const;
export const PROFILE_SECTIONS = [
  "workshop", "machines", "boards", "edgeBands", "hardware", "construction", "rules", "values", "machining", "pricing", "markets",
] as const;
/** Settings pages; AI models moved here from a section of its own. */
const SETTINGS_TABS = ["general", "workspace", "shares", "models", "about"] as const;

const id = z.string().min(1).max(200);

/** Each field falls back to its own default, so one bad value does not lose the rest. */
const sessionSchema = z.object({
  version: z.literal(SESSION_VERSION),
  /** The project in the main window; null: none (the Projects tab shows over the welcome canvas). */
  project: z.object({ id }).nullable().catch(null),
  /** The overlay tab used last (the overlay itself is not reopened, except Projects without a project). */
  overlayTab: z.enum(OVERLAY_TABS).catch("projects"),
  inspectorTab: z.enum(TABS).catch("parts"),
  canvasView: z.enum(["2d", "3d", "sheets"]).catch("2d"),
  /** From where the 2D drawing shows the furniture, in Design and Build. */
  flatView: z.enum(["front", "side", "top"]).catch("front"),
  /** Textures and grain on the 2D drawings, the cutting plan and their PDFs. */
  flatTextures: z.boolean().catch(false),
  profileSection: z.enum(PROFILE_SECTIONS).catch("workshop"),
  settingsTab: z.enum(SETTINGS_TABS).catch("general"),
  /** The step each project was left on. */
  // The Hardware step is gone (its lists are in Design and Build): a project left on it reopens in Design.
  steps: z.record(id, z.preprocess((v) => (v === "hardware" ? "design" : v), z.enum(STEPS))).catch({}),
  /** Sizes of resizable panels by layout: panel id → percentage of its group (0 when collapsed). */
  panes: z.record(z.string().min(1).max(60), z.record(z.string().min(1).max(60), z.number().min(0).max(100))).catch({}),
});

export type Session = z.infer<typeof sessionSchema>;
export type SessionProject = Session["project"];
export type SettingsTab = Session["settingsTab"];
export type ProfileSectionKey = Session["profileSection"];

export const DEFAULT_SESSION: Session = {
  version: SESSION_VERSION,
  project: null,
  overlayTab: "projects",
  inspectorTab: "parts",
  canvasView: "2d",
  flatView: "front",
  flatTextures: false,
  profileSection: "workshop",
  settingsTab: "general",
  steps: {},
  panes: {},
};

/**
 * The saved document, or the defaults when it is missing, not an object or of an unknown version. Version 2 (sections
 * and a sidebar) keeps its fields: its open project stays open, another section becomes the remembered overlay tab.
 * Version 1 (before project steps) goes through the version 2 rules: its project opens on Design when its inspector tab
 * was the design tab, else Build.
 */
export function parseSession(raw: unknown): Session {
  if (typeof raw !== "object" || raw === null) return DEFAULT_SESSION;
  const version = (raw as { version?: unknown }).version;
  if (version === SESSION_VERSION) {
    const r = sessionSchema.safeParse({ ...DEFAULT_SESSION, ...raw });
    return r.success ? r.data : DEFAULT_SESSION;
  }
  if (version !== 2 && version !== 1) return DEFAULT_SESSION;
  const old = { ...raw } as Record<string, unknown>;
  // AI models used to be a section of its own: it is now Settings › AI models.
  if (old.section === "models") Object.assign(old, { section: "settings", settingsTab: "models" });
  // Stored quotes are no longer shown (pricing is out of the interface): a saved quote reopens its project.
  const projects = old.projects as { kind?: unknown; id?: unknown } | undefined;
  const pid = projects && (projects.kind === "project" || projects.kind === "quote") && typeof projects.id === "string" ? projects.id : null;
  if (projects?.kind === "quote") old.inspectorTab = "parts";
  if (version === 1) {
    const tab = old.inspectorTab;
    old.steps = pid ? { [pid]: tab === "design" ? "design" : "build" } : {};
    if (tab === "design") old.inspectorTab = "parts";
  }
  const section = old.section ?? "projects";
  const overlayTab = section === "library" ? (old.libraryTab === "textures" ? "textures" : "library")
    : section === "profile" || section === "settings" ? section : "projects";
  const { section: _s, projects: _p, libraryTab: _l, ...rest } = old;
  const r = sessionSchema.safeParse({
    ...DEFAULT_SESSION, ...rest, version: SESSION_VERSION, project: section === "projects" && pid ? { id: pid } : null, overlayTab,
  });
  return r.success ? r.data : DEFAULT_SESSION;
}

/** The steps with this project's step first, at most 50 projects. */
export function withStep(steps: Session["steps"], projectId: string, step: Step): Session["steps"] {
  const rest = Object.entries(steps).filter(([k]) => k !== projectId).slice(0, STEPS_KEPT - 1);
  return Object.fromEntries([[projectId, step], ...rest]);
}

/** What to save for the open project (its step is saved by the project screen). */
export function sessionProject(view: ProjectView | null): SessionProject {
  return view ? { id: view.id } : null;
}

/** The project to reopen at launch, on its step and tab; null when there is none, it is gone or the store fails. */
export async function restoreProject(session: Session, store: Pick<ProjectStore, "get">): Promise<ProjectView | null> {
  const p = session.project;
  if (!p) return null;
  try {
    const project = await store.get(p.id);
    return project ? { id: p.id, tab: session.inspectorTab as InspectorTab, step: session.steps[p.id] ?? "design" } : null;
  } catch {
    return null;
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
    return Promise.resolve(write(latest)).catch(() => {});
  };
  return {
    current: () => latest,
    update(patch: Partial<Omit<Session, "version">>) {
      const next = { ...latest, ...patch };
      if (JSON.stringify(next) === JSON.stringify(latest)) return;
      latest = next;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => void flush(), delay);
    },
    flush() {
      return timer !== null ? flush() : Promise.resolve();
    },
  };
}
