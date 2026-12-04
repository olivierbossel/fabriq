import type { CompanyProfileInput } from "../src/profile.ts";
import { sampleSwissWorkshop } from "../src/samples/swiss-workshop.ts";

/** Deep copy of the sample profile with optional overrides of the construction standards. */
export function profileWith(mutate?: (p: CompanyProfileInput) => void): CompanyProfileInput {
  const p = JSON.parse(JSON.stringify(sampleSwissWorkshop));
  mutate?.(p);
  return p;
}
