import { sha256Hex } from "@timbr/project-file";
import { z } from "zod";
import type { FolderEntry } from "../folders/api";
import { folderErrorCode } from "../folders/errors";
import { folderNameOf, type SharedFiles } from "./files";
import type { ContentAsset } from "./project-content";

/**
 * A project's folder in the workspace, for people to find and look at:
 *
 *   projects/<year>/<month>/<name>/<name>.timbr    the whole project
 *   …/Drawings, …/Renders                          copies of its drawings and renders
 *
 * Year and month are those of the project's creation. Only what Fabriq wrote there (`ProjectFile`) is ever replaced or
 * deleted; what people add stays.
 */

const Copy = z.object({ path: z.string(), sha256: z.string(), size: z.number() });
const ProjectFileSchema = z.object({
  /** The project file, from the workspace's folder. */
  path: z.string().regex(/^projects\/(?!.*(^|\/)\.\.?(\/|$))[^\\]+$/),
  /** The project's name its folder was named after: it may have a number ("Kitchen 2"), or wait for a new name. */
  name: z.string(),
  sha256: z.string(),
  size: z.number(),
  /** The copies, from the project's folder. */
  files: z.array(Copy.extend({ path: z.string().regex(/^(Drawings|Renders)\/[^/\\]+$/) })),
});
export type ProjectFile = z.infer<typeof ProjectFileSchema>;
type Copied = ProjectFile["files"][number];

export const projectFileIn = (data: unknown): ProjectFile | null => ProjectFileSchema.safeParse((data as { file?: unknown } | null)?.file).data ?? null;

const parent = (path: string) => path.slice(0, path.lastIndexOf("/"));
const last = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const low = (s: string) => s.normalize("NFC").toLowerCase();
/** The same file on Windows and macOS, which take no notice of capitals. */
export const sameFile = (a: string, b: string): boolean => low(a) === low(b);
const isCode = (e: unknown, ...codes: string[]) => codes.includes(folderErrorCode(e));
const entries = (f: SharedFiles, path: string): Promise<FolderEntry[]> => f.list(path).catch((e) => {
  if (isCode(e, "not_found")) return [];
  throw e;
});

/** The name itself when it is free, else with a number before its extension: "plan 2.pdf". */
function free(name: string, taken: ReadonlySet<string>): string {
  const dot = /\.[a-z0-9]{1,5}$/i.exec(name)?.index ?? name.length;
  for (let n = 1; ; n++) {
    const next = n === 1 ? name : `${name.slice(0, dot)} ${n}${name.slice(dot)}`;
    if (!taken.has(low(next))) return next;
  }
}
const numbered = (name: string, taken: ReadonlySet<string>): string => {
  for (let n = 1; ; n++) {
    const next = n === 1 ? name : `${name} ${n}`;
    if (!taken.has(low(next))) return next;
  }
};

export interface Place {
  folder: string;
  name: string;
  /** Puts things back when the project could not be recorded after all. */
  undo(): Promise<void>;
}

const monthOf = (createdAt: string, now: Date): string => {
  const d = Number.isNaN(Date.parse(createdAt)) ? now : new Date(createdAt);
  return `projects/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}`;
};

/** The project's folder: the one it has, under its new name when the server lets it be renamed, or a new one. */
export async function settle(f: SharedFiles, name: string, createdAt: string, before: ProjectFile | null, now: Date): Promise<Place> {
  const want = folderNameOf(name, "Project");
  if (before) {
    const folder = parent(before.path);
    const around = await entries(f, parent(folder));
    if (around.some((e) => e.dir && low(e.name) === low(last(folder)))) {
      const stay: Place = { folder, name: before.name, undo: async () => {} };
      if (before.name === want) return stay;
      const to = `${parent(folder)}/${numbered(want, new Set(around.map((e) => low(e.name)).filter((n) => n !== low(last(folder)))))}`;
      try {
        if (to !== folder) await f.rename(folder, to);
        return { folder: to, name: want, undo: () => (to === folder ? Promise.resolve() : f.rename(to, folder).catch(() => {})) };
      } catch (e) {
        // A file of it is open somewhere: the old name stays until the next save.
        if (isCode(e, "offline", "auth", "full")) throw e;
        return stay;
      }
    }
  }
  const month = monthOf(createdAt, now);
  const taken = new Set((await entries(f, month)).map((e) => low(e.name)));
  for (;;) {
    const folder = `${month}/${numbered(want, taken)}`;
    try {
      await f.makeDir(folder);
      return { folder, name: want, undo: () => removeEmpty(f, folder) };
    } catch (e) {
      if (!isCode(e, "exists")) throw e;
      taken.add(low(last(folder))); // a colleague has just made it
    }
  }
}

const DIRS: Partial<Record<ContentAsset["role"], "Drawings" | "Renders">> = { source: "Drawings", render: "Renders" };
const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg", "application/pdf": "pdf" };

const two = (n: number) => String(n).padStart(2, "0");
/** A drawing keeps its file's name; a render, which has none of its own, is named after when it was made. */
function copyName(a: ContentAsset): string {
  const ext = EXT[a.mediaType] ?? "";
  if (a.role === "render" && !Number.isNaN(Date.parse(a.at))) {
    const d = new Date(a.at);
    return `Render ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}${ext && `.${ext}`}`;
  }
  const given = /\.([a-z0-9]{1,5})$/i.exec(a.name);
  const own = given ? a.name.slice(0, given.index) : a.name;
  return `${folderNameOf(own, a.role === "render" ? "Render" : "Drawing")}${given ? given[0]!.toLowerCase() : ext && `.${ext}`}`;
}

/**
 * Writes the copies that are missing. `made`: those written now, `gone`: those of before that are not of the project any
 * more. A copy changed by hand is not ours any more either: it stays, and a new one is written beside it.
 */
export async function writeCopies(
  f: SharedFiles, folder: string, assets: readonly ContentAsset[], bytes: (sha: string) => Promise<Uint8Array | null>, before: readonly Copied[],
): Promise<{ files: Copied[]; made: Copied[]; gone: Copied[] }> {
  const out = { files: [] as Copied[], made: [] as Copied[], gone: [] as Copied[] };
  for (const [role, dir] of Object.entries(DIRS)) {
    const wanted = assets.filter((a) => a.role === role);
    const had = before.filter((c) => c.path.startsWith(`${dir}/`));
    if (!wanted.length && !had.length) continue;
    const there = new Map((await entries(f, `${folder}/${dir}`)).map((e) => [low(e.name), e]));
    const ours = (c: Copied) => there.get(low(last(c.path)))?.size === c.size;
    const kept = had.filter((c) => wanted.some((a) => a.sha256 === c.sha256) && ours(c));
    out.files.push(...kept);
    out.gone.push(...had.filter((c) => !kept.includes(c) && ours(c)));
    const names = new Set(kept.map((c) => low(last(c.path))));
    for (const a of wanted) {
      if (kept.some((c) => c.sha256 === a.sha256)) continue;
      const b = await bytes(a.sha256);
      if (!b) continue;
      for (;;) {
        const name = free(copyName(a), names);
        names.add(low(name));
        const copy = { path: `${dir}/${name}`, sha256: a.sha256, size: b.length };
        const e = there.get(low(name));
        // Left by a save that was cut short: the same file is taken as ours.
        if (e) {
          if (e.size !== b.length || (await sha256Hex(await f.read(`${folder}/${dir}/${e.name}`))) !== a.sha256) continue;
          out.files.push({ ...copy, path: `${dir}/${e.name}` });
          out.gone = out.gone.filter((c) => low(last(c.path)) !== low(name));
          break;
        }
        try {
          await f.create(`${folder}/${copy.path}`, b);
        } catch (err) {
          if (!isCode(err, "exists")) throw err;
          continue;
        }
        out.files.push(copy);
        out.made.push(copy);
        break;
      }
    }
  }
  return out;
}

export async function dropCopies(f: SharedFiles, folder: string, gone: readonly Copied[]): Promise<void> {
  for (const c of gone) await f.delete(`${folder}/${c.path}`).catch(() => {});
}

/** Removes the folders that hold nothing any more. */
export async function removeEmpty(f: SharedFiles, folder: string): Promise<void> {
  for (const d of [`${folder}/Drawings`, `${folder}/Renders`, folder]) await f.removeDir(d).catch(() => {});
}

/** Deletes what Fabriq wrote of a project, and its folder when nothing else is in it. */
export async function removeProject(f: SharedFiles, file: ProjectFile): Promise<void> {
  const folder = parent(file.path);
  for (const dir of ["Drawings", "Renders"]) {
    const ours = file.files.filter((c) => c.path.startsWith(`${dir}/`));
    if (!ours.length) continue;
    const there = new Map((await entries(f, `${folder}/${dir}`)).map((e) => [low(e.name), e.size]));
    await dropCopies(f, folder, ours.filter((c) => there.get(low(last(c.path))) === c.size));
  }
  await f.delete(file.path);
  await removeEmpty(f, folder);
}

export const projectPath = (folder: string): string => `${folder}/${last(folder)}.timbr`;
export const folderOf = (file: ProjectFile): string => parent(file.path);

/** How a file is now, to see later whether it was changed: null when it is not there. */
export async function stampOf(f: SharedFiles, path: string): Promise<string | null> {
  const e = (await entries(f, parent(path))).find((x) => !x.dir && sameFile(x.name, last(path)));
  return e ? `${e.size}.${e.modified}` : null;
}
