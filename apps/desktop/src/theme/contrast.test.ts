import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* The colours of styles.css, checked as they are written: text stays readable in both themes when the accent changes. */

type Rgb = [number, number, number];
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const block = (selector: string) => {
  const from = css.indexOf(`\n${selector} {`);
  return new Map([...css.slice(from, css.indexOf("\n}", from)).matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!]));
};
const light = block(":root");
const dark = new Map([...light, ...block(".dark")]);

const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const hex = (h: string): Rgb => [1, 3, 5].map((i) => linear(parseInt(h.slice(i, i + 2), 16) / 255)) as Rgb;
const mul = (m: number[][], v: number[]) => m.map((r) => r.reduce((s, x, i) => s + x * v[i]!, 0));
const toLab = (c: Rgb) => mul([[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.808675766]],
  mul([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]], c).map(Math.cbrt));
const fromLab = (lab: number[]) => mul([[4.0767416621, -3.3077115913, 0.2309699292], [-1.2684380046, 2.6097574011, -0.3413193965], [-0.0041960863, -0.7034186147, 1.707614701]],
  mul([[1, 0.3963377774, 0.2158037573], [1, -0.1055613458, -0.0638541728], [1, -0.0894841775, -1.291485548]], lab).map((x) => x ** 3)).map((x) => Math.min(1, Math.max(0, x))) as Rgb;

/** A token's colour (linear): a hex value, another token or a mix in oklab. */
function color(tokens: Map<string, string>, value: string): Rgb {
  if (value.startsWith("--")) return color(tokens, tokens.get(value)!);
  if (value.startsWith("#")) return hex(value);
  if (value === "white") return [1, 1, 1];
  if (value === "black") return [0, 0, 0];
  const ref = /^var\((--[\w-]+)\)$/.exec(value);
  if (ref) return color(tokens, ref[1]!);
  const mix = /^color-mix\(in oklab, (.+) ([\d.]+)%, (.+)\)$/.exec(value);
  if (!mix) throw new Error(`unknown colour: ${value}`);
  const [a, b, k] = [toLab(color(tokens, mix[1]!)), toLab(color(tokens, mix[3]!)), Number(mix[2]) / 100];
  return fromLab(a.map((x, i) => x * k + b[i]! * (1 - k)));
}
const luminance = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
function contrast(tokens: Map<string, string>, a: string, b: string) {
  const [x, y] = [luminance(color(tokens, a)), luminance(color(tokens, b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Text, then what it stands on. */
const TEXT: Array<[string, string[]]> = [
  ["--foreground", ["--background", "--card", "--popover", "--canvas", "--muted", "--accent", "--primary-soft"]],
  ["--muted-foreground", ["--background", "--card", "--popover", "--canvas", "--muted", "--accent", "--primary-soft"]],
  ["--faint", ["--card", "--canvas"]],
  ["--dimension", ["--card", "--canvas"]],
  ["--primary-foreground", ["--primary"]],
  ["--primary-ink", ["--card", "--popover", "--canvas", "--primary-soft"]],
  ["--warn-foreground", ["--warn-soft", "--warn-row", "--card"]],
  ["--block-foreground", ["--block-soft", "--block-row", "--card"]],
];

describe.each([["light", light], ["dark", dark]] as const)("the %s theme", (_name, tokens) => {
  it.each(TEXT.flatMap(([text, grounds]) => grounds.map((g) => [text, g] as const)))("%s reads on %s", (text, ground) => {
    expect(contrast(tokens, text, ground)).toBeGreaterThanOrEqual(4.5);
  });
  it("shows the selection, the focus ring and the main button on a panel", () => {
    for (const line of ["--highlight", "--ring"]) expect(contrast(tokens, line, "--card"), line).toBeGreaterThanOrEqual(3);
    expect(contrast(tokens, "--primary", "--card")).toBeGreaterThanOrEqual(2.5);
  });
});

it("the window opens in the same ground colour as the page", () => {
  const rust = readFileSync(new URL("../../src-tauri/src/appearance.rs", import.meta.url), "utf8");
  const of = (name: string) => `#${[...new RegExp(`const ${name}: Color = Color\\(([^)]*)\\)`).exec(rust)![1]!.matchAll(/0x([0-9a-f]{2})/g)].slice(0, 3).map((m) => m[1]).join("")}`;
  expect([of("LIGHT"), of("DARK")]).toEqual([light.get("--background"), dark.get("--background")]);
});
