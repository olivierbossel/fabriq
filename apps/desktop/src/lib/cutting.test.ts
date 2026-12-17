import { describe, expect, it } from "vitest";
import { de } from "../i18n/de";
import { en } from "../i18n/en";
import { fr } from "../i18n/fr";
import { it as italian } from "../i18n/it";
import { limitCost, limitText, RECUT_LIMITS, sawingText } from "./cutting";

describe("cutting settings in words", () => {
  it("names every limit differently, in every language", () => {
    for (const t of [en, fr, de, italian]) expect(new Set(RECUT_LIMITS.map((v) => limitText(t, v))).size).toBe(RECUT_LIMITS.length);
    expect(RECUT_LIMITS.map((v) => limitText(en, v))).toEqual(["No recut", "1 recut", "2 recuts", "3 recuts", "No limit"]);
    expect(limitText(en, null)).toBe("No limit");
  });

  it("says the cuts of a plan, and its recuts when it has some", () => {
    expect(sawingText(en, { cuts: 1, recuts: 0 })).toBe("1 cut");
    expect(sawingText(en, { cuts: 24, recuts: 2 })).toBe("24 cuts · 2 recuts");
  });

  it("counts the sheets the limit costs", () => {
    const sheets = [{}, {}, {}] as never;
    expect(limitCost({ sheets, sheetsWithoutLimit: 2 })).toBe(1);
    expect(limitCost({ sheets, sheetsWithoutLimit: 3 })).toBe(0);
  });
});
