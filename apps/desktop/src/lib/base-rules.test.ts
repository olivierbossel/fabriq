import { tokenValues } from "@timbr/ai";
import { DIMENSION_SYSTEMS, MAX_RULE_LENGTH, sampleSwissWorkshop, tokensIn, validateProfile, type CompanyProfileInput, type IntakeRuleInput } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { baseRulesDe } from "../i18n/base-rules.de";
import { baseRulesEn } from "../i18n/base-rules.en";
import { baseRulesFr } from "../i18n/base-rules.fr";
import { baseRulesIt } from "../i18n/base-rules.it";
import { BASE_RULES, BASE_VALUES, baseState, overLimit, planBase } from "./base-rules";
import { removeToken, renameToken, reworded, rulesOf, ruleGroupsOf, setBuiltinToken, tokenGroupsOf, tokenProblems, tokensOf } from "./intake-rules";

const now = new Date("2026-12-16T10:00:00Z");
const p0 = {
  ...sampleSwissWorkshop, dimensionSystem: undefined,
  intakeRules: [{ id: "r1", text: "Doors are inset." }, { id: "r2", text: "Units in multiples of {module_step}.", starter: true }],
} as CompanyProfileInput;
const add = (p: CompanyProfileInput, system: (typeof DIMENSION_SYSTEMS)[number]) => planBase(p, system, baseRulesFr, { now }).profile;
const edit = (p: CompanyProfileInput, key: string, f: (r: IntakeRuleInput) => IntakeRuleInput) => ({ ...p, intakeRules: rulesOf(p).map((r) => (r.base === key ? f(r) : r)) }) as CompanyProfileInput;
const value = (p: CompanyProfileInput, key: string) => tokenValues(p as never).get(key)?.value;

describe("the Base rules", () => {
  it.each([["en", baseRulesEn], ["fr", baseRulesFr], ["de", baseRulesDe], ["it", baseRulesIt]] as const)("are complete in %s for every system", (_, texts) => {
    for (const system of DIMENSION_SYSTEMS) {
      const p = planBase(p0, system, texts, { now }).profile;
      expect(validateProfile(p)).toEqual([]);
      expect(tokenProblems(p)).toEqual([]);
      const own = rulesOf(p).filter((r) => r.base);
      expect(own).toHaveLength({ sms: 21, sms_plus: 22, euro: 19 }[system]);
      for (const r of own) expect(r.text.length).toBeLessThanOrEqual(MAX_RULE_LENGTH);
      // Every value added is used, and every language names the same ones.
      const used = new Set(own.flatMap((r) => tokensIn(r.text)));
      for (const t of tokensOf(p)) expect(used.has(t.key)).toBe(true);
    }
    for (const { key } of BASE_RULES) expect(tokensIn(texts.rule[key]).sort()).toEqual(tokensIn(baseRulesEn.rule[key]).sort());
    expect(Object.keys(texts.value)).toEqual(Object.keys(BASE_VALUES));
  });

  it("go in a Base group, with their values, and turn off sizing in round steps", () => {
    const plan = planBase(p0, "sms", baseRulesFr, { now });
    const p = plan.profile;
    expect(p.dimensionSystem).toBe("sms");
    expect(ruleGroupsOf(p)).toEqual([{ id: "base" }]);
    expect(tokenGroupsOf(p).slice(-1)[0]).toEqual({ id: "base" });
    expect(rulesOf(p)[2]).toMatchObject({ id: "r3", group: "base", base: "base_widths", created: "2026-12-16" });
    expect(tokensOf(p).find((t) => t.key === "wall_gap")).toEqual({ key: "wall_gap", label: baseRulesFr.value.wall_gap, value: 478, unit: "mm", group: "base" });
    expect(rulesOf(p)[1]!.enabled).toBe(false);
    expect(plan.builtin).toContainEqual({ key: "plinth_height", before: 150, after: 110 });
    expect(rulesOf(planBase(p0, "sms", baseRulesFr, { keepStepRules: true }).profile)[1]!.enabled).not.toBe(false);
    expect(baseState(p, baseRulesFr)).toEqual({ present: true, current: true });
    expect(add(p, "sms")).toEqual(p);
  });

  it("go in another group when asked, their values still in their own", () => {
    const plan = planBase({ ...p0, intakeRuleGroups: [{ id: "g1", label: "Cuisine" }] } as CompanyProfileInput, "euro", baseRulesFr, { group: "g1" });
    expect(rulesOf(plan.profile).filter((r) => r.base).every((r) => r.group === "g1")).toBe(true);
    expect((plan.profile as { intakeRuleGroups?: unknown }).intakeRuleGroups).toEqual([{ id: "g1", label: "Cuisine" }]);
    expect(tokensOf(plan.profile).find((t) => t.key === "wall_gap")!.group).toBe("base");
  });

  it("leaves out the rules not wanted, and their values", () => {
    const p = planBase(p0, "euro", baseRulesFr, { skip: new Set(["raised_dishwasher"]) }).profile;
    expect(rulesOf(p).some((r) => r.base === "raised_dishwasher")).toBe(false);
    expect(tokensOf(p).some((t) => t.key.startsWith("raised_"))).toBe(false);
  });

  it("follow a change of system, keeping what the workshop changed", () => {
    let p = setBuiltinToken(add(p0, "sms"), "worktop_thickness", 38);
    p = edit(p, "tall_height", (r) => reworded(r, "Mes colonnes font {tall_unit_height}."));
    p = edit(p, "plinth_setback", (r) => ({ ...r, enabled: false }));
    p = { ...p, intakeTokens: tokensOf(p).map((t) => (t.key === "worktop_depth" ? { ...t, value: 620 } : t)) } as CompanyProfileInput;
    const plan = planBase(p, "euro", baseRulesFr, { now });
    const q = plan.profile;
    expect(plan.removed.map((r) => r.base)).toEqual(["height_grid", "plinth_range", "plinth_flush"]);
    expect(plan.added.map((a) => a.key)).toEqual(["tall_height_range", "plinth_minimum"]);
    expect([value(q, "wall_gap"), value(q, "plinth_min"), value(q, "worktop_depth"), value(q, "worktop_thickness")]).toEqual([450, 80, 620, 38]);
    expect(plan.values.kept.map((t) => t.key)).toEqual(["worktop_depth"]);
    // No rule left for them.
    expect(plan.values.removed.map((t) => t.key).sort()).toEqual(["height_step", "plinth_max"]);
    // The reworded rule stays, with the value it names; a rule turned off stays off.
    expect(value(q, "tall_unit_height")).toBe(2032);
    expect(rulesOf(q).find((r) => r.base === "plinth_setback")!.enabled).toBe(false);
    expect(tokenProblems(q)).toEqual([]);
    expect(validateProfile(q)).toEqual([]);
  });

  it("does not bring back a value the workshop renamed or deleted", () => {
    for (const p of [renameToken(add(p0, "sms"), "wall_gap", "espace"), removeToken(add(p0, "sms"), "wall_gap")]) {
      const q = add(p, "sms");
      expect(q).toEqual(p);
      expect(tokensOf(q).some((t) => t.key === "wall_gap")).toBe(false);
    }
  });

  it("keeps a value of the workshop's with the same key", () => {
    const p = { ...p0, intakeTokens: [{ key: "wall_gap", label: "Mon espace", value: 520, unit: "mm" }] } as CompanyProfileInput;
    const plan = planBase(p, "sms", baseRulesFr);
    expect(value(plan.profile, "wall_gap")).toBe(520);
    expect(plan.values.kept).toHaveLength(1);
  });

  it("says when more rules are on than the AI takes", () => {
    expect(overLimit(add(p0, "sms"))).toBeNull();
    const many = { ...p0, intakeRules: Array.from({ length: 45 }, (_, i) => ({ id: `r${i + 1}`, text: `Rule ${i}.` })) } as CompanyProfileInput;
    expect(overLimit(add(many, "sms"))).toBe(66);
  });
});
