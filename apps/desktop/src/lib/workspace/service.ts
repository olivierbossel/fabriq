import { readProjectFile } from "@timbr/project-file";
import { initialLocale, loadedMessages, loadMessages } from "../../i18n/locales";
import { foldersApi, type ConnectedFolder } from "../folders/api";
import { askToLeave } from "../leave";
import { flushPendingSaves } from "../pending-saves";
import { platform } from "../platform";
import type { ProjectSummary } from "../projects";
import { refreshTextures } from "../textures/service";
import { APP_VERSION } from "../version";
import { files, itemsPulled, keysTouched, leaving, settingsTouched, sharesTouched } from "./events";
import { folderNameOf, readIdentity, readMoved, writeIdentity } from "./files";
import { items } from "./items";
import { applySettings, captureSettings, readWorkspaceFile, rememberModels, writeWorkspaceFile } from "./places";
import { buildWorkspaceFile, restoreTextures } from "../project-files";
import { registry, type Workspace } from "./registry";
import { parseWorkspaceSettings } from "./settings";
import { createSync, filesOf, type WorkspaceSync } from "./sync";

/**
 * The open workspace of this window: made once, before the first screen, and kept in step while the window is open. Going
 * to another workspace loads the window again, so nothing of this one stays in memory.
 */

/** Looks here for changes to send; a change goes once nothing more changed since the last look. */
const LOOK_MS = 2500;
/** Looks in the folder for changes of others; less often while the window is hidden. */
const EVERY_MS = 10_000;
const HIDDEN_MS = 60_000;
/** Changes that never stop are sent at least this often. */
const LATEST_MS = 30_000;
const TYPING_MS = 5000;
const OF_SETTINGS = "timbr.settings-of";

let started: Promise<WorkspaceSync> | null = null;

/** Who this computer is in locks: a name for people, an id that stays. */
async function computer(): Promise<{ computer: string; name: string }> {
  const name = await foldersApi.userName().catch(() => "");
  const stored = (await platform.readSettings("computer").catch(() => null)) as { id?: unknown } | null;
  if (typeof stored?.id === "string") return { computer: stored.id, name };
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  await platform.writeSettings("computer", { id }).catch(() => {});
  return { computer: id, name };
}

let typed = 0;
const inProfile = () => document.activeElement instanceof HTMLElement && document.activeElement.matches("input, textarea") && !!document.activeElement.closest("[data-profile]");

export function workspace(): Promise<WorkspaceSync> {
  started ??= (async () => {
    await loadMessages(initialLocale());
    const sync = createSync({
      registry, items, folders: foldersApi, profiles: platform.profiles, capture: captureSettings, apply: applySettings, deleteSecret: platform.deleteSecret,
      settle: async () => void (await flushPendingSaves()),
      typing: () => Date.now() - typed < TYPING_MS && inProfile(),
      copyName: (name, author) => loadedMessages(initialLocale())!.workspace.copyOf(name, author),
      projectFile: { build: buildWorkspaceFile, read: readProjectFile, textures: restoreTextures },
      me: await computer(), app: APP_VERSION,
    });
    await sync.start();
    await ownSettings(sync.state().workspace);
    files.fetch = sync.fetchFile;
    return sync;
  })();
  return started;
}

/** Language, theme and the CSV format are kept once for all workspaces: puts back those this one was left with. */
async function ownSettings(w: Workspace | null): Promise<void> {
  if (!w) return;
  const of = localStorage.getItem(OF_SETTINGS);
  if (of !== null && of !== w.id) {
    const { left } = await readWorkspaceFile();
    if (left) {
      const { locale, theme, csv, watchDownloads } = parseWorkspaceSettings(left);
      await applySettings({ locale, theme, csv, watchDownloads });
    }
  }
  localStorage.setItem(OF_SETTINGS, w.id);
}

const FRESH_MS = 3000;
/** The projects with what colleagues just made, when the folder answers soon; those known here otherwise. */
export async function freshProjects(): Promise<ProjectSummary[]> {
  const sync = await workspace();
  if (sync.state().workspace?.ready && sync.state().folder) {
    await Promise.race([sync.sync().catch(() => {}), new Promise((r) => setTimeout(r, FRESH_MS))]);
  }
  return platform.projects.list();
}

const SEND_MS = 5000;
/** What was just saved goes to the folder when it answers soon; otherwise at the next launch. */
export async function sendBeforeClosing(): Promise<void> {
  const sync = await workspace();
  if (!sync.state().workspace?.ready || !sync.state().folder || !(await sync.pending().catch(() => ""))) return;
  await Promise.race([sync.sync().catch(() => {}), new Promise((r) => setTimeout(r, SEND_MS))]);
}

/** Keeps a ready workspace in step; returns how to stop. */
export function follow(sync: WorkspaceSync): () => void {
  let stopped = false;
  let last = { pending: "", sent: Date.now(), looked: 0 };
  let busy = false;
  const cycle = async () => {
    last.looked = Date.now();
    await sync.sync().catch(() => {});
    void sync.fillFiles();
  };
  const look = async (now = false) => {
    if (stopped || busy || leaving.now || !sync.state().folder) return;
    busy = true;
    try {
      const pending = await sync.pending();
      const due = pending !== "" && (now || pending === last.pending || Date.now() - last.sent > LATEST_MS);
      if (due) last.sent = Date.now();
      if (pending === "") last.sent = Date.now();
      last.pending = pending;
      if (due || now || Date.now() - last.looked >= (document.hidden ? HIDDEN_MS : EVERY_MS)) await cycle();
    } catch {
      // The store is busy or closing: the next look.
    } finally {
      busy = false;
    }
  };
  const soon = () => void look(true);
  const onType = () => {
    typed = Date.now();
  };
  const timer = setInterval(() => void look(), LOOK_MS);
  const stops = [
    keysTouched.on(() => void sync.keysChanged().catch(() => {})),
    sharesTouched.on(() => void sync.folderMoved().catch(() => {})),
    settingsTouched.on(() => {
      last.pending = "";
    }),
    itemsPulled.on((keys) => {
      if ([...keys].some((k) => k.startsWith("texture."))) void refreshTextures().catch(() => {});
    }),
  ];
  window.addEventListener("focus", soon);
  window.addEventListener("blur", soon);
  window.addEventListener("keydown", onType, true);
  // Models downloaded before the workspace knew about them.
  void platform.localModels.installed().then((l) => rememberModels(l.map((m) => m.spec.id))).catch(() => {});
  soon();
  return () => {
    stopped = true;
    clearInterval(timer);
    stops.forEach((f) => f());
    window.removeEventListener("focus", soon);
    window.removeEventListener("blur", soon);
    window.removeEventListener("keydown", onType, true);
  };
}

/* Going from one workspace to another -------------------------------------------------------------- */

/** Writes everything, sends it when the folder answers, then loads the window with another workspace (null: none). */
export async function goTo(id: string | null): Promise<void> {
  if (!(await askToLeave())) return;
  const sync = await workspace();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  await new Promise((r) => setTimeout(r, 50)); // the field's change reaches the screen's state
  const block = await flushPendingSaves();
  if (block) throw new Error(`unsaved:${block}`);
  if (sync.state().workspace?.ready) {
    await writeWorkspaceFile({ left: await captureSettings() });
    if (sync.state().folder) await sync.sync().catch(() => {}); // what is not sent now is sent when it is open again
  }
  await sync.closeProjects();
  leaving.now = true;
  try {
    await registry.activate(id);
  } catch (e) {
    leaving.now = false;
    throw e;
  }
  window.location.reload();
}

/** Opens the workspace a folder holds. `empty:` when it holds none, `newer:`, `damaged:`. */
export async function openFolder(folder: ConnectedFolder): Promise<void> {
  if (!(await askToLeave())) return;
  const w = await readIdentity(filesOf(foldersApi, folder.id));
  if (!w) {
    await foldersApi.remove(folder.id).catch(() => {});
    throw new Error("empty: there is no workspace in this folder");
  }
  const moved = await readMoved(filesOf(foldersApi, folder.id));
  if (moved !== null) {
    await foldersApi.remove(folder.id).catch(() => {});
    throw new Error(`moved:${moved}`);
  }
  const known = (await registry.state()).list.find((x) => x.id === w.id);
  // Known already: its copy here goes on from where it was, in the folder just chosen.
  await registry.add({ id: w.id, name: w.name, folder: folder.id });
  if (known?.folder && known.folder !== folder.id) await foldersApi.remove(known.folder).catch(() => {});
  await goTo(w.id);
}

/**
 * The folder for a workspace: the one chosen when it is empty or holds this very workspace (`id`), else one of its own
 * inside. `taken:` when it holds another workspace.
 */
async function ownFolder(folder: ConnectedFolder, name: string, id?: string): Promise<{ folder: ConnectedFolder; holds: boolean }> {
  const holds = async (f: ConnectedFolder) => {
    const w = await readIdentity(filesOf(foldersApi, f.id));
    if (w && w.id !== id) throw new Error("taken: there is a workspace in this folder already");
    return !!w;
  };
  if (await holds(folder)) return { folder, holds: true };
  const inside = (await foldersApi.list(folder.id, "")).filter((x) => !x.name.startsWith(".") && x.name.toLowerCase() !== "desktop.ini" && x.name.toLowerCase() !== "thumbs.db");
  if (inside.length === 0) return { folder, holds: false };
  const own = await foldersApi.enter(folder.id, folderNameOf(name));
  return { folder: own, holds: await holds(own) };
}

/** Makes a workspace in a folder and opens it. */
export async function createIn(folder: ConnectedFolder, name: string): Promise<void> {
  if (!(await askToLeave())) return;
  const { folder: own } = await ownFolder(folder, name);
  const w = await registry.add({ name, folder: own.id });
  await writeIdentity(filesOf(foldersApi, own.id), { id: w.id, name: w.name });
  await registry.update(w.id, { ready: true }); // there is nothing to read yet
  await goTo(w.id);
}

/**
 * Keeps the open workspace in this folder from now on: its first one, or another one, where everything goes along. A
 * folder that holds it already (moved there from another computer, or by hand) is simply used.
 * `lost`: the folder it is in does not answer, and the copy of this computer is enough.
 */
export async function placeIn(folder: ConnectedFolder, lost = false): Promise<void> {
  const sync = await workspace();
  const { id, name, folder: before } = sync.state().workspace!;
  try {
    const own = await ownFolder(folder, name, id);
    const there = own.holds && (await readMoved(filesOf(foldersApi, own.folder.id))) === null;
    // It may answer again by now: then nothing is left behind.
    const gone = !sync.state().folder || (lost && (await sync.sync().then(() => false, () => true)));
    await (there || gone ? sync.place(own.folder) : sync.move(own.folder));
  } catch (e) {
    const used = sync.state().workspace!.folder;
    if (folder.id !== before && folder.id !== used) await foldersApi.remove(folder.id).catch(() => {});
    throw e;
  }
}
