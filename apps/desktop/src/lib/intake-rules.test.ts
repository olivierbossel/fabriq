import { parseDesign, sampleSwissWorkshop, type CompanyProfileInput, type IntakeRuleInput } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { conversionReducer, initialConversion, pendingSuggestions } from "./conversion/session";
import { parseRecord, recordBytes, toRecord } from "./conversion/record";
import { applyRuleChange, countUse, isUnused, mergeRules, parseRulesFile, publishRuleChange, rulesFile, UNUSED_AFTER } from "./intake-rules";
import { localProfileStore } from "./profiles";

const now = new Date("2026-12-15T10:00:00Z");
const base = { ...sampleSwissWorkshop, intakeRules: [{ id: "r1", text: "Base units are 560 deep." }] } as CompanyProfileInput;
const rules = (p: CompanyProfileInput) => (p as { intakeRules: IntakeRuleInput[] }).intakeRules;

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe("applyRuleChange", () => {
  it("adds a rule with the next id, its source and date", () => {
    const p = applyRuleChange(base, { text: " Plinths are 100 high. ", source: { fileName: "a.png", version: 3 } }, now);
    expect(rules(p)[1]).toEqual({ id: "r2", text: "Plinths are 100 high.", enabled: true, created: "2026-12-15", source: { fileName: "a.png", version: 3 } });
  });

  it("does not add a rule twice", () => {
    expect(rules(applyRuleChange(base, { text: "base units are 560  deep." }, now))).toHaveLength(1);
  });

  it("rewords the rule it replaces, keeping its id", () => {
    expect(rules(applyRuleChange(base, { text: "Base units are 580 deep.", replaces: "r1" }, now))).toEqual([{ id: "r1", text: "Base units are 580 deep.", enabled: true }]);
  });

  it("turns a rule off", () => {
    expect(rules(applyRuleChange(base, { disable: "r1" }, now))[0]!.enabled).toBe(false);
  });
});

describe("publishRuleChange", () => {
  it("publishes a version with the rule and carries it into the draft", async () => {
    const store = localProfileStore(memoryStorage());
    await store.seed(base, "seed");
    await store.saveDraft({ ...base, name: "Draft name" } as CompanyProfileInput, 1);
    const v = await publishRuleChange(store, { text: "Doors are inset." }, "rule note");
    expect(v?.version).toBe(2);
    expect(v?.note).toBe("rule note");
    expect(rules(v!.profile).map((r) => r.text)).toEqual(["Base units are 560 deep.", "Doors are inset."]);
    const draft = await store.getDraft();
    expect(draft?.basedOn).toBe(2);
    expect((draft?.profile as { name: string }).name).toBe("Draft name");
    expect(rules(draft!.profile).map((r) => r.id)).toEqual(["r1", "r2"]);
  });
});

describe("rules file", () => {
  it("round-trips and refuses other files", () => {
    expect(parseRulesFile(rulesFile(rules(base)))).toEqual([{ id: "r1", text: "Base units are 560 deep.", enabled: true }]);
    expect(parseRulesFile("{}")).toBeNull();
    expect(parseRulesFile("not json")).toBeNull();
  });

  it("merges: same texts skipped, new ones renumbered", () => {
    const m = mergeRules(rules(base), [{ id: "r1", text: "base units are 560 deep." }, { id: "r1", text: "Doors are inset." }], now);
    expect(m).toMatchObject({ added: 1, skipped: 1 });
    expect(m.rules.map((r) => r.id)).toEqual(["r1", "r2"]);
  });
});

describe("rule use counts", () => {
  it("counts followed rules and flags long-unused ones", () => {
    let u = countUse({}, ["r1", "r2"], ["r1"], now);
    expect(u).toEqual({ r1: { uses: 1, last: "2026-12-15", seen: 1 }, r2: { uses: 0, seen: 1 } });
    for (let i = 1; i < UNUSED_AFTER; i++) u = countUse(u, ["r1", "r2"], [], now);
    expect(isUnused(u.r1)).toBe(false);
    expect(isUnused(u.r2)).toBe(true);
  });
});

describe("rule suggestions in a conversion", () => {
  const design = { schemaVersion: 1, cabinets: [{ id: "c1", width: 600, height: 720, depth: 560, columns: [{ sections: [{ kind: "open" }] }] }] };
  const v2 = parseDesign(design as never);
  const read = () => {
    let s = conversionReducer(initialConversion, { type: "reading", started: 0, rework: false });
    s = conversionReducer(s, { type: "read", design: v2, notes: [], uncertain: [], at: 1, rule: { text: "ignored on a first reading" } });
    s = conversionReducer(s, { type: "feedback", text: "plinth is 100" });
    s = conversionReducer(s, { type: "reading", started: 2, rework: true });
    return conversionReducer(s, { type: "read", design: v2, notes: [], uncertain: [], at: 3, rulesApplied: ["r1"], rule: { text: "Plinths are 100 high.", replaces: "r1" }, ruleConflict: "r1" });
  };

  it("keeps a rework round's suggestion as pending, not a first reading's", () => {
    const s = read();
    expect(s.versions[0]!.suggestion).toBeUndefined();
    expect(s.versions[1]).toMatchObject({ rulesApplied: ["r1"], suggestion: { text: "Plinths are 100 high.", replaces: "r1", conflict: "r1", state: "pending" } });
    expect(pendingSuggestions(s).map((p) => p.n)).toEqual([2]);
  });

  it("records the decision and the edited text, and keeps it in the record", () => {
    const s = conversionReducer(read(), { type: "suggestion", n: 2, state: "kept", text: " Plinths are 120 high. " });
    expect(s.versions[1]!.suggestion).toMatchObject({ text: "Plinths are 120 high.", state: "kept" });
    expect(pendingSuggestions(s)).toEqual([]);
    const back = parseRecord(recordBytes(toRecord(s, { source: "x", fileName: "a.png", kept: 2 })));
    expect(back?.versions[1]).toMatchObject({ rulesApplied: ["r1"], suggestion: { state: "kept" } });
  });
});

describe("starter rules", () => {
  it("writes the prompt's defaults as rules in the interface language, once", async () => {
    const { starterRules } = await import("./starter-rules");
    const { fr } = await import("../i18n/fr");
    const starters = starterRules({ dimensionSystem: undefined }, fr.profileEditor.rules.starterTexts);
    expect(starters[0]).toMatchObject({ text: expect.stringContaining("560 de profondeur"), starter: true, enabled: true });
    expect(starters.some((r) => r.text.includes("multiples de 50"))).toBe(true);
    const once = mergeRules([], starters, now);
    expect(once.added).toBe(starters.length);
    expect(mergeRules(once.rules, starters, now).added).toBe(0);
    expect(starterRules({ dimensionSystem: "sms" }, fr.profileEditor.rules.starterTexts).some((r) => r.text.includes("multiples de 50"))).toBe(false);
  });
});
