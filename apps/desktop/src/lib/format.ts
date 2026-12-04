import type { Market } from "@timbr/engine";

const LOCALE_BY_MARKET: Record<string, string> = { CH: "de-CH", FR: "fr-FR", DE: "de-DE" };

/**
 * Money in the market's currency and the market's own number style (CHF 1’812.30, 1 812,30 €),
 * whatever the interface language: a price reads as the customer will see it.
 */
export function money(amount: number, market: Pick<Market, "code" | "currency">): string {
  return new Intl.NumberFormat(LOCALE_BY_MARKET[market.code] ?? "en", { style: "currency", currency: market.currency }).format(amount);
}

/** Money in the cost currency, Swiss style (cost is always shown as the workshop sees it). */
export function costMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat("de-CH", { style: "currency", currency }).format(amount);
}

/** Lengths always carry one decimal: the engine rounds to 0.1 mm. Decimal mark follows the interface language. */
export const mm = (v: number, locale: string) =>
  new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false }).format(v);

/** The space before "%" in every percentage the app writes (screens, PDFs, exports): non-breaking, so "8.1 %" never wraps. */
export const PERCENT_SPACE = "\u00a0";

export const percent = (rate: number, locale: string) =>
  `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(rate * 100)}${PERCENT_SPACE}%`;

export const area = (m2: number, locale: string) => `${mm(m2, locale)} m²`;

/** A market code whose number style suits a currency (CHF → CH, EUR → FR), for amounts outside a quote. */
export const marketOf = (currency: string) => (currency === "CHF" ? "CH" : currency === "EUR" ? "FR" : "");

/** A share as a whole or one-decimal percentage with the non-breaking space the app uses before "%" ("31 %", "+4,5 %", "−12 %"). */
export const pct = (rate: number, locale: string, o: { decimals?: number; sign?: boolean } = {}) => {
  const n = new Intl.NumberFormat(locale, { maximumFractionDigits: o.decimals ?? 0 }).format(Math.abs(rate * 100));
  const sign = o.sign && rate !== 0 ? (rate > 0 ? "+" : "−") : rate < 0 ? "−" : "";
  return `${sign}${n}${PERCENT_SPACE}%`;
};
