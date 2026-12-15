import type { CompanyProfile, IntakeRuleInput } from "@timbr/engine";

/**
 * Starter rules (DESIGN.md: Drawing rules): the industry defaults and reading habits of the intake prompt written as
 * rules in the interface language. They refer to the built-in values (`{kitchen_depth}`…) rather than numbers, so
 * changing a value in Settings › Values changes the rules and the AI's defaults together.
 */
export type StarterTexts = (grid: boolean) => string[];

export function starterRules(profile: Pick<CompanyProfile, "dimensionSystem">, texts: StarterTexts): IntakeRuleInput[] {
  return texts(profile.dimensionSystem !== undefined).map((text, i) => ({ id: `s${i + 1}`, text, enabled: true, starter: true }));
}
