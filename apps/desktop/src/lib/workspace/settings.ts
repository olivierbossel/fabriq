import { AiSettings } from "@timbr/ai";
import { z } from "zod";
import { isLocale, type Locale } from "../../i18n/locales";
import type { ConnectedFolder, KeyedService, SmbShare } from "../folders/api";
import { parseTextureFolders, type TextureFolder } from "../textures/folder-list";
import { isThemePreference, type ThemePreference } from "../theme";

/**
 * The settings of a workspace beside its company profile: language, theme, CSV format, AI services, texture folders.
 * The app reads and writes them where it always did; `captureSettings` (places.ts) takes them from there to send them,
 * `applySettings` puts those of the folder there and tells every screen. What is about one computer stays out: window,
 * session, models downloaded on it (only their list travels).
 */
export interface WorkspaceSettings {
  locale?: Locale | undefined;
  theme?: ThemePreference | undefined;
  csv?: { separator: ";" | ","; decimal: "." | "," } | undefined;
  ai?: AiSettings | undefined;
  watchDownloads?: boolean | undefined;
  textureFolders?: TextureFolder[] | undefined;
  /** The catalogue models the workspace uses; each computer downloads them itself. */
  localModels?: string[] | undefined;
}
export const SETTING_KEYS = ["locale", "theme", "csv", "ai", "watchDownloads", "textureFolders", "localModels"] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

const Schema = z.object({
  locale: z.custom<Locale>(isLocale).optional().catch(undefined),
  theme: z.custom<ThemePreference>(isThemePreference).optional().catch(undefined),
  csv: z.object({ separator: z.enum([";", ","]), decimal: z.enum([".", ","]) }).optional().catch(undefined),
  ai: z.unknown().optional(),
  watchDownloads: z.boolean().optional().catch(undefined),
  textureFolders: z.unknown().optional(),
  localModels: z.array(z.string().max(200)).max(200).optional().catch(undefined),
});

/** Settings read from a file or the database; what cannot be read is absent, and then left as it is. */
export function parseWorkspaceSettings(raw: unknown): WorkspaceSettings {
  const r = Schema.safeParse(raw ?? {});
  if (!r.success) return {};
  const { ai: rawAi, textureFolders, ...rest } = r.data;
  // Not readable (a service this Fabriq does not know): left out, so that the services here are not emptied.
  const ai = AiSettings.safeParse(rawAi);
  return {
    ...rest,
    ...(ai.success ? { ai: sharedAi(ai.data) } : {}),
    ...(textureFolders !== undefined ? { textureFolders: parseTextureFolders(textureFolders) } : {}),
  };
}

/** AI settings without what is about this computer: the models downloaded on it and the tasks they do. */
export function sharedAi(s: AiSettings): AiSettings {
  const local = new Set(s.providers.filter((p) => p.kind === "builtin").map((p) => p.id));
  return {
    ...s,
    providers: s.providers.filter((p) => !local.has(p.id)),
    routes: Object.fromEntries(Object.entries(s.routes).filter(([, r]) => r && !local.has(r.providerId))) as AiSettings["routes"],
  };
}

/** The workspace's AI settings on this computer: its own downloaded models stay, and keep the tasks the workspace gives no one. */
export function mergeAi(here: AiSettings, shared: AiSettings): AiSettings {
  const local = here.providers.filter((p) => p.kind === "builtin");
  const ids = new Set(local.map((p) => p.id));
  const kept = Object.fromEntries(Object.entries(here.routes).filter(([, r]) => r && ids.has(r.providerId)));
  return { ...shared, providers: [...local, ...shared.providers.filter((p) => !ids.has(p.id))], routes: { ...kept, ...shared.routes } };
}

/** A setting as it is compared: connection test results and where a local folder is on this computer are no change. */
function plain(s: WorkspaceSettings, k: SettingKey): unknown {
  if (k === "ai" && s.ai) return { ...s.ai, providers: s.ai.providers.map(({ checks: _, ...p }) => p) };
  if (k === "textureFolders" && s.textureFolders) return s.textureFolders.map((f) => (f.location.kind === "local" ? { ...f, location: "local" } : f));
  return s[k];
}

/** What differs when two settings are compared. */
export function settingChanges(a: WorkspaceSettings, b: WorkspaceSettings): SettingKey[] {
  // A setting one side does not have is left as it is, so it is no change.
  return SETTING_KEYS.filter((k) => a[k] !== undefined && b[k] !== undefined && stable(plain(a, k)) !== stable(plain(b, k)));
}

/** JSON with sorted keys. */
export function stable(v: unknown): string {
  return JSON.stringify(v, (_, x: unknown) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1))) : x)) ?? "null";
}

/** The services with the address each key is for. */
export const servicesOf = (s: WorkspaceSettings): KeyedService[] => (s.ai?.providers ?? []).map((p) => ({ id: p.id, endpoint: `${p.kind}|${p.baseUrl.trim().replace(/\/+$/, "")}` }));
export const sharesOf = (s: WorkspaceSettings): ConnectedFolder[] => (s.textureFolders ?? []).flatMap((f) => (f.location.kind === "smb" ? [{ id: f.id, ...f.location }] : []));

/**
 * The services whose key must be forgotten before `next` is used: a key kept under the same id is for another address, or
 * for one not known here. Without this, changing an address in a shared file would send the key there.
 */
export function foreignKeys(next: WorkspaceSettings, known: readonly WorkspaceSettings[]): string[] {
  const all = known.flatMap(servicesOf);
  return servicesOf(next).filter((s) => {
    const same = all.filter((o) => o.id === s.id);
    return same.length === 0 || same.some((o) => o.endpoint !== s.endpoint);
  }).map((s) => s.id);
}

/** The workspace's texture folders on this computer: a local folder found again here keeps its place. */
export function mergeTextureFolders(here: readonly TextureFolder[], shared: readonly TextureFolder[]): TextureFolder[] {
  return shared.map((f) => {
    const own = here.find((h) => h.id === f.id);
    return own?.location.kind === "local" && f.location.kind === "local" ? { ...f, location: own.location } : f;
  });
}

/** Everything the `settings` item holds. */
export interface SettingsData {
  /** The workspace's name. */
  name: string;
  settings: WorkspaceSettings;
  shares: SmbShare[];
}
const ShareSchema = z.object({ id: z.string().regex(/^[a-zA-Z0-9]{1,64}$/), server: z.string().min(1), share: z.string().min(1), username: z.string() });

export function parseSettingsData(raw: unknown): SettingsData {
  const r = (raw && typeof raw === "object" ? raw : {}) as { name?: unknown; settings?: unknown; shares?: unknown };
  return {
    name: typeof r.name === "string" ? r.name.trim().slice(0, 120) : "",
    settings: parseWorkspaceSettings(r.settings),
    shares: (Array.isArray(r.shares) ? r.shares : []).flatMap((s) => {
      const p = ShareSchema.safeParse(s);
      return p.success ? [p.data] : [];
    }),
  };
}

/** Whether two differ in something to share. */
export const sameSettings = (a: SettingsData, b: SettingsData): boolean => {
  const shares = (d: SettingsData) => stable([...d.shares].map(({ id, server, share, username }) => ({ id, server, share, username })).sort((x, y) => (x.id < y.id ? -1 : 1)));
  return a.name === b.name && shares(a) === shares(b) && settingChanges(a.settings, b.settings).length === 0;
};
