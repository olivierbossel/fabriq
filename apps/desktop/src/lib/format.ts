import type { Market } from "@timbr/engine";

const LOCALE_BY_MARKET: Record<string, string> = { CH: "de-CH", FR: "fr-FR", DE: "de-DE" };

/** Money in the market's currency and the market's own number style (CHF 1’812.30, 1 812,30 €). */
export function money(amount: number, market: Pick<Market, "code" | "currency">): string {
  return new Intl.NumberFormat(LOCALE_BY_MARKET[market.code] ?? "en", { style: "currency", currency: market.currency }).format(amount);
}

/** Money in the cost currency, Swiss style (cost is always shown as the workshop sees it). */
export function costMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat("de-CH", { style: "currency", currency }).format(amount);
}

/** Lengths always carry one decimal: the engine rounds to 0.1 mm. */
export const mm = (v: number) => v.toFixed(1);

export const percent = (rate: number) => `${new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(rate * 100)} %`;

export const area = (m2: number) => `${m2.toFixed(1)} m²`;
