import { projectOf } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../sample-project";
import { localProjectStore } from "./projects";
import { cycledTab, toggledOverlay } from "./nav";
import { DEFAULT_SESSION, OVERLAY_TABS, parseSession, restoreProject, sessionProject, sessionSaver, withStep, type Session } from "./session";
import { parseWindowSettings } from "./window-settings";

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

const saved: Session = {
  version: 3,
  project: { id: "p1" },
  overlayTab: "library",
  inspectorTab: "similar",
  canvasView: "3d",
  flatView: "front",
  flatTextures: false,
  profileSection: "pricing",
  settingsTab: "about",
  steps: { p1: "render", p2: "drawing" },
  panes: { build: { canvas: 66, inspector: 34 }, design: { side: 22, main: 78, preview: 0 } },
};
/** The same place as saved by version 2, with sections and a sidebar. */
const v2 = {
  version: 2, section: "projects", projects: { kind: "project", id: "p1" }, inspectorTab: "similar", canvasView: "3d", profileSection: "pricing",
  settingsTab: "about", libraryTab: "jobs", steps: { p1: "render", p2: "drawing" }, panes: saved.panes,
};
/** Version 1, before project steps and panes. */
const v1 = { version: 1, section: "projects", projects: { kind: "project", id: "p1" }, inspectorTab: "similar", canvasView: "3d", profileSection: "pricing", settingsTab: "about" };

describe("session document", () => {
  it("reads back what was saved", () => {
    expect(parseSession(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
    expect(parseSession({ ...saved, project: null })).toEqual({ ...saved, project: null });
    expect(parseSession({ ...saved, flatTextures: true }).flatTextures).toBe(true);
  });

  it("has the textures of the drawings off in a session from before them", () => {
    const { flatTextures: _, ...before } = saved;
    expect(parseSession(before)).toEqual(saved);
    expect(parseSession({ ...saved, flatTextures: "yes" })).toEqual(saved);
  });

  it("keeps the view of the drawing; the front in a session from before it", () => {
    expect(parseSession({ ...saved, flatView: "top" }).flatView).toBe("top");
    const { flatView: _, ...before } = saved;
    expect(parseSession(before)).toEqual(saved);
    expect(parseSession({ ...saved, flatView: "below" })).toEqual(saved);
  });

  it("gives the defaults for nothing, garbage or another version", () => {
    for (const raw of [null, undefined, "x", 42, [], {}, { ...saved, version: 4 }, { ...saved, version: "3" }]) {
      expect(parseSession(raw)).toEqual(DEFAULT_SESSION);
    }
    expect(DEFAULT_SESSION.project).toBeNull();
    expect(DEFAULT_SESSION.overlayTab).toBe("projects");
  });

  it("replaces only the invalid fields", () => {
    const s = parseSession({ ...saved, overlayTab: "nowhere", canvasView: 3, project: { id: "" }, extra: true });
    expect(s).toEqual({ ...saved, overlayTab: "projects", canvasView: "2d", project: null });
    expect(parseSession({ version: 3, settingsTab: "about" })).toEqual({ ...DEFAULT_SESSION, settingsTab: "about" });
    expect(parseSession({ ...saved, overlayTab: "mtextur" }).overlayTab).toBe("mtextur");
    expect(parseSession({ ...saved, steps: { p1: "flying" } }).steps).toEqual({});
    expect(parseSession({ ...saved, panes: { build: { canvas: 140 } } }).panes).toEqual({});
  });

  it("migrates version 2: the open project stays, another section becomes the remembered tab", () => {
    expect(parseSession(v2)).toEqual({ ...saved, overlayTab: "projects" });
    expect(parseSession({ ...v2, projects: { kind: "list" } })).toEqual({ ...saved, project: null, overlayTab: "projects" });
    expect(parseSession({ ...v2, section: "library" })).toEqual({ ...saved, project: null, overlayTab: "library" });
    expect(parseSession({ ...v2, section: "library", libraryTab: "textures" })).toMatchObject({ project: null, overlayTab: "textures" });
    expect(parseSession({ ...v2, section: "profile" })).toMatchObject({ project: null, overlayTab: "profile", profileSection: "pricing" });
    expect(parseSession({ ...v2, section: "settings" })).toMatchObject({ project: null, overlayTab: "settings", settingsTab: "about" });
    expect(parseSession({ ...v2, section: "nowhere" })).toMatchObject({ project: null, overlayTab: "projects" });
  });

  it("migrates version 1: the project's step from its tab, no panes", () => {
    expect(parseSession(v1)).toEqual({ ...saved, overlayTab: "projects", steps: { p1: "build" }, panes: {} });
    expect(parseSession({ ...v1, inspectorTab: "design" })).toEqual({ ...saved, overlayTab: "projects", inspectorTab: "parts", steps: { p1: "design" }, panes: {} });
    expect(parseSession({ ...v1, projects: { kind: "list" } }).steps).toEqual({});
  });

  it("keeps the step of the 50 most recent projects", () => {
    let steps: Session["steps"] = {};
    for (let i = 0; i < 60; i++) steps = withStep(steps, `p${i}`, "render");
    steps = withStep(steps, "p10", "build");
    expect(Object.keys(steps)).toHaveLength(50);
    expect(Object.keys(steps)[0]).toBe("p10");
    expect(steps.p10).toBe("build");
    expect(steps.p59).toBe("render");
    expect(steps.p0).toBeUndefined();
  });

  it("reopens a stored quote saved before pricing left the interface as its project, on the Parts tab", () => {
    expect(parseSession({ ...v1, projects: { kind: "quote", id: "p1", quoteId: "q1" }, inspectorTab: "quotes" }))
      .toEqual({ ...saved, overlayTab: "projects", inspectorTab: "parts", steps: { p1: "build" }, panes: {} });
    expect(parseSession({ ...v2, projects: { kind: "quote", id: "p1" }, inspectorTab: "quotes" })).toMatchObject({ project: { id: "p1" }, inspectorTab: "parts" });
  });

  it("remembers the former AI models section as Settings › AI models", () => {
    expect(parseSession({ ...v2, section: "models", settingsTab: "general" })).toMatchObject({ project: null, overlayTab: "settings", settingsTab: "models" });
  });

  it("saves the project, not its tab or step", () => {
    expect(sessionProject({ id: "p", tab: "checks", step: "drawing" })).toEqual({ id: "p" });
    expect(sessionProject(null)).toBeNull();
  });
});

describe("restoring the project", () => {
  async function store2() {
    let n = 0;
    const store = localProjectStore(memoryStorage(), () => new Date("2026-12-04T10:00:00Z"), () => `id${++n}`);
    const p = await store.create({ name: "Kitchen", customer: "", notes: "", design: projectOf(sampleDesign, "Kitchen") });
    return { store, p };
  }

  it("reopens the project on its tab and step, Design for a project without one", async () => {
    const { store, p } = await store2();
    expect(await restoreProject({ ...saved, project: { id: p.id } }, store)).toEqual({ id: p.id, tab: "similar", step: "design" });
    expect(await restoreProject({ ...saved, project: { id: p.id }, steps: { [p.id]: "render" } }, store)).toEqual({ id: p.id, tab: "similar", step: "render" });
  });

  it("gives none without a project, when it is gone or when the store fails", async () => {
    const { store, p } = await store2();
    expect(await restoreProject({ ...saved, project: null }, store)).toBeNull();
    expect(await restoreProject({ ...saved, project: { id: "gone" } }, store)).toBeNull();
    await store.remove(p.id);
    expect(await restoreProject({ ...saved, project: { id: p.id } }, store)).toBeNull();
    const failing = { get: () => Promise.reject(new Error("db")) };
    expect(await restoreProject({ ...saved, project: { id: "p" } }, failing)).toBeNull();
  });
});

describe("overlay tabs", () => {
  it("toggles a tab key and cycles round the tabs", () => {
    expect(toggledOverlay(null, "library", true)).toBe("library");
    expect(toggledOverlay("projects", "library", true)).toBe("library");
    expect(toggledOverlay("library", "library", true)).toBeNull();
    expect(toggledOverlay("projects", "projects", false)).toBe("projects");
    expect(cycledTab(OVERLAY_TABS, "settings", 1)).toBe("projects");
    expect(cycledTab(OVERLAY_TABS, "projects", -1)).toBe("settings");
    expect(cycledTab(OVERLAY_TABS, "library", 1)).toBe("textures");
  });
});

describe("session saver", () => {
  it("writes the latest state once after a pause, and at once on flush", async () => {
    const writes: Session[] = [];
    const s = sessionSaver((x) => void writes.push(x), DEFAULT_SESSION, 10);
    s.update({ overlayTab: "profile" });
    s.update({ profileSection: "boards" });
    s.update({ profileSection: "boards" });
    await new Promise((r) => setTimeout(r, 30));
    expect(writes).toEqual([{ ...DEFAULT_SESSION, overlayTab: "profile", profileSection: "boards" }]);
    s.update({ overlayTab: "settings" });
    s.flush();
    s.flush();
    expect(writes).toHaveLength(2);
    expect(s.current().overlayTab).toBe("settings");
  });
});

describe("window settings", () => {
  it("reopens on the same desktop unless turned off", () => {
    expect(parseWindowSettings(null)).toEqual({ sameDesktop: true });
    expect(parseWindowSettings({ sameDesktop: "no" })).toEqual({ sameDesktop: true });
    expect(parseWindowSettings({ sameDesktop: false })).toEqual({ sameDesktop: false });
  });
});
