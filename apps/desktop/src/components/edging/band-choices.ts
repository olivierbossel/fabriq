import type { CompanyProfileInput } from "@timbr/engine";
import type { Messages } from "../../i18n";
import { choiceValue } from "../../lib/edge-sides";

export interface BandChoice {
  value: string;
  label: string;
  /** Shown in the list beside the label, not in the closed select. */
  detail?: string;
}

/** The band choices of an edge: none, the carcass and front bands (with what they are now), then every band of the profile. */
export function bandChoices(t: Messages, profile: Pick<CompanyProfileInput, "construction" | "edgeBands">): BandChoice[] {
  const e = t.edging;
  const c = profile.construction;
  return [
    { value: "none", label: e.none },
    { value: "carcass", label: e.carcassBand, detail: c.carcassEdgeId },
    { value: "front", label: e.frontBand, detail: c.frontEdgeId },
    ...profile.edgeBands.map((b) => ({ value: choiceValue({ band: b.id }), label: b.id, detail: b.name })),
  ];
}
