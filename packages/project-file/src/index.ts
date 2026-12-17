import { parseProjectDesign, EngineInputError, TextureSchema, textureMaps, type ProjectDesign, type ProjectDesignInput, type Texture, type TextureInput } from "@timbr/engine";
import { strFromU8, strToU8, unzipSync, zipSync, type Unzipped, type Zippable } from "fflate";
import { z } from "zod";
import { parseScene, SceneSchema, type Scene, type SceneInput } from "./scene.ts";

export * from "./room-plan.ts";
export * from "./scene.ts";

/**
 * The `.timbr` project file: a zip archive with a manifest, the design, the presentation scene, the project's assets
 * (stored once per SHA-256), a folder for renders and a thumbnail. Pure: bytes in, bytes out; the desktop app and the
 * browser preview read and write files through this module, the Rust shell only checks their structure and does the I/O.
 *
 *   manifest.json   format id, format version, app and engine versions, dates, name, customer, notes, asset index
 *   design.json     the project design (current schema version: 3, one or more meubles; format 1.2)
 *   scene.json      the presentation scene: room, light, placement, camera, render settings and the renders' records
 *   textures.json   the library textures the design and its boards use (format 1.1); their maps are assets with role
 *                   "texture"
 *   assets/<sha256>.<ext>   source drawings, textures
 *   renders/<sha256>.<ext>  rendered images of the scene (assets with role "render")
 *   thumbnail.png
 */

export const FORMAT = "timbr.project";
export const FORMAT_VERSION = 1;
/**
 * Minor version: additions an older reader can ignore (it opens the file without them). 1: `textures.json`; 2: design
 * version 3 (meubles), scene version 2 and assets linked to a meuble (an older reader refuses the design as newer); 3:
 * `project` in the manifest.
 * Files without it are minor 0.
 */
export const FORMAT_MINOR = 3;
export const FILE_EXTENSION = "timbr";
export const MEDIA_TYPE = "application/x-timbr-project";

/** Size limits, checked before anything is inflated (the Rust shell checks the same ones). */
export const LIMITS = {
  fileBytes: 512 * 1024 * 1024,
  totalBytes: 1024 * 1024 * 1024,
  entries: 10_000,
  manifestBytes: 1024 * 1024,
  jsonBytes: 64 * 1024 * 1024,
} as const;

export const ASSET_ROLES = ["source", "texture", "render", "other"] as const;
export type AssetRole = (typeof ASSET_ROLES)[number];

const SHA256 = /^[0-9a-f]{64}$/;

export const AssetEntrySchema = z.object({
  path: z.string().regex(/^(assets|renders)\/[0-9a-f]{64}(\.[a-z0-9]{1,8})?$/),
  sha256: z.string().regex(SHA256),
  mediaType: z.string().min(1).max(200),
  size: z.number().int().nonnegative(),
  name: z.string().max(500),
  role: z.enum(ASSET_ROLES),
  /** The meuble a source drawing belongs to (format 1.2). */
  meuble: z.string().min(1).max(64).optional(),
});
export type AssetEntry = z.infer<typeof AssetEntrySchema>;

/** Only the fields that identify the format; checked first so that a newer file gets the right message. */
const FormatSchema = z.object({ format: z.literal(FORMAT), formatVersion: z.number().int().positive() });

/** The workshop profile a project was made with. `version` is its version in the shared folder, null when it has none. */
export const ProfileLinkSchema = z.object({ id: z.string().min(1).max(64), name: z.string().max(200), version: z.number().int().positive().nullable() });

/** The project of a workspace a file was made from: opened again there, it is known. */
export const ProjectRefSchema = z.object({ id: z.string().min(1).max(100), workspace: z.string().min(1).max(64) });

export const ManifestSchema = z.object({
  format: z.literal(FORMAT),
  formatVersion: z.literal(FORMAT_VERSION),
  formatMinor: z.number().int().nonnegative().optional(),
  app: z.object({ name: z.string(), version: z.string() }),
  engineVersion: z.string(),
  createdAt: z.string(),
  modifiedAt: z.string(),
  name: z.string().min(1),
  customer: z.string(),
  notes: z.string(),
  design: z.literal("design.json"),
  scene: z.literal("scene.json"),
  textures: z.literal("textures.json").optional(),
  thumbnail: z.object({ path: z.literal("thumbnail.png"), width: z.number().int().positive(), height: z.number().int().positive() }).nullable(),
  assets: z.array(AssetEntrySchema),
  /** Absent in files from before several profiles; one that cannot be read never stops a project from opening. */
  profile: ProfileLinkSchema.optional().catch(undefined),
  /** Format 1.3; absent in older files and in those of a project that is in no workspace. */
  project: ProjectRefSchema.optional().catch(undefined),
});
export type Manifest = z.infer<typeof ManifestSchema>;
export type ProfileLink = z.infer<typeof ProfileLinkSchema>;
export type ProjectRef = z.infer<typeof ProjectRefSchema>;

/** An asset of a project: bytes and what the manifest says about them. */
export interface Asset {
  name: string;
  mediaType: string;
  role: AssetRole;
  bytes: Uint8Array;
  /** The meuble a source drawing belongs to. */
  meuble?: string | null | undefined;
}

export interface ProjectFileInput {
  name: string;
  customer: string;
  notes: string;
  /** The project design (version 1 or 2 designs are migrated to one meuble named after the project). */
  design: ProjectDesignInput | unknown;
  /** The presentation scene; the default scene when omitted. */
  scene?: SceneInput;
  assets: Asset[];
  /** Library textures the project uses; their maps must be among `assets` (role "texture"). */
  textures?: TextureInput[];
  thumbnail: { png: Uint8Array; width: number; height: number } | null;
  profile?: ProfileLink | null;
  project?: ProjectRef | null;
  /** Kept from the file the project was opened from; now when the project was never saved. */
  createdAt?: string;
  app: { name: string; version: string };
  engineVersion: string;
  now?: () => Date;
}

export interface ProjectFileContents {
  manifest: Manifest;
  design: ProjectDesign;
  scene: Scene;
  /** Every asset of the index, with its verified bytes, in index order. */
  assets: Array<Asset & { sha256: string; size: number }>;
  /** Library textures carried by the file whose maps are all there (none in files before format 1.1). */
  textures: Texture[];
  thumbnail: Uint8Array | null;
}

export type ProjectFileErrorCode =
  /** Not a zip, no manifest, or a manifest that does not validate. */
  | "invalid"
  /** Written by a newer version of Fabriq (format or design schema). */
  | "newer"
  /** The design does not validate. */
  | "design"
  /** An asset of the index is missing or its bytes do not match its SHA-256. */
  | "asset"
  | "too_large";

export class ProjectFileError extends Error {
  constructor(readonly code: ProjectFileErrorCode, message: string, readonly version?: number) {
    super(message);
    this.name = "ProjectFileError";
  }
}

const EXT: Record<string, string> = {
  "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg",
  "application/pdf": "pdf", "model/gltf-binary": "glb", "image/vnd.radiance": "hdr", "image/x-exr": "exr", "image/ktx2": "ktx2",
};

/** Formats that are compressed already: stored as they are. */
const STORED = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf", "model/gltf-binary", "image/ktx2"]);

/** Where an asset is kept in the archive: by its content, with an extension for whoever unzips the file. Renders go to `renders/`. */
export function assetPath(sha256: string, mediaType: string, role: AssetRole = "other"): string {
  const ext = EXT[mediaType];
  return `${role === "render" ? "renders" : "assets"}/${sha256}${ext ? `.${ext}` : ""}`;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

const json = (v: unknown, pretty = false) => strToU8(JSON.stringify(v, null, pretty ? 2 : undefined));

/**
 * Writes a project file. Assets with the same bytes are stored once (the first one's name and role are kept). The
 * design must be valid: it is written in the current schema version.
 */
export async function writeProjectFile(input: ProjectFileInput): Promise<Uint8Array> {
  const design = parseProjectDesign(input.design, input.name);
  const now = (input.now ?? (() => new Date()))().toISOString();
  const entries: AssetEntry[] = [];
  const files: Zippable = {};
  for (const a of input.assets) {
    const sha256 = await sha256Hex(a.bytes);
    if (entries.some((e) => e.sha256 === sha256)) continue;
    const path = assetPath(sha256, a.mediaType, a.role);
    entries.push({ path, sha256, mediaType: a.mediaType, size: a.bytes.length, name: a.name, role: a.role, ...(a.meuble ? { meuble: a.meuble } : {}) });
    files[path] = [a.bytes, { level: STORED.has(a.mediaType) ? 0 : 6 }];
  }
  const textures = (input.textures ?? []).map((t) => TextureSchema.parse(t));
  for (const t of textures) {
    for (const m of textureMaps(t)) {
      if (!entries.some((e) => e.sha256 === m.sha256)) throw new Error(`the map ${m.role} of texture ${t.id} is not among the assets`);
    }
  }
  const manifest: Manifest = {
    format: FORMAT,
    formatVersion: FORMAT_VERSION,
    formatMinor: FORMAT_MINOR,
    app: input.app,
    engineVersion: input.engineVersion,
    createdAt: input.createdAt ?? now,
    modifiedAt: now,
    name: input.name.trim() || "Project",
    customer: input.customer,
    notes: input.notes,
    design: "design.json",
    scene: "scene.json",
    ...(textures.length ? { textures: "textures.json" as const } : {}),
    thumbnail: input.thumbnail ? { path: "thumbnail.png", width: input.thumbnail.width, height: input.thumbnail.height } : null,
    assets: entries,
    ...(input.profile ? { profile: input.profile } : {}),
    ...(input.project ? { project: input.project } : {}),
  };
  return zipSync({
    // The manifest first, so that a reader (or a person) finds it at once.
    "manifest.json": json(manifest, true),
    "design.json": json(design),
    "scene.json": json(SceneSchema.parse(input.scene ?? { schemaVersion: 1 })),
    ...(textures.length ? { "textures.json": json(textures, true) } : {}),
    ...files,
    "renders/": new Uint8Array(0),
    ...(input.thumbnail ? { "thumbnail.png": [input.thumbnail.png, { level: 0 }] } : {}),
  } satisfies Zippable, { level: 6, mtime: new Date(now) });
}

function parseJson(bytes: Uint8Array | undefined, what: string): unknown {
  if (!bytes) throw new ProjectFileError("invalid", `the file has no ${what}`);
  try {
    return JSON.parse(strFromU8(bytes));
  } catch {
    throw new ProjectFileError("invalid", `${what} is not JSON`);
  }
}

/** Reads the manifest's format fields only: for a quick check, and to name a newer version. */
function checkFormat(raw: unknown): void {
  const f = FormatSchema.safeParse(raw);
  if (!f.success) throw new ProjectFileError("invalid", "not a Fabriq project (manifest.json has no timbr format id)");
  if (f.data.formatVersion > FORMAT_VERSION) {
    throw new ProjectFileError("newer", `the file was saved by a newer version of Fabriq (format ${f.data.formatVersion}, this version reads ${FORMAT_VERSION})`, f.data.formatVersion);
  }
}

/** Reads and checks a project file: limits, manifest, design (migrated to the current schema), every asset's SHA-256. */
export async function readProjectFile(bytes: Uint8Array): Promise<ProjectFileContents> {
  if (bytes.length > LIMITS.fileBytes) throw new ProjectFileError("too_large", "the file is too large");
  let entries = 0;
  let total = 0;
  let tooLarge: string | null = null;
  let zip: Unzipped;
  try {
    zip = unzipSync(bytes, {
      filter: (f) => {
        entries += 1;
        total += f.originalSize;
        const limit = f.name === "manifest.json" ? LIMITS.manifestBytes : f.name.endsWith(".json") ? LIMITS.jsonBytes : LIMITS.totalBytes;
        if (entries > LIMITS.entries || total > LIMITS.totalBytes || f.originalSize > limit) {
          tooLarge ??= f.name;
          return false;
        }
        return true;
      },
    });
  } catch {
    throw new ProjectFileError("invalid", "the file is not a zip archive or is damaged");
  }
  if (tooLarge) throw new ProjectFileError("too_large", `the file is too large to open (${tooLarge})`);

  const raw = parseJson(zip["manifest.json"], "manifest.json");
  checkFormat(raw);
  const m = ManifestSchema.safeParse(raw);
  if (!m.success) {
    const where = m.error.issues[0]?.path.join(".") || "manifest";
    throw new ProjectFileError("invalid", `manifest.json is not valid (${where})`);
  }
  const manifest = m.data;

  let design: ProjectDesign;
  try {
    // Version 1 and 2 designs (files before format 1.2) become one meuble named after the project.
    design = parseProjectDesign(parseJson(zip[manifest.design], "design.json"), manifest.name);
  } catch (e) {
    if (e instanceof ProjectFileError) throw e;
    const issue = e instanceof EngineInputError ? e.issues[0] : undefined;
    if (issue?.code === "unsupported_version") throw new ProjectFileError("newer", `the design was saved by a newer version of Fabriq (${e instanceof Error ? e.message : ""})`);
    throw new ProjectFileError("design", `design.json is not a valid design${issue ? ` (${issue.path}: ${issue.message})` : ""}`);
  }

  // A scene that does not validate never stops the project from opening: it reads as the default scene (with the
  // renders that still validate).
  let sceneRaw: unknown = null;
  try {
    sceneRaw = zip[manifest.scene] ? parseJson(zip[manifest.scene], "scene.json") : null;
  } catch {
    sceneRaw = null;
  }
  const scene = parseScene(sceneRaw);

  const assets: ProjectFileContents["assets"] = [];
  for (const a of manifest.assets) {
    const data = zip[a.path];
    if (!data) throw new ProjectFileError("asset", `the asset ${a.name || a.path} is missing from the file`);
    if (data.length !== a.size || (await sha256Hex(data)) !== a.sha256) {
      throw new ProjectFileError("asset", `the asset ${a.name || a.path} is damaged`);
    }
    assets.push({ name: a.name, mediaType: a.mediaType, role: a.role, bytes: data, sha256: a.sha256, size: a.size, ...(a.meuble ? { meuble: a.meuble } : {}) });
  }
  const thumbnail = manifest.thumbnail ? (zip[manifest.thumbnail.path] ?? null) : null;
  return { manifest, design, scene, assets, textures: readTextures(manifest, zip, assets), thumbnail };
}

/**
 * The textures of `textures.json`. Like the scene, they never stop a project from opening: a record that does not
 * validate, or whose maps are not in the file, is left out.
 */
function readTextures(manifest: Manifest, zip: Unzipped, assets: ProjectFileContents["assets"]): Texture[] {
  const bytes = manifest.textures ? zip[manifest.textures] : undefined;
  if (!bytes) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(strFromU8(bytes));
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  const have = new Set(assets.map((a) => a.sha256));
  const out: Texture[] = [];
  for (const r of raw) {
    const t = TextureSchema.safeParse(r);
    if (t.success && textureMaps(t.data).every((m) => have.has(m.sha256)) && !out.some((x) => x.id === t.data.id)) out.push(t.data);
  }
  return out;
}

/** A safe file name for a project: no path separators or reserved characters, with the `.timbr` extension. */
export function projectFileName(name: string): string {
  const base = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").replace(/^[.\s]+|[.\s]+$/g, "").slice(0, 120) || "Project";
  return `${base}.${FILE_EXTENSION}`;
}
