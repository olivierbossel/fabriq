import type { HttpRequest, HttpResponse, Transport } from "@timbr/ai";
import { invoke, isTauri } from "@tauri-apps/api/core";

/**
 * What the interface needs from the machine: settings files, the OS credential store and a way to reach model providers.
 * In the desktop app all of it goes through the Rust shell, which keeps API keys out of the interface.
 * In the browser preview (`pnpm dev:web`) settings use localStorage, keys stay in memory for the session,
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
}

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
};

export const platform: Platform = isTauri() ? desktop : browser;
