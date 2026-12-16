import { tokenValues, UNGROUPED } from "@timbr/ai";
import { parseDesign, sampleSwissWorkshop, type CompanyProfileInput, type IntakeRuleInput } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { conversionReducer, initialConversion, pendingSuggestions } from "./conversion/session";
import { parseRecord, recordBytes, toRecord } from "./conversion/record";
import {
  addRuleGroup, groupOfRule, mergeRuleGroups, moveRule, parseRulesFileGroups, removeRuleGroup, renameRuleGroup, ruleGroupsOf, switchRuleGroup, withEveryRuleGrouped,
  applyRuleChange, countUse, freeTokenKey, isUnused, mergeRules, mergeTokens, parseRulesFile, parseRulesFileTokens, publishRuleChange, removeToken, renameToken,
  rulesFile, rulesToTokens, addTokenGroup, moveToken, removeTokenGroup, renameTokenGroup, tokenGroupsOf, rulesUsing, setBuiltinToken, valuesToTokens, applyRulesToTokens, tokenProblems, tokensOf, UNUSED_AFTER,
} from "./intake-rules";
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
    expect(rules(p)[1]).toEqual({ id: "r2", text: "Plinths are 100 high.", enabled: true, created: "2026-12-15", source: { fileName: "a.png", version: 3 }, group: "general" });
    expect(ruleGroupsOf(p)).toEqual([{ id: "general" }]);
  });

  it("does not add a rule twice", () => {
    expect(rules(applyRuleChange(base, { text: "base units are 560  deep." }, now))).toHaveLength(1);
  });

  it("rewords the rule it replaces, keeping its id", () => {
    expect(rules(applyRuleChange(base, { text: "Base units are 580 deep.", replaces: "r1" }, now))).toEqual([{ id: "r1", text: "Base units are 580 deep.", enabled: true, group: "general" }]);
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

describe("values (tokens)", () => {
  const withValues = {
    ...base,
    intakeTokens: [{ key: "desk_height", label: "Hauteur bureau", value: 750, unit: "mm" }],
    intakeRules: [{ id: "r1", text: "Plateau à {desk_height}, profondeur {kitchen_depth}." }, { id: "r2", text: "Autre." }],
  } as CompanyProfileInput;

  it("finds the rules using a value", () => {
    expect(rulesUsing(withValues, "desk_height").map((u) => u.rule.id)).toEqual(["r1"]);
    expect(rulesUsing(withValues, "kitchen_depth").map((u) => u.rule.id)).toEqual(["r1"]);
  });

  it("renames a key in the value and in every rule", () => {
    const p = renameToken(withValues, "desk_height", "bureau");
    expect(tokensOf(p)[0]!.key).toBe("bureau");
    expect(rules(p)[0]!.text).toBe("Plateau à {bureau}, profondeur {kitchen_depth}.");
  });

  it("deletes a value, writing it into the rules that used it", () => {
    const p = removeToken(withValues, "desk_height");
    expect(tokensOf(p)).toEqual([]);
    expect(rules(p)[0]!.text).toBe("Plateau à 750 mm, profondeur {kitchen_depth}.");
    expect(tokenProblems(p)).toEqual([]);
  });

  it("overrides a built-in value, and its standard value removes the override", () => {
    const p = setBuiltinToken(withValues, "kitchen_depth", 600);
    expect(tokensOf(p)).toContainEqual({ key: "kitchen_depth", value: 600, unit: "mm" });
    expect(tokensOf(setBuiltinToken(p, "kitchen_depth", 560)).some((t) => t.key === "kitchen_depth")).toBe(false);
  });

  it("makes a free key from a name", () => {
    expect(freeTokenKey(withValues, "Hauteur bureau")).toBe("hauteur_bureau");
    expect(freeTokenKey(withValues, "Desk height")).toBe("desk_height_2");
    expect(freeTokenKey(withValues, "Profondeur")).toBe("profondeur");
    expect(freeTokenKey(withValues, "Kitchen depth")).toBe("kitchen_depth_2");
  });

  it("flags unknown values, nameless values and a built-in that is not a number", () => {
    const p = { ...withValues, intakeTokens: [{ key: "x", value: 1 }, { key: "kitchen_depth", value: "deep" }], intakeRules: [{ id: "r1", text: "{nope} et {x}" }] } as CompanyProfileInput;
    expect(tokenProblems(p).map((i) => [i.path, i.code])).toEqual([
      ["intakeTokens.0.label", "required"], ["intakeTokens.1.value", "token_number"], ["intakeRules.0.text", "unknown_token"],
    ]);
  });

  it("exports the workshop's own values the rules use, and imports them without overwriting", () => {
    const file = rulesFile(rules(withValues), tokensOf(withValues));
    expect(parseRulesFile(file)).toHaveLength(2);
    expect(parseRulesFileTokens(file)).toEqual([{ key: "desk_height", label: "Hauteur bureau", value: 750, unit: "mm" }]);
    expect(rulesFile(rules(withValues).slice(1), tokensOf(withValues))).toContain('"tokens": []');
    const m = mergeTokens([{ key: "desk_height", label: "Mine", value: 760 }], parseRulesFileTokens(file)!);
    expect(m).toMatchObject({ added: 0, kept: 1 });
    expect(m.tokens[0]!.value).toBe(760);
    expect(parseRulesFileTokens(JSON.stringify({ schema: 1, rules: [] }))).toEqual([]);
  });
});

describe("numbers written as values", () => {
  // The starter rules as they were added before values existed (French, standard values).
  const old = [
    "Les meubles bas de cuisine et les colonnes font 560 de profondeur, portes non comprises, sauf indication contraire sur le dessin.",
    "Les armoires et dressings font 580 de profondeur, portes non comprises, sauf indication contraire sur le dessin. ",
    "Les buffets et meubles bas font 450 de profondeur sauf indication contraire sur le dessin.",
    "Les meubles hauts font 320 de profondeur et 720 de haut sauf indication contraire sur le dessin.",
    "Les étagères et bibliothèques font 300 de profondeur sauf indication contraire sur le dessin.",
    "Les bureaux font 600 de profondeur sauf indication contraire sur le dessin.",
    "Les meubles bas de cuisine font 870 de haut, socle de 150 compris, quand seule la hauteur du plan de travail est donnée.",
    "Les joues de finition font 19 mm d'épaisseur, les plans de travail 40 mm, les bandeaux au-dessus des colonnes 100 mm de haut.",
    "Les caissons se font en multiples de 50 mm ; le module courant est 600, un caisson dessiné deux fois plus large fait 1200.",
    "Le reste d'une largeur va dans des fileurs en bout de ligne, jamais réparti sur les caissons.",
    "Le plateau d'un bureau dépasse de 20 mm à l'avant.",
  ];
  const profile = { ...sampleSwissWorkshop, dimensionSystem: undefined, intakeRules: old.map((text, i) => ({ id: `r${i + 1}`, text })) } as CompanyProfileInput;

  it("writes the old starter rules with the values they stand for", async () => {
    const { fr } = await import("../i18n/fr");
    const label = (k: string) => (fr.profileEditor.values.builtin as Record<string, string>)[k] ?? k;
    const changes = rulesToTokens(profile, label);
    const after = Object.fromEntries(changes.map((c) => [c.id, c.after]));
    expect(after.r1).toContain("font {kitchen_depth} de profondeur");
    expect(after.r2).toContain("{wardrobe_depth}");
    expect(after.r3).toContain("{sideboard_depth}");
    expect(after.r4).toBe("Les meubles hauts font {wall_depth} de profondeur et {wall_unit_height} de haut sauf indication contraire sur le dessin.");
    expect(after.r5).toContain("{shelving_depth}");
    expect(after.r6).toContain("{desk_depth}");
    expect(after.r7).toContain("font {base_unit_height} de haut, socle de {plinth_height} compris");
    expect(after.r8).toBe("Les joues de finition font {end_panel} d'épaisseur, les plans de travail {worktop_thickness}, les bandeaux au-dessus des colonnes {fascia_height} de haut.");
    // 1200 is no value: it stays.
    expect(after.r9).toBe("Les caissons se font en multiples de {module_step} ; le module courant est {module}, un caisson dessiné deux fois plus large fait 1200.");
    expect(after.r10).toBeUndefined();
    expect(after.r11).toBe("Le plateau d'un bureau dépasse de {desk_overhang} à l'avant.");
    const next = applyRulesToTokens(profile, changes);
    expect(tokenProblems(next)).toEqual([]);
    expect(rules(next)[9]!.text).toBe(old[9]);
  });

  it("leaves numbers no value's name fits, or that several fit equally", () => {
    const values = new Map([
      ["worktop_thickness", { key: "worktop_thickness", value: 40, unit: "mm", builtin: true, group: "thickness", home: "thickness" as const }],
      ["a_one", { key: "a_one", value: 45, unit: "°", label: "Angle one", builtin: false, group: "custom", home: "custom" as const }],
      ["a_two", { key: "a_two", value: 45, unit: "°", label: "Angle two", builtin: false, group: "custom", home: "custom" as const }],
    ]);
    const label = (k: string) => values.get(k)?.label ?? k.replace(/_/g, " ");
    expect(valuesToTokens("Handles sit 40 from the edge.", values, label).swaps).toEqual([]);
    expect(valuesToTokens("The worktop is 40 mm thick.", values, label).text).toBe("The worktop is {worktop_thickness} thick.");
    expect(valuesToTokens("The angle is 45°.", values, label).swaps).toEqual([]);
    expect(valuesToTokens("Angle one is 45 here, not 2×40 or r40.", values, label).swaps).toEqual([]);
  });
});

describe("groups of values", () => {
  const DEFAULTS = [{ id: "depth" }, { id: "height" }, { id: "thickness" }, { id: "module" }, { id: "custom" }];
  const p0 = { ...sampleSwissWorkshop, intakeTokens: [{ key: "desk_height", label: "Hauteur bureau", value: 750, unit: "mm" }] } as CompanyProfileInput;

  it("adds, renames and lists values in a group of the workshop's own", () => {
    const { profile: p1, id } = addTokenGroup(p0, "Bureaux");
    expect(id).toBe("g1");
    expect(addTokenGroup(p1, "x").id).toBe("g2");
    const p2 = moveToken(moveToken(renameTokenGroup(p1, id, "Bureau"), "desk_height", id), "desk_depth", id);
    expect(tokenGroupsOf(p2)).toEqual([...DEFAULTS, { id: "g1", label: "Bureau" }]);
    const values = tokenValues(p2 as never);
    expect(values.get("desk_height")).toMatchObject({ group: "g1", home: "custom", value: 750 });
    // A built-in value moved keeps its standard value: only its group is stored.
    expect(values.get("desk_depth")).toMatchObject({ group: "g1", home: "depth", value: 600, overridden: false });
    expect(tokensOf(p2).find((t) => t.key === "desk_depth")).toEqual({ key: "desk_depth", group: "g1" });
    expect(tokenProblems(p2)).toEqual([]);
  });

  it("keeps the group when a built-in value changes or is reset, and drops the empty entry when it moves back", () => {
    const { profile, id } = addTokenGroup(p0, "Bureaux");
    let p = moveToken(profile, "desk_depth", id);
    p = setBuiltinToken(p, "desk_depth", 650);
    expect(tokensOf(p).find((t) => t.key === "desk_depth")).toEqual({ key: "desk_depth", value: 650, unit: "mm", group: id });
    p = setBuiltinToken(p, "desk_depth", 600);
    expect(tokensOf(p).find((t) => t.key === "desk_depth")).toEqual({ key: "desk_depth", group: id });
    p = moveToken(p, "desk_depth", "depth");
    expect(tokensOf(p).some((t) => t.key === "desk_depth")).toBe(false);
  });

  it("removing a group puts its values back in their usual groups", () => {
    const { profile, id } = addTokenGroup(p0, "Bureaux");
    const p = removeTokenGroup(moveToken(moveToken(profile, "desk_height", id), "desk_depth", id), id);
    expect(tokenGroupsOf(p)).toEqual(DEFAULTS);
    expect(tokensOf(p)).toEqual([{ key: "desk_height", label: "Hauteur bureau", value: 750, unit: "mm" }]);
    // A group that is gone (an edited file) lists the value where it usually is.
    const stray = { ...p0, intakeTokens: [{ key: "desk_height", label: "H", value: 750, unit: "mm", group: "g9" }] } as CompanyProfileInput;
    expect(tokenValues(stray as never).get("desk_height")!.group).toBe("custom");
  });

  it("flags a group without a name and a value of the workshop's without a value", () => {
    const { profile } = addTokenGroup({ ...p0, intakeTokens: [{ key: "x", label: "X" }] } as CompanyProfileInput, " ");
    expect(tokenProblems(profile).map((i) => i.path).sort()).toEqual(["intakeTokenGroups.5.label", "intakeTokens.0.value"]);
  });

  it("starts with the usual groups, which can be renamed, filled and removed like any other", () => {
    expect(tokenGroupsOf(p0)).toEqual(DEFAULTS);
    // Renamed, then left blank: a starting group takes its usual name again (no problem to fix).
    const renamed = renameTokenGroup(p0, "height", "Hauteurs standard");
    expect(tokenGroupsOf(renamed)[1]).toEqual({ id: "height", label: "Hauteurs standard" });
    expect(tokenGroupsOf(renameTokenGroup(renamed, "height", " "))[1]).toEqual({ id: "height" });
    // A value of the workshop's added in a starting group.
    const added = moveToken(p0, "desk_height", "height");
    expect(tokenValues(added as never).get("desk_height")).toMatchObject({ group: "height", home: "custom" });
    // Removing a starting group: its built-in values have no usual group left, so they are ungrouped; the
    // workshop's value goes back to its own usual group.
    const p = removeTokenGroup(added, "height");
    expect(tokenGroupsOf(p).map((g) => g.id)).toEqual(["depth", "thickness", "module", "custom"]);
    const values = tokenValues(p as never);
    expect(values.get("plinth_height")!.group).toBe(UNGROUPED);
    expect(values.get("desk_height")!.group).toBe("custom");
    expect(values.get("kitchen_depth")!.group).toBe("depth");
    // Moving an ungrouped value into a group lists it there.
    expect(tokenValues(moveToken(p, "plinth_height", "depth") as never).get("plinth_height")!.group).toBe("depth");
    // With "custom" removed too, the workshop's own values are ungrouped.
    expect(tokenValues(removeTokenGroup(p, "custom") as never).get("desk_height")!.group).toBe(UNGROUPED);
    expect(tokenProblems(p)).toEqual([]);
  });

  it("leaves groups out of the rules file", () => {
    const { profile, id } = addTokenGroup(p0, "Bureaux");
    const p = moveToken(profile, "desk_height", id);
    const file = JSON.parse(rulesFile([{ id: "r1", text: "Les bureaux font {desk_height}." }], tokensOf(p)));
    expect(file.tokens).toEqual([{ key: "desk_height", label: "Hauteur bureau", value: 750, unit: "mm" }]);
  });
});

describe("groups of rules", () => {
  const p0 = { ...base, intakeRules: [{ id: "r1", text: "A." }, { id: "r2", text: "B." }, { id: "r3", text: "C.", base: "c" }] } as CompanyProfileInput;

  it("adds a group, moves rules, switches and removes it without losing a rule", () => {
    const { profile, id } = addRuleGroup(p0, "Cuisine");
    expect(id).toBe("g1");
    let p = moveRule(moveRule(profile, "r1", id), "r2", id);
    expect(rules(p).map((r) => groupOfRule(p, r))).toEqual(["g1", "g1", null]);
    p = switchRuleGroup(p, id, false);
    expect(rules(p).map((r) => r.enabled !== false)).toEqual([false, false, true]);
    p = removeRuleGroup(withEveryRuleGrouped(p), id);
    expect(ruleGroupsOf(p)).toEqual([{ id: "general" }]);
    expect(rules(p).map((r) => [r.id, r.group])).toEqual([["r1", "general"], ["r2", "general"], ["r3", "general"]]);
  });

  it("puts every rule in a group: those without one, or whose group is gone, in the general one", () => {
    const some = { ...p0, intakeRules: [{ id: "r1", text: "A.", group: "g1" }, { id: "r2", text: "B." }, { id: "r3", text: "C.", group: "gone" }], intakeRuleGroups: [{ id: "g1", label: "Cuisine" }] } as CompanyProfileInput;
    const p = withEveryRuleGrouped(some);
    expect(rules(p).map((r) => r.group)).toEqual(["g1", "general", "general"]);
    expect(ruleGroupsOf(p)).toEqual([{ id: "general" }, { id: "g1", label: "Cuisine" }]);
    expect(withEveryRuleGrouped(p)).toBe(p);
    // Nothing to group: no group is made.
    expect(ruleGroupsOf(withEveryRuleGrouped({ ...p0, intakeRules: [] } as CompanyProfileInput))).toEqual([]);
  });

  it("moves the rules of a removed general group to the first group left; the only group stays while it has rules", () => {
    const p = addRuleGroup(withEveryRuleGrouped(p0), "Cuisine").profile;
    const without = removeRuleGroup(p, "general");
    expect(rules(without).map((r) => r.group)).toEqual(["g1", "g1", "g1"]);
    expect(removeRuleGroup(without, "g1")).toBe(without);
    expect(ruleGroupsOf(removeRuleGroup({ ...without, intakeRules: [] } as CompanyProfileInput, "g1"))).toEqual([]);
  });

  it("flags a group without a name; the Base group takes its usual one again", () => {
    const { profile, id } = addRuleGroup(p0, "x");
    expect(tokenProblems(renameRuleGroup(profile, id, " ")).map((i) => i.path)).toEqual(["intakeRuleGroups.0.label"]);
    const withBase = { ...p0, intakeRuleGroups: [{ id: "base", label: "Métier" }] } as CompanyProfileInput;
    expect(ruleGroupsOf(renameRuleGroup(withBase, "base", ""))).toEqual([{ id: "base" }]);
  });

  it("makes a reworded industry rule the workshop's own", () => {
    expect(rules(applyRuleChange(p0, { text: "C2.", replaces: "r3" }, now))[2]).toMatchObject({ base: "c", changed: true });
    expect(rules(applyRuleChange(p0, { text: "A2.", replaces: "r1" }, now))[0]!.changed).toBeUndefined();
  });

  it("carries groups in the rules file and matches them by name", () => {
    const file = rulesFile([{ id: "r1", text: "A.", group: "g1" }], [], [{ id: "g1", label: "Cuisine" }, { id: "base" }]);
    expect(parseRulesFile(file)![0]!.group).toBe("g1");
    const name = (g: { id: string; label?: string | undefined }) => g.label ?? "Base";
    const m = mergeRuleGroups([{ id: "g1", label: "Bureau" }, { id: "g2", label: "cuisine" }], parseRulesFileGroups(file), name);
    expect(m.groups).toEqual([{ id: "g1", label: "Bureau" }, { id: "g2", label: "cuisine" }, { id: "base" }]);
    expect([...m.ids]).toEqual([["g1", "g2"], ["base", "base"]]);
    // Older files have no groups.
    expect(parseRulesFileGroups(JSON.stringify({ schema: 2, rules: [], tokens: [] }))).toEqual([]);
    expect(parseRulesFile(JSON.stringify({ schema: 2, rules: [{ id: "r1", text: "A." }], tokens: [] }))).toHaveLength(1);
  });
});
