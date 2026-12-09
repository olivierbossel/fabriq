import type { HttpRequest, HttpResponse, ModelSpec, Transport } from "@timbr/ai";
import type { DesignInput, Quote } from "@timbr/engine";
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { localCalibrationStore, runBody, type CalibrationRun, type CalibrationStore } from "./calibration/store";
import { currentJob, indexedDbBlobStore, localLibraryStore, type FileAdded, type Job, type JobInput, type LibraryStore } from "./library/store";
import { localProfileStore, type ProfileDraft, type ProfileStore, type ProfileVersion, type ProfileVersionSummary } from "./profiles";
import { currentDesign, localProjectStore, type Project, type ProjectStore, type QuoteSummary } from "./projects";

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
  projects: ProjectStore;
  profiles: ProfileStore;
  library: LibraryStore;
  calibration: CalibrationStore;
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
type ProjectRow = Omit<Project, "design"> & { designJson: string };
const fromRow = ({ designJson, ...p }: ProjectRow): Project => ({ ...p, design: currentDesign(JSON.parse(designJson)) });
const designJson = (design: DesignInput | undefined) => (design === undefined ? undefined : JSON.stringify(design));

const sqliteProjects: ProjectStore = {
  list: () => invoke("project_list"),
  get: async (id) => {
    const row = await invoke<ProjectRow | null>("project_get", { id });
    return row && fromRow(row);
  },
  create: async ({ design, ...input }) => fromRow(await invoke("project_create", { input: { ...input, designJson: designJson(design) } })),
  update: async (id, { design, ...patch }) => fromRow(await invoke("project_update", { id, patch: { ...patch, designJson: designJson(design) } })),
  remove: (id) => invoke("project_delete", { id }),
  duplicate: async (id, name) => fromRow(await invoke("project_duplicate", { id, name })),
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
  projects: sqliteProjects,
  profiles: sqliteProfiles,
  library: sqliteLibrary,
  calibration: sqliteCalibration,
  saveFile: (name, contents) => invoke<string>("export_text", { name, contents }),
  // The bytes travel as the raw request body; the Rust shell opens the save dialog and writes the file.
  saveAs: (file) => invoke<string | null>("export_save", file.bytes, {
    headers: { "x-file-name": encodeURIComponent(file.name), "x-filter-name": encodeURIComponent(file.filter.name), "x-filter-ext": encodeURIComponent(file.filter.extension) },
  }),
  revealFile: (path) => revealItemInDir(path),
  localModels: tauriLocalModels,
};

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

const browser: Platform = {
  kind: "browser",
  async readSettings(name) {
    const raw = localStorage.getItem(`timbr.settings.${name}`);
    return raw === null ? null : JSON.parse(raw);
  },
  async writeSettings(name, value) {
    localStorage.setItem(`timbr.settings.${name}`, JSON.stringify(value));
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
  projects: localProjectStore(localStorage),
  profiles: localProfileStore(localStorage),
  library: localLibraryStore(localStorage, indexedDbBlobStore()),
  calibration: localCalibrationStore(localStorage),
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
};

export const platform: Platform = isTauri() ? desktop : browser;
