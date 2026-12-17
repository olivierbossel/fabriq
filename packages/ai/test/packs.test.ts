import { activeRules, MAX_INTAKE_RULES, parseProfile, sampleSwissWorkshop } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { intakeSystemPrompt, packRules, packValues, RULE_PACKS, tokenValues } from "../src/index.ts";

const texts = { swiss: { wall_gap: "Gap of {wall_gap}, units {module} wide.", hood_width: "Hoods are as wide as the hob." } };
const p = { ...sampleSwissWorkshop, dimensionSystem: "sms" as const, intakePacks: [{ id: "swiss" }] };

describe("rule packs", () => {
  // Profiles name these keys: a key that was released is never renamed, removed or given another meaning. Only add here.
  const RELEASED: Record<string, { rules: string[]; values: string[] }> = {
    general: {
      rules: ["kitchen_depth", "wardrobe_depth", "sideboard_depth", "wall_units", "shelving_depth", "desk_depth", "base_unit_height", "thicknesses", "module_step", "fillers_at_ends", "desk_overhang", "vertical_handles", "equal_drawers"],
      values: [],
    },
    swiss: {
      rules: ["base_widths", "wall_widths", "tall_widths", "end_panels_extra", "height_grid", "top_drawer", "tall_height", "tall_height_range", "tops_aligned", "wall_gap", "plinth_range", "plinth_minimum", "plinth_setback", "plinth_flush", "worktop_overhang", "worktop_flush", "worktop_range", "worktop_depth", "oven_niche", "compact_niche", "appliance_width", "raised_dishwasher", "hob_clearance", "hood_width"],
      values: ["base_widths", "wall_widths", "tall_widths", "height_step", "top_drawer_height", "tall_unit_height", "tall_total_min", "tall_total_max", "wall_gap", "plinth_min", "plinth_max", "plinth_setback", "worktop_overhang", "worktop_flush", "worktop_min", "worktop_max", "worktop_depth", "appliance_width", "oven_niche_height", "compact_niche_height", "raised_dishwasher_min", "raised_dishwasher_max", "hob_clearance", "gas_hood_clearance"],
    },
  };
  it("keep every key that was released, and mark what came later", () => {
    for (const [id, keys] of Object.entries(RELEASED)) {
      const pack = RULE_PACKS.find((x) => x.id === id)!;
      const rules = pack.rules.map((r) => r.key);
      expect(rules).toEqual(expect.arrayContaining(keys.rules));
      expect(Object.keys(pack.values)).toEqual(expect.arrayContaining(keys.values));
      expect(new Set(rules).size).toBe(rules.length);
      for (const r of pack.rules) expect(r.since ?? 1).toBeLessThanOrEqual(pack.revision);
      for (const r of pack.rules) if (!keys.rules.includes(r.key)) expect(r.since ?? 1).toBeGreaterThan(1);
    }
  });

  it("go into the prompt after the defaults and before the workshop's rules, with their prefixed ids and figures", () => {
    const text = intakeSystemPrompt({ ...p, intakeRules: [{ id: "r1", text: "Mine: {swiss.wall_gap}." }] }, { packTexts: texts });
    const at = (x: string) => { expect(text).toContain(x); return text.indexOf(x); };
    expect(at("Industry defaults, for every value")).toBeLessThan(at("- [swiss.wall_gap] Gap of 478 mm, units 550 mm wide."));
    expect(at("- [swiss.hood_width]")).toBeLessThan(at("- [r1] Mine: 478 mm."));
    expect(text.split('Add "rulesApplied"')).toHaveLength(2);
    // Not applied, or without texts: nothing.
    expect(intakeSystemPrompt(p)).toBe(intakeSystemPrompt({ ...p, intakePacks: [] }));
    expect(intakeSystemPrompt({ ...p, intakePacks: [] }, { packTexts: texts })).not.toContain("swiss");
  });

  it("leave out what is off, take the workshop's figures, and follow the size system", () => {
    const own = { ...p, intakePacks: [{ id: "swiss", off: { hood_width: true as const }, values: { wall_gap: 500 } }] };
    const text = intakeSystemPrompt(own, { packTexts: texts });
    expect(text).toContain("Gap of 500 mm");
    expect(text).not.toContain("hood_width");
    expect(intakeSystemPrompt({ ...own, intakePacks: [{ ...own.intakePacks[0]!, enabled: false }] }, { packTexts: texts })).not.toContain("[swiss.");
    expect(tokenValues(own).get("swiss.wall_gap")).toMatchObject({ value: 500, standard: 478, overridden: true, unit: "mm", pack: "swiss", group: "pack:swiss" });
    expect(tokenValues({ ...p, dimensionSystem: "euro" }).get("swiss.wall_gap")).toMatchObject({ value: 450, overridden: false });
    expect(tokenValues(own).get("swiss.base_widths")!.unit).toBeUndefined();
    expect(packValues({ ...p, dimensionSystem: undefined })).toEqual([]);
    expect(packRules({ ...p, dimensionSystem: undefined }, texts)).toEqual([]);
  });

  it("of the general pack hold without a size system, with the built-in values", () => {
    const general = { ...sampleSwissWorkshop, dimensionSystem: undefined, intakePacks: [{ id: "general" }], intakeTokens: [{ key: "desk_depth", value: 700, unit: "mm" as const }] };
    const own = { general: { desk_depth: "Desks are {desk_depth} deep.", module_step: "Steps of {module_step}." } };
    expect(intakeSystemPrompt(general, { packTexts: own })).toContain("- [general.desk_depth] Desks are 700 mm deep.");
    expect(packRules(general, own).map((r) => r.key)).toEqual(["desk_depth", "module_step"]);
    // A size system has its own widths.
    expect(packRules({ ...general, dimensionSystem: "sms" }, own).map((r) => r.key)).toEqual(["desk_depth"]);
  });

  it("ignore packs, rules and values another version of the application knows", () => {
    const later = { ...p, intakePacks: [{ id: "offices" }, { id: "swiss", off: { later: true as const }, values: { later: 3, wall_gap: "wide" } }] };
    expect(() => parseProfile(later)).not.toThrow();
    expect(packRules(later, texts).map((r) => r.id)).toEqual(["swiss.wall_gap", "swiss.hood_width"]);
    expect(tokenValues(later).get("swiss.wall_gap")!.value).toBe(478);
  });

  it("are left out first when there are more rules than the AI takes", () => {
    const own = Array.from({ length: MAX_INTAKE_RULES - 1 }, (_, i) => ({ id: `r${i + 1}`, text: `Rule ${i}.`, enabled: true }));
    const used = activeRules([...own, ...packRules(p, texts)]);
    expect(used).toHaveLength(MAX_INTAKE_RULES);
    expect(used.filter((r) => r.id.startsWith("swiss."))).toHaveLength(1);
  });
});
