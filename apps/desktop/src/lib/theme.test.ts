import { describe, expect, it } from "vitest";
import html from "../../index.html?raw";
import {
  applyTheme, isThemePreference, readThemePreference, resolveTheme, THEME_PREFERENCES, THEME_STORAGE_KEY, writeThemePreference,
  type ThemePreference,
} from "./theme";

const memory = (init: Record<string, string> = {}) => {
  const data = new Map(Object.entries(init));
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
};
const root = () => {
  const classes = new Set<string>();
  return { classes, classList: { toggle: (n: string, on: boolean) => (on ? classes.add(n) : classes.delete(n)) }, style: { colorScheme: "" } };
};

describe("theme preference", () => {
  it("resolves system from the OS setting and keeps explicit choices", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("defaults to system when nothing valid is saved", () => {
    expect(readThemePreference(memory())).toBe("system");
    expect(readThemePreference(memory({ [THEME_STORAGE_KEY]: "sepia" }))).toBe("system");
    expect(readThemePreference(null)).toBe("system");
    expect(readThemePreference({ getItem: () => { throw new Error("denied"); } })).toBe("system");
  });

  it("keeps a saved choice", () => {
    const s = memory();
    expect(writeThemePreference(s, "dark")).toBe(true);
    expect(s.data.get(THEME_STORAGE_KEY)).toBe("dark");
    expect(readThemePreference(s)).toBe("dark");
  });

  it("reports storage that refuses to save", () => {
    expect(writeThemePreference({ setItem: () => { throw new Error("quota"); } }, "light")).toBe(false);
    expect(writeThemePreference(null, "light")).toBe(false);
  });

  it("validates preferences", () => {
    for (const p of THEME_PREFERENCES) expect(isThemePreference(p)).toBe(true);
    expect(isThemePreference("auto")).toBe(false);
  });

  it("puts the dark class and the colour scheme on the root", () => {
    const r = root();
    applyTheme(r, "dark");
    expect(r.classes.has("dark")).toBe(true);
    expect(r.style.colorScheme).toBe("dark");
    applyTheme(r, "light");
    expect(r.classes.has("dark")).toBe(false);
    expect(r.style.colorScheme).toBe("light");
  });
});

describe("pre-paint script in index.html", () => {
  const script = /<script id="theme-init">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? "";

  it("gives the same theme as resolveTheme for every saved value and system setting", () => {
    expect(script).toContain(THEME_STORAGE_KEY);
    const saved: Array<ThemePreference | null | "bogus"> = [...THEME_PREFERENCES, null, "bogus"];
    for (const value of saved) {
      for (const systemDark of [false, true]) {
        const r = root();
        const storage = memory(value === null ? {} : { [THEME_STORAGE_KEY]: value });
        new Function("localStorage", "window", "document", script)(
          storage, { matchMedia: () => ({ matches: systemDark }) }, { documentElement: r },
        );
        const expected = resolveTheme(readThemePreference(storage), systemDark);
        expect(r.classes.has("dark"), `${value} / system dark ${systemDark}`).toBe(expected === "dark");
        expect(r.style.colorScheme).toBe(expected);
      }
    }
  });
});
