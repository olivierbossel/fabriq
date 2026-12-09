import { describe, expect, it } from "vitest";
import { sampleProject } from "../sample-project";
import { localProjectStore } from "./projects";
import { DEFAULT_SESSION, parseSession, restoreProjectsView, sessionProjects, sessionSaver, type Session } from "./session";
import { parseWindowSettings } from "./window-settings";

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

const saved: Session = {
  version: 1,
  section: "projects",
  projects: { kind: "project", id: "p1" },
  inspectorTab: "similar",
  canvasView: "3d",
  profileSection: "pricing",
  settingsTab: "about",
};

describe("session document", () => {
  it("reads back what was saved", () => {
    expect(parseSession(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  });

  it("gives the defaults for nothing, garbage or another version", () => {
    for (const raw of [null, undefined, "x", 42, [], {}, { ...saved, version: 2 }, { ...saved, version: "1" }]) {
      expect(parseSession(raw)).toEqual(DEFAULT_SESSION);
    }
  });

  it("replaces only the invalid fields", () => {
    const s = parseSession({ ...saved, section: "nowhere", canvasView: 3, projects: { kind: "folder", id: "p1" }, extra: true });
    expect(s).toEqual({ ...saved, section: "projects", canvasView: "2d", projects: { kind: "list" } });
    expect(parseSession({ version: 1, settingsTab: "about" })).toEqual({ ...DEFAULT_SESSION, settingsTab: "about" });
  });

  it("reopens a stored quote saved before pricing left the interface as its project, on the Parts tab", () => {
    expect(parseSession({ ...saved, projects: { kind: "quote", id: "p1", quoteId: "q1" }, inspectorTab: "quotes" }))
      .toEqual({ ...saved, projects: { kind: "project", id: "p1" }, inspectorTab: "parts" });
  });

  it("opens the former AI models section as Settings › AI models", () => {
    expect(parseSession({ ...saved, section: "models", settingsTab: "general" })).toEqual({ ...saved, section: "settings", settingsTab: "models" });
    expect(parseSession({ ...saved, section: "settings", settingsTab: "models" }).settingsTab).toBe("models");
  });

  it("saves drawing intake as its project", () => {
    expect(sessionProjects({ kind: "intake", id: "p" })).toEqual({ kind: "project", id: "p" });
    expect(sessionProjects({ kind: "project", id: "p", tab: "checks" })).toEqual({ kind: "project", id: "p" });
  });
});

describe("restoring the projects view", () => {
  async function store2() {
    let n = 0;
    const store = localProjectStore(memoryStorage(), () => new Date("2026-12-04T10:00:00Z"), () => `id${++n}`);
    const p = await store.create({ name: "Kitchen", customer: "", notes: "", design: sampleProject.design });
    return { store, p };
  }

  it("reopens the project on its tab", async () => {
    const { store, p } = await store2();
    expect(await restoreProjectsView({ ...saved, projects: { kind: "project", id: p.id } }, store)).toEqual({ kind: "project", id: p.id, tab: "similar" });
  });

  it("falls back to the list when the project is gone", async () => {
    const { store, p } = await store2();
    expect(await restoreProjectsView({ ...saved, projects: { kind: "project", id: "gone" } }, store)).toEqual({ kind: "list" });
    await store.remove(p.id);
    expect(await restoreProjectsView({ ...saved, projects: { kind: "project", id: p.id } }, store)).toEqual({ kind: "list" });
  });

  it("falls back to the list when the store fails", async () => {
    const failing = { get: () => Promise.reject(new Error("db")) };
    expect(await restoreProjectsView({ ...saved, projects: { kind: "project", id: "p" } }, failing)).toEqual({ kind: "list" });
  });
});

describe("session saver", () => {
  it("writes the latest state once after a pause, and at once on flush", async () => {
    const writes: Session[] = [];
    const s = sessionSaver((x) => void writes.push(x), DEFAULT_SESSION, 10);
    s.update({ section: "profile" });
    s.update({ profileSection: "boards" });
    s.update({ profileSection: "boards" });
    await new Promise((r) => setTimeout(r, 30));
    expect(writes).toEqual([{ ...DEFAULT_SESSION, section: "profile", profileSection: "boards" }]);
    s.update({ section: "settings" });
    s.flush();
    s.flush();
    expect(writes).toHaveLength(2);
    expect(s.current().section).toBe("settings");
  });
});

describe("window settings", () => {
  it("reopens on the same desktop unless turned off", () => {
    expect(parseWindowSettings(null)).toEqual({ sameDesktop: true });
    expect(parseWindowSettings({ sameDesktop: "no" })).toEqual({ sameDesktop: true });
    expect(parseWindowSettings({ sameDesktop: false })).toEqual({ sameDesktop: false });
  });
});
