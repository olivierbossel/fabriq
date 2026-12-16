import { describe, expect, it } from "vitest";
import { activeRules, diffProfiles, freeRuleId, isBaseRule, MAX_INTAKE_RULES, parseProfile, sampleSwissWorkshop, tokensIn, validateProfile } from "../src/index.ts";

const withRules = (intakeRules: unknown[]) => ({ ...JSON.parse(JSON.stringify(sampleSwissWorkshop)), intakeRules });

describe("intake rules in the profile", () => {
  it("defaults to no rules, so older profiles load unchanged", () => {
    expect(parseProfile(sampleSwissWorkshop).intakeRules).toEqual([]);
  });

  it("fills enabled in and trims the text", () => {
    expect(parseProfile(withRules([{ id: "r1", text: "  Base units are 560 deep. " }])).intakeRules).toEqual([{ id: "r1", text: "Base units are 560 deep.", enabled: true }]);
  });

  it("refuses empty text and duplicate ids", () => {
    expect(validateProfile(withRules([{ id: "r1", text: " " }]))).toEqual([expect.objectContaining({ path: "intakeRules.0.text" })]);
    expect(validateProfile(withRules([{ id: "r1", text: "a" }, { id: "r1", text: "b" }]))).toEqual([expect.objectContaining({ path: "intakeRules.1.id", code: "duplicate_id" })]);
  });

  it("diffs rules by id", () => {
    const after = withRules([{ id: "r1", text: "b" }]);
    expect(diffProfiles(withRules([{ id: "r1", text: "a" }]), after)).toEqual([{ path: ["intakeRules", "r1", "text"], kind: "changed", before: "a", after: "b" }]);
  });
});

describe("freeRuleId", () => {
  it("never reuses a number", () => {
    expect(freeRuleId([])).toBe("r1");
    expect(freeRuleId([{ id: "r2" }, { id: "x" }, { id: "r7" }])).toBe("r8");
  });
});

describe("activeRules", () => {
  it("keeps enabled rules, the newest when over the cap", () => {
    const rules = Array.from({ length: MAX_INTAKE_RULES + 3 }, (_, i) => ({ id: `r${i + 1}`, enabled: i !== 0 }));
    const active = activeRules(rules);
    expect(active).toHaveLength(MAX_INTAKE_RULES);
    expect(active.at(-1)!.id).toBe(`r${MAX_INTAKE_RULES + 3}`);
    expect(active.some((r) => r.id === "r1")).toBe(false);
  });
});

describe("industry rules", () => {
  type R = { id: string; enabled?: boolean; base?: string };
  it("are left out first when there are too many rules, then the workshop's oldest", () => {
    const own = (n: number): R[] => Array.from({ length: n }, (_, i) => ({ id: `r${i + 1}` }));
    const industry: R[] = Array.from({ length: 20 }, (_, i) => ({ id: `b${i + 1}`, base: `k${i + 1}` }));
    const active = activeRules([...own(MAX_INTAKE_RULES - 5), ...industry]);
    expect(active).toHaveLength(MAX_INTAKE_RULES);
    expect(active.slice(-5).map((r) => r.id)).toEqual(["b1", "b2", "b3", "b4", "b5"]);
    expect(active[0]!.id).toBe("r1");
    expect(activeRules([...industry, ...own(MAX_INTAKE_RULES + 1)]).map((r) => r.id)).toEqual(own(MAX_INTAKE_RULES + 1).slice(1).map((r) => r.id));
    // Reworded, an industry rule counts as the workshop's.
    expect(isBaseRule({ base: "k", changed: true })).toBe(false);
  });

  it("keep their groups in the profile, which must have their own ids", () => {
    const p = withRules([{ id: "r1", text: "a", group: "base", base: "k" }]);
    expect(parseProfile(p).intakeRuleGroups).toEqual([]);
    expect(validateProfile({ ...p, intakeRuleGroups: [{ id: "base" }] })).toEqual([]);
    expect(validateProfile({ ...p, intakeRuleGroups: [{ id: "g1", label: "A" }, { id: "g1", label: "B" }] })).toEqual([expect.objectContaining({ path: "intakeRuleGroups.1.id", code: "duplicate_id" })]);
    expect(diffProfiles(p, { ...p, intakeRuleGroups: [{ id: "base" }] })).toEqual([expect.objectContaining({ path: ["intakeRuleGroups", "base"], kind: "added" })]);
  });
});

describe("intake tokens in the profile", () => {
  const withTokens = (intakeTokens: unknown[]) => ({ ...JSON.parse(JSON.stringify(sampleSwissWorkshop)), intakeTokens });

  it("defaults to none", () => {
    expect(parseProfile(sampleSwissWorkshop).intakeTokens).toEqual([]);
    // Groups of values: a profile that never changed them has the starting five, with no names of their own.
    expect(parseProfile(sampleSwissWorkshop).intakeTokenGroups).toEqual([{ id: "depth" }, { id: "height" }, { id: "thickness" }, { id: "module" }, { id: "custom" }]);
    expect(diffProfiles(sampleSwissWorkshop, { ...sampleSwissWorkshop, intakeTokenGroups: [{ id: "depth" }, { id: "height" }, { id: "thickness" }, { id: "module" }, { id: "custom" }] })).toEqual([]);
  });

  it("checks key syntax and unique keys", () => {
    expect(validateProfile(withTokens([{ key: "Desk height", value: 750 }]))).toEqual([expect.objectContaining({ path: "intakeTokens.0.key" })]);
    expect(validateProfile(withTokens([{ key: "a", value: 1 }, { key: "a", value: 2 }]))).toEqual([expect.objectContaining({ path: "intakeTokens.1.key", code: "duplicate_id" })]);
    expect(validateProfile(withTokens([{ key: "decor", label: "Décor", value: "W1000" }, { key: "kitchen_depth", value: 600, unit: "mm" }]))).toEqual([]);
  });

  it("diffs tokens by key", () => {
    expect(diffProfiles(withTokens([{ key: "a", value: 1 }]), withTokens([{ key: "a", value: 2 }]))).toEqual([{ path: ["intakeTokens", "a", "value"], kind: "changed", before: 1, after: 2 }]);
  });

  it("finds the keys a text refers to", () => {
    expect(tokensIn("{kitchen_depth} deep, {a} and {kitchen_depth}; not { x} nor {X}")).toEqual(["kitchen_depth", "a"]);
  });
});
