import { createContext, useContext } from "react";
import type { Theme, ThemePreference } from "../lib/theme";

export interface ThemeState {
  /** What the user chose. */
  preference: ThemePreference;
  /** What is shown. */
  theme: Theme;
  setPreference: (p: ThemePreference) => void;
}

export const ThemeContext = createContext<ThemeState | null>(null);

export function useTheme(): ThemeState {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}
