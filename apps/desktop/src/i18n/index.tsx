import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { en, type Messages } from "./en";
import { de } from "./de";
import { fr } from "./fr";
import { it } from "./it";

export type { Messages };

/** Languages the interface ships in. To add one: write a dictionary typed `Messages` and list it here. */
export const LOCALES = [
  { code: "en", name: "English", intl: "en-GB", messages: en },
  { code: "fr", name: "Français", intl: "fr-CH", messages: fr },
  { code: "de", name: "Deutsch", intl: "de-CH", messages: de },
  { code: "it", name: "Italiano", intl: "it-CH", messages: it },
] as const;

export type Locale = (typeof LOCALES)[number]["code"];

const STORAGE_KEY = "timbr.locale";

function isLocale(v: unknown): v is Locale {
  return LOCALES.some((l) => l.code === v);
}

/** Saved choice first, then the system languages, then English. */
function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLocale(saved)) return saved;
  } catch {
    /* storage unavailable */
  }
  for (const tag of navigator.languages ?? [navigator.language]) {
    const base = tag.toLowerCase().split("-")[0];
    if (isLocale(base)) return base;
  }
  return "en";
}

interface I18n {
  locale: Locale;
  /** BCP 47 tag for Intl formatting of numbers and times in the interface language. */
  intl: string;
  t: Messages;
  setLocale: (locale: Locale) => void;
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const entry = LOCALES.find((l) => l.code === locale)!;

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* storage unavailable: the choice lasts for this session */
    }
  }, []);

  const value = useMemo(() => ({ locale, intl: entry.intl, t: entry.messages, setLocale }), [locale, entry, setLocale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}
