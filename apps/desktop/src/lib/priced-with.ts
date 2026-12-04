import { parseProfile, type CompanyProfile } from "@timbr/engine";
import { platform } from "./platform";
import type { QuoteSummary } from "./projects";

/**
 * The profile version a stored quote was priced with, for its board names and colours (its amounts come from the
 * snapshot). Falls back to the profile in use when that version is not stored or no longer parses.
 */
export async function pricedWith(quote: Pick<QuoteSummary, "profileId" | "profileVersion">, current: CompanyProfile): Promise<CompanyProfile | null> {
  if (quote.profileVersion === current.version && quote.profileId === current.id) return current;
  try {
    const v = await platform.profiles.getVersion(quote.profileVersion);
    return v && v.profileId === quote.profileId ? parseProfile(v.profile) : null;
  } catch {
    return null;
  }
}
