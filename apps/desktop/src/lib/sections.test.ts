import { describe, expect, it } from "vitest";
import { de } from "../i18n/de";
import { en } from "../i18n/en";
import { fr } from "../i18n/fr";
import { it as italian } from "../i18n/it";
import { paletteFilter } from "./palette-filter";
import { sectionCommands, SETTINGS_PAGES, SHOWN_PROFILE_SECTIONS, shownProfileSection } from "./sections";

/** The label of the command the palette puts first for what is typed. */
const first = (t: typeof en, typed: string) =>
  sectionCommands(t).map((c) => ({ label: c.label, score: paletteFilter(c.value, typed, c.keywords) })).sort((a, b) => b.score - a.score)[0]!;

describe("section commands", () => {
  it("has each shown section and page once, in every language", () => {
    for (const t of [en, fr, de, italian]) {
      const commands = sectionCommands(t);
      expect(commands).toHaveLength(SHOWN_PROFILE_SECTIONS.length + SETTINGS_PAGES.length);
      expect(new Set(commands.map((c) => c.value)).size).toBe(commands.length);
    }
  });

  it("leaves hidden sections out, and opens the first one in their place", () => {
    expect(sectionCommands(en).map((c) => c.label)).not.toContain("Company profile › Pricing");
    expect(shownProfileSection("pricing")).toBe(SHOWN_PROFILE_SECTIONS[0]!.key);
    expect(shownProfileSection("values")).toBe("values");
  });

  it("finds each by its name, with or without accents", () => {
    for (const t of [en, fr, de, italian]) {
      for (const { key } of SHOWN_PROFILE_SECTIONS) {
        const name = t.profileEditor.section[key];
        expect(first(t, name).label).toBe(`${t.profile.title} › ${name}`);
      }
    }
    expect(first(fr, "Valeurs").label).toBe("Profil de l’entreprise › Valeurs");
    expect(first(fr, "regles").label).toBe("Profil de l’entreprise › Règles de lecture");
  });

  it("finds the General page by what it holds", () => {
    expect(first(en, "language").label).toBe("Settings › General");
    expect(first(fr, "langue").label).toBe(`${fr.settings.title} › ${fr.settings.page.general}`);
  });
});
