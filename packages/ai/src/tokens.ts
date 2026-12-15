import type { CompanyProfile, IntakeTokenInput } from "@timbr/engine";
import { defaultsFor, type IntakeDefaults } from "./intake.ts";

/**
 * Values (tokens) of a workshop (DESIGN.md: Values): named values rules refer to as `{key}`. The built-in ones are the
 * intake prompt's industry defaults, so changing one changes the defaults and every rule that uses it. Their standard
 * values follow the profile's size grid; the profile's `intakeTokens` override them and add the workshop's own.
 * Resolution goes through `tokenValues` only, with optional extra layers of overrides (a project's, later): the
 * nearest layer wins.
 */

export type TokenGroup = "depth" | "height" | "thickness" | "module";

export interface BuiltinToken {
  key: string;
  group: TokenGroup;
  get: (d: IntakeDefaults) => number;
  set: (d: IntakeDefaults, v: number) => IntakeDefaults;
}

const depth = (k: keyof IntakeDefaults["depth"]): Pick<BuiltinToken, "get" | "set"> => ({
  get: (d) => d.depth[k],
  set: (d, v) => ({ ...d, depth: { ...d.depth, [k]: v } }),
});
type Scalar = "baseUnitHeight" | "plinth" | "wallUnitHeight" | "fascia" | "endPanel" | "worktop" | "module" | "moduleStep" | "deskOverhang";
const scalar = (k: Scalar): Pick<BuiltinToken, "get" | "set"> => ({ get: (d) => d[k], set: (d, v) => ({ ...d, [k]: v }) });

export const BUILTIN_TOKENS: readonly BuiltinToken[] = [
  { key: "kitchen_depth", group: "depth", ...depth("kitchen") },
  { key: "wardrobe_depth", group: "depth", ...depth("wardrobe") },
  { key: "sideboard_depth", group: "depth", ...depth("sideboard") },
  { key: "wall_depth", group: "depth", ...depth("wall") },
  { key: "shelving_depth", group: "depth", ...depth("shelving") },
  { key: "desk_depth", group: "depth", ...depth("desk") },
  { key: "base_unit_height", group: "height", ...scalar("baseUnitHeight") },
  { key: "plinth_height", group: "height", ...scalar("plinth") },
  { key: "wall_unit_height", group: "height", ...scalar("wallUnitHeight") },
  { key: "fascia_height", group: "height", ...scalar("fascia") },
  { key: "end_panel", group: "thickness", ...scalar("endPanel") },
  { key: "worktop_thickness", group: "thickness", ...scalar("worktop") },
  { key: "module", group: "module", ...scalar("module") },
  { key: "module_step", group: "module", ...scalar("moduleStep") },
  { key: "desk_overhang", group: "module", ...scalar("deskOverhang") },
];

const BUILTIN = new Map(BUILTIN_TOKENS.map((t) => [t.key, t]));
export const isBuiltinToken = (key: string) => BUILTIN.has(key);

export interface TokenValue {
  key: string;
  value: number | string;
  unit?: string;
  /** The workshop's own value's name; built-in values are named by the interface. */
  label?: string;
  builtin: boolean;
  group: TokenGroup | "custom";
  /** Built-in values: the standard value (industry default or size grid), and whether it is overridden. */
  standard?: number;
  overridden?: boolean;
}

type TokenSource = Pick<CompanyProfile, "dimensionSystem"> & { intakeTokens?: readonly IntakeTokenInput[] | undefined };

/** Every value of a profile: the built-in ones (standard, or overridden) then the workshop's own, with later layers on top. */
export function tokenValues(profile: TokenSource, ...layers: ReadonlyArray<readonly IntakeTokenInput[]>): Map<string, TokenValue> {
  const d = defaultsFor(profile.dimensionSystem);
  const out = new Map<string, TokenValue>();
  for (const t of BUILTIN_TOKENS) out.set(t.key, { key: t.key, value: t.get(d), unit: "mm", builtin: true, group: t.group, standard: t.get(d), overridden: false });
  for (const layer of [profile.intakeTokens ?? [], ...layers]) {
    for (const t of layer) {
      const b = out.get(t.key);
      if (b?.builtin) {
        // A built-in value stays a number in mm: anything else is a problem in the settings, not a value.
        if (typeof t.value === "number") out.set(t.key, { ...b, value: t.value, overridden: t.value !== b.standard });
      } else {
        out.set(t.key, { key: t.key, value: t.value, ...(t.unit ? { unit: t.unit } : {}), ...(t.label ? { label: t.label } : {}), builtin: false, group: "custom" });
      }
    }
  }
  return out;
}

/** The industry defaults with the profile's (and the layers') overrides of the built-in values. */
export function defaultsOf(profile: TokenSource, ...layers: ReadonlyArray<readonly IntakeTokenInput[]>): IntakeDefaults {
  const values = tokenValues(profile, ...layers);
  let d = defaultsFor(profile.dimensionSystem);
  for (const t of BUILTIN_TOKENS) d = t.set(d, values.get(t.key)!.value as number);
  return d;
}

/** A value as the model reads it: "560 mm", "45°", "W1000". */
export function tokenText(v: Pick<TokenValue, "value" | "unit">): string {
  return v.unit ? `${v.value}${v.unit === "mm" ? " " : ""}${v.unit}` : String(v.value);
}

/** The text with each `{key}` replaced by its value; an unknown key is left as written. */
export function resolveTokens(text: string, values: ReadonlyMap<string, Pick<TokenValue, "value" | "unit">>): string {
  return text.replace(/\{([a-z][a-z0-9_]*)\}/g, (all, key: string) => {
    const v = values.get(key);
    return v ? tokenText(v) : all;
  });
}
