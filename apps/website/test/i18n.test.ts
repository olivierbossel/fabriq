import { describe, expect, it } from "vitest";
import { LANGS, href, preferredLang, switchLang, t } from "@/i18n";

/** Every key path of a dictionary, with arrays counted by length. */
function shape(value: unknown, path = ""): string[] {
  if (typeof value === "function") return [`${path}()`];
  if (Array.isArray(value)) return [`${path}[${value.length}]`, ...value.flatMap((v, i) => shape(v, `${path}[${i}]`))];
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => shape(v, path ? `${path}.${k}` : k));
  return [path];
}

/** Every string of a dictionary, functions called with a sample value. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value === "function") return [String((value as (x: unknown) => unknown)("1"))];
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

describe("dictionaries", () => {
  const reference = shape(t("en")).sort();
  it.each(LANGS.filter((l) => l !== "en"))("%s has exactly the English keys and list lengths", (lang) => {
    expect(shape(t(lang)).sort()).toEqual(reference);
  });
  it.each(LANGS)("%s has no empty text and says Fabriq, never Timbr", (lang) => {
    const all = strings(t(lang));
    expect(all.filter((s) => s.trim() === "")).toEqual([]);
    expect(all.filter((s) => /timbr/i.test(s))).toEqual([]);
  });
});

describe("addresses", () => {
  it("builds a page address in a language", () => {
    expect(href("fr")).toBe("/fr/");
    expect(href("de", "features/design")).toBe("/de/features/design/");
    expect(href("it", "/download/")).toBe("/it/download/");
    expect(href("en", "contact#demo")).toBe("/en/contact/#demo");
  });
  it("switches the language of an address", () => {
    expect(switchLang("/en/features/build/", "fr")).toBe("/fr/features/build/");
    expect(switchLang("/de/", "it")).toBe("/it/");
    expect(switchLang("/", "de")).toBe("/de/");
  });
  it("picks the browser's first language the site speaks", () => {
    expect(preferredLang(["es-ES", "de-CH", "en"])).toBe("de");
    expect(preferredLang(["FR"])).toBe("fr");
    expect(preferredLang(["ja", "es"])).toBe("en");
    expect(preferredLang([])).toBe("en");
  });
});
