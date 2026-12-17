import { sha256Hex } from "@timbr/project-file";
import { z } from "zod";
import type { FolderEntry } from "../folders/api";
import { folderErrorCode } from "../folders/errors";

/**
 * A workspace's folder:
 *
 *   workspace.json                        id and name
 *   items/<kind>.<id>.<number>.json       one version of an item (project, texture, profile, settings…), never changed
 *   projects/<year>/<month>/<name>/…      each project as a file, with its drawings and renders (see `project-folder.ts`)
 *   assets/<sha256>                       texture images, documents of past jobs
 *   items/moved.json                      the workspace is in another folder now: nothing more is written here
 *   locks/<project>.json                  who has a project open (see `locks.ts`)
 *
 * Each change of an item creates its next number, so two people saving at once cannot overwrite each other: the second
 * finds the number taken. A file still being written, or damaged, does not match its checksum and is skipped. An item
 * is deleted by a version that says so; one that is merely absent never deletes anything.
 *
 * A project's version says what the project is and which files in its folder are Fabriq's; its drawings and renders are
 * in its project file. Before version 2 of that record they were in `assets/`, and there was no folder.
 */
export const FORMAT = "timbr.workspace";
export const FORMAT_VERSION = 1;
const versionOf = (kind: string) => (kind === "project" ? 2 : FORMAT_VERSION);

/** The connected folder, with paths inside it. */
export interface SharedFiles {
  list(path: string): Promise<FolderEntry[]>;
  read(path: string): Promise<Uint8Array>;
  create(path: string, bytes: Uint8Array): Promise<void>;
  replace(path: string, bytes: Uint8Array): Promise<void>;
  delete(path: string): Promise<void>;
  /** Makes a folder, with those it is in. `exists:` when it is there. */
  makeDir(path: string): Promise<void>;
  /** `exists:` when the name is taken. */
  rename(from: string, to: string): Promise<void>;
  /** Deletes an empty folder; one that is gone is fine. */
  removeDir(path: string): Promise<void>;
}

export const KINDS = ["settings", "keys", "profile", "texture", "project", "job", "calibration"] as const;
export type Kind = (typeof KINDS)[number];

const ItemSchema = z.object({
  format: z.literal(FORMAT),
  v: z.number().int().positive(),
  app: z.string().max(40),
  kind: z.string(),
  id: z.string(),
  number: z.number().int().positive(),
  at: z.string().max(40),
  author: z.string().max(200),
  deleted: z.boolean(),
  data: z.unknown(),
  checksum: z.string(),
});

export interface SharedItem {
  /** The version of the record; written as the one of its kind. */
  v?: number;
  app: string;
  kind: Kind;
  id: string;
  number: number;
  at: string;
  author: string;
  deleted: boolean;
  data: unknown;
}

const IdentitySchema = z.object({ format: z.literal(FORMAT), v: z.number(), id: z.string().regex(/^[a-zA-Z0-9]{1,64}$/), name: z.string().min(1).max(200) });
export interface Identity { id: string; name: string }

const text = new TextDecoder();
export const bytesOf = (v: unknown): Uint8Array => new TextEncoder().encode(`${JSON.stringify(v)}\n`);
export const parseBytes = (b: Uint8Array): unknown => JSON.parse(text.decode(b));
const checksumOf = (doc: object) => sha256Hex(new TextEncoder().encode(JSON.stringify({ ...doc, checksum: "" })));
export const isCode = (e: unknown, code: string): boolean => (e instanceof Error ? e.message : String(e)).startsWith(`${code}:`);
const missing = <T>(none: T) => (e: unknown): T => {
  if (folderErrorCode(e) === "not_found") return none;
  throw e;
};

/** The workspace a folder holds; null when it holds none. `newer:` when a later Fabriq made it. */
export async function readIdentity(files: SharedFiles): Promise<Identity | null> {
  const raw = await files.read("workspace.json").catch(missing(null));
  if (!raw) return null;
  let r;
  try {
    r = IdentitySchema.safeParse(parseBytes(raw));
  } catch {
    r = null;
  }
  if (!r?.success) throw new Error("damaged: workspace.json cannot be read");
  if (r.data.v > FORMAT_VERSION) throw new Error("newer: this workspace needs a newer Fabriq");
  return { id: r.data.id, name: r.data.name };
}

export async function writeIdentity(files: SharedFiles, w: Identity, replace = false): Promise<void> {
  const bytes = bytesOf({ format: FORMAT, v: FORMAT_VERSION, id: w.id, name: w.name });
  await (replace ? files.replace("workspace.json", bytes) : files.create("workspace.json", bytes));
}

/** A folder name every system takes: no reserved characters or names, no trailing dot or space. */
export function folderNameOf(name: string, none = "workspace"): string {
  // eslint-disable-next-line no-control-regex
  const safe = name.normalize("NFC").replace(/[<>:"/\\|?*\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().replace(/^[. ]+/, "");
  const short = [...safe].slice(0, 60).join("").replace(/[. ]+$/, "");
  // Names of devices on Windows, with or without an extension.
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(short)) return `_${short}`;
  return short || none;
}

export const keyOf = (kind: string, id: string): string => `${kind}.${id}`;
const itemFile = (kind: string, id: string, n: number) => `items/${kind}.${id}.${String(n).padStart(6, "0")}.json`;
const ITEM = new RegExp(`^(${KINDS.join("|")})\\.([A-Za-z0-9_-]{1,100})\\.(\\d{6,9})\\.json$`);

export interface Found { kind: Kind; id: string; /** Newest first. */ numbers: number[] }

/** What the folder holds, by `keyOf`. */
export const listItems = async (files: SharedFiles): Promise<Map<string, Found>> => (await look(files)).items;

/** The same, and whether the workspace has left this folder. */
export async function look(files: SharedFiles): Promise<{ items: Map<string, Found>; moved: boolean }> {
  const out = new Map<string, Found>();
  let moved = false;
  for (const f of await files.list("items").catch(missing([] as FolderEntry[]))) {
    if (f.name === MOVED_NAME) moved = true;
    const m = f.dir ? null : ITEM.exec(f.name);
    if (!m) continue;
    const [kind, id, n] = [m[1] as Kind, m[2]!, parseInt(m[3]!, 10)];
    const key = keyOf(kind, id);
    const found = out.get(key) ?? { kind, id, numbers: [] };
    found.numbers.push(n);
    out.set(key, found);
  }
  for (const f of out.values()) f.numbers.sort((a, b) => b - a);
  return { items: out, moved };
}

/* Another folder ------------------------------------------------------------------------------------ */

/** Among the items, so that a look at them sees it without asking the server for more. */
const MOVED_NAME = "moved.json";
const MOVED = `items/${MOVED_NAME}`;
const MovedSchema = z.object({ format: z.literal(FORMAT), to: z.string().max(2000) });

/** Where the workspace of this folder is now, as people write it; null when it is still here. */
export async function readMoved(files: SharedFiles): Promise<string | null> {
  const raw = await files.read(MOVED).catch(missing(null));
  if (!raw) return null;
  try {
    return MovedSchema.parse(parseBytes(raw)).to;
  } catch {
    return ""; // somewhere else, not known where
  }
}
export const writeMoved = (files: SharedFiles, to: string): Promise<void> => files.replace(MOVED, bytesOf({ format: FORMAT, v: FORMAT_VERSION, to }));
export const clearMoved = (files: SharedFiles): Promise<void> => files.delete(MOVED);

const PARALLEL = 3;
/**
 * Copies every version and file that is not in the other folder yet, with its number: the history goes along, and the
 * computers that come later go on from where they were. Files first, so no item is there without those it needs.
 */
export async function copyAll(
  from: SharedFiles, to: SharedFiles,
  o: { asset?: (sha: string) => Promise<Uint8Array>; onStep?: (done: number, total: number) => void; /** What an earlier copy saw of the project folders. */ seen?: Map<string, string> } = {},
): Promise<void> {
  const none = missing([] as FolderEntry[]);
  const todo: Array<{ dir: string; name: string; there: boolean; root?: string }> = [];
  // The projects' folders with all that is in them, also what people put there. A project file may change and keep its size.
  const walk = async (dir: string): Promise<void> => {
    const there = new Map((await to.list(dir).catch(none)).map((f) => [f.name, f.size]));
    for (const f of await from.list(dir).catch(none)) {
      const path = `${dir}/${f.name}`;
      if (f.dir) {
        await walk(path);
        continue;
      }
      const stamp = `${f.size}.${f.modified}`;
      if (o.seen?.get(path) === stamp) continue;
      o.seen?.set(path, stamp);
      if (f.name.endsWith(".timbr") || there.get(f.name) !== f.size) todo.push({ dir, name: f.name, there: there.has(f.name), root: "projects" });
    }
  };
  await walk("projects");
  for (const [dir, ours] of [["assets", /^[0-9a-f]{64}$/], ["items", ITEM]] as const) {
    const there = new Map((await to.list(dir).catch(none)).map((f) => [f.name, f.size]));
    for (const f of await from.list(dir).catch(none)) {
      if (!f.dir && ours.test(f.name) && there.get(f.name) !== f.size) todo.push({ dir, name: f.name, there: there.has(f.name) });
    }
  }
  const total = todo.length;
  let done = 0;
  const copy = async (f: (typeof todo)[number]) => {
    const path = `${f.dir}/${f.name}`;
    const here = f.dir === "assets" ? await o.asset?.(f.name).catch(() => null) : null;
    const bytes = here ?? (await from.read(path).catch(missing(null))); // an old version may be dropped meanwhile
    if (bytes) {
      if (f.there) await to.replace(path, bytes);
      else await to.create(path, bytes).catch((e) => {
        if (folderErrorCode(e) !== "exists") throw e;
      });
    }
    o.onStep?.(++done, total);
  };
  for (const dir of ["assets", "projects", "items"]) {
    const list = todo.filter((f) => (f.root ?? f.dir) === dir);
    const next = async (): Promise<void> => {
      const f = list.shift();
      if (!f) return;
      await copy(f);
      return next();
    };
    await Promise.all(Array.from({ length: PARALLEL }, next));
  }
}

/** `damaged:` when it is incomplete or changed, `newer:` when a later Fabriq wrote it. */
export async function readItem(files: SharedFiles, kind: Kind, id: string, number: number): Promise<SharedItem> {
  let data: unknown;
  const raw = await files.read(itemFile(kind, id, number));
  try {
    data = parseBytes(raw);
  } catch {
    throw new Error(`damaged: ${kind} ${id} ${number} is incomplete`);
  }
  const head = z.object({ format: z.literal(FORMAT), v: z.number() }).safeParse(data);
  if (head.success && head.data.v > versionOf(kind)) throw new Error(`newer: ${kind} ${id} needs a newer Fabriq`);
  const r = ItemSchema.safeParse(data);
  if (!r.success || r.data.kind !== kind || r.data.id !== id || r.data.number !== number || (await checksumOf(data as object)) !== r.data.checksum) {
    throw new Error(`damaged: ${kind} ${id} ${number} is not what was saved`);
  }
  const { format: _f, checksum: _c, ...item } = r.data;
  return { ...item, kind, data: r.data.data ?? null };
}

/** Creates a version. `exists:` when the number is taken. */
export async function writeItem(files: SharedFiles, item: SharedItem): Promise<void> {
  // Through JSON once, so that the checksum is of what a reader parses (absent instead of undefined).
  const doc = JSON.parse(JSON.stringify({ format: FORMAT, ...item, v: versionOf(item.kind), checksum: "" })) as object;
  await files.create(itemFile(item.kind, item.id, item.number), bytesOf({ ...doc, checksum: await checksumOf(doc) }));
}

export const deleteItem = (files: SharedFiles, kind: Kind, id: string, number: number): Promise<void> => files.delete(itemFile(kind, id, number));

/** The files already in the folder, with their sizes. */
export async function listAssets(files: SharedFiles): Promise<Map<string, number>> {
  return new Map((await files.list("assets").catch(missing([] as FolderEntry[]))).filter((f) => !f.dir).map((f) => [f.name, f.size]));
}

/** Puts a file in the folder; one left incomplete there is written again. */
export async function writeAsset(files: SharedFiles, sha: string, bytes: Uint8Array, there: number | undefined): Promise<void> {
  if (there === bytes.length) return;
  if (there !== undefined) return files.replace(`assets/${sha}`, bytes);
  await files.create(`assets/${sha}`, bytes).catch((e) => {
    if (folderErrorCode(e) !== "exists") throw e; // a colleague has just put the same file there
  });
}

export async function readAsset(files: SharedFiles, sha: string): Promise<Uint8Array> {
  const bytes = await files.read(`assets/${sha}`);
  if ((await sha256Hex(bytes)) !== sha) throw new Error(`damaged: the file ${sha} is incomplete`);
  return bytes;
}
