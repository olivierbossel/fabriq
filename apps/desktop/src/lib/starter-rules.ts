import { defaultsFor, type IntakeDefaults } from "@timbr/ai";
import type { CompanyProfile, IntakeRuleInput } from "@timbr/engine";

/**
 * Starter rules (DESIGN.md: Drawing rules): the industry defaults and reading habits of the intake prompt written as
 * rules in the interface language, with the values the prompt uses for this profile. The prompt keeps its defaults;
 * a rule overrides them, so a workshop changes a default by rewording its rule.
 */
export type StarterTexts = (d: IntakeDefaults, grid: boolean) => string[];

export function starterRules(profile: Pick<CompanyProfile, "dimensionSystem">, texts: StarterTexts): IntakeRuleInput[] {
  const d = defaultsFor(profile.dimensionSystem);
  return texts(d, d.system !== undefined).map((text, i) => ({ id: `s${i + 1}`, text, enabled: true, starter: true }));
}
