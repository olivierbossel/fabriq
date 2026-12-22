import en, { type Dictionary } from "./en";
import fr from "./fr";
import de from "./de";
import it from "./it";

export const LANGS = ["en", "fr", "de", "it"] as const;
export type Lang = (typeof LANGS)[number];
export type { Dictionary };

export const LANG_NAMES: Record<Lang, string> = { en: "English", fr: "Français", de: "Deutsch", it: "Italiano" };
/** For dates and numbers. Swiss variants: the site speaks to Swiss workshops first. */
export const INTL: Record<Lang, string> = { en: "en-GB", fr: "fr-CH", de: "de-CH", it: "it-CH" };

const dictionaries: Record<Lang, Dictionary> = { en, fr, de, it };

export function isLang(value: unknown): value is Lang {
  return LANGS.includes(value as Lang);
}

export function t(lang: Lang): Dictionary {
  return dictionaries[lang];
}

/** The address of a page in a language: `path` without the language, with or without slashes. */
export function href(lang: Lang, path = ""): string {
  const clean = path.replace(/^\/+|\/+$/g, "");
  const [base, hash] = clean.split("#");
  return `/${lang}/${base ? `${base}/` : ""}${hash ? `#${hash}` : ""}`;
}

/** The same page in another language, from the current address. */
export function switchLang(pathname: string, to: Lang): string {
  const parts = pathname.split("/").filter(Boolean);
  if (isLang(parts[0])) parts.shift();
  return href(to, parts.join("/"));
}

export function formatDate(lang: Lang, iso: string | Date): string {
  return new Date(iso).toLocaleDateString(INTL[lang], { day: "numeric", month: "long", year: "numeric" });
}

/** The language a browser asks for, from its list of preferred languages; English otherwise. */
export function preferredLang(languages: readonly string[]): Lang {
  for (const tag of languages) {
    const base = tag.toLowerCase().split("-")[0];
    if (isLang(base)) return base;
  }
  return "en";
}
