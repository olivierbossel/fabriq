import { parseSettings } from "@timbr/ai";
import { isLocale, STORAGE_KEY } from "../../i18n/locales";
import { loadCsvFormat, saveCsvFormat } from "../cutlist";
import { platform } from "../platform";
import { parseBrowserSettings, TEXTURE_BROWSER_SETTINGS } from "../textures/browser";
import { parseTextureFolders, TEXTURE_FOLDERS_SETTINGS } from "../textures/folder-list";
import { readThemePreference, writeThemePreference } from "../theme";
import { settingsApplied } from "./events";
import { mergeAi, mergeTextureFolders, sharedAi, type ProfileSettings } from "./settings";

/** Where the app keeps the settings of the profile in use, taken and replaced as a whole. */
const AI_SETTINGS = "ai";

const storage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export async function captureSettings(): Promise<ProfileSettings> {
  const lang = document.documentElement.lang;
  const read = (name: string) => platform.readSettings(name).catch(() => null);
  return {
    locale: isLocale(lang) ? lang : undefined,
    theme: readThemePreference(storage()),
    csv: loadCsvFormat(),
    ai: sharedAi(parseSettings(await read(AI_SETTINGS))),
    watchDownloads: parseBrowserSettings(await read(TEXTURE_BROWSER_SETTINGS)).watchDownloads,
    textureFolders: parseTextureFolders(await read(TEXTURE_FOLDERS_SETTINGS)),
  };
}

export async function applySettings(s: ProfileSettings): Promise<void> {
  const read = (name: string) => platform.readSettings(name).catch(() => null);
  if (s.locale) storage()?.setItem(STORAGE_KEY, s.locale);
  if (s.theme) writeThemePreference(storage(), s.theme);
  if (s.csv) saveCsvFormat(s.csv);
  if (s.ai) await platform.writeSettings(AI_SETTINGS, mergeAi(parseSettings(await read(AI_SETTINGS)), s.ai));
  if (s.watchDownloads !== undefined) await platform.writeSettings(TEXTURE_BROWSER_SETTINGS, { ...parseBrowserSettings(await read(TEXTURE_BROWSER_SETTINGS)), watchDownloads: s.watchDownloads });
  if (s.textureFolders) await platform.writeSettings(TEXTURE_FOLDERS_SETTINGS, mergeTextureFolders(parseTextureFolders(await read(TEXTURE_FOLDERS_SETTINGS)), s.textureFolders));
  settingsApplied.emit();
}
