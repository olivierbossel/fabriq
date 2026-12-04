import { describe, expect, it } from "vitest";
import { sampleSwissWorkshop, createQuote } from "@timbr/engine";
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
  projects: { kind: "quote", id: "p1", quoteId: "q1" },
  inspectorTab: "quotes",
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
    const s = parseSession({ ...saved, section: "nowhere", canvasView: 3, projects: { kind: "quote", id: "p1" }, extra: true });
    expect(s).toEqual({ ...saved, section: "projects", canvasView: "2d", projects: { kind: "list" } });
    expect(parseSession({ version: 1, settingsTab: "about" })).toEqual({ ...DEFAULT_SESSION, settingsTab: "about" });
  });

  it("opens the former AI models section as Settings › AI models", () => {
    expect(parseSession({ ...saved, section: "models", settingsTab: "general" })).toEqual({ ...saved, section: "settings", settingsTab: "models" });
    expect(parseSession({ ...saved, section: "settings", settingsTab: "models" }).settingsTab).toBe("models");
  });

  it("saves drawing intake as its project", () => {
    expect(sessionProjects({ kind: "intake", id: "p" })).toEqual({ kind: "project", id: "p" });
    expect(sessionProjects({ kind: "project", id: "p", tab: "checks" })).toEqual({ kind: "project", id: "p" });
    expect(sessionProjects({ kind: "quote", id: "p", quoteId: "q" })).toEqual({ kind: "quote", id: "p", quoteId: "q" });
  });
});

describe("restoring the projects view", () => {
  async function storeWithQuote() {
    let n = 0;
    const store = localProjectStore(memoryStorage(), () => new Date("2026-12-04T10:00:00Z"), () => `id${++n}`);
    const p = await store.create({ name: "Kitchen", customer: "", notes: "", design: sampleProject.design });
    const other = await store.create({ name: "Wardrobe", customer: "", notes: "", design: sampleProject.design });
    const q = await store.createQuote(p.id, createQuote(sampleProject.design, sampleSwissWorkshop, { market: "CH", channel: "pro", now: "2026-12-04" }));
    return { store, p, other, q };
  }

  it("reopens the project on its tab, or the stored quote", async () => {
    const { store, p, q } = await storeWithQuote();
    expect(await restoreProjectsView({ ...saved, projects: { kind: "project", id: p.id } }, store)).toEqual({ kind: "project", id: p.id, tab: "quotes" });
    expect(await restoreProjectsView({ ...saved, projects: { kind: "quote", id: p.id, quoteId: q.id } }, store))
      .toEqual({ kind: "quote", id: p.id, quoteId: q.id });
  });

  it("falls back to the list when the project or quote is gone, or the quote is another project's", async () => {
    const { store, p, other, q } = await storeWithQuote();
    expect(await restoreProjectsView({ ...saved, projects: { kind: "project", id: "gone" } }, store)).toEqual({ kind: "list" });
    expect(await restoreProjectsView({ ...saved, projects: { kind: "quote", id: p.id, quoteId: "gone" } }, store)).toEqual({ kind: "list" });
    expect(await restoreProjectsView({ ...saved, projects: { kind: "quote", id: other.id, quoteId: q.id } }, store)).toEqual({ kind: "list" });
    await store.remove(p.id);
    expect(await restoreProjectsView({ ...saved, projects: { kind: "quote", id: p.id, quoteId: q.id } }, store)).toEqual({ kind: "list" });
  });

  it("falls back to the list when the store fails", async () => {
    const failing = { get: () => Promise.reject(new Error("db")), getQuote: () => Promise.reject(new Error("db")) };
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
