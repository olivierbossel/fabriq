import { useContext } from "react";
import { I18nContext } from "./context";
import type { Locale, Messages } from "./locales";

export interface I18nState {
  locale: Locale;
  /** BCP 47 tag for Intl formatting of numbers and times in the interface language. */
  intl: string;
  t: Messages;
  setLocale: (locale: Locale) => void;
}

export function useI18n(): I18nState {
  const ctx = useContext(I18nContext) as I18nState | null;
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}
