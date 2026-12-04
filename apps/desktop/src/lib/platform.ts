import type { HttpRequest, HttpResponse, Transport } from "@timbr/ai";
import type { DesignInput, Quote } from "@timbr/engine";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { localProjectStore, type Project, type ProjectStore, type QuoteSummary } from "./projects";

/**
 * What the interface needs from the machine: settings files, the OS credential store, a way to reach model providers
 * and the project store.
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
}

/** A project as the Rust store returns it: the design travels as JSON text. */
type ProjectRow = Omit<Project, "design"> & { designJson: string };
const fromRow = ({ designJson, ...p }: ProjectRow): Project => ({ ...p, design: JSON.parse(designJson) as DesignInput });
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
};

const memoryKeys = new Map<string, string>();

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
};

export const platform: Platform = isTauri() ? desktop : browser;
