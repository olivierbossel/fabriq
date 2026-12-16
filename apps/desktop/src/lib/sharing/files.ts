import { parseTexture, textureMaps, type CompanyProfileInput, type Texture } from "@timbr/engine";
import { sha256Hex } from "@timbr/project-file";
import { z } from "zod";
import type { FolderEntry } from "../folders/api";
import { folderErrorCode } from "../folders/errors";
import { parseProfileSettings, type ProfileSettings } from "./settings";

/**
 * Profiles in the shared folder:
 *
 *   <name>-<short id>/profile.json            id and first name
 *   <name>-<short id>/versions/000012.json    one whole version, never changed
 *   <name>-<short id>/textures/<sha256>.<ext> images its boards use
 *
 * Files are only created, never replaced or deleted, so two people publishing at once cannot lose each other's work: the
 * second finds the number taken. A file still being written, or damaged, does not match its checksum and is skipped.
 */
export const FORMAT = "timbr.profile";
export const FORMAT_VERSION = 1;

/** The shared folder, with paths inside it. */
export interface SharedFiles {
  list(path: string): Promise<FolderEntry[]>;
  read(path: string): Promise<Uint8Array>;
  create(path: string, bytes: Uint8Array): Promise<void>;
}

const IdentitySchema = z.object({ format: z.literal(FORMAT), id: z.string().regex(/^[a-zA-Z0-9]{1,64}$/), name: z.string().min(1).max(200) });
const VersionSchema = z.object({
  format: z.literal(FORMAT),
  formatVersion: z.literal(FORMAT_VERSION),
  app: z.string().max(40),
  id: z.string(),
  name: z.string().min(1).max(200),
  number: z.number().int().positive(),
  /** The version it was made from. */
  parent: z.number().int().positive().nullable(),
  publishedAt: z.string().max(40),
  author: z.string().max(200),
  note: z.string().max(5000),
  profile: z.record(z.string(), z.unknown()),
  settings: z.unknown(),
  /** The keys, encrypted with the profile's password; null when they were left out. */
  secrets: z.string().max(1_000_000).nullable(),
  textures: z.array(z.unknown()).max(5000),
  checksum: z.string(),
});

export interface SharedVersion {
  app: string;
  id: string;
  name: string;
  number: number;
  parent: number | null;
  publishedAt: string;
  author: string;
  note: string;
  profile: CompanyProfileInput;
  settings: ProfileSettings;
  secrets: string | null;
  textures: Texture[];
}

/** A profile found in the shared folder. */
export interface SharedProfile {
  id: string;
  name: string;
  dir: string;
  /** The numbers of its versions, newest first. */
  numbers: number[];
}

const text = new TextDecoder();
const bytesOf = (v: unknown) => new TextEncoder().encode(`${JSON.stringify(v, null, 1)}\n`);
const checksumOf = (doc: object) => sha256Hex(new TextEncoder().encode(JSON.stringify({ ...doc, checksum: "" })));
const versionFile = (dir: string, n: number) => `${dir}/versions/${String(n).padStart(6, "0")}.json`;

/** A folder name every system takes: no reserved characters, no trailing dot or space. */
export function folderNameOf(name: string, id: string): string {
  // eslint-disable-next-line no-control-regex
  const safe = name.normalize("NFC").replace(/[<>:"/\\|?*\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().replace(/^\.+/, "").slice(0, 60).replace(/[. ]+$/, "");
  return `${safe || "profile"}-${id.slice(0, 6)}`;
}

/** The numbers of a profile's versions, newest first. */
export async function versionNumbers(files: SharedFiles, dir: string): Promise<number[]> {
  const list = await files.list(`${dir}/versions`).catch((e) => {
    if (folderErrorCode(e) === "not_found") return [];
    throw e;
  });
  return list.flatMap((f) => (!f.dir && /^\d{6,9}\.json$/.test(f.name) ? [parseInt(f.name, 10)] : [])).filter((n) => n > 0).sort((a, b) => b - a);
}

/** Every profile of the folder that has a version. Other folders beside them are ignored. */
export async function listShared(files: SharedFiles): Promise<SharedProfile[]> {
  const out: SharedProfile[] = [];
  for (const d of await files.list("")) {
    if (!d.dir) continue;
    try {
      const { id, name } = IdentitySchema.parse(JSON.parse(text.decode(await files.read(`${d.name}/profile.json`))));
      const numbers = await versionNumbers(files, d.name);
      // A copy of a profile's folder made by hand has the same id: the one with the newest version counts.
      const same = out.findIndex((p) => p.id === id);
      if (same >= 0 && (out[same]!.numbers[0] ?? 0) >= (numbers[0] ?? 0)) continue;
      if (same >= 0) out.splice(same, 1);
      if (numbers.length) out.push({ id, name, dir: d.name, numbers });
    } catch (e) {
      if (folderErrorCode(e) === "offline" || folderErrorCode(e) === "auth") throw e;
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** Reads a version. `damaged:` when it is incomplete or changed, `newer:` when a later Timbr wrote it. */
export async function readVersion(files: SharedFiles, p: Pick<SharedProfile, "dir" | "id">, number: number): Promise<SharedVersion> {
  const raw = await files.read(versionFile(p.dir, number));
  let data: unknown;
  try {
    data = JSON.parse(text.decode(raw));
  } catch {
    throw new Error(`damaged: version ${number} is incomplete`);
  }
  const head = z.object({ format: z.literal(FORMAT), formatVersion: z.number() }).safeParse(data);
  if (head.success && head.data.formatVersion > FORMAT_VERSION) throw new Error(`newer: version ${number} needs a newer Timbr`);
  const r = VersionSchema.safeParse(data);
  if (!r.success || r.data.number !== number || r.data.id !== p.id || (await checksumOf(data as object)) !== r.data.checksum) throw new Error(`damaged: version ${number} is not what was published`);
  const { format: _f, formatVersion: _v, checksum: _c, profile, settings, textures, ...rest } = r.data;
  return {
    ...rest,
    profile: profile as unknown as CompanyProfileInput,
    settings: parseProfileSettings(settings),
    textures: textures.flatMap((t) => {
      try {
        return [parseTexture(t)];
      } catch {
        return [];
      }
    }),
  };
}

/** The newest version that is whole; null when there is none. */
export async function latestVersion(files: SharedFiles, p: SharedProfile): Promise<SharedVersion | null> {
  for (const n of p.numbers) {
    try {
      return await readVersion(files, p, n);
    } catch (e) {
      if (!(e instanceof Error && e.message.startsWith("damaged:"))) throw e;
    }
  }
  return null;
}

/** Creates a version, and the profile's folder for the first one. `exists:` when the number is taken. */
export async function writeVersion(files: SharedFiles, dir: string, v: SharedVersion): Promise<void> {
  await files.create(`${dir}/profile.json`, bytesOf({ format: FORMAT, id: v.id, name: v.name })).catch((e) => {
    if (folderErrorCode(e) !== "exists") throw e;
  });
  // Through JSON once, so that the checksum is of what a reader parses (absent instead of undefined).
  const doc = JSON.parse(JSON.stringify({ format: FORMAT, formatVersion: FORMAT_VERSION, ...v, checksum: "" })) as object;
  await files.create(versionFile(dir, v.number), bytesOf({ ...doc, checksum: await checksumOf(doc) }));
}

const textureFile = (dir: string, m: { sha256: string; ext: string }) => `${dir}/textures/${m.sha256}.${m.ext}`;

/** Puts the images of those textures in the folder; those already there are left. */
export async function writeTextures(files: SharedFiles, dir: string, textures: readonly Texture[], readMap: (sha256: string) => Promise<Uint8Array>): Promise<void> {
  const maps = new Map(textures.flatMap(textureMaps).map((m) => [m.sha256, m]));
  if (maps.size === 0) return;
  const sizes = new Map((await files.list(`${dir}/textures`).catch(() => [])).map((f) => [f.name.split(".")[0], f.size]));
  for (const m of maps.values()) {
    if (sizes.has(m.sha256)) continue;
    const bytes = await readMap(m.sha256);
    await files.create(textureFile(dir, m), bytes).catch((e) => {
      if (folderErrorCode(e) !== "exists") throw e;
    });
  }
}

/** The images of a texture, checked against their SHA-256. */
export async function readTexture(files: SharedFiles, dir: string, t: Texture): Promise<Uint8Array[]> {
  const out: Uint8Array[] = [];
  for (const m of textureMaps(t)) {
    const bytes = await files.read(textureFile(dir, m));
    if ((await sha256Hex(bytes)) !== m.sha256) throw new Error(`damaged: the image ${m.sha256} is incomplete`);
    out.push(bytes);
  }
  return out;
}
