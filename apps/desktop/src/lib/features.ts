/**
 * Pricing is out of the interface for now (remove-pricing-ui): the engine still prices, the database keeps stored
 * quotes, but no screen shows a price, a market, a sales channel or a quote. The screens that only make sense with
 * pricing (profile Pricing, Markets, money fields and live impact; library Calibration and price list import) are kept
 * in the code behind this switch, so they can come back with pricing.
 */
export const PRICING_UI = false as boolean;
