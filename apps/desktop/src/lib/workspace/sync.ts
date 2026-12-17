import type { CompanyProfileInput } from "@timbr/engine";
import { sha256Hex, type ProjectFileContents } from "@timbr/project-file";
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
import { contentOf, withFile, type ProjectContent } from "./project-content";
import { dropCopies, folderOf, projectFileIn, projectPath, removeProject, sameFile, settle, stampOf, writeCopies, type ProjectFile } from "./project-folder";
import { lockHolder, openLock, type Access, type Lock, type LockHandle } from "./locks";
import { merge } from "./merge";
import type { Workspace, WorkspacesApi } from "./registry";
import { foreignKeys, parseSettingsData, sameSettings, servicesOf, sharesOf, stable, type SettingsData, type WorkspaceSettings } from "./settings";

/**
 * Keeps the open workspace and its folder in step. The app always works on the copy of this computer; a cycle takes
 * what is newer in the folder, then sends what changed here. Without the folder everything goes on, and is sent later.
 *
 * Changed on both sides: the profile and the settings are merged field by field (`merge.ts`); a project is kept twice,
 * mine as a copy; a change wins over a deletion; of the rest, mine is the next version.
 *
 * A project is sent as its record, then as the file in its folder (`project-folder.ts`). The record comes first: its
 * number decides between two people saving at once. The one before it is dropped once the file is written, so a file that
 * matches the older one is a save cut short, and a file that matches none was put there by hand: that one counts.
 */

/** Versions kept in the folder (of a project only the last, once its file is written). Those of the profile and the settings are all kept: they are the history. */
const KEPT: Partial<Record<Kind, number>> = { texture: 3, job: 3, calibration: 3, keys: 3 };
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
  projectFile: {
    /** The bytes of a project's `.timbr`, the same for the same project and `at`. Rejects for a design that is not valid. */
    build(c: ProjectContent, asset: (sha: string) => Promise<Uint8Array | null>, at: string, origin: { id: string; workspace: string }): Promise<Uint8Array>;
    read(bytes: Uint8Array): Promise<ProjectFileContents>;
    /** Adds the textures it carries that are not here. */
    textures(c: ProjectFileContents): Promise<unknown>;
  };
  me: Lock;
  app: string;
  now?: () => Date;
}

const profileOf = (data: unknown): CompanyProfileInput => JSON.parse((data as { profile: string }).profile) as CompanyProfileInput;
/** Each computer numbers its own snapshots of the profile. */
const plainProfile = (p: CompanyProfileInput): CompanyProfileInput => ({ ...p, version: 0 }) as CompanyProfileInput;
/** What is known of a project's folder since it was last in step (its item's `base`). */
interface Kept {
  file: ProjectFile | null;
  /** The drawings and renders in its file. */
  assets: string[];
  /** When it was sent. */
  at: string;
  /** Not yet: the file, or the deletion of the folder, still has to follow the record. */
  written: boolean;
  /** Files Fabriq wrote before and that are not of the project any more, from the project's folder. */
  drop: string[];
  removed?: boolean;
  /** How the file looked when it was last read or written. */
  seen?: string | null;
}
const shasOf = (data: unknown): string[] => ((data as { project_assets?: Array<{ sha256: string }> } | null)?.project_assets ?? []).map((a) => a.sha256);
/** A project's rows without what its record adds. */
const rowsOf = (data: unknown): unknown => {
  if (!data || typeof data !== "object") return data;
  const { file: _, ...rows } = data as { file?: unknown };
  return rows;
};

const newId = () => crypto.randomUUID().replace(/-/g, "");

/** A connected folder, with paths inside it. */
export const filesOf = (f: FoldersApi, id: string): SharedFiles => ({
  list: (p) => f.list(id, p), read: (p) => f.read(id, p), create: (p, b) => f.create(id, p, b), replace: (p, b) => f.replace(id, p, b), delete: (p) => f.delete(id, p),
  makeDir: (p) => f.makeDir(id, p), rename: (a, b) => f.rename(id, a, b), removeDir: (p) => f.removeDir(id, p),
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

  /* Project folders -------------------------------------------------------------------------------- */

  /** By project; read once from the store. */
  let keeps: Map<string, Kept> | null = null;
  const kept = async (): Promise<Map<string, Kept>> => {
    if (keeps) return keeps;
    const out = new Map<string, Kept>();
    for (const l of await d.items.list()) {
      const b = l.kind === "project" && l.number > 0 ? await d.items.base("project", l.id) : null;
      if (b) out.set(l.id, JSON.parse(b) as Kept);
    }
    return (keeps = out);
  };
  const keep = async (id: string, k: Kept | null, number: number, changes: LocalItem["changes"]) => {
    const all = await kept();
    if (k) all.set(id, k);
    else all.delete(id);
    await d.items.mark("project", id, number, changes, k && JSON.stringify(k));
  };
  const local1 = async (id: string) => (await d.items.list()).find((l) => l.kind === "project" && l.id === id);

  /** The project files whose drawings and renders are here already. */
  const unpacked = new Map<string, string>();
  const unpack = async (f: SharedFiles, id: string, k: Kept): Promise<void> => {
    if (!k.file || unpacked.get(id) === k.file.sha256) return;
    const c = await d.projectFile.read(await f.read(k.file.path));
    for (const a of c.assets) await d.items.writeFile(a.sha256, a.bytes);
    unpacked.set(id, k.file.sha256);
  };
  /** Brings a file from the project file that has it, else from `assets/`. */
  const bring = async (f: SharedFiles, sha: string): Promise<void> => {
    for (const [id, k] of await kept()) {
      if (!k.assets.includes(sha)) continue;
      await unpack(f, id, k).catch(() => {});
      if (await d.items.readFile(sha).then(() => true, () => false)) return;
    }
    await d.items.writeFile(sha, await readAsset(f, sha));
  };
  const assetBytes = (f: SharedFiles) => async (sha: string): Promise<Uint8Array | null> => {
    const here = () => d.items.readFile(sha).catch(() => null);
    const b = await here();
    if (b) return b;
    await bring(f, sha).catch((e) => {
      if (fails(e)) throw e;
    });
    return here(); // nothing: it is only on the computer that added it
  };

  const pushProject = async (f: SharedFiles, x: Found | undefined, l: LocalItem, number: number): Promise<void> => {
    const before = (await kept()).get(l.id) ?? null;
    const at = now().toISOString();
    if (l.gone) {
      if (l.number > 0) await create(f, "project", l.id, x, number, null, true);
      const left = l.number > 0 && before?.file ? { ...before, written: false, removed: true } : null;
      await keep(l.id, left, l.number > 0 ? number : 0, l.changes);
      return finish(f, l.id, x);
    }
    const c = await d.items.read("project", l.id);
    if (!c) return;
    const content = contentOf(c.data);
    const bytes = assetBytes(f);
    const built = await d.projectFile.build(content, bytes, at, { id: l.id, workspace: state.workspace!.id }).catch((e) => {
      if (fails(e)) throw e;
      return null; // a design from long ago that is not valid: its record keeps it as it is
    });
    if (!built) {
      await sendFiles(f, c.files);
      await create(f, "project", l.id, x, number, { ...(c.data as object), file: before?.file ?? undefined });
      return keep(l.id, { file: before?.file ?? null, assets: [], at, written: true, drop: [], seen: before?.seen }, number, c.changes);
    }
    const place = await settle(f, content.name, content.createdAt, before?.file ?? null, now());
    let copies: Awaited<ReturnType<typeof writeCopies>> | null = null;
    let file: ProjectFile;
    try {
      copies = await writeCopies(f, place.folder, content.assets, bytes, before?.file?.files ?? []);
      file = { path: projectPath(place.folder), name: place.name, sha256: await sha256Hex(built), size: built.length, files: copies.files };
      await create(f, "project", l.id, x, number, { ...(c.data as object), file });
    } catch (e) {
      if (copies) await dropCopies(f, place.folder, copies.made);
      await place.undo();
      throw e;
    }
    const old = before?.file && before.file.path.slice(folderOf(before.file).length + 1);
    const drop = [...(before?.drop ?? []), ...copies.gone.map((g) => g.path), ...(old ? [old] : [])]
      .filter((p) => !file.files.some((k) => sameFile(k.path, p)) && `${place.folder}/${p}` !== file.path);
    await keep(l.id, { file, assets: content.assets.map((a) => a.sha256), at, written: false, drop }, number, c.changes);
    unpacked.set(l.id, file.sha256);
    await finish(f, l.id, x, built).catch((e) => {
      // Open somewhere on Windows: written in a later cycle, nothing else waits for it.
      throw isCode(e, "denied") ? new Error("failed: the project file is in use") : e;
    });
  };

  /** Writes the file of a project whose record is in the folder, and drops what was there before it. */
  const finish = async (f: SharedFiles, id: string, x: Found | undefined, built?: Uint8Array): Promise<void> => {
    const k = (await kept()).get(id);
    if (!k || k.written || !k.file) return;
    const l = await local1(id);
    if (!l) return;
    const same = l.changed ? UNSENT : l.changes;
    if (k.removed) {
      await removeProject(f, k.file);
      await keep(id, null, l.number, same);
    } else {
      let bytes = built;
      if (!bytes) {
        const c = l.gone || l.changed ? null : await d.items.read("project", id);
        if (!c) return; // the next version brings its own file
        bytes = await d.projectFile.build(contentOf(c.data), assetBytes(f), k.at, { id, workspace: state.workspace!.id });
        if ((await sha256Hex(bytes)) !== k.file.sha256) return keep(id, k, l.number, UNSENT);
      }
      const folder = folderOf(k.file);
      // Only its capitals changed: to Windows and macOS the old file is the new one, and must not be deleted after it.
      const again = k.drop.find((p) => sameFile(`${folder}/${p}`, k.file!.path));
      if (again) await f.rename(`${folder}/${again}`, k.file.path).catch(() => {});
      await f.replace(k.file.path, bytes);
      for (const p of k.drop) if (p !== again) await f.delete(`${folder}/${p}`).catch(() => {});
      await keep(id, { ...k, written: true, drop: [], seen: await stampOf(f, k.file.path) }, l.number, same);
      for (const dir of ["Drawings", "Renders"]) if (k.drop.length) await f.removeDir(`${folder}/${dir}`).catch(() => {});
    }
    for (const n of x?.numbers ?? []) if (n < l.number) await deleteItem(f, "project", id, n).catch(() => {});
  };

  /**
   * Whether the project's file was changed by hand (put back from a backup, worked on elsewhere): then the project is
   * what it says. Called when the project is opened here to be edited.
   */
  const inspect = async (id: string): Promise<void> => {
    const k = (await kept()).get(id);
    if (!state.folder || !state.workspace?.ready || !k?.file || !k.written) return;
    const f = files();
    const seen = await stampOf(f, k.file.path);
    if (seen === null || seen === k.seen) return; // moved or deleted by hand: the next save writes it again
    const bytes = await f.read(k.file.path);
    const sha = await sha256Hex(bytes);
    await d.settle();
    const l = await local1(id);
    if (!l || l.gone) return;
    if (sha !== k.file.sha256) {
      const numbers = (await listItems(f)).get(keyOf("project", id))?.numbers ?? [];
      if (numbers[0] !== l.number) return; // someone has just saved it
      for (const n of numbers.slice(1)) {
        const older = await readItem(f, "project", id, n).catch(() => null);
        if (older && projectFileIn(older.data)?.sha256 === sha) return; // a save cut short
      }
      const c = await d.projectFile.read(bytes).catch(() => null);
      if (!c) return;
      if (l.changed || l.draft) await keepCopy(id);
      const mine = await d.items.read("project", id, true);
      if (!mine) return;
      const next = { ...k, seen };
      await d.items.write("project", id, withFile(mine.data, c, now().toISOString()), l.number, mine.changes, JSON.stringify(next));
      for (const a of c.assets) await d.items.writeFile(a.sha256, a.bytes);
      await d.projectFile.textures(c).catch(() => {});
      await keep(id, next, l.number, UNSENT);
      itemsPulled.emit(new Set([keyOf("project", id)]));
      return;
    }
    await keep(id, { ...k, seen }, l.number, l.changed ? UNSENT : l.changes);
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
      const data = item.deleted ? null : rowsOf(item.data);
      const project = x.kind === "project";
      const file = project ? projectFileIn(item.data) : null;
      const had = project ? (await kept()).get(x.id) : undefined;
      // Without a file it is from before project folders, or cannot have one: known by its version.
      const next: Kept | null = file || (project && !item.deleted && (item.v ?? 1) > 1) ? { file, assets: file ? shasOf(data) : [], at: item.at, written: true, drop: [] } : null;
      const mark = (changes: LocalItem["changes"], k: Kept | null | undefined) => (project ? keep(x.id, k ?? null, item.number, changes) : d.items.mark(x.kind, x.id, item.number, changes));
      if (l?.changed || l?.draft) {
        const mine = l.gone ? null : await d.items.read(x.kind, x.id, true);
        at = mine?.changes ?? at;
        // As last saved here: only the number is new, and unsaved changes stay.
        const saved = l.draft ? await d.items.read(x.kind, x.id) : mine;
        if (data && saved && stable(saved.data) === stable(data)) {
          await mark(saved.changes, next);
          return true;
        }
        if (mine && (item.deleted || !project)) {
          await mark(UNSENT, had && { ...had, written: true });
          return true;
        }
        if (mine) await keepCopy(x.id);
      }
      await d.items.write(x.kind, x.id, data, item.number, at, next && JSON.stringify(next));
      if (project) {
        if (next) (await kept()).set(x.id, next);
        else (await kept()).delete(x.id);
      }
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
    const most = KEPT[kind];
    if (most) for (const n of (x?.numbers ?? []).filter((n) => n <= number - most)) await drop(n);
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
    if (l.kind === "project") return pushProject(f, x, l, number);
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
        // Projects from before project folders get theirs, once: the first computer that comes does it.
        const all = await kept();
        const without = (l: LocalItem) => l.kind === "project" && !l.gone && l.number > 0 && !all.has(l.id) && found.get(keyOf(l.kind, l.id))?.numbers[0] === l.number;
        const outgoing = inOrder([...local.values()].filter((l) => toSend(l) || without(l)));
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
        for (const [id, k] of all) {
          const l = k.written ? null : local.get(keyOf("project", id));
          const x = found.get(keyOf("project", id));
          if (!l || outgoing.includes(l) || (x?.numbers[0] ?? 0) > l.number) continue;
          await finish(f, id, x).catch((e) => {
            if (isCode(e, "offline")) throw e;
            error = folderErrorCode(e);
          });
        }
        local = await localItems();
      }
      const waiting = [...local.values()].filter((l) => toSend(l) || (l.kind === "project" && keeps?.get(l.id)?.written === false)).length;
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
    const work = bring(files(), sha).then(() => true, () => false).finally(() => fetching.delete(sha));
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
    unpacked.clear();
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
        await d.items.mark(l.kind, l.id, l.number, UNSENT, l.kind === "keys" || l.kind === "project" ? await d.items.base(l.kind, l.id) : null);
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
        // Back in a folder it was in before: the projects renamed or deleted since leave nothing behind.
        for (const x of (await listItems(to)).values()) {
          const file = x.kind === "project" ? projectFileIn((await newest(to, x, 0).catch(() => null))?.data) : null;
          if (file && (await kept()).get(x.id)?.file?.path !== file.path) await removeProject(to, file).catch(() => {});
        }
        const seen = new Map<string, string>();
        await copyAll(from, to, { asset, seen, onStep: (done, total) => set({ progress: { done, total } }) });
        await writeIdentity(to, { id: w.id, name: state.workspace!.name }, true);
        await clearMoved(to);
        try {
          await writeMoved(from, folderPlace(folder));
          await copyAll(from, to, { asset, seen }); // what others sent until then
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
      // A project outside the workspace is of no one else.
      if (!state.folder || !(await local1(id))) return { access: () => ({ kind: "edit" }), takeOver: async () => {}, check: async () => {}, close: async () => {} };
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
      if (lock.access().kind === "edit") void one(() => inspect(id)).catch(() => {});
      return { ...lock, close };
    },
    /** Who else has the project open; null also when the folder does not answer. */
    openedBy: async (id: string): Promise<string | null> => (state.folder ? lockHolder(files(), id, d.me).catch(() => null) : null),
    /** The project a file of the workspace's folder is of, by its path in it. */
    projectAt: async (path: string): Promise<string | null> => [...(await kept())].find(([, k]) => k.file && sameFile(k.file.path, path))?.[0] ?? null,
    /** The window goes to another workspace: the others can edit at once. */
    closeProjects: async (): Promise<void> => void (await Promise.all([...locks].map((close) => close()))),
  };
}
