import { z } from "zod";
import type { TextureDownload, TextureFilesApi } from "../platform";
import type { FileEntry } from "./archive";
import { extensionOf } from "./detect";

/**
 * The mtextur browser's settings and the reading of its downloads. timbr never fetches mtextur itself: the user
 * browses it in a window (desktop) or a tab (preview), and only the files they download reach the import dialog.
 */

export const TEXTURE_BROWSER_SETTINGS = "texture-browser";
/** mtextur's home page; its terms are linked from every page. */
export const MTEXTUR_HOME = "https://www.mtextur.com/";

const SettingsSchema = z.object({
  enabled: z.boolean().catch(false),
  /** When the user confirmed reading mtextur's terms (ISO date-time). */
  acceptedAt: z.string().max(40).nullable().catch(null),
  watchDownloads: z.boolean().catch(false),
});
export type TextureBrowserSettings = z.infer<typeof SettingsSchema>;
export const DEFAULT_BROWSER_SETTINGS: TextureBrowserSettings = { enabled: false, acceptedAt: null, watchDownloads: false };

/** The stored settings, or the defaults (off) when missing or unreadable; enabled only with a confirmation date. */
export function parseBrowserSettings(raw: unknown): TextureBrowserSettings {
  const r = SettingsSchema.safeParse(raw ?? {});
  if (!r.success) return DEFAULT_BROWSER_SETTINGS;
  return { ...r.data, enabled: r.data.enabled && !!r.data.acceptedAt };
}

/** mtextur in the interface language. */
export function mtexturUrl(locale: string): string {
  const u = new URL(MTEXTUR_HOME);
  u.searchParams.set("locale", locale);
  return u.toString();
}

/** The files of a download, read through the shell: a zip's importable entries, or the file itself. */
export async function downloadEntries(d: Pick<TextureDownload, "path" | "fileName">, files: TextureFilesApi): Promise<FileEntry[]> {
  if (extensionOf(d.fileName) === "zip" || extensionOf(d.path) === "zip") {
    const list = await files.archiveEntries(d.path);
    return Promise.all(list.map(async (e) => ({ name: e.name, bytes: await files.archiveEntry(d.path, e.name) })));
  }
  return [{ name: d.fileName, bytes: await files.readFile(d.path) }];
}

/** What a download tells about its source: the mtextur page (when it is one) and the licence note. */
export function downloadSource(d: Pick<TextureDownload, "pageUrl">, licenceNote: string) {
  let mtextur = false;
  try {
    const host = new URL(d.pageUrl).hostname;
    mtextur = host === "mtextur.com" || host.endsWith(".mtextur.com");
  } catch {
    // Not a page (Downloads): a file.
  }
  return mtextur ? { kind: "mtextur" as const, url: d.pageUrl, licenceNote } : { kind: "file" as const };
}
