import { parseSettings } from "@timbr/ai";
import { z } from "zod";
import { isLocale, STORAGE_KEY } from "../../i18n/locales";
import { loadCsvFormat, saveCsvFormat } from "../cutlist";
import { platform } from "../platform";
import { parseBrowserSettings, TEXTURE_BROWSER_SETTINGS } from "../textures/browser";
import { parseTextureFolders, TEXTURE_FOLDERS_SETTINGS } from "../textures/folder-list";
import { readThemePreference, writeThemePreference } from "../theme";
import { settingsApplied, settingsTouched } from "./events";
import { mergeAi, mergeTextureFolders, sharedAi, type WorkspaceSettings } from "./settings";

/** Where the app keeps the settings of the open workspace, taken and replaced as a whole. */
const AI_SETTINGS = "ai";

/** The models the workspace names; a computer that downloads one adds it (`AiModelsPage`). */
export const WORKSPACE_FILE = "workspace";
const LocalSchema = z.object({
  localModels: z.array(z.string()).catch([]),
  /** Language, theme… as they were when the workspace was last left: those are kept once for all workspaces. */
  left: z.unknown().optional(),
});
export const readWorkspaceFile = async () => LocalSchema.parse((await platform.readSettings(WORKSPACE_FILE).catch(() => null)) ?? {});
export const writeWorkspaceFile = async (p: Partial<z.infer<typeof LocalSchema>>) => platform.writeSettings(WORKSPACE_FILE, { ...(await readWorkspaceFile()), ...p });

export async function rememberModels(ids: readonly string[]): Promise<void> {
  const { localModels } = await readWorkspaceFile();
  const added = ids.filter((id) => !localModels.includes(id));
  if (!added.length) return;
  await writeWorkspaceFile({ localModels: [...localModels, ...added] });
  settingsTouched.emit();
}
/** Deleted here; a computer that still has it names it again. */
export async function forgetModel(id: string): Promise<void> {
  await writeWorkspaceFile({ localModels: (await readWorkspaceFile()).localModels.filter((m) => m !== id) });
  settingsTouched.emit();
}

const storage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export async function captureSettings(): Promise<WorkspaceSettings> {
  const lang = document.documentElement.lang;
  const read = (name: string) => platform.readSettings(name).catch(() => null);
  return {
    locale: isLocale(lang) ? lang : undefined,
    theme: readThemePreference(storage()),
    csv: loadCsvFormat(),
    ai: sharedAi(parseSettings(await read(AI_SETTINGS))),
    watchDownloads: parseBrowserSettings(await read(TEXTURE_BROWSER_SETTINGS)).watchDownloads,
    textureFolders: parseTextureFolders(await read(TEXTURE_FOLDERS_SETTINGS)),
    localModels: (await readWorkspaceFile()).localModels,
  };
}

export async function applySettings(s: WorkspaceSettings): Promise<void> {
  const read = (name: string) => platform.readSettings(name).catch(() => null);
  if (s.locale) storage()?.setItem(STORAGE_KEY, s.locale);
  if (s.theme) writeThemePreference(storage(), s.theme);
  if (s.csv) saveCsvFormat(s.csv);
  if (s.ai) await platform.writeSettings(AI_SETTINGS, mergeAi(parseSettings(await read(AI_SETTINGS)), s.ai));
  if (s.watchDownloads !== undefined) await platform.writeSettings(TEXTURE_BROWSER_SETTINGS, { ...parseBrowserSettings(await read(TEXTURE_BROWSER_SETTINGS)), watchDownloads: s.watchDownloads });
  if (s.textureFolders) await platform.writeSettings(TEXTURE_FOLDERS_SETTINGS, mergeTextureFolders(parseTextureFolders(await read(TEXTURE_FOLDERS_SETTINGS)), s.textureFolders));
  if (s.localModels) await writeWorkspaceFile({ localModels: s.localModels });
  settingsApplied.emit();
}
