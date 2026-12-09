// Frozen copy of the engine before design schema v2 (engine 0.3.0), for the migration parity tests. Do not edit.
import type { DesignInput } from "./design.ts";
import { deriveCabinet, mergeHardware, mergeParts, type DerivedCabinet } from "./derive.ts";
import { isManufacturable, type EngineMessage } from "../../src/messages.ts";
import { parseDesign, parseProfile, resolveCabinet, type ResolvedCabinet } from "./normalize.ts";
import type { HardwareLine, PartLine, RawPart } from "../../src/parts.ts";
import type { CompanyProfile, CompanyProfileInput } from "../../src/profile.ts";
import { runRules } from "./rules.ts";
import { ENGINE_VERSION } from "../../src/version.ts";

export interface DeriveResult {
  engineVersion: string;
  profileId: string;
  profileVersion: number;
  /** Design with every width and height resolved. */
  cabinets: ResolvedCabinet[];
  parts: PartLine[];
  hardware: HardwareLine[];
  messages: EngineMessage[];
  /** False when any message is blocking. */
  manufacturable: boolean;
}

/**
 * Derive the parts list, hardware list and manufacturing messages of a design for one workshop.
 * Throws `EngineInputError` when the design or profile is invalid; returns messages when the design
 * is valid but not (fully) manufacturable.
 */
export function deriveParts(design: DesignInput | unknown, profileInput: CompanyProfileInput | CompanyProfile): DeriveResult {
  const profile = parseProfile(profileInput as CompanyProfileInput);
  const d = parseDesign(design);
  const messages: EngineMessage[] = [];
  const cabinets = d.cabinets.map((cab, i) => resolveCabinet(cab, profile, messages, i));
  const raw: RawPart[] = [];
  const rawHw: DerivedCabinet["hardware"] = [];
  for (const cab of cabinets) {
    const r = deriveCabinet(cab, profile, messages);
    raw.push(...r.parts);
    rawHw.push(...r.hardware);
  }
  const order = cabinets.map((c) => c.id);
  const parts = mergeParts(raw, order);
  const hardware = mergeHardware(rawHw, profile, order);
  messages.push(...runRules({ profile, cabinets, parts }));
  return {
    engineVersion: ENGINE_VERSION,
    profileId: profile.id,
    profileVersion: profile.version,
    cabinets,
    parts,
    hardware,
    messages,
    manufacturable: isManufacturable(messages),
  };
}
