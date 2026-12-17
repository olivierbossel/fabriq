import { packRules, RULE_PACKS, tokenValues, type PackRule, type RulePack } from "@timbr/ai";
import { DIMENSION_SYSTEMS, MAX_RULE_LENGTH, sampleSwissWorkshop, tokensIn, validateProfile, type CompanyProfileInput, type IntakeRuleInput, type IntakeTokenInput } from "@timbr/engine";
import { afterEach, describe, expect, it } from "vitest";
import { rulePacksDe } from "../i18n/rule-packs.de";
import { rulePacksEn } from "../i18n/rule-packs.en";
import { rulePacksFr } from "../i18n/rule-packs.fr";
import { rulePacksIt } from "../i18n/rule-packs.it";
import { applyRuleChange, parseRulesFilePacks, ruleGroupsOf, rulesFile, rulesOf, setBuiltinToken, tokenGroupsOf, tokenProblems, tokensOf } from "./intake-rules";
import { adoptPacks, applyPack, copyPackRule, markPackSeen, mergePacks, overLimit, packOf, packsOf, packTexts, removePack, setPackValue, switchPack, switchPackRule } from "./rule-packs";
import { merge } from "./workspace/merge";

const now = new Date("2026-12-17T10:00:00Z");
const texts = packTexts({ rulePacks: rulePacksFr });
const p0 = {
  ...sampleSwissWorkshop, dimensionSystem: undefined,
  intakeRules: [{ id: "r1", text: "Doors are inset." }, { id: "r2", text: "Units in multiples of {module_step}.", starter: true }],
} as CompanyProfileInput;
const value = (p: CompanyProfileInput, key: string) => tokenValues(p as never).get(key)?.value;
const of = (p: CompanyProfileInput, t = texts) => packRules(p as never, t);
const on = (p: CompanyProfileInput) => of(p).filter((r) => r.enabled).map((r) => r.key);
const withRule = (p: CompanyProfileInput, text: string) => ({ ...p, intakeRules: [...rulesOf(p), { id: "r9", text }] }) as CompanyProfileInput;
const sound = (p: CompanyProfileInput) => { expect(validateProfile(p)).toEqual([]); expect(tokenProblems(p)).toEqual([]); };

describe("applying a pack", () => {
  it.each([["en", rulePacksEn], ["fr", rulePacksFr], ["de", rulePacksDe], ["it", rulePacksIt]] as const)("is complete in %s for every size system", (_, x) => {
    for (const system of DIMENSION_SYSTEMS) {
      const p = applyPack(p0, "swiss", system);
      sound(p);
      const rules = of(p, packTexts({ rulePacks: x }));
      expect(rules).toHaveLength({ sms: 21, sms_plus: 22, euro: 19 }[system]);
      const values = tokenValues(p as never);
      for (const r of rules) {
        expect(r.text.length).toBeLessThanOrEqual(MAX_RULE_LENGTH);
        for (const k of tokensIn(r.text)) expect(values.has(k)).toBe(true);
      }
    }
    for (const pack of RULE_PACKS) {
      const own = (x.packs as Record<string, { rule: Record<string, string>; value: Record<string, string> }>)[pack.id]!;
      const en = (rulePacksEn.packs as Record<string, { rule: Record<string, string> }>)[pack.id]!;
      for (const { key } of pack.rules) expect(tokensIn(own.rule[key]!).sort()).toEqual(tokensIn(en.rule[key]!).sort());
      expect(Object.keys(own.value).sort()).toEqual(Object.keys(pack.values).sort());
    }
  });

  it("copies nothing: only the choices are in the profile", () => {
    const p = applyPack(p0, "swiss", "sms", { off: new Set(["hood_width"]) });
    expect(packsOf(p)).toEqual([{ id: "swiss", enabled: true, off: { hood_width: true }, values: {}, seen: 1 }]);
    expect(rulesOf(p).map((r) => [r.id, r.enabled])).toEqual([["r1", undefined], ["r2", false]]); // sized in round steps
    expect(tokensOf(p)).toEqual(tokensOf(p0));
    expect(on(p)).toHaveLength(20);
    expect(rulesOf(applyPack(p0, "swiss", "sms", { keepStepRules: true }))[1]!.enabled).toBeUndefined();
    expect(applyPack(p0, "offices", "sms")).toBe(p0);
  });

  it("changes the size system, keeping what is off and the workshop's figures", () => {
    let p = setBuiltinToken(applyPack(p0, "swiss", "sms", { off: new Set(["height_grid", "plinth_setback"]) }), "worktop_thickness", 38);
    p = setPackValue(p, "swiss.worktop_depth", 620);
    p = withRule(p, "Columns are {swiss.tall_unit_height} high, gap {swiss.wall_gap}.");
    const q = applyPack(p, "swiss", "euro", { off: new Set(["plinth_setback"]) });
    sound(q);
    expect([value(q, "swiss.wall_gap"), value(q, "swiss.worktop_depth"), value(q, "worktop_thickness")]).toEqual([450, 620, 38]);
    expect(on(q)).not.toContain("plinth_setback");
    // EURO has no such value: the workshop's rule gets its figure.
    expect(rulesOf(q)[2]!.text).toBe("Columns are 2032 mm high, gap {swiss.wall_gap}.");
    // Back to SMS: the rule of that system that was off still is.
    expect(Object.keys(packOf(q, "swiss")!.off!)).toContain("height_grid");
  });

  it("switches rules and the whole pack, which keeps what was off", () => {
    let p = applyPack(p0, "swiss", "sms");
    p = switchPackRule(p, "swiss", "wall_gap", false);
    expect(on(p)).not.toContain("wall_gap");
    expect(on(switchPack(p, "swiss", false))).toEqual([]);
    expect(on(switchPack(switchPack(p, "swiss", false), "swiss", true))).toEqual(on(p));
    expect(packOf(switchPackRule(p, "swiss", "wall_gap", true), "swiss")!.off).toEqual({});
  });

  it("takes a figure of the workshop's and gives the standard back; a value with the same name stays apart", () => {
    const own = { ...p0, intakeTokens: [{ key: "wall_gap", label: "Mine", value: 520, unit: "mm" }] } as CompanyProfileInput;
    let p = setPackValue(applyPack(own, "swiss", "sms"), "swiss.wall_gap", 500);
    expect([value(p, "wall_gap"), value(p, "swiss.wall_gap")]).toEqual([520, 500]);
    p = setPackValue(p, "swiss.wall_gap", 478);
    expect(packOf(p, "swiss")!.values).toEqual({});
    sound(p);
  });

  it("copies a rule to the workshop's own, with the pack's one off", () => {
    const p = applyPack(p0, "swiss", "sms");
    const { profile: q, id } = copyPackRule(p, of(p).find((r) => r.key === "wall_gap")!, now);
    expect(rulesOf(q).find((r) => r.id === id)).toMatchObject({ id: "r3", text: expect.stringContaining("{swiss.wall_gap}"), created: "2026-12-17", group: "general" });
    expect(on(q)).not.toContain("wall_gap");
    sound(q);
  });

  it("goes without leaving a name behind", () => {
    const p = withRule(applyPack(p0, "swiss", "sms"), "Gap {swiss.wall_gap}, {kitchen_depth} deep.");
    const q = removePack(p, "swiss");
    expect(packsOf(q)).toEqual([]);
    expect(rulesOf(q)[2]!.text).toBe("Gap 478 mm, {kitchen_depth} deep.");
    sound(q);
  });

  it("turns a correction of its rule into a rule of the workshop's", () => {
    const p = applyPack(p0, "swiss", "sms");
    const q = applyRuleChange(p, { text: "The gap is 600 mm.", replaces: "swiss.wall_gap" }, now);
    expect(rulesOf(q)[2]).toMatchObject({ id: "r3", text: "The gap is 600 mm.", enabled: true });
    expect(on(q)).not.toContain("wall_gap");
    expect(on(applyRuleChange(p, { disable: "swiss.hood_width" }, now))).not.toContain("hood_width");
  });

  it("says when more rules are on than the AI takes", () => {
    expect(overLimit(applyPack(p0, "swiss", "sms"), texts)).toBeNull();
    const many = { ...p0, intakeRules: Array.from({ length: 45 }, (_, i) => ({ id: `r${i + 1}`, text: `Rule ${i}.` })) } as CompanyProfileInput;
    expect(overLimit(applyPack(many, "swiss", "sms"), texts)).toBe(66);
  });

  it("goes with the rules file, and stays as it is where it is already applied", () => {
    const p = setPackValue(applyPack(p0, "swiss", "sms", { off: new Set(["hood_width"]) }), "swiss.wall_gap", 500);
    const packs = parseRulesFilePacks(rulesFile(rulesOf(p), [], [], packsOf(p)));
    expect(packs).toEqual(packsOf(p));
    expect(mergePacks([], packs)).toEqual(packs);
    expect(mergePacks([{ id: "swiss" }], packs)).toEqual([{ id: "swiss" }]);
    expect(parseRulesFilePacks(JSON.stringify({ schema: 3, rules: [] }))).toEqual([]);
  });

  it("adds up what two people turn off at the same time", () => {
    const base = applyPack(p0, "swiss", "sms");
    const both = merge(base, switchPackRule(base, "swiss", "wall_gap", false), switchPackRule(base, "swiss", "hood_width", false)) as CompanyProfileInput;
    expect(Object.keys(packOf(both, "swiss")!.off!).sort()).toEqual(["hood_width", "wall_gap"]);
  });
});

describe("an update of a pack", () => {
  const packs = RULE_PACKS as RulePack[];
  const released = packs[0]!;
  afterEach(() => { packs[0] = released; });

  it("reaches a profile that applies it: texts, figures and new rules, with the workshop's choices kept", () => {
    const p = setPackValue(applyPack(p0, "swiss", "sms", { off: new Set(["hood_width"]) }), "swiss.worktop_depth", 620);
    const more: PackRule = { key: "shelf_gap", sheet: "9-01", systems: DIMENSION_SYSTEMS, since: 2 };
    packs[0] = { ...released, revision: 2, rules: [...released.rules, more], values: { ...released.values, wall_gap: { sms: 480 }, worktop_depth: { sms: 610 }, shelf_gap: { sms: 300 } } };
    const next = { swiss: { ...texts.swiss, shelf_gap: "Shelves are {shelf_gap} apart.", plinth_flush: "New words." } };

    const rules = packRules(p as never, next);
    expect(rules.find((r) => r.key === "shelf_gap")).toMatchObject({ id: "swiss.shelf_gap", text: "Shelves are {swiss.shelf_gap} apart.", enabled: true, fresh: true });
    expect(rules.filter((r) => r.fresh)).toHaveLength(1);
    expect(rules.find((r) => r.key === "plinth_flush")!.text).toBe("New words.");
    expect(rules.find((r) => r.key === "hood_width")!.enabled).toBe(false);
    expect([value(p, "swiss.wall_gap"), value(p, "swiss.worktop_depth"), value(p, "swiss.shelf_gap")]).toEqual([480, 620, 300]);
    const seen = markPackSeen(p, "swiss");
    expect(packRules(seen as never, next).some((r) => r.fresh)).toBe(false);
    // A computer still on the older version keeps what the newer one saved.
    packs[0] = released;
    expect(of(seen)).toHaveLength(21);
    expect(packOf(markPackSeen(seen, "swiss"), "swiss")!.seen).toBe(2);
  });
});

describe("profiles with copies of a pack", () => {
  const swiss = RULE_PACKS[0]!;
  /** A profile as it was written when the pack was copied, for SMS. */
  const copied = (o: { skip?: string[]; rules?: (r: IntakeRuleInput) => IntakeRuleInput; tokens?: (t: IntakeTokenInput) => IntakeTokenInput; own?: IntakeTokenInput[] } = {}) => {
    const rules = swiss.rules.filter((r) => r.systems.includes("sms") && !o.skip?.includes(r.key)).map((r, i) => ({ id: `r${i + 3}`, text: texts.swiss![r.key]!, enabled: true, group: "base", base: r.key }));
    const used = new Set(rules.flatMap((r) => tokensIn(r.text)));
    const tokens = Object.entries(swiss.values).filter(([k, v]) => used.has(k) && v.sms !== undefined && !o.own?.some((t) => t.key === k))
      .map(([key, v]) => ({ key, label: key, value: v.sms!, ...(typeof v.sms === "number" ? { unit: "mm" as const } : {}), group: "base" }));
    return {
      ...p0, dimensionSystem: "sms", intakeRules: [...rulesOf(p0), ...rules.map(o.rules ?? ((r) => r))], intakeRuleGroups: [{ id: "general" }, { id: "base" }],
      intakeTokens: [...(o.own ?? []), ...tokens.map(o.tokens ?? ((t) => t))], intakeTokenGroups: [...tokenGroupsOf(p0), { id: "base" }],
    } as CompanyProfileInput;
  };

  it("become the pack applied, with nothing of it left among the workshop's", () => {
    const p = adoptPacks(copied());
    expect(packsOf(p)).toEqual([{ id: "swiss", enabled: true, off: {}, values: {}, seen: 1 }]);
    expect(rulesOf(p).map((r) => r.id)).toEqual(["r1", "r2"]);
    expect(tokensOf(p)).toEqual([]);
    expect(ruleGroupsOf(p)).toEqual([{ id: "general" }]);
    expect(tokenGroupsOf(p).some((g) => g.id === "base")).toBe(false);
    sound(p);
    expect(adoptPacks(p)).toBe(p);
    expect(adoptPacks(p0)).toBe(p0);
  });

  it("keep what was off, left out, reworded or changed", () => {
    const p = adoptPacks(copied({
      skip: ["raised_dishwasher"],
      rules: (r) => (r.base === "hood_width" ? { ...r, enabled: false } : r.base === "tall_height" ? { ...r, text: "Mes colonnes font {tall_unit_height}.", changed: true } : r),
      tokens: (t) => (t.key === "wall_gap" ? { ...t, value: 500 } : t),
    }));
    expect(Object.keys(packOf(p, "swiss")!.off!).sort()).toEqual(["hood_width", "raised_dishwasher", "tall_height"]);
    expect(packOf(p, "swiss")!.values).toEqual({ wall_gap: 500 });
    const mine = rulesOf(p)[2]!;
    expect(mine).toMatchObject({ text: "Mes colonnes font {swiss.tall_unit_height}.", group: "general" });
    expect("base" in mine || "changed" in mine).toBe(false);
    sound(p);
    expect(adoptPacks(p)).toBe(p);
  });

  it("leave a value of the workshop's that has the same name, and its figure in use", () => {
    const p = adoptPacks({ ...copied({ own: [{ key: "wall_gap", label: "Mon espace", value: 520, unit: "mm" }] }) });
    expect([value(p, "wall_gap"), value(p, "swiss.wall_gap")]).toEqual([520, 520]);
    sound(p);
  });

  it("join a pack already applied without undoing its choices", () => {
    const p = { ...copied(), intakePacks: [{ id: "swiss", off: { wall_gap: true }, values: { wall_gap: 490 }, seen: 1 }] } as CompanyProfileInput;
    expect(packsOf(adoptPacks(p))).toEqual([{ id: "swiss", enabled: true, off: { wall_gap: true }, values: { wall_gap: 490 }, seen: 1 }]);
  });
});
