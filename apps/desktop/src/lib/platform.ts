import type { HttpRequest, HttpResponse, ModelSpec, Transport } from "@timbr/ai";
import type { ProjectDesignInput, Quote } from "@timbr/engine";
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { localCalibrationStore, runBody, type CalibrationRun, type CalibrationStore } from "./calibration/store";
import { currentJob, indexedDbBlobStore, localLibraryStore, type FileAdded, type Job, type JobInput, type LibraryStore } from "./library/store";
import { localProfileStore, type ProfileDraft, type ProfileStore, type ProfileVersion, type ProfileVersionSummary } from "./profiles";
import { boardsUsingTexture, fromRow as fromTextureRow, localTextureStore, type StoredTexture, type TextureRow, type TextureStore } from "./textures/store";
import { watched } from "./unsaved";
import { files } from "./workspace/events";
import { previewName, previewStorage } from "./workspace/registry";
import { currentDesign, localProjectStore, storedScene, type Project, type ProjectAsset, type ProjectStore, type QuoteSummary } from "./projects";

/**
 * What the interface needs from the machine: settings files, the OS credential store, a way to reach model providers
 * the project store and the company profile store.
 * In the desktop app all of it goes through the Rust shell, which keeps API keys out of the interface and keeps
 * projects and quotes in SQLite.
 * In the browser preview (`pnpm dev:web`) settings and projects use localStorage, keys stay in memory for the session,
 * and requests use fetch (some cloud providers refuse browser origins there).
 */
export interface Platform {
  kind: "desktop" | "browser";
  readSettings(name: string): Promise<unknown | null>;
  writeSettings(name: string, value: unknown): Promise<void>;
  setSecret(providerId: string, key: string): Promise<void>;
  deleteSecret(providerId: string): Promise<void>;
  secretStatus(providerIds: string[]): Promise<Record<string, boolean>>;
  transport: Transport;
  closing: AppClosing;
  projects: ProjectStore;
  profiles: ProfileStore;
  library: LibraryStore;
  calibration: CalibrationStore;
  /** The texture library (records and maps). */
  textures: TextureStore;
  /** Files given by path (native drops, downloads): zip listing and reading under the shell's limits (desktop only). */
  textureFiles: TextureFilesApi;
  /** The mtextur window and the Downloads watcher (desktop); the preview opens mtextur in a tab. */
  textureBrowser: TextureBrowserApi;
  /**
   * Saves a text file for the user: into the Downloads folder on the desktop (returns its path), as a browser download
   * in the preview (returns null).
   */
  saveFile(name: string, contents: string, type: string): Promise<string | null>;
  /**
   * Saves a document (cut list, quote PDF) where the user chooses: the system save dialog on the desktop (returns the
   * path, or null when cancelled), a browser download in the preview (returns "downloaded").
   */
  saveAs(file: ExportFile): Promise<string | null>;
  /** Shows a saved file in the system file manager (desktop only). */
  revealFile(path: string): Promise<void>;
  /** Catalogue models downloaded and run by the desktop app (not available in the browser preview). */
  localModels: LocalModelsApi;
  /** Present mode's optional assets downloaded on demand (the 4k HDRIs); desktop only. */
  sceneAssets: SceneAssetsApi;
  /** `.timbr` project files on disk (desktop) or by download and upload (browser preview). */
  files: ProjectFilesApi;
  /** Files dropped on the desktop app's window (the browser preview uses HTML5 drops). */
  drops: DroppedFilesApi;
}

/** A texture file caught by the mtextur window or found in Downloads. */
export interface TextureDownload {
  path: string;
  /** The mtextur page the download started on (empty from Downloads). */
  pageUrl: string;
  fileName: string;
  /** In timbr's downloads folder: deleted once imported. */
  temporary: boolean;
}

/** A box in the window, in CSS (logical) pixels from its top left corner. */
export interface ViewRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What the native menu sends while the mtextur webview has the focus: close the overlay, or a tab key. */
export type OverlayCommand = { action: "close" } | { action: "closeProject" } | { action: "convert" } | { action: "workspace" } | { action: "tab"; tab: "projects" | "library" | "textures" | "mtextur" | "profile" | "settings" };

/** The native menu's overlay items in the app's language (tabs in the overlay's order). */
export interface OverlayMenuLabels {
  closePanel: string;
  close: string;
  tabs: string[];
  /** File › Convert a drawing… */
  convert?: string;
  /** File › Open a workspace… */
  workspace?: string;
  /** Fabriq › Quit */
  quit?: string;
}

/** Closing the app with unsaved changes (`src-tauri/src/close_guard.rs`). */
export interface AppClosing {
  /** Whether there is something to save: only then is the window's close, or Quit, held back and asked for here. */
  setUnsaved(unsaved: boolean): Promise<void>;
  onRequest(f: () => void): () => void;
  /** Closes the app. */
  quit(): Promise<void>;
}

export interface TextureBrowserApi {
  /** A webview inside the main window (desktop); false: a browser tab. */
  native: boolean;
  /** Shows mtextur over this box of the window: created the first time, shown again after (desktop); a tab (preview). */
  open(url: string, locale: string, rect: ViewRect): Promise<void>;
  /** Moves and sizes the mtextur webview over this box. */
  bounds(rect: ViewRect): Promise<void>;
  /** Hides the webview, keeping its page and login. */
  hide(): Promise<void>;
  /** Destroys the webview (the browser turned off). */
  close(): Promise<void>;
  /** Tells the shell whether the overlay is open and can be closed, and the labels of its native menu items. */
  overlayState(open: boolean, dismissible: boolean, labels: OverlayMenuLabels): Promise<void>;
  onOverlayCommand(f: (c: OverlayCommand) => void): () => void;
  /** Deletes a temporary download. */
  discard(path: string): Promise<void>;
  watchDownloads(enabled: boolean): Promise<void>;
  onDownloaded(f: (d: TextureDownload) => void): () => void;
  onRefused(f: (r: { fileName: string; reason: "type" | "size" }) => void): () => void;
}

/** An importable entry of a texture archive read by the shell. */
export interface ArchiveEntry {
  name: string;
  size: number;
}

export interface TextureFilesApi {
  available: boolean;
  /** Image, glTF and metadata entries of a zip at `path`; errors `invalid:`, `too_large:`, `not_allowed:`. */
  archiveEntries(path: string): Promise<ArchiveEntry[]>;
  archiveEntry(path: string, name: string): Promise<Uint8Array>;
  /** One image or glTF file at `path`. */
  readFile(path: string): Promise<Uint8Array>;
}

/** A native drop on the window: position in Tauri's units (see `lib/dropped-files.ts`). */
export type NativeDropEvent =
  | { type: "enter"; paths: string[]; x: number; y: number }
  | { type: "over"; x: number; y: number }
  | { type: "drop"; paths: string[]; x: number; y: number }
  | { type: "leave" };

/**
 * Tauri's native drag-drop takes file drops before the web view (HTML5 `drop` never fires in the desktop app), so drop
 * areas listen here and read the dropped files through the shell, which only reads paths of the last drop.
 */
export interface DroppedFilesApi {
  native: boolean;
  /** Returns the unsubscribe function. */
  listen(f: (e: NativeDropEvent) => void): () => void;
  read(path: string): Promise<Uint8Array>;
}

/** A file in the recent files list. */
export interface RecentFile {
  path: string;
  name: string;
  openedAt: string;
  missing: boolean;
}

/**
 * Project files. On the desktop the Rust shell opens the dialogs, checks every file it reads or writes (structure,
 * format version, size) and writes atomically; errors start with a code (`invalid:`, `newer:<v>:`, `too_large:`,
 * `not_found:`, `not_allowed:`). The browser preview has no paths: it downloads and uploads files.
 */
export interface ProjectFilesApi {
  /** Paths and dialogs (desktop); otherwise download and upload. */
  native: boolean;
  pickOpen(): Promise<string | null>;
  pickSave(name: string, near: string | null): Promise<string | null>;
  read(path: string): Promise<Uint8Array>;
  /** Writes atomically; returns the file's new modification time. */
  write(path: string, bytes: Uint8Array): Promise<string>;
  /** The file's modification time, null when it is not there. */
  stat(path: string): Promise<string | null>;
  /** Files the system asked to open before the interface listened (double-click at launch). */
  pending(): Promise<string[]>;
  /** Files the system asks to open now (double-click, drop on the window); returns the unsubscribe function. */
  onOpen(f: (path: string) => void): () => void;
  recent(): Promise<RecentFile[]>;
  addRecent(path: string, name: string): Promise<void>;
  removeRecent(path: string): Promise<void>;
  /** Browser preview: downloads the file. */
  download(name: string, bytes: Uint8Array): void;
  /** Browser preview: the file chosen in a file picker, null when cancelled. */
  upload(): Promise<File | null>;
}

/** A model downloaded from the catalogue, as the Rust shell records it. */
export interface InstalledModel {
  spec: ModelSpec;
  installedAt: string;
}

/** Download progress from the Rust shell. */
export type DownloadEvent =
  | { event: "progress"; downloaded: number; total: number; bytesPerSecond: number }
  | { event: "verifying"; file: string }
  | { event: "done" };

export interface LocalSystemInfo {
  totalMemory: number | null;
  freeDisk: number | null;
  appleSilicon: boolean;
  /** Whether the bundled llama-server is there. */
  runtime: boolean;
  /** Models with a server running now. */
  running: string[];
  /** Bytes already on disk per model id, partial downloads included. */
  partial: Record<string, number>;
}

export interface LocalModelsApi {
  available: boolean;
  installed(): Promise<InstalledModel[]>;
  /**
   * Downloads (or resumes) a model; rejects with a coded message: `busy`, `cancelled`, `disk_full:<needed>:<free>`,
   * `sha_mismatch:<file>`, `http:<status>`, `network: …`.
   */
  download(spec: ModelSpec, onEvent: (e: DownloadEvent) => void): Promise<InstalledModel>;
  cancel(id: string): Promise<boolean>;
  remove(id: string): Promise<void>;
  systemInfo(specs: ModelSpec[]): Promise<LocalSystemInfo>;
}

/** A downloadable asset of Present mode: Poly Haven's file, its size and sha256 (checked before it is kept). */
export interface SceneAsset {
  name: string;
  url: string;
  size: number;
  sha256: string;
}

export interface SceneAssetsApi {
  available: boolean;
  /** File names already downloaded. */
  present(): Promise<string[]>;
  /** Downloads (or resumes) an asset; rejects with `http:<status>`, `network: …` or `sha_mismatch:<name>`. */
  download(asset: SceneAsset, onEvent: (e: DownloadEvent) => void): Promise<void>;
  read(name: string): Promise<Uint8Array>;
}

const tauriSceneAssets: SceneAssetsApi = {
  available: true,
  present: () => invoke("scene_assets_present"),
  download: (asset, onEvent) => {
    const channel = new Channel<DownloadEvent>();
    channel.onmessage = onEvent;
    return invoke("scene_asset_download", { asset, channel });
  },
  read: async (name) => new Uint8Array(await invoke<ArrayBuffer>("scene_asset_read", { name })),
};

const noSceneAssets: SceneAssetsApi = {
  available: false,
  present: async () => [],
  download: () => Promise.reject(new Error("desktop only")),
  read: () => Promise.reject(new Error("desktop only")),
};

const tauriLocalModels: LocalModelsApi = {
  available: true,
  installed: () => invoke("local_models_installed"),
  download: (spec, onEvent) => {
    const channel = new Channel<DownloadEvent>();
    channel.onmessage = onEvent;
    return invoke("local_model_download", { spec, channel });
  },
  cancel: (id) => invoke("local_model_cancel", { id }),
  remove: (id) => invoke("local_model_delete", { id }),
  systemInfo: (specs) => invoke("local_system_info", { specs }),
};

/** The browser preview cannot download or run models. */
const noLocalModels: LocalModelsApi = {
  available: false,
  installed: async () => [],
  download: async () => {
    throw new Error("desktop_only");
  },
  cancel: async () => false,
  remove: async () => {},
  systemInfo: async () => ({ totalMemory: null, freeDisk: null, appleSilicon: false, runtime: false, running: [], partial: {} }),
};

/** A document to save: suggested name, MIME type, the file type for the save dialog, and the bytes. */
export interface ExportFile {
  name: string;
  type: string;
  /** File type shown in the save dialog, for example "PDF" with extension "pdf". */
  filter: { name: string; extension: string };
  bytes: Uint8Array;
}

/** A project as the Rust store returns it: the design travels as JSON text. */
type ProjectRow = Omit<Project, "design" | "scene" | "profileLink"> & { designJson: string; sceneJson: string | null; profileLinkJson: string | null };
const fromRow = ({ designJson, sceneJson, profileLinkJson, ...p }: ProjectRow): Project => ({ ...p, profileLink: profileLinkJson ? JSON.parse(profileLinkJson) as Project["profileLink"] : null, design: currentDesign(JSON.parse(designJson), p.name), scene: storedScene(sceneJson) });
const fromRowOrNull = (row: ProjectRow | null) => row && fromRow(row);
const designJson = (design: ProjectDesignInput | undefined) => (design === undefined ? undefined : JSON.stringify(design));

/** Reads a file; one that has not arrived from the workspace's folder yet is brought first. */
const arrived = <T>(sha256: string, read: () => Promise<T>): Promise<T> => read().catch(async (e) => {
  if (!(await files.fetch?.(sha256))) throw e;
  return read();
});

const sqliteProjects: ProjectStore = {
  list: () => invoke("project_list"),
  get: async (id) => {
    const row = await invoke<ProjectRow | null>("project_get", { id });
    return row && fromRow(row);
  },
  create: async ({ design, ...input }) => fromRow(await invoke("project_create", { input: { ...input, designJson: designJson(design) } })),
  update: async (id, { design, scene, profileLink, ...patch }) => fromRow(await invoke("project_update", {
    id, patch: { ...patch, designJson: designJson(design), sceneJson: scene === undefined ? undefined : JSON.stringify(scene), profileLinkJson: profileLink && JSON.stringify(profileLink) },
  })),
  save: async (id) => fromRow(await invoke("project_save", { id })),
  discard: async (id) => fromRow(await invoke("project_discard", { id })),
  remove: (id) => invoke("project_delete", { id }),
  duplicate: async (id, name) => fromRow(await invoke("project_duplicate", { id, name })),
  findByFile: async (path) => fromRowOrNull(await invoke<ProjectRow | null>("project_find_by_file", { path })),
  linkFile: async (id, path, modified) => fromRow(await invoke("project_link_file", { id, path, modified })),
  // The bytes travel as the raw request body, like export_save.
  addAsset: (projectId, a) => invoke<ProjectAsset>("project_asset_add", a.bytes, {
    headers: {
      "x-project-id": encodeURIComponent(projectId), "x-file-name": encodeURIComponent(a.name), "x-media-type": encodeURIComponent(a.mediaType), "x-role": a.role,
      ...(a.meubleId ? { "x-meuble-id": encodeURIComponent(a.meubleId) } : {}),
    },
  }),
  setAssetMeuble: (projectId, sha256, meubleId) => invoke("project_asset_set_meuble", { projectId, sha256, meubleId }),
  listAssets: (projectId) => invoke("project_asset_list", { projectId }),
  removeAsset: (projectId, sha256) => invoke("project_asset_remove", { projectId, sha256 }),
  readAsset: (projectId, sha256) => arrived(sha256, async () => new Uint8Array(await invoke<ArrayBuffer>("project_asset_read", { projectId, sha256 }))),
  seed: async ({ design, ...input }) => {
    const row = await invoke<ProjectRow | null>("project_seed", { input: { ...input, designJson: designJson(design) } });
    return row && fromRow(row);
  },
  listQuotes: (projectId) => invoke("quote_list", { projectId }),
  getQuote: async (id) => {
    const q = await invoke<(QuoteSummary & { quoteJson: string }) | null>("quote_get", { id });
    return q && { ...q, quote: JSON.parse(q.quoteJson) as Quote };
  },
  createQuote: (projectId, quote) => invoke("quote_create", { projectId, quoteJson: JSON.stringify(quote) }),
};

/** Profile versions and the draft as the Rust store returns them: the profile travels as JSON text. */
type VersionRow = ProfileVersionSummary & { profileJson: string };
type DraftRow = Omit<ProfileDraft, "profile"> & { profileJson: string };
const fromVersion = (row: VersionRow | null): ProfileVersion | null => {
  if (!row) return null;
  const { profileJson, ...s } = row;
  return { ...s, profile: JSON.parse(profileJson) };
};
const fromDraft = (row: DraftRow | null): ProfileDraft | null => {
  if (!row) return null;
  const { profileJson, ...s } = row;
  return { ...s, profile: JSON.parse(profileJson) };
};

const sqliteProfiles: ProfileStore = {
  seed: async (profile, note) => fromVersion(await invoke("profile_seed", { profileJson: JSON.stringify(profile), note })),
  current: async () => fromVersion(await invoke("profile_current")),
  versions: () => invoke("profile_versions"),
  getVersion: async (version) => fromVersion(await invoke("profile_version_get", { version })),
  getDraft: async () => fromDraft(await invoke("profile_draft_get")),
  saveDraft: async (profile, basedOn) => fromDraft(await invoke("profile_draft_save", { profileJson: JSON.stringify(profile), basedOn }))!,
  discardDraft: () => invoke("profile_draft_discard"),
  publish: async (profile, note) => fromVersion(await invoke("profile_publish", { profileJson: JSON.stringify(profile), note }))!,
};

/** A job as the Rust store returns it: design, engine result and extraction travel as JSON text. */
type JobRow = Omit<Job, "design" | "engine" | "extraction"> & { designJson: string | null; engineJson: string | null; extractionJson: string | null };
const parse = <T>(json: string | null): T | null => (json === null ? null : (JSON.parse(json) as T));
const fromJob = ({ designJson, engineJson, extractionJson, ...j }: JobRow): Job => currentJob({ ...j, design: parse(designJson), engine: parse(engineJson), extraction: parse(extractionJson) });
const toJobRow = ({ design, engine, extraction, ...i }: JobInput) => ({
  ...i,
  designJson: design === null ? null : JSON.stringify(design),
  engineJson: engine === null ? null : JSON.stringify(engine),
  extractionJson: extraction === null ? null : JSON.stringify(extraction),
});

const sqliteLibrary: LibraryStore = {
  list: async () => (await invoke<JobRow[]>("library_list")).map(fromJob),
  get: async (id) => {
    const row = await invoke<JobRow | null>("library_get", { id });
    return row && fromJob(row);
  },
  create: async (input) => fromJob(await invoke("library_create", { input: toJobRow(input) })),
  update: async (id, input) => fromJob(await invoke("library_update", { id, input: toJobRow(input) })),
  remove: (id) => invoke("library_delete", { id }),
  // The bytes travel as the raw request body, like export_save.
  addFile: (jobId, d) => invoke<FileAdded>("library_file_add", d.bytes, {
    headers: { "x-job-id": encodeURIComponent(jobId), "x-file-name": encodeURIComponent(d.name), "x-media-type": encodeURIComponent(d.mediaType), "x-kind": d.kind },
  }),
  readFile: async (id) => new Uint8Array(await invoke<ArrayBuffer>("library_file_read", { id })),
  fileText: (id) => invoke("library_file_text", { id }),
  setFileText: (id, text) => invoke("library_file_set_text", { id, text }),
  removeFile: (id) => invoke("library_file_remove", { id }),
  setEmbedding: (jobId, model, vector, textHash) => invoke("library_embedding_set", { jobId, model, vector, textHash }),
  embeddingHashes: async (model) => Object.fromEntries((await invoke<Array<{ jobId: string; textHash: string }>>("library_embedding_hashes", { model })).map((h) => [h.jobId, h.textHash])),
  vectorSearch: (model, vector, k) => invoke("library_vector_search", { model, vector, k }),
  calibrationSet: async () => (await invoke<JobRow[]>("library_calibration_set")).map(fromJob),
};

/** A run as the Rust store returns it: profile, jobs and results travel as one JSON text. */
type RunRow = Omit<CalibrationRun, "profileId" | "profileName" | "profile" | "jobs" | "results"> & { jobCount: number; runJson: string };
const fromRun = ({ runJson, jobCount: _, ...r }: RunRow): CalibrationRun => ({ ...r, ...(JSON.parse(runJson) as ReturnType<typeof runBody>) });

const sqliteCalibration: CalibrationStore = {
  list: async () => (await invoke<RunRow[]>("calibration_run_list")).map(fromRun),
  create: async (i) => fromRun(await invoke("calibration_run_create", {
    input: { profileSource: i.profileSource, profileVersion: i.profileVersion, engineVersion: i.engineVersion, runJson: JSON.stringify(runBody(i)) },
  })),
  remove: (id) => invoke("calibration_run_delete", { id }),
};

const nativeFiles: ProjectFilesApi = {
  native: true,
  pickOpen: () => invoke("project_file_pick_open"),
  pickSave: (name, near) => invoke("project_file_pick_save", { name, near }),
  read: async (path) => new Uint8Array(await invoke<ArrayBuffer>("project_file_read", { path })),
  write: (path, bytes) => invoke<string>("project_file_write", bytes, { headers: { "x-path": encodeURIComponent(path) } }),
  stat: (path) => invoke("project_file_stat", { path }),
  pending: () => invoke("project_file_pending"),
  onOpen: (f) => {
    let stop: (() => void) | null = null;
    let stopped = false;
    void listen<string>("project-file-open", (e) => f(e.payload)).then((un) => (stopped ? un() : (stop = un)));
    return () => {
      stopped = true;
      stop?.();
    };
  },
  recent: () => invoke("recent_files_list"),
  addRecent: (path, name) => invoke("recent_file_add", { path, name }),
  removeRecent: (path) => invoke("recent_file_remove", { path }),
  download: () => {},
  upload: async () => null,
};

const nativeDrops: DroppedFilesApi = {
  native: true,
  listen: (f) => {
    let stop: (() => void) | null = null;
    let stopped = false;
    void getCurrentWebview().onDragDropEvent(({ payload: p }) => {
      if (p.type === "leave") f({ type: "leave" });
      else if (p.type === "drop" || p.type === "enter") f({ type: p.type, paths: p.paths, x: p.position.x, y: p.position.y });
      else f({ type: p.type, x: p.position.x, y: p.position.y });
    }).then((un) => (stopped ? un() : (stop = un)));
    return () => {
      stopped = true;
      stop?.();
    };
  },
  read: async (path) => new Uint8Array(await invoke<ArrayBuffer>("dropped_file_read", { path })),
};

const noDrops: DroppedFilesApi = {
  native: false,
  listen: () => () => {},
  read: () => Promise.reject(new Error("not_allowed: no native drops in the browser")),
};

const sqliteTextures: TextureStore = {
  list: async () => (await invoke<TextureRow[]>("texture_list")).map(fromTextureRow).filter((x): x is StoredTexture => x !== null),
  get: async (id) => {
    const row = await invoke<TextureRow | null>("texture_get", { id });
    return row && fromTextureRow(row);
  },
  // The bytes travel as the raw request body.
  addMap: (bytes) => invoke<string>("texture_map_add", bytes),
  put: async (texture, thumbnail) => {
    const row = fromTextureRow(await invoke<TextureRow>("texture_put", { textureJson: JSON.stringify(texture), thumbnail: thumbnail ?? null }));
    if (!row) throw new Error("invalid: the texture was not stored");
    return row;
  },
  remove: (id, force = false) => invoke("texture_delete", { id, force }),
  readMap: (sha256) => arrived(sha256, async () => new Uint8Array(await invoke<ArrayBuffer>("texture_map_read", { sha256 }))),
};

const nativeTextureFiles: TextureFilesApi = {
  available: true,
  archiveEntries: (path) => invoke("texture_import_archive", { path }),
  archiveEntry: async (path, name) => new Uint8Array(await invoke<ArrayBuffer>("texture_import_entry", { path, name })),
  readFile: async (path) => new Uint8Array(await invoke<ArrayBuffer>("texture_import_file", { path })),
};

const noTextureFiles: TextureFilesApi = {
  available: false,
  archiveEntries: () => Promise.reject(new Error("not_allowed: desktop only")),
  archiveEntry: () => Promise.reject(new Error("not_allowed: desktop only")),
  readFile: () => Promise.reject(new Error("not_allowed: desktop only")),
};

/** Subscribes to a shell event; the returned function unsubscribes (also before the subscription is made). */
function onEvent<T>(name: string, f: (payload: T) => void): () => void {
  let stop: (() => void) | null = null;
  let stopped = false;
  void listen<T>(name, (e) => f(e.payload)).then((un) => (stopped ? un() : (stop = un)));
  return () => {
    stopped = true;
    stop?.();
  };
}

const nativeTextureBrowser: TextureBrowserApi = {
  native: true,
  // The shell decides the page (mtextur in the locale); the URL is for the preview's tab.
  open: (_url, locale, r) => invoke("texture_browser_open", { locale, x: r.x, y: r.y, width: r.width, height: r.height }),
  bounds: (r) => invoke("texture_browser_bounds", { x: r.x, y: r.y, width: r.width, height: r.height }),
  hide: () => invoke("texture_browser_hide"),
  close: () => invoke("texture_browser_close"),
  overlayState: (open, dismissible, labels) => invoke("overlay_state", { open, dismissible, labels }),
  onOverlayCommand: (f) => onEvent("overlay-command", f),
  discard: (path) => invoke("texture_download_discard", { path }),
  watchDownloads: (enabled) => invoke("downloads_watch_set", { enabled }),
  onDownloaded: (f) => onEvent("texture-downloaded", f),
  onRefused: (f) => onEvent("texture-download-refused", f),
};

const tabTextureBrowser: TextureBrowserApi = {
  native: false,
  async open(url) {
    window.open(url, "_blank", "noopener");
  },
  async bounds() {},
  async hide() {},
  async close() {},
  async overlayState() {},
  onOverlayCommand: () => () => {},
  async discard() {},
  async watchDownloads() {},
  onDownloaded: () => () => {},
  onRefused: () => () => {},
};

const desktop: Platform = {
  kind: "desktop",
  async readSettings(name) {
    const raw = await invoke<string | null>("settings_read", { name });
    return raw === null ? null : JSON.parse(raw);
  },
  writeSettings: (name, value) => invoke("settings_write", { name, json: JSON.stringify(value, null, 2) }),
  setSecret: (providerId, key) => invoke("secret_set", { providerId, key }),
  deleteSecret: (providerId) => invoke("secret_delete", { providerId }),
  secretStatus: (providerIds) => invoke("secret_status", { providerIds }),
  transport: (req) => invoke<HttpResponse>("ai_http", { req }),
  closing: {
    setUnsaved: (unsaved) => invoke("close_guard_set", { unsaved }),
    onRequest: (f) => onEvent("close-requested", () => {
      void invoke("close_guard_heard");
      f();
    }),
    quit: () => invoke("app_quit"),
  },
  projects: watched(sqliteProjects),
  profiles: sqliteProfiles,
  library: sqliteLibrary,
  calibration: sqliteCalibration,
  textures: sqliteTextures,
  textureFiles: nativeTextureFiles,
  textureBrowser: nativeTextureBrowser,
  saveFile: (name, contents) => invoke<string>("export_text", { name, contents }),
  // The bytes travel as the raw request body; the Rust shell opens the save dialog and writes the file.
  saveAs: (file) => invoke<string | null>("export_save", file.bytes, {
    headers: { "x-file-name": encodeURIComponent(file.name), "x-filter-name": encodeURIComponent(file.filter.name), "x-filter-ext": encodeURIComponent(file.filter.extension) },
  }),
  revealFile: (path) => revealItemInDir(path),
  localModels: tauriLocalModels,
  sceneAssets: tauriSceneAssets,
  files: nativeFiles,
  drops: nativeDrops,
};

/** Refuses what the shell refuses (`settings.rs`: names are file names), so that the preview and its tests notice. */
function settingsKey(name: string): string {
  if (!/^[a-z0-9_-]+$/.test(name)) throw new Error("invalid settings name");
  return `timbr.settings.${name}`;
}
const memoryKeys = new Map<string, string>();

function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function keyHeader(req: HttpRequest): Record<string, string> {
  const key = memoryKeys.get(req.providerId);
  if (!key) return {};
  switch (req.auth) {
    case "bearer": return { authorization: `Bearer ${key}` };
    case "x-api-key": return { "x-api-key": key, "anthropic-dangerous-direct-browser-access": "true" };
    case "x-goog-api-key": return { "x-goog-api-key": key };
    case "none": return {};
  }
}

/** The file picker of the browser preview, for `.timbr` files. */
function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = Object.assign(document.createElement("input"), { type: "file", accept });
    input.addEventListener("change", () => resolve(input.files?.[0] ?? null), { once: true });
    input.addEventListener("cancel", () => resolve(null), { once: true });
    input.click();
  });
}

const browserFiles: ProjectFilesApi = {
  native: false,
  pickOpen: async () => null,
  pickSave: async () => null,
  read: async () => {
    throw new Error("not_allowed: no file paths in the browser preview");
  },
  write: async () => {
    throw new Error("not_allowed: no file paths in the browser preview");
  },
  stat: async () => null,
  pending: async () => [],
  onOpen: () => () => {},
  recent: async () => [],
  addRecent: async () => {},
  removeRecent: async () => {},
  download: (name, bytes) => download(name, new Blob([bytes as BlobPart], { type: "application/x-timbr-project" })),
  upload: () => pickFile(".timbr,application/x-timbr-project,application/zip"),
};

const previewProjects = localProjectStore(previewStorage, undefined, undefined, indexedDbBlobStore(previewName("timbr-assets")));
const readPreviewAsset = previewProjects.readAsset;
previewProjects.readAsset = (id, sha) => arrived(sha, () => readPreviewAsset(id, sha));
const previewTextures = localTextureStore(previewStorage, indexedDbBlobStore(previewName("timbr-textures")), async (id) => {
    const profiles = localProfileStore(previewStorage);
    const [current, draft] = await Promise.all([profiles.current(), profiles.getDraft()]);
    return [...boardsUsingTexture(current?.profile as never, id), ...boardsUsingTexture(draft?.profile as never, id)];
});
const readPreviewMap = previewTextures.readMap;
previewTextures.readMap = (sha) => arrived(sha, () => readPreviewMap(sha));
/** Those of the open workspace, and those of this computer (`settings.rs`). */
const settingsStore = (name: string) => (["ai", "texture-folders", "session", "workspace"].includes(name) ? previewStorage : localStorage);

const browser: Platform = {
  kind: "browser",
  async readSettings(name) {
    const raw = settingsStore(name).getItem(settingsKey(name));
    return raw === null ? null : JSON.parse(raw);
  },
  async writeSettings(name, value) {
    settingsStore(name).setItem(settingsKey(name), JSON.stringify(value));
  },
  async setSecret(providerId, key) {
    memoryKeys.set(providerId, key.trim());
  },
  async deleteSecret(providerId) {
    memoryKeys.delete(providerId);
  },
  async secretStatus(providerIds) {
    return Object.fromEntries(providerIds.map((id) => [id, memoryKeys.has(id)]));
  },
  async transport(req) {
    const res = await fetch(req.url, { method: req.method, headers: { ...req.headers, ...keyHeader(req) }, body: req.body });
    return { status: res.status, body: await res.text() };
  },
  // A tab cannot hold back its close: the tests ask for it, and an empty page is the app closed.
  closing: {
    setUnsaved: async () => {},
    onRequest: (f) => {
      window.addEventListener("timbr:close-requested", f);
      return () => window.removeEventListener("timbr:close-requested", f);
    },
    quit: async () => window.location.replace("about:blank"),
  },
  projects: watched(previewProjects),
  profiles: localProfileStore(previewStorage),
  library: localLibraryStore(previewStorage, indexedDbBlobStore(previewName("timbr-library"))),
  calibration: localCalibrationStore(previewStorage),
  textures: previewTextures,
  textureFiles: noTextureFiles,
  textureBrowser: tabTextureBrowser,
  async saveFile(name, contents, type) {
    download(name, new Blob([contents], { type }));
    return null;
  },
  async saveAs(file) {
    download(file.name, new Blob([file.bytes as BlobPart], { type: file.type }));
    return "downloaded";
  },
  async revealFile() {},
  localModels: noLocalModels,
  sceneAssets: noSceneAssets,
  files: browserFiles,
  drops: noDrops,
};

export const platform: Platform = isTauri() ? desktop : browser;
