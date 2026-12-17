import type { CompanyProfileInput } from "@timbr/engine";
import type { ConnectedFolder, FoldersApi } from "../folders/api";
import { folderErrorCode, type FolderErrorCode } from "../folders/errors";
import { profileProblems } from "../profile-edit";
import type { ProfileStore } from "../profiles";
import { folderPlace, movedTo } from "../textures/folder-list";
import { copyKept, itemsPulled, replaceProfile, settingsApplied } from "./events";
import {
  clearMoved, copyAll, deleteItem, isCode, KINDS, keyOf, listAssets, listItems, look, readAsset, readIdentity, readItem, readMoved, writeAsset, writeIdentity, writeItem, writeMoved,
  type Found, type Kind, type SharedFiles, type SharedItem,
} from "./files";
import { UNSENT, type ItemStore, type LocalItem } from "./items";
import { openLock, type Access, type Lock, type LockHandle } from "./locks";
import { merge } from "./merge";
import type { Workspace, WorkspacesApi } from "./registry";
import { foreignKeys, parseSettingsData, sameSettings, servicesOf, sharesOf, stable, type SettingsData, type WorkspaceSettings } from "./settings";

/**
 * Keeps the open workspace and its folder in step. The app always works on the copy of this computer; a cycle takes
 * what is newer in the folder, then sends what changed here. Without the folder everything goes on, and is sent later.
 *
 * Changed on both sides: the profile and the settings are merged field by field (`merge.ts`); a project is kept twice,
 * mine as a copy; a change wins over a deletion; of the rest, mine is the next version.
 */

/** Versions kept in the folder. Those of the profile and the settings are all kept: they are the history. */
const KEPT: Partial<Record<Kind, number>> = { project: 20, texture: 3, job: 3, calibration: 3, keys: 3 };
/** A change soon after one's own last one takes its place in the history. */
const SAME_EDIT_MS = 10 * 60 * 1000;
const PARALLEL = 3;

export type Phase = "local" | "saved" | "saving" | "offline" | "newer" | "moved";

export interface SyncState {
  workspace: Workspace | null;
  folder: ConnectedFolder | null;
  phase: Phase;
  /** Why the folder could not be used last time. */
  error: FolderErrorCode | null;
  /** Changes not in the folder yet. */
  waiting: number;
  /** The folder has keys this computer cannot read: the password is not here, or was changed. */
  locked: boolean;
  /** The keys of this workspace have a password. */
  protected: boolean;
  /** Where the workspace was moved to by another computer (`phase` "moved"). */
  moved: string | null;
  /** Items read and to read, while a workspace is opened for the first time or goes to another folder. */
  progress: { done: number; total: number } | null;
}

export interface SyncDeps {
  registry: WorkspacesApi;
  items: ItemStore;
  folders: FoldersApi;
  profiles: Pick<ProfileStore, "getDraft" | "saveDraft" | "discardDraft" | "current" | "publish">;
  capture(): Promise<WorkspaceSettings>;
  apply(s: WorkspaceSettings): Promise<void>;
  deleteSecret(providerId: string): Promise<void>;
  /** Writes what is being edited. */
  settle(): Promise<void>;
  /** The profile is being typed in: it is not replaced now. */
  typing(): boolean;
  copyName(name: string, author: string): string;
  me: Lock;
  app: string;
  now?: () => Date;
}

const profileOf = (data: unknown): CompanyProfileInput => JSON.parse((data as { profile: string }).profile) as CompanyProfileInput;
/** Each computer numbers its own snapshots of the profile. */
const plainProfile = (p: CompanyProfileInput): CompanyProfileInput => ({ ...p, version: 0 }) as CompanyProfileInput;
const newId = () => crypto.randomUUID().replace(/-/g, "");

/** A connected folder, with paths inside it. */
export const filesOf = (f: FoldersApi, id: string): SharedFiles => ({
  list: (p) => f.list(id, p), read: (p) => f.read(id, p), create: (p, b) => f.create(id, p, b), replace: (p, b) => f.replace(id, p, b), delete: (p) => f.delete(id, p),
});

export type WorkspaceSync = ReturnType<typeof createSync>;

export function createSync(d: SyncDeps) {
  const now = d.now ?? (() => new Date());
  let state: SyncState = { workspace: null, folder: null, phase: "local", error: null, waiting: 0, locked: false, protected: false, moved: null, progress: null };
  const listeners = new Set<() => void>();
  const set = (p: Partial<SyncState>) => {
    state = { ...state, ...p };
    for (const l of listeners) l();
  };

  let queue: Promise<unknown> = Promise.resolve();
  const one = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.catch(() => {}).then(work);
    queue = next;
    return next;
  };

  const files = (): SharedFiles => {
    const id = state.folder?.id ?? state.workspace?.folder;
    if (!id) throw new Error("not_found: the workspace has no folder");
    return filesOf(d.folders, id);
  };

  /* Settings and keys ------------------------------------------------------------------------------ */

  const settingsBase = async (): Promise<SettingsData | null> => {
    const b = await d.items.base("settings", "main");
    return b === null ? null : parseSettingsData(JSON.parse(b));
  };
  const settingsHere = async (base: SettingsData | null): Promise<SettingsData> => ({
    name: state.workspace!.name, settings: await d.capture(), shares: await d.folders.shares.shared(base?.shares ?? []),
  });

  /** Puts settings in place, with the shares and folders they name; forgets keys that were for other addresses. */
  const placeSettings = async (next: SettingsData) => {
    const here = await d.capture();
    for (const id of foreignKeys(next.settings, [here])) await d.deleteSecret(id);
    await d.folders.shares.apply(next.shares);
    const locations = new Map((await d.folders.locations()).map((f) => [f.id, f]));
    for (const f of next.settings.textureFolders ?? []) {
      if (f.location.kind !== "smb" || (locations.has(f.id) && movedTo(f, locations.get(f.id)) === f)) continue;
      await d.folders.adopt(sharesOf({ textureFolders: [f] })[0]!);
    }
    for (const f of here.textureFolders ?? []) {
      if (next.settings.textureFolders && !next.settings.textureFolders.some((n) => n.id === f.id)) await d.folders.remove(f.id).catch(() => {});
    }
    await d.apply(next.settings);
    if (next.name && next.name !== state.workspace!.name) set({ workspace: await d.registry.update(state.workspace!.id, { name: next.name }) });
  };

  const keyPlaces = async () => {
    const s = await settingsHere(await settingsBase());
    return [servicesOf(s.settings), s.shares] as const;
  };
  const noPassword = (e: unknown) => isCode(e, "no_password") || isCode(e, "wrong_password");
  /** Puts the folder's keys on this computer, when it has their password. */
  const openKeys = async (sealed: string | null) => {
    set({ protected: !!sealed });
    if (!sealed) return set({ locked: false });
    try {
      await d.folders.keys.open(sealed, ...(await keyPlaces()));
      set({ locked: false });
      settingsApplied.emit(); // the services read again which keys there are
    } catch (e) {
      if (!noPassword(e)) throw e;
      set({ locked: true });
    }
  };

  /* From the folder -------------------------------------------------------------------------------- */

  /** The newest version that can be read, above the one here. */
  const newest = async (f: SharedFiles, x: Found, above: number): Promise<SharedItem | null> => {
    for (const n of x.numbers) {
      if (n <= above) return null;
      try {
        return await readItem(f, x.kind, x.id, n);
      } catch (e) {
        // Still being written, damaged, or just replaced by a newer one: looked at again in the next cycle.
        if (!isCode(e, "damaged") && folderErrorCode(e) !== "not_found") throw e;
      }
    }
    return null;
  };

  const pullSettings = async (item: SharedItem, l: LocalItem | undefined) => {
    const base = await settingsBase();
    const mine = base && (await settingsHere(base));
    const theirs = parseSettingsData(item.data);
    const next = mine && !sameSettings(mine, base) ? parseSettingsData(merge(base, mine, theirs)) : theirs;
    await placeSettings(next);
    await d.items.write("settings", "main", null, item.number, l?.changes ?? 0, JSON.stringify(theirs));
    // A service just added may have its key in the folder already.
    await openKeys(await d.items.base("keys", "main"));
  };

  const pullKeys = async (item: SharedItem, l: LocalItem | undefined) => {
    const sealed = (item.data as { sealed?: string | null } | null)?.sealed ?? null;
    if (l?.changed && (await d.folders.keys.hasPassword())) {
      try {
        const both = await d.folders.keys.seal(sealed, ...(await keyPlaces()));
        await openKeys(both);
        return await d.items.mark("keys", "main", item.number, UNSENT, both);
      } catch (e) {
        if (!noPassword(e)) throw e;
      }
    }
    await openKeys(sealed);
    await d.items.write("keys", "main", null, item.number, l?.changes ?? 0, sealed);
  };

  const pullProfile = async (item: SharedItem, l: LocalItem | undefined) => {
    const theirs = plainProfile(profileOf(item.data));
    if (profileProblems(theirs).length) throw new Error("damaged: the profile is not valid");
    const baseJson = await d.items.base("profile", "main");
    const base = baseJson === null ? null : (JSON.parse(baseJson) as CompanyProfileInput);
    const here = await d.items.read("profile", "main");
    const draft = await d.profiles.getDraft();
    const mine = here && plainProfile(profileOf(here.data));
    let next = theirs;
    if (mine && base && l?.changed) {
      next = merge(base, mine, theirs) as CompanyProfileInput;
      if (profileProblems(next).length) next = mine;
    }
    replaceProfile();
    if (!mine || stable(mine) !== stable(next)) await d.items.write("profile", "main", { profile: JSON.stringify(next) }, item.number, l?.changes ?? 0, JSON.stringify(theirs));
    if (stable(next) !== stable(theirs)) await d.items.mark("profile", "main", item.number, UNSENT, JSON.stringify(theirs));
    else if (mine && stable(mine) === stable(next)) await d.items.mark("profile", "main", item.number, here!.changes, JSON.stringify(theirs));
    if (draft) await d.profiles.saveDraft(merge(mine ?? theirs, plainProfile(draft.profile), next) as CompanyProfileInput, (await d.profiles.current())?.version ?? draft.basedOn);
  };

  /** Mine goes on under another name; its quotes are copies too. */
  const keepCopy = async (id: string) => {
    const mine = await d.items.read("project", id, true); // with its unsaved changes
    if (!mine) return;
    const data = structuredClone(mine.data) as { projects: Array<{ name: string }>; quotes: Array<{ id: string }> };
    data.projects[0]!.name = d.copyName(data.projects[0]!.name, d.me.name);
    for (const q of data.quotes) q.id = newId();
    const copy = newId();
    // Nothing is known of it yet, whatever the store calls that.
    await d.items.write("project", copy, data, 0, 0);
    await d.items.mark("project", copy, 0, UNSENT);
    itemsPulled.emit(new Set([keyOf("project", copy)]));
    copyKept.emit(data.projects[0]!.name);
  };

  /** Takes a newer version. False when it waits for the next cycle. */
  const pull = async (f: SharedFiles, x: Found, l: LocalItem | undefined): Promise<boolean> => {
    if (x.kind === "profile" && d.typing()) return false;
    const item = await newest(f, x, l?.number ?? 0);
    if (!item) return false;
    if (x.kind === "settings") await pullSettings(item, l);
    else if (x.kind === "keys") await pullKeys(item, l);
    else if (x.kind === "profile") await pullProfile(item, l);
    else {
      let at = l?.changes ?? 0;
      if (l?.changed || l?.draft) {
        const mine = l.gone ? null : await d.items.read(x.kind, x.id, true);
        at = mine?.changes ?? at;
        if (!item.deleted && mine && !l.draft && stable(mine.data) === stable(item.data)) {
          await d.items.mark(x.kind, x.id, item.number, mine.changes);
          return true;
        }
        if (mine && (item.deleted || x.kind !== "project")) {
          await d.items.mark(x.kind, x.id, item.number, UNSENT);
          return true;
        }
        if (mine) await keepCopy(x.id);
      }
      await d.items.write(x.kind, x.id, item.deleted ? null : item.data, item.number, at);
    }
    return true;
  };

  /* To the folder ---------------------------------------------------------------------------------- */

  /** My last version of the profile and the settings, and when that edit began. */
  const edits = new Map<Kind, { number: number; since: number }>();
  let assets: Map<string, number> | null = null;

  const create = async (f: SharedFiles, kind: Kind, id: string, x: Found | undefined, number: number, data: unknown, deleted = false) => {
    await writeItem(f, { app: d.app, kind, id, number, at: now().toISOString(), author: d.me.name, deleted, data });
    const drop = (n: number) => deleteItem(f, kind, id, n).catch(() => {}); // only room: tried again with the next version
    if (kind === "profile" || kind === "settings") {
      const last = edits.get(kind);
      const same = last && last.number === number - 1 && now().getTime() - last.since < SAME_EDIT_MS;
      edits.set(kind, { number, since: same ? last.since : now().getTime() });
      if (same) await drop(last.number);
    }
    const kept = KEPT[kind];
    if (kept) for (const n of (x?.numbers ?? []).filter((n) => n <= number - kept)) await drop(n);
  };

  const sendFiles = async (f: SharedFiles, list: readonly string[]) => {
    for (const sha of list) {
      assets ??= await listAssets(f);
      if (assets.has(sha)) continue;
      const bytes = await d.items.readFile(sha).catch(() => null);
      if (!bytes) continue; // not here yet either: it is in the folder, or on the computer that has it
      await writeAsset(f, sha, bytes, assets.get(sha));
      assets.set(sha, bytes.length);
    }
  };

  const push = async (f: SharedFiles, x: Found | undefined, l: LocalItem) => {
    const number = Math.max(x?.numbers[0] ?? 0, l.number) + 1;
    if (l.kind === "settings") {
      const base = await settingsBase();
      const mine = await settingsHere(base);
      if (base && l.number > 0 && sameSettings(mine, base)) return;
      await create(f, "settings", "main", x, number, mine);
      await d.items.write("settings", "main", null, number, l.changes, JSON.stringify(mine));
      if (!base || base.name !== mine.name) await writeIdentity(f, { id: state.workspace!.id, name: mine.name }, true);
      return;
    }
    if (l.kind === "keys") {
      const base = await d.items.base("keys", "main");
      if (state.locked || !(await d.folders.keys.hasPassword())) return; // they stay on this computer
      const sealed = await d.folders.keys.seal(base, ...(await keyPlaces()));
      if (sealed) await create(f, "keys", "main", x, number, { sealed });
      set({ protected: !!sealed });
      return d.items.mark("keys", "main", sealed ? number : l.number, l.changes, sealed);
    }
    if (l.gone) {
      if (l.number > 0) await create(f, l.kind, l.id, x, number, null, true);
      return d.items.mark(l.kind, l.id, l.number > 0 ? number : 0, l.changes);
    }
    const c = await d.items.read(l.kind, l.id);
    if (!c) return;
    if (l.kind === "profile") {
      const mine = plainProfile(profileOf(c.data));
      const base = await d.items.base("profile", "main");
      if (base !== null && l.number > 0 && stable(JSON.parse(base)) === stable(mine)) return d.items.mark("profile", "main", l.number, c.changes, base);
      await create(f, "profile", "main", x, number, { profile: JSON.stringify(mine) });
      return d.items.mark("profile", "main", number, c.changes, JSON.stringify(mine));
    }
    await sendFiles(f, c.files);
    await create(f, l.kind, l.id, x, number, c.data);
    await d.items.mark(l.kind, l.id, number, c.changes);
  };

  /* Cycle ------------------------------------------------------------------------------------------- */

  const localItems = async (): Promise<Map<string, LocalItem>> => {
    const list = await d.items.list();
    const out = new Map(list.map((l) => [keyOf(l.kind, l.id), l]));
    // The settings are kept outside: what they were when last in step tells whether they changed.
    const base = await settingsBase();
    const s = out.get("settings.main");
    const changed = !base || !s?.number || !sameSettings(await settingsHere(base), base);
    out.set("settings.main", { kind: "settings", id: "main", changes: s?.changes ?? 0, number: s?.number ?? 0, gone: false, changed });
    return out;
  };
  const toSend = (l: LocalItem) => l.changed && (l.kind !== "keys" || state.protected) && !(l.gone && l.number === 0);
  const inOrder = <T extends { kind: Kind }>(list: T[]): T[] => list.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
  const fails = (e: unknown) => ["offline", "auth", "denied", "full"].includes(folderErrorCode(e));

  const cycle = async (): Promise<void> => {
    const w = state.workspace;
    if (!w || !state.folder) return;
    const f = files();
    let local = await localItems();
    let newer = false;
    let error: FolderErrorCode | null = null;
    try {
      const { items: found, moved } = await look(f);
      if (moved) {
        // What changes here waits until this computer knows the new folder.
        return set({ phase: "moved", moved: await readMoved(f), error: null, waiting: [...local.values()].filter(toSend).length });
      }
      const isNewer = (x: Found) => x.numbers[0]! > (local.get(keyOf(x.kind, x.id))?.number ?? 0);
      const coming = inOrder([...found.values()].filter(isNewer));
      if (coming.length) {
        if (w.ready) await d.settle();
        local = await localItems();
        const pulled = new Set<string>();
        if (!w.ready) set({ progress: { done: 0, total: coming.length } });
        for (const x of coming) {
          const key = keyOf(x.kind, x.id);
          try {
            if (await pull(f, x, w.ready ? local.get(key) : unchanged(local.get(key)))) pulled.add(key);
          } catch (e) {
            if (isCode(e, "newer")) newer = true;
            else if (fails(e)) throw e;
            // One that cannot be used does not hold back the others; `busy:` ones come with the next cycle.
          }
          if (state.progress) set({ progress: { done: state.progress.done + 1, total: coming.length } });
        }
        if (pulled.size) itemsPulled.emit(pulled);
        local = await localItems();
      }
      if (w.ready) {
        // What is still newer in the folder is not written over.
        const damaged = (x: Found | undefined, l: LocalItem) => !!x && x.numbers[0]! > l.number;
        const outgoing = inOrder([...local.values()].filter(toSend));
        if (outgoing.length) set({ phase: "saving", waiting: outgoing.length });
        for (const l of outgoing) {
          const x = found.get(keyOf(l.kind, l.id));
          if (damaged(x, l) && (newer || (await newest(f, x!, l.number)))) continue;
          try {
            await push(f, x, l);
          } catch (e) {
            if (fails(e)) throw e;
            // Taken by someone else, or changed here meanwhile: the next cycle.
            if (!isCode(e, "exists") && !isCode(e, "busy")) error = folderErrorCode(e);
          }
        }
        local = await localItems();
      }
      const waiting = [...local.values()].filter(toSend).length;
      set({ phase: newer ? "newer" : waiting ? "saving" : "saved", error, waiting });
    } catch (e) {
      if (isCode(e, "newer")) return set({ phase: "newer" });
      set({ phase: "offline", error: folderErrorCode(e), waiting: [...(await localItems()).values()].filter(toSend).length });
      throw e;
    } finally {
      if (state.progress) set({ progress: null });
    }
  };
  /** Nothing made on this computer before the folder was read counts. */
  const unchanged = (l: LocalItem | undefined): LocalItem | undefined => l && { ...l, changed: false };

  /* Files that are not here yet ---------------------------------------------------------------------- */

  const fetching = new Map<string, Promise<boolean>>();
  const fetchFile = (sha: string): Promise<boolean> => {
    if (!state.folder) return Promise.resolve(false);
    const running = fetching.get(sha);
    if (running) return running;
    const work = readAsset(files(), sha).then((b) => d.items.writeFile(sha, b)).then(() => true, () => false).finally(() => fetching.delete(sha));
    fetching.set(sha, work);
    return work;
  };
  let filling: Promise<void> | null = null;
  const fillFiles = (): Promise<void> => (filling ??= (async () => {
    const todo = await d.items.missingFiles();
    const next = async (): Promise<void> => {
      const sha = todo.shift();
      if (sha === undefined || state.phase === "offline") return;
      await fetchFile(sha);
      return next();
    };
    await Promise.all(Array.from({ length: PARALLEL }, next));
  })().catch(() => {}).finally(() => {
    filling = null;
  }));

  /** The folder is this one from now on. */
  const use = async (folder: ConnectedFolder) => {
    const before = state.workspace!.folder;
    assets = null;
    set({ workspace: await d.registry.update(state.workspace!.id, { folder: folder.id }), folder, phase: "saving", error: null, moved: null });
    if (before && before !== folder.id) await d.folders.remove(before).catch(() => {});
  };

  const locks = new Set<() => Promise<void>>();
  /** How many times each project is open here. */
  const uses = new Map<string, number>();

  return {
    state: () => state,
    subscribe: (f: () => void) => {
      listeners.add(f);
      return () => void listeners.delete(f);
    },

    /** Reads which workspace is open and where its folder is. */
    start: () => one(async () => {
      const { active, list } = await d.registry.state();
      const workspace = list.find((w) => w.id === active) ?? null;
      const folder = workspace?.folder ? (await d.folders.locations().catch(() => [])).find((f) => f.id === workspace.folder) ?? null : null;
      set({ workspace, folder, phase: workspace?.folder ? (folder ? "saving" : "offline") : "local", error: workspace?.folder && !folder ? "not_found" : null, moved: null });
      if (!workspace?.ready) return;
      const sealed = await d.items.base("keys", "main").catch(() => null);
      const own = (await d.items.list().catch(() => [])).find((l) => l.kind === "keys");
      if (sealed && own?.changed) set({ protected: true, locked: !(await d.folders.keys.hasPassword()) });
      else await openKeys(sealed).catch(() => {});
    }),
    /** One look at the folder, both ways. Rejects when it does not answer. */
    sync: () => one(cycle),
    /** Whether something waits to be sent, and the state it is in. */
    pending: async (): Promise<string> => [...(await localItems()).values()].filter(toSend).map((l) => `${l.kind}.${l.id}.${l.changes}`).join(),
    fetchFile,
    fillFiles,

    /** Reads everything of a workspace opened on this computer for the first time. */
    open: () => one(async () => {
      if (!state.workspace || state.workspace.ready) return;
      if (!state.folder) throw new Error("not_found: the folder is not connected");
      await cycle();
      if (state.phase === "newer") throw new Error("newer: this workspace needs a newer Fabriq");
      if (state.phase === "moved") throw new Error(`moved:${state.moved ?? ""}`);
      set({ workspace: await d.registry.update(state.workspace.id, { ready: true }), phase: "saved" });
    }),
    /**
     * Keeps the workspace in a folder from now on, without one it was in before (there was none, it is lost, or the
     * workspace was moved here already). What the folder lacks is sent to it, above the numbers known here, so the
     * computers that come later see it as new.
     */
    place: (folder: ConnectedFolder) => one(async () => {
      const w = state.workspace!;
      const f = filesOf(d.folders, folder.id);
      if (!(await readIdentity(f))) await writeIdentity(f, { id: w.id, name: w.name });
      await clearMoved(f);
      const found = await listItems(f);
      for (const l of await d.items.list()) {
        const there = found.get(keyOf(l.kind, l.id))?.numbers[0] ?? 0;
        // The profile and the settings are sent when they differ from what they were when last in step: here, from nothing.
        const compared = l.kind === "profile" || l.kind === "settings";
        if (l.number <= there || (l.changed && !compared) || (l.gone && !there) || (l.kind === "keys" && state.locked)) continue;
        await d.items.mark(l.kind, l.id, l.number, UNSENT, l.kind === "keys" ? await d.items.base("keys", "main") : null);
      }
      await use(folder);
    }).then(() => one(cycle)),
    /**
     * Takes the workspace to another folder with its history. The old one stays as it is, with a note of where it went:
     * the other computers stop writing there. Rejects, with nothing changed, when either folder does not answer.
     */
    move: (folder: ConnectedFolder) => one(async () => {
      const w = state.workspace!;
      const before = state.folder!;
      const [from, to] = [files(), filesOf(d.folders, folder.id)];
      await cycle();
      if (state.phase === "newer") throw new Error("newer: this workspace needs a newer Fabriq");
      if (state.phase === "moved") throw new Error(`moved:${state.moved ?? ""}`);
      const asset = (sha: string) => d.items.readFile(sha);
      try {
        set({ phase: "saving", progress: { done: 0, total: 0 } });
        await copyAll(from, to, { asset, onStep: (done, total) => set({ progress: { done, total } }) });
        await writeIdentity(to, { id: w.id, name: state.workspace!.name }, true);
        await clearMoved(to);
        try {
          await writeMoved(from, folderPlace(folder));
          await copyAll(from, to, { asset }); // what others sent until then
        } catch (e) {
          await clearMoved(from).catch(() => {});
          await writeMoved(to, folderPlace(before)).catch(() => {});
          throw e;
        }
        await use(folder);
      } catch (e) {
        set({ phase: "saved" });
        throw e;
      } finally {
        set({ progress: null });
      }
    }).then(() => one(cycle)),
    /** The share the folder is on was changed or removed: finds the folder again. */
    folderMoved: () => one(async () => {
      if (!state.workspace?.folder) return;
      const folder = (await d.folders.locations()).find((f) => f.id === state.workspace!.folder) ?? null;
      set({ folder, ...(folder ? {} : { phase: "offline" as const, error: "not_found" as const }) });
      if (folder) await cycle();
    }),
    rename: (name: string) => one(async () => {
      set({ workspace: await d.registry.update(state.workspace!.id, { name }) });
      await cycle().catch(() => {});
    }),

    /** Gives the keys a password, or another one; they go to the folder encrypted with it. */
    setPassword: (password: string) => one(async () => {
      if (state.folder) await cycle();
      const l = (await d.items.list()).find((x) => x.kind === "keys");
      const sealed = await d.folders.keys.seal(await d.items.base("keys", "main"), ...(await keyPlaces()), password);
      await d.items.write("keys", "main", null, l?.number ?? 0, l?.changes ?? 0, sealed);
      await d.items.mark("keys", "main", l?.number ?? 0, UNSENT, sealed);
      set({ protected: true, locked: false });
      await cycle();
    }),
    /** Opens the keys with the password just typed. `wrong_password:`. */
    unlock: (password: string) => one(async () => {
      if (state.workspace?.ready) await cycle().catch(() => {}); // the newest keys
      const sealed = await d.items.base("keys", "main");
      if (!sealed) return;
      await d.folders.keys.open(sealed, ...(await keyPlaces()), password);
      await d.items.touch("keys"); // keys only this computer has go to the folder
      set({ locked: false });
      settingsApplied.emit();
      // At once: later, these keys could be older than a colleague's and go over them.
      if (state.workspace?.ready) await cycle().catch(() => {});
    }),
    keysChanged: () => one(() => d.items.touch("keys")),

    /** The versions of the profile or the settings in the folder, newest first. */
    versions: async (kind: "profile" | "settings"): Promise<number[]> => (await listItems(files())).get(keyOf(kind, "main"))?.numbers ?? [],
    version: (kind: "profile" | "settings", number: number): Promise<SharedItem> => readItem(files(), kind, "main", number),
    /** Puts an earlier version in use; it becomes the newest. */
    restore: (item: SharedItem) => one(async () => {
      if (item.kind === "settings") await placeSettings(parseSettingsData(item.data));
      else {
        const p = profileOf(item.data);
        if (profileProblems(p).length) throw new Error("damaged: the version is not valid");
        await d.settle();
        replaceProfile();
        await d.profiles.discardDraft();
        await d.profiles.publish(p, "");
        itemsPulled.emit(new Set(["profile.main"]));
      }
      await cycle().catch(() => {});
    }),

    /** Says who has a project open; `onChange` when that changes. Alone, or without a folder, it is always this computer. */
    openProject: async (id: string, onChange: (a: Access) => void): Promise<LockHandle> => {
      if (!state.folder) return { access: () => ({ kind: "edit" }), takeOver: async () => {}, check: async () => {}, close: async () => {} };
      uses.set(id, (uses.get(id) ?? 0) + 1);
      const lock = await openLock(files(), id, d.me, (a) => {
        // Freed: first what the other one did.
        if (a.kind === "edit") void one(cycle).catch(() => {}).finally(() => onChange(a));
        else onChange(a);
      });
      const close = async () => {
        if (!locks.delete(close)) return;
        const left = (uses.get(id) ?? 1) - 1;
        uses.set(id, left);
        // Closed and opened again at once: the lock is the next one's already.
        await lock.close(left > 0).catch(() => {});
      };
      locks.add(close);
      return { ...lock, close };
    },
    /** The window goes to another workspace: the others can edit at once. */
    closeProjects: async (): Promise<void> => void (await Promise.all([...locks].map((close) => close()))),
  };
}
