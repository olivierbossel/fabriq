import { computeCost, type CostLine } from "./cost.ts";
import type { DesignInput } from "./design.ts";
import { deriveParts } from "./engine.ts";
import type { EngineMessage } from "./messages.ts";
import type { ResolvedCabinet } from "./normalize.ts";
import { parseProfile } from "./normalize.ts";
import type { HardwareLine, PartLine } from "./parts.ts";
import { computePrice, findChannel, findMarket, type Price } from "./price.ts";
import type { CompanyProfile, CompanyProfileInput, Market } from "./profile.ts";

export interface QuoteOptions {
  market: string;
  channel: string;
  /** Creation time, supplied by the caller so that `createQuote` stays pure. */
  now: Date | string;
}

/** Immutable, reproducible record of one quote. */
export interface Quote {
  createdAt: string;
  engineVersion: string;
  profileId: string;
  profileVersion: number;
  market: Market;
  channel: string;
  coefficient: number;
  design: DesignInput;
  cabinets: ResolvedCabinet[];
  parts: PartLine[];
  hardware: HardwareLine[];
  messages: EngineMessage[];
  manufacturable: boolean;
  costCurrency: string;
  costLines: CostLine[];
  totalCost: number;
  weightKg: number;
  /** Null when the design is not manufacturable. */
  price: Price | null;
  /** True when a person must review the design before it can be priced. */
  requiresReview: boolean;
}

function deepFreeze<T>(o: T): T {
  if (o && typeof o === "object" && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}

/** Design → parts → cost → price, as one frozen snapshot. */
export function createQuote(design: DesignInput | unknown, profileInput: CompanyProfileInput | CompanyProfile, opts: QuoteOptions): Quote {
  const profile = parseProfile(profileInput as CompanyProfileInput);
  const market = findMarket(profile, opts.market);
  const coefficient = findChannel(profile, opts.channel);
  const d = deriveParts(design, profile);
  const cost = computeCost(d, profile);
  const price = d.manufacturable ? computePrice(cost.total, coefficient, market) : null;
  return deepFreeze({
    createdAt: new Date(opts.now).toISOString(),
    engineVersion: d.engineVersion,
    profileId: d.profileId,
    profileVersion: d.profileVersion,
    market: structuredCopy(market),
    channel: opts.channel,
    coefficient,
    design: structuredCopy(design as DesignInput),
    cabinets: d.cabinets,
    parts: d.parts,
    hardware: d.hardware,
    messages: d.messages,
    manufacturable: d.manufacturable,
    costCurrency: cost.currency,
    costLines: cost.lines,
    totalCost: cost.total,
    weightKg: cost.weightKg,
    price,
    requiresReview: !d.manufacturable,
  });
}

/** JSON copy: the snapshot must not share objects with the caller's input. */
function structuredCopy<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}
