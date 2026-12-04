import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { applyTheme, DARK_QUERY, readThemePreference, resolveTheme, writeThemePreference, type Theme, type ThemePreference } from "../lib/theme";

interface ThemeState {
  /** What the user chose. */
  preference: ThemePreference;
  /** What is shown. */
  theme: Theme;
  setPreference: (p: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeState | null>(null);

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
  useEffect(() => applyTheme(document.documentElement, theme), [theme]);

  const setPreference = useCallback((p: ThemePreference) => {
    setPref(p);
    writeThemePreference(storage(), p);
  }, []);

  const value = useMemo(() => ({ preference, theme, setPreference }), [preference, theme, setPreference]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeState {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}
