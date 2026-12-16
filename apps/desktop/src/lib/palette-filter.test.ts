import { describe, expect, it } from "vitest";
import { paletteFilter } from "./palette-filter";

describe("palette filter", () => {
  it("puts words before scattered letters, whatever the entry's id holds", () => {
    const values = paletteFilter("Company profile Values", "val", ["Company profile Values"]);
    const wall = paletteFilter("view unit.1 Show Wall unit", "val", ["Show Wall unit"]);
    expect(values).toBeGreaterThan(0.5);
    expect(wall).toBeLessThanOrEqual(0.1);
  });
  it("puts a whole word first, then its start, then its inside, and the shorter name first", () => {
    const s = (name: string, typed: string) => paletteFilter(name, typed, [name]);
    expect(s("Build", "build")).toBeGreaterThan(s("Builder", "build"));
    expect(s("Builder", "build")).toBeGreaterThan(s("Rebuild", "build"));
    expect(s("Hardware", "hardware")).toBeGreaterThan(s("Company profile Hardware", "hardware"));
  });
  it("ignores case and accents, takes the words in any order, and needs each of them", () => {
    const rules = "Profil de l’entreprise Règles de lecture";
    expect(paletteFilter(rules, "REGLES", [rules])).toBeGreaterThan(0.5);
    expect(paletteFilter(rules, "lect profil", [rules])).toBeGreaterThan(0.5);
    expect(paletteFilter(rules, "regles zzz", [rules])).toBeLessThanOrEqual(0.1);
  });
  it("finds nothing for nonsense, and everything for nothing", () => {
    expect(paletteFilter("Build", "zzzz", ["Build"])).toBe(0);
    expect(paletteFilter("Build", " ", ["Build"])).toBe(1);
  });
});
