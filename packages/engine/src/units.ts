/** Round a length to 0.1 mm (half away from zero), avoiding floating-point noise. */
export function round1(v: number): number {
  const r = Math.round(Math.abs(v) * 10 + 1e-9) / 10;
  return v < 0 ? -r : r;
}
