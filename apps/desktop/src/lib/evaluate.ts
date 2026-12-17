import {
  createBuild, createQuote, EngineInputError, type Build, type CompanyProfile, type CuttingChoice, type DesignInput, type InputIssue, type NestingResolver, type Quote,
} from "@timbr/engine";

type Outcome<T> = { value: T; issues: InputIssue[] } | { value: null; issues: InputIssue[] };

function attempt<T>(f: () => T): Outcome<T> {
  try {
    return { value: f(), issues: [] };
  } catch (e) {
    if (e instanceof EngineInputError) return { value: null, issues: e.issues.length ? e.issues : [{ path: "", message: e.message }] };
    return { value: null, issues: [{ path: "", message: e instanceof Error ? e.message : String(e) }] };
  }
}

/**
 * What the workshop builds from a design (parts, hardware, messages, layout and cutting plan; no cost, no price), or the
 * validation issues that stop it. With `nesting` (from `useNesting`) the cutting plan comes from the worker; with
 * `false` there is none; without, the engine computes it here. `cutting`: the project's own choices for it.
 */
export function evaluate(design: DesignInput, profile: CompanyProfile, nesting?: NestingResolver | false, cutting?: CuttingChoice): { build: Build; issues: InputIssue[] } | { build: null; issues: InputIssue[] } {
  const r = attempt(() => createBuild(design, profile, { cutting, ...(nesting === undefined ? {} : { nesting }) }));
  return r.value ? { build: r.value, issues: [] } : { build: null, issues: r.issues };
}

/**
 * The engine's priced quote for a design. Pricing is out of the interface for now (remove-pricing-ui): only the
 * library's engine record and the hidden pricing screens use it.
 */
export function evaluateQuote(design: DesignInput, profile: CompanyProfile, market: string, channel: string, nesting?: NestingResolver): { quote: Quote; issues: InputIssue[] } | { quote: null; issues: InputIssue[] } {
  const r = attempt(() => createQuote(design, profile, { market, channel, now: new Date(), ...(nesting ? { nesting } : {}) }));
  return r.value ? { quote: r.value, issues: [] } : { quote: null, issues: r.issues };
}

/** The pro channel when the profile has one, else the first: the default for engine records and calibration. */
export const defaultChannel = (profile: CompanyProfile) => {
  const channels = Object.keys(profile.pricing.channels);
  return channels.includes("pro") ? "pro" : channels[0]!;
};
