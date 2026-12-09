/**
 * Physically plausible albedo for render materials. A board's colour is data (DESIGN.md: The Board Is Data Rule); some
 * profile colours are picked to read on screen and are darker than the material's real reflectance (raw hardboard at
 * #8a6a4c reflects 16 %, real tempered hardboard 35–45 %). The render keeps the colour's hue and brings its linear
 * luminance into the material's range. Pure.
 */

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/** Linear RGB of a #rrggbb colour. */
export function linearRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [0, 1, 2].map((i) => toLinear(parseInt(h.slice(2 * i, 2 * i + 2), 16) / 255)) as [number, number, number];
}

/** Relative luminance (Rec. 709) of linear RGB. */
export const luminance = ([r, g, b]: readonly number[]) => 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;

const hex = (rgb: readonly number[]) => `#${rgb.map((c) => Math.round(255 * toSrgb(Math.min(1, Math.max(0, c)))).toString(16).padStart(2, "0")).join("")}`;

/** Raw hardboard: linear luminance 0.35–0.45; its tan is calmer than a lifted screen colour. */
export const HARDBOARD_SATURATION = 0.6;
/** Raw hardboard: linear luminance 0.35–0.45. */
export const HARDBOARD_ALBEDO: readonly [number, number] = [0.35, 0.45];

/**
 * `color` with its linear luminance moved into `[lo, hi]` by scaling its linear RGB (same chromaticity, so the same
 * hue); no channel above 0.9. A colour already in range comes back unchanged. `saturation` below 1 pulls the
 * channels towards their grey of the same luminance (same hue, calmer): a dark colour lifted as it is reads more
 * saturated than the material it stands for.
 */
export function plausibleAlbedo(color: string, [lo, hi]: readonly [number, number], saturation = 1): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const raw = linearRgb(color);
  const l0 = luminance(raw);
  const rgb = raw.map((c) => l0 + (c - l0) * saturation) as [number, number, number];
  const l = luminance(rgb);
  if (l >= lo && l <= hi) return saturation === 1 ? color.toLowerCase() : hex(rgb);
  if (l <= 0) return hex([lo, lo, lo]);
  const k = (l < lo ? lo : hi) / l;
  let out = rgb.map((c) => c * k);
  // A saturated colour may push one channel past 0.9: cap it and lift the others to keep the luminance.
  const top = Math.max(...out);
  if (top > 0.9) {
    out = out.map((c) => Math.min(0.9, c));
    const want = l < lo ? lo : hi;
    for (let i = 0; i < 4 && luminance(out) < want - 1e-4; i++) {
      const free = out.map((c) => (c < 0.9 ? c : 0));
      const add = (want - luminance(out)) / Math.max(1e-6, luminance(free.map((c) => (c > 0 ? 1 : 0))));
      out = out.map((c) => (c < 0.9 ? Math.min(0.9, c + add) : c));
    }
  }
  return hex(out);
}
