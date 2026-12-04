import { createQuote, EngineInputError, type CompanyProfile, type DesignInput, type InputIssue, type NestingResolver, type Quote } from "@timbr/engine";

/**
 * The engine's quote for a design, or the validation issues that stop it. With `nesting` (from `useNesting`) the
 * cutting plan comes from the worker; without, the engine computes it here.
 */
export function evaluate(design: DesignInput, profile: CompanyProfile, market: string, channel: string, nesting?: NestingResolver): { quote: Quote; issues: InputIssue[] } | { quote: null; issues: InputIssue[] } {
  try {
    return { quote: createQuote(design, profile, { market, channel, now: new Date(), ...(nesting ? { nesting } : {}) }), issues: [] };
  } catch (e) {
    if (e instanceof EngineInputError) return { quote: null, issues: e.issues.length ? e.issues : [{ path: "", message: e.message }] };
    return { quote: null, issues: [{ path: "", message: e instanceof Error ? e.message : String(e) }] };
  }
}

/** The pro channel when the profile has one, else the first: the project screen's default. */
export const defaultChannel = (profile: CompanyProfile) => {
  const channels = Object.keys(profile.pricing.channels);
  return channels.includes("pro") ? "pro" : channels[0]!;
};
