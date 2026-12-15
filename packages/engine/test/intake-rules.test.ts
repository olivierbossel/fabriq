import { describe, expect, it } from "vitest";
import { activeRules, diffProfiles, freeRuleId, MAX_INTAKE_RULES, parseProfile, sampleSwissWorkshop, validateProfile } from "../src/index.ts";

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
