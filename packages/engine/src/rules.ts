import type { EngineMessage } from "./messages.ts";
import type { ResolvedCabinet } from "./normalize.ts";
import type { PartLine } from "./parts.ts";
import type { CompanyProfile } from "./profile.ts";

export interface RuleContext {
  profile: CompanyProfile;
  cabinets: ResolvedCabinet[];
  parts: PartLine[];
}

export type Rule = (ctx: RuleContext) => EngineMessage[];

export const RULES: Rule[] = [];

export function runRules(ctx: RuleContext): EngineMessage[] {
  return RULES.flatMap((r) => r(ctx));
}
