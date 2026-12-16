import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { platform } from "../lib/platform";
import { APPEARANCE_SETTINGS, applyTheme, DARK_QUERY, readThemePreference, resolveTheme, writeThemePreference, type ThemePreference } from "../lib/theme";
import { settingsApplied, settingsTouched } from "../lib/workspace/events";
import { ThemeContext } from "./context";

const storage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};
const systemDark = () => window.matchMedia?.(DARK_QUERY).matches ?? false;

/** Holds the colour theme, follows the system while the preference is System, and keeps `<html>` in step. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPref] = useState<ThemePreference>(() => readThemePreference(storage()));
  const [dark, setDark] = useState(systemDark);

  useEffect(() => {
    const mq = window.matchMedia?.(DARK_QUERY);
    if (!mq) return;
    const on = () => setDark(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const theme = resolveTheme(preference, dark);
  // Before the children render: the 3D view reads its colours from the tokens while it renders (`lib/css-color.ts`).
  useMemo(() => applyTheme(document.documentElement, theme), [theme]);
  // Mirrored for the native window background at the next launch (and now: the shell re-themes the window on save).
  useEffect(() => {
    platform.writeSettings(APPEARANCE_SETTINGS, { theme: preference }).catch(() => {
      /* best effort: the window keeps its background */
    });
  }, [preference]);

  const setPreference = useCallback((p: ThemePreference) => {
    setPref(p);
    writeThemePreference(storage(), p);
    settingsTouched.emit();
  }, []);
  useEffect(() => settingsApplied.on(() => setPref(readThemePreference(storage()))), []);

  const value = useMemo(() => ({ preference, theme, setPreference }), [preference, theme, setPreference]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
