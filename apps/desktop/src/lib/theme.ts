/**
 * Colour theme: the user's preference (light, dark or follow the system), its resolution and its storage.
 * The same rules run before the first paint in the script of `index.html` (kept in step by `theme.test.ts`).
 */

export const THEME_PREFERENCES = ["light", "dark", "system"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type Theme = "light" | "dark";

/** Saved like the interface language (`timbr.locale`): in the webview's local storage. */
export const THEME_STORAGE_KEY = "timbr.theme";
export const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * The preference mirrored for the Rust shell (`appearance.json` in the app config directory), which reads it at launch
 * to give the native window the theme's background before the webview paints (src-tauri/src/appearance.rs).
 */
export const APPEARANCE_SETTINGS = "appearance";

export function isThemePreference(v: unknown): v is ThemePreference {
  return THEME_PREFERENCES.includes(v as ThemePreference);
}

/** The saved preference; System when nothing valid is saved or storage is unavailable. */
export function readThemePreference(storage: Pick<Storage, "getItem"> | null | undefined): ThemePreference {
  try {
    const saved = storage?.getItem(THEME_STORAGE_KEY);
    return isThemePreference(saved) ? saved : "system";
  } catch {
    return "system";
  }
}

/** Saves the preference; false when storage refused (the choice then lasts for this session). */
export function writeThemePreference(storage: Pick<Storage, "setItem"> | null | undefined, preference: ThemePreference): boolean {
  try {
    if (!storage) return false;
    storage.setItem(THEME_STORAGE_KEY, preference);
    return true;
  } catch {
    return false;
  }
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): Theme {
  return preference === "system" ? (systemDark ? "dark" : "light") : preference;
}

/** Puts the theme on `<html>`: the `dark` class (shadcn's scheme) and the matching `color-scheme` for native controls. */
export function applyTheme(root: { classList: { toggle(name: string, on: boolean): unknown }; style: { colorScheme: string } }, theme: Theme) {
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}
