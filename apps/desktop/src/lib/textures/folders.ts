import { useSyncExternalStore } from "react";
import { foldersApi, type ConnectedFolder, type FolderLocation } from "../folders/api";
import { folderErrorCode, type FolderErrorCode } from "../folders/errors";
import { platform } from "../platform";
import { keysTouched, settingsApplied, settingsTouched, sharesTouched } from "../workspace/events";
import type { FileEntry } from "./archive";
import { baseName } from "./detect";
import { DEFAULT_TILE, folderLabel, movedTo, parseTextureFolders, TEXTURE_FOLDERS_SETTINGS, type TextureFolder } from "./folder-list";
import { folderTree, groupTextures, searchable, type FolderNode, type FolderTexture } from "./group";
import { expandFiles, draftFromFiles, importFromFolder } from "./import";
import { refreshTextures, rememberTexture } from "./service";
import type { StoredTexture } from "./store";
import { textureThumbnail } from "./thumbnail";

/**
 * The texture folders: what the workshop connected (name, default size, where it is), the last scan of each, and
 * thumbnails made only for tiles on screen. Nothing is copied until a texture is picked.
 */

/** A scan older than this is done again when textures are shown. */
export const STALE_MS = 10 * 60 * 1000;

export type { TextureFolder };

export interface IndexedTexture extends FolderTexture {
  /** `<folder id>/<path>`. */
  key: string;
  text: string;
}

export interface FolderSource {
  folder: TextureFolder;
  textures: IndexedTexture[];
  tree: FolderNode[];
  scannedAt: number | null;
  truncated: boolean;
  /** Files found so far; null when no scan is running. */
  scanning: number | null;
  /** Why the last scan failed; `not_found` with `missing` when this computer has no such folder. */
  error: FolderErrorCode | null;
  missing: boolean;
}

let sources: readonly FolderSource[] = [];
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();
const set = (next: readonly FolderSource[]) => {
  sources = next;
  for (const l of listeners) l();
};
const patch = (id: string, p: Partial<FolderSource>) => set(sources.map((s) => (s.folder.id === id ? { ...s, ...p } : s)));
const save = async () => {
  await platform.writeSettings(TEXTURE_FOLDERS_SETTINGS, sources.map((s) => s.folder));
  settingsTouched.emit();
};
// Another profile's folders: read again.
settingsApplied.on(() => {
  if (!loaded) return;
  loaded = null;
  void refreshTextureFolders();
});

// The folders on a share follow it: to its new server, or off this computer.
sharesTouched.on(() => {
  if (!loaded) return;
  loaded = null;
  void refreshTextureFolders(true);
});

const empty = (folder: TextureFolder): FolderSource => ({ folder, textures: [], tree: [], scannedAt: null, truncated: false, scanning: null, error: null, missing: false });

function indexed(folder: TextureFolder, files: Parameters<typeof groupTextures>[0]): Pick<FolderSource, "textures" | "tree"> {
  const textures = groupTextures(files).map((t) => ({ ...t, key: `${folder.id}/${t.path}`, text: searchable(`${t.name} ${t.path} ${folder.name}`) }));
  return { textures, tree: folderTree(textures) };
}

/** Reads the list and the last scans (once). */
export function loadTextureFolders(): Promise<void> {
  loaded ??= (async () => {
    if (!foldersApi.available) return;
    const stored = parseTextureFolders(await platform.readSettings(TEXTURE_FOLDERS_SETTINGS).catch(() => null));
    const here = new Map((await foldersApi.locations().catch((): ConnectedFolder[] => [])).map((f) => [f.id, f]));
    const list = stored.map((f) => movedTo(f, here.get(f.id)));
    set(list.map(empty));
    if (list.some((f, i) => f !== stored[i])) await save();
    for (const f of list) {
      const index = await foldersApi.index(f.id).catch(() => null);
      patch(f.id, {
        ...(index ? { ...indexed(f, index.files), scannedAt: index.scannedAt, truncated: index.truncated } : {}),
        ...(here.has(f.id) ? {} : { missing: true, error: "not_found" as const }),
      });
    }
  })();
  return loaded;
}

/** Scans a folder again. */
export async function scanTextureFolder(id: string): Promise<void> {
  const s = sources.find((x) => x.folder.id === id);
  if (!s || s.scanning !== null || s.missing) return;
  patch(id, { scanning: 0 });
  try {
    const index = await foldersApi.scan(id, (n) => patch(id, { scanning: n }));
    const now = sources.find((x) => x.folder.id === id);
    if (!now) return;
    failed.forEach((k) => k.startsWith(`${id}/`) && failed.delete(k));
    patch(id, { ...indexed(now.folder, index.files), scannedAt: index.scannedAt, truncated: index.truncated, scanning: null, error: null });
  } catch (e) {
    patch(id, { scanning: null, error: folderErrorCode(e) });
  }
}

/** Scans the folders whose last scan is old; called at launch and when textures are shown. */
export async function refreshTextureFolders(force = false): Promise<void> {
  await loadTextureFolders();
  await Promise.all(sources.filter((s) => force || !s.scannedAt || Date.now() - s.scannedAt > STALE_MS).map((s) => scanTextureFolder(s.folder.id)));
}

const locationOf = ({ id: _id, connection: _connection, ...location }: ConnectedFolder): FolderLocation => location as FolderLocation;
/** Adds a folder just connected, or takes the new place of one already listed; then scans it. */
export async function addTextureFolder(c: ConnectedFolder): Promise<TextureFolder> {
  await loadTextureFolders();
  const known = sources.find((s) => s.folder.id === c.id);
  const folder: TextureFolder = known ? { ...known.folder, location: locationOf(c) } : { id: c.id, name: folderLabel(c).slice(0, 200), tile: DEFAULT_TILE, location: locationOf(c) };
  if (known) patch(c.id, { folder, missing: false, error: null });
  else set([...sources, empty(folder)]);
  await save();
  if (c.kind === "smb") keysTouched.emit();
  void scanTextureFolder(c.id);
  return folder;
}

export async function updateTextureFolder(id: string, p: Partial<Pick<TextureFolder, "name" | "tile">>): Promise<void> {
  const s = sources.find((x) => x.folder.id === id);
  if (!s) return;
  const folder = { ...s.folder, ...p };
  patch(id, { folder, textures: s.textures.map((t) => ({ ...t, text: searchable(`${t.name} ${t.path} ${folder.name}`) })) });
  await save();
}

/** Takes a folder off the list. Its files and the textures picked from it stay. */
export async function removeTextureFolder(id: string): Promise<void> {
  set(sources.filter((s) => s.folder.id !== id));
  await save();
  await foldersApi.remove(id);
  await foldersApi.forget(id);
}

export function useTextureFolders(): readonly FolderSource[] {
  return useSyncExternalStore((f) => {
    listeners.add(f);
    return () => listeners.delete(f);
  }, () => sources);
}

/* Thumbnails ---------------------------------------------------------------------------------------------------------- */

/** Larger files are not read for a thumbnail alone. */
const THUMB_MAX = 96 * 1024 * 1024;
const PARALLEL = 3;
const KEPT = 2000;

const thumbs = new Map<string, string>();
const failed = new Set<string>();
interface Wanted { folderId: string; texture: IndexedTexture; done: Set<(image: string | null) => void>; running: boolean }
const wanted = new Map<string, Wanted>();
let running = 0;

const thumbKey = (t: FolderTexture) => `${t.thumb.path}|${t.thumb.size}|${t.thumb.modified}`;
const readEntry = async (folderId: string, path: string): Promise<FileEntry> => ({ name: path, bytes: await foldersApi.read(folderId, path) });

async function makeThumb(folderId: string, t: IndexedTexture): Promise<string | null> {
  const key = thumbKey(t);
  const cached = (await foldersApi.thumbs(folderId, [key]))[key];
  if (cached) return cached;
  if (t.thumb.size > THUMB_MAX) return null;
  let image = await readEntry(folderId, t.thumb.path);
  if (!t.albedo) {
    const albedo = draftFromFiles(expandFiles([image])).maps.albedo;
    if (!albedo) return null;
    image = albedo;
  }
  const made = await textureThumbnail(image.bytes, image.name);
  void foldersApi.putThumb(folderId, key, made).catch(() => {});
  return made;
}

function pump(): void {
  while (running < PARALLEL) {
    // The tiles that came on screen last are the ones looked at.
    const next = [...wanted].reverse().find(([, w]) => !w.running);
    if (!next) return;
    const [key, w] = next;
    w.running = true;
    running += 1;
    void makeThumb(w.folderId, w.texture).then((image) => {
      if (image) {
        if (thumbs.size >= KEPT) thumbs.delete(thumbs.keys().next().value!);
        thumbs.set(key, image);
      } else failed.add(key);
      return image;
    }, (e) => {
      // Offline: asked again once the folder is back.
      failed.add(key);
      if (folderErrorCode(e) === "offline") patch(w.folderId, { error: "offline" });
      return null;
    }).then((image) => {
      running -= 1;
      wanted.delete(key);
      for (const d of w.done) d(image);
      pump();
    });
  }
}

/** A changed file gets a new thumbnail. */
const memoKey = (t: IndexedTexture) => `${t.key}|${t.thumb.modified}`;
export const peekFolderThumb = (t: IndexedTexture): string | null => thumbs.get(memoKey(t)) ?? null;

/** Asks for the thumbnail of a tile on screen; returns what to call when it leaves the screen. */
export function wantFolderThumb(folderId: string, texture: IndexedTexture, done: (image: string | null) => void): () => void {
  const key = memoKey(texture);
  const known = thumbs.get(key);
  if (known || failed.has(key)) {
    done(known ?? null);
    return () => {};
  }
  const w = wanted.get(key) ?? { folderId, texture, done: new Set(), running: false };
  w.done.add(done);
  wanted.set(key, w);
  pump();
  return () => {
    w.done.delete(done);
    if (!w.running && w.done.size === 0) wanted.delete(key);
  };
}

/* Picking ------------------------------------------------------------------------------------------------------------- */

/** The library texture a folder texture was already copied to, if any. */
export const pickedFrom = (list: readonly StoredTexture[] | undefined, folderId: string, path: string): StoredTexture | undefined =>
  list?.find((s) => s.texture.source.folder?.id === folderId && s.texture.source.folder.path === path);

/** Copies a folder's texture into the library, or finds it there. `tile`: the size the user typed. */
export async function pickFolderTexture(folder: TextureFolder, t: FolderTexture, tile: { width: number; height: number } | null): Promise<{ stored: StoredTexture; reused: boolean }> {
  const files: FileEntry[] = [];
  for (const path of t.files) files.push(await readEntry(folder.id, path));
  const r = await importFromFolder({
    files, name: t.name, tile, fallback: t.tile ?? folder.tile,
    source: { kind: "file", folder: { id: folder.id, name: folder.name, path: t.path } },
  }, platform.textures, async (albedo) => {
    try {
      return await textureThumbnail(albedo.bytes, albedo.name);
    } catch {
      throw new Error(`undecodable: ${baseName(albedo.name)}`);
    }
  });
  rememberTexture(r.stored);
  await refreshTextures().catch(() => {});
  return r;
}
