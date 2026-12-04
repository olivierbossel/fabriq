import type { Messages } from "./en";

export type { Messages };

/**
 * Languages the interface ships in. To add one: write a dictionary typed `Messages` and list it here and in `LOADERS`.
 * The dictionaries are loaded on demand (each is a chunk of its own): only the interface language is loaded at start.
 */
export const LOCALES = [
  { code: "en", name: "English", intl: "en-GB" },
  { code: "fr", name: "Français", intl: "fr-CH" },
  { code: "de", name: "Deutsch", intl: "de-CH" },
  { code: "it", name: "Italiano", intl: "it-CH" },
] as const;

export type Locale = (typeof LOCALES)[number]["code"];

const LOADERS: Record<Locale, () => Promise<Messages>> = {
  en: () => import("./en").then((m) => m.en),
  fr: () => import("./fr").then((m) => m.fr),
  de: () => import("./de").then((m) => m.de),
  it: () => import("./it").then((m) => m.it),
};

const loaded = new Map<Locale, Messages>();

/** A language's dictionary, loaded once. */
export async function loadMessages(locale: Locale): Promise<Messages> {
  const hit = loaded.get(locale);
  if (hit) return hit;
  const messages = await LOADERS[locale]();
  loaded.set(locale, messages);
  return messages;
}

/** A dictionary already loaded by `loadMessages` (the interface language is loaded before the first render). */
export function loadedMessages(locale: Locale): Messages | undefined {
  return loaded.get(locale);
}

export const intlOf = (locale: Locale) => LOCALES.find((l) => l.code === locale)!.intl;

export const STORAGE_KEY = "timbr.locale";

export function isLocale(v: unknown): v is Locale {
  return LOCALES.some((l) => l.code === v);
}

/** Saved choice first, then the system languages, then English. */
export function initialLocale(): Locale {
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
