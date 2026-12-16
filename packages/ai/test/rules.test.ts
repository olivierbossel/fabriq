import { sampleSwissWorkshop, migrateDesign, type DesignV1Input } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { baseRulesText, extractAnswer, intakeSystemPrompt, KINDS, RULE_ASK, ruleAsk, reworkText, runRework, workshopRulesText, type HttpRequest, type HttpResponse, type ProviderConfig } from "../src/index.ts";

const provider: ProviderConfig = { id: "p-ollama", kind: "ollama", name: "Ollama", baseUrl: KINDS.ollama.defaultBaseUrl, checks: {} };
const image = { type: "image" as const, mediaType: "image/png" as const, base64: "AAAA" };
const v1: DesignV1Input = { schemaVersion: 1, cabinets: [{ id: "c1", name: "Sideboard", width: 1200, height: 800, depth: 450, columns: [{ sections: [{ kind: "drawers", drawers: 4 }] }] }] };
const withRules = { ...sampleSwissWorkshop, intakeRules: [{ id: "r1", text: "Base units are 560 deep." }, { id: "r2", text: "Off rule.", enabled: false }] };

describe("workshop rules in the prompt", () => {
  it("lists enabled rules with their ids and asks which were applied", () => {
    const text = workshopRulesText(withRules.intakeRules);
    expect(text).toContain("- [r1] Base units are 560 deep.");
    expect(text).not.toContain("Off rule");
    expect(text).toContain('"rulesApplied"');
    expect(intakeSystemPrompt(withRules)).toContain("- [r1] Base units are 560 deep.");
  });

  it("adds nothing without rules", () => {
    expect(workshopRulesText([])).toBe("");
    expect(intakeSystemPrompt(sampleSwissWorkshop)).not.toContain("rulesApplied");
  });
});

describe("industry rules in the prompt", () => {
  const rules = [{ id: "r1", text: "Own rule." }, { id: "r2", text: "Gap of {wall_gap}.", base: "gap" }, { id: "r3", text: "Mine now.", base: "x", changed: true }];
  const p = { ...sampleSwissWorkshop, intakeRules: rules, intakeTokens: [{ key: "wall_gap", label: "Gap", value: 478, unit: "mm" as const }] };

  it("rank above the defaults, below the workshop's habits and rules", () => {
    const text = intakeSystemPrompt(p);
    const at = (x: string) => { expect(text).toContain(x); return text.indexOf(x); };
    expect(at("Industry defaults, for every value")).toBeLessThan(at("- [r2] Gap of 478 mm."));
    expect(at("- [r2] Gap of 478 mm.")).toBeLessThan(at("- [r1] Own rule."));
    expect(at("- [r1] Own rule.")).toBeLessThan(at("- [r3] Mine now."));
    expect(text.split('Add "rulesApplied"')).toHaveLength(2);
  });

  it("ask which were applied when there are no other rules, and say nothing without any", () => {
    expect(intakeSystemPrompt({ ...p, intakeRules: [rules[1]!] }).split('Add "rulesApplied"')).toHaveLength(2);
    expect(baseRulesText([rules[0]!])).toBe("");
  });
});

describe("rule fields of an answer", () => {
  it("reads the applied ids, a suggestion and a conflict", () => {
    const a = extractAnswer({ design: v1, rulesApplied: ["r1", "r1", 3], rule: { text: "  Plinths are 100 high. ", replaces: "r1" }, ruleConflict: "r1" });
    expect(a.rulesApplied).toEqual(["r1"]);
    expect(a.rule).toEqual({ text: "Plinths are 100 high.", replaces: "r1" });
    expect(a.ruleConflict).toBe("r1");
  });

  it("takes a bare string as a rule and null as none", () => {
    expect(extractAnswer({ design: v1, rule: "Doors are inset." }).rule).toEqual({ text: "Doors are inset." });
    expect(extractAnswer({ design: v1, rule: null }).rule).toBeUndefined();
    expect(extractAnswer({ design: v1, rule: { text: " " } }).rule).toBeUndefined();
  });

  it("asks for a rule in every rework round, in the interface's language", () => {
    expect(reworkText(migrateDesign(v1), "x")).toContain(RULE_ASK);
    expect(reworkText(migrateDesign(v1), "x")).toContain('Write the rule\'s "text" in English.');
    expect(reworkText(migrateDesign(v1), "x", [], [], [], "fr-CH")).toContain('Write the rule\'s "text" in French.');
    expect(ruleAsk("xx")).toContain("in English.");
  });

  it("keeps only the profile's rule ids", async () => {
    const answer = { design: v1, rulesApplied: ["r1", "r9"], rule: { text: "Plinths are 100 high.", replaces: "r9" }, ruleConflict: "r9" };
    const transport = async (_: HttpRequest): Promise<HttpResponse> => ({ status: 200, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify(answer) } }] }) });
    const r = await runRework({ transport, provider, model: "gemma3:12b", image, profile: withRules, current: migrateDesign(v1), feedback: "plinth is 100" });
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.rulesApplied).toEqual(["r1"]);
    expect(r.rule).toEqual({ text: "Plinths are 100 high." });
    expect(r.ruleConflict).toBeUndefined();
  });
});
