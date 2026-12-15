import { readFileSync } from "node:fs";
import { migrateDesign, sampleSwissWorkshop, type DesignV1Input } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { BUILTIN_TOKENS, defaultsOf, intakeSystemPrompt, resolveTokens, reworkText, ruleAsk, tokenValues } from "../src/index.ts";

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");

describe("values (tokens)", () => {
  it("leave the prompt byte-identical with the standard values", () => {
    expect(intakeSystemPrompt(sampleSwissWorkshop)).toBe(fixture("system-prompt.txt"));
    expect(intakeSystemPrompt({ ...sampleSwissWorkshop, dimensionSystem: "sms" })).toBe(fixture("system-prompt-sms.txt"));
  });

  it("change the defaults and the module sentence when overridden", () => {
    const p = { ...sampleSwissWorkshop, intakeTokens: [{ key: "kitchen_depth", value: 600 }, { key: "module", value: 500 }, { key: "desk_overhang", value: 30 }] };
    const text = intakeSystemPrompt(p);
    expect(text).toContain("kitchen base and tall units 600;");
    expect(text).toContain("500 is the most common module, units drawn twice as wide are 2 modules = 1000");
    expect(text).toContain("front 30 unless drawn otherwise");
    expect(defaultsOf(p).depth.kitchen).toBe(600);
  });

  it("follow the size grid, overrides on top, the nearest layer last", () => {
    const sms = tokenValues({ dimensionSystem: "sms" });
    expect(sms.get("module")!.value).not.toBe(600 + 1);
    expect(sms.size).toBe(BUILTIN_TOKENS.length);
    const v = tokenValues({ dimensionSystem: undefined, intakeTokens: [{ key: "kitchen_depth", value: 600 }, { key: "desk_height", label: "Hauteur bureau", value: 750, unit: "mm" }] }, [{ key: "kitchen_depth", value: 620 }]);
    expect(v.get("kitchen_depth")).toMatchObject({ value: 620, standard: 560, overridden: true, builtin: true });
    expect(v.get("desk_height")).toMatchObject({ value: 750, unit: "mm", builtin: false, group: "custom" });
  });

  it("ignore a built-in override that is not a number", () => {
    expect(tokenValues({ dimensionSystem: undefined, intakeTokens: [{ key: "kitchen_depth", value: "deep" }] }).get("kitchen_depth")!.value).toBe(560);
  });

  it("resolve in rules, unknown keys left as written", () => {
    const values = tokenValues({ dimensionSystem: undefined, intakeTokens: [{ key: "angle", label: "Angle", value: 45, unit: "°" }] });
    expect(resolveTokens("{kitchen_depth} deep, {angle} cut, {nope}", values)).toBe("560 mm deep, 45° cut, {nope}");
    const p = { ...sampleSwissWorkshop, intakeRules: [{ id: "r1", text: "Kitchen units are {kitchen_depth} deep." }] };
    expect(intakeSystemPrompt(p)).toContain("- [r1] Kitchen units are 560 mm deep.");
  });

  it("are listed for the model when it suggests a rule", () => {
    const v1: DesignV1Input = { schemaVersion: 1, cabinets: [{ id: "c1", width: 600, height: 720, depth: 560, columns: [{ sections: [{ kind: "open" }] }] }] };
    const values = tokenValues({ dimensionSystem: undefined });
    expect(ruleAsk("fr", values)).toContain("{kitchen_depth} = 560 mm");
    expect(reworkText(migrateDesign(v1), "x", [], [], [], "fr", values)).toContain("{desk_overhang} = 20 mm");
    expect(ruleAsk("fr")).not.toContain("{kitchen_depth}");
  });
});

describe("notes language", () => {
  it("asks for the notes in the interface language, nothing for English", async () => {
    const { notesLanguage, reworkText } = await import("../src/index.ts");
    expect(notesLanguage("fr")).toBe('Write the "notes" in French.');
    expect(notesLanguage("de-CH")).toBe('Write the "notes" in German.');
    expect(notesLanguage("en")).toBe("");
    expect(notesLanguage()).toBe("");
    const design = { version: 1, name: "x", cabinets: [] } as never;
    expect(reworkText(design, "plus haut", [], [], [], "fr")).toContain('Write the "notes" in French.');
    expect(reworkText(design, "taller", [], [], [], "en")).not.toContain('Write the "notes"');
  });
});
