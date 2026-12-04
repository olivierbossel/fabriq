import { EngineInputError } from "./errors.ts";
import { fromMinor, roundToStep, toMinor } from "./money.ts";
import type { CompanyProfile, Market } from "./profile.ts";

export interface Price {
  currency: string;
  /** Net in market currency, rounded to 0.01. */
  net: number;
  /** Restated as gross − net so that the amounts add up. */
  vat: number;
  vatRate: number;
  /** Rounded to the market step (CHF 0.05). */
  gross: number;
}

export function findMarket(profile: CompanyProfile, code: string): Market {
  const m = profile.pricing.markets.find((x) => x.code === code);
  if (!m) throw new EngineInputError(`unknown market ${code}`, [{ path: "market", message: `unknown market ${code}` }]);
  return m;
}

export function findChannel(profile: CompanyProfile, channel: string): number {
  const k = profile.pricing.channels[channel];
  if (k === undefined) throw new EngineInputError(`unknown channel ${channel}`, [{ path: "channel", message: `unknown channel ${channel}` }]);
  return k;
}

/** Cost (cost currency) → market price: × channel coefficient × explicit rate, VAT, rounding to the market step. */
export function computePrice(totalCost: number, coefficient: number, market: Market): Price {
  const netMinor = toMinor(totalCost * coefficient * market.fxFromCost);
  const grossMinor = roundToStep(toMinor(fromMinor(netMinor) * (1 + market.vatRate)), market.rounding);
  return {
    currency: market.currency,
    net: fromMinor(netMinor),
    vat: fromMinor(grossMinor - netMinor),
    vatRate: market.vatRate,
    gross: fromMinor(grossMinor),
  };
}
