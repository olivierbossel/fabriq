import { describe, expect, it } from "vitest";
import { de } from "./de";
import { en } from "./en";
import { fr } from "./fr";
import { it as italian } from "./it";

/** Every text of a catalogue; a text with values as its source. */
const texts = (x: unknown): string[] =>
  typeof x === "string" ? [x] : typeof x === "function" ? [String(x)] : x && typeof x === "object" ? Object.values(x).flatMap(texts) : [];

describe("the app's name", () => {
  it("is Fabriq in every language; only project files and package names keep timbr", () => {
    for (const t of [en, fr, de, italian]) {
      expect(texts(t).filter((s) => /(?<![.@])timbr/i.test(s))).toEqual([]);
      expect(texts(t).some((s) => s.includes("Fabriq"))).toBe(true);
    }
  });
});
