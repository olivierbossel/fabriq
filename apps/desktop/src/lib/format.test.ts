import { describe, expect, it } from "vitest";
import { percent, pct, PERCENT_SPACE } from "./format";
import { LOCALES, loadMessages } from "../i18n/locales";

describe("percentages", () => {
  it("put a non-breaking space before % in every formatter", () => {
    expect(PERCENT_SPACE).toBe(" ");
    expect(percent(0.081, "en-GB")).toBe("8.1 %");
    expect(percent(0.081, "fr-CH")).toBe("8,1 %");
    expect(pct(0.31, "de-CH")).toBe("31 %");
    expect(pct(0.045, "fr-CH", { decimals: 1, sign: true })).toBe("+4,5 %");
    expect(pct(-0.12, "it-CH")).toBe("−12 %");
  });

  it("never leave a breaking space before % in a dictionary", async () => {
    const bad: string[] = [];
    const walk = (v: unknown, path: string) => {
      if (typeof v === "string") {
        if (/[\d}] %/.test(v)) bad.push(`${path}: ${v}`);
      } else if (typeof v === "function") {
        // Functions of numbers: try a few arguments and check the text they give.
        try {
          const out = (v as (...a: unknown[]) => unknown)(7, 3, 2);
          if (typeof out === "string" && /\d %/.test(out)) bad.push(`${path}(): ${out}`);
        } catch {
          /* needs other arguments */
        }
      } else if (v && typeof v === "object") {
        for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
      }
    };
    for (const l of LOCALES) walk(await loadMessages(l.code), l.code);
    expect(bad).toEqual([]);
  });
});
