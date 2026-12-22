import { PART_ROLES } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { de } from "../i18n/de";
import { en } from "../i18n/en";
import { fr } from "../i18n/fr";
import { it as italian } from "../i18n/it";
import { choiceOf, choiceValue, EDGING_GROUPS, sameChoice, sideFamily } from "./edge-sides";

describe("edge sides", () => {
  it("puts every kind of piece in the rules table once", () => {
    const listed = Object.values(EDGING_GROUPS).flat();
    expect([...listed].sort()).toEqual([...PART_ROLES].sort());
  });

  it("names every edge of every family, in every language", () => {
    for (const t of [en, fr, de, italian]) {
      for (const role of PART_ROLES) {
        const names = t.edging.sides[sideFamily(role)];
        expect(Object.values(names).every((n) => n.length > 0)).toBe(true);
      }
    }
  });

  it("writes a choice as a select value and back", () => {
    for (const c of ["none", "carcass", "front", { band: "ABS-2" }] as const) expect(choiceOf(choiceValue(c))).toEqual(c);
    expect(sameChoice({ band: "a" }, { band: "a" })).toBe(true);
    expect(sameChoice("front", undefined)).toBe(false);
  });
});
