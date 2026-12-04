/**
 * Money is handled as integer minor units (cents, rappen) and converted to decimals only at the API
 * boundary. Rounding is half up (amounts are never negative here).
 */

/** Decimal amount → minor units, half up, tolerant of floating-point noise (0.285 → 29, not 28). */
export function toMinor(amount: number): number {
  const sign = amount < 0 ? -1 : 1;
  return sign * Math.round(Math.abs(amount) * 100 + 1e-6);
}

/** Minor units → decimal amount. */
export function fromMinor(minor: number): number {
  return minor / 100;
}

/** Round minor units to a step given as a decimal (CHF 0.05 → 5 minor units), half up. */
export function roundToStep(minor: number, step: number): number {
  const s = toMinor(step);
  if (s <= 1) return minor;
  return Math.floor(minor / s + 0.5 + 1e-9) * s;
}
