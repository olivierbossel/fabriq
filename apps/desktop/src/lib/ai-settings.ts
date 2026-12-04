import type { AiSettings } from "@timbr/ai";
import { createContext, useContext } from "react";

/** AI settings (no secrets), which providers have a stored key, and the ways to change them. */
export interface AiSettingsState {
  settings: AiSettings;
  keys: Record<string, boolean>;
  loaded: boolean;
  error: string | null;
  /** Applies a change and saves it; every screen sees it at once. */
  update: (change: (s: AiSettings) => AiSettings) => Promise<void>;
  setKey: (providerId: string, key: string | null) => Promise<void>;
}

export const AiSettingsContext = createContext<AiSettingsState | null>(null);

/** The one copy of the AI settings shared by every screen (see `AiSettingsProvider`). */
export function useAiSettings(): AiSettingsState {
  const ctx = useContext(AiSettingsContext);
  if (!ctx) throw new Error("useAiSettings must be used inside <AiSettingsProvider>");
  return ctx;
}

export const newId = () => Math.random().toString(36).slice(2, 10);
