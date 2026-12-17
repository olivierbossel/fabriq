import { DEFAULT_TOKEN_GROUPS, TOKEN_REFERENCE, type CompanyProfile, type IntakePackInput, type IntakeTokenGroupInput, type IntakeTokenInput } from "@timbr/engine";
import { defaultsFor, type IntakeDefaults } from "./intake.ts";
import { packValues } from "./packs.ts";

/**
 * Values (tokens) of a workshop (DESIGN.md: Values): named values rules refer to as `{key}`. The built-in ones are the
 * intake prompt's industry defaults, so changing one changes the defaults and every rule that uses it. Their standard
 * values follow the profile's size grid; the profile's `intakeTokens` override them and add the workshop's own.
 * Resolution goes through `tokenValues` only, with optional extra layers of overrides (a project's, later): the
 * nearest layer wins.
 */

export type TokenGroup = "depth" | "height" | "thickness" | "module";
/** The built-in values' usual groups (the profile lists its groups in `intakeTokenGroups`, these among them until removed). */
export const BUILTIN_GROUPS: readonly TokenGroup[] = ["depth", "height", "thickness", "module"];

/** Where a value is listed when neither its group nor its usual group exists any more. */
export const UNGROUPED = "ungrouped";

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
  /** The workshop's own value's name; built-in values and those of packs are named by the interface. */
  label?: string;
  builtin: boolean;
  /** The pack it comes with: its key and name are the pack's, its figure can be changed. */
  pack?: string;
  /** The group it is listed in: one of the profile's `intakeTokenGroups`, "ungrouped" when its group is gone, or its pack's (`packGroup`). */
  group: string;
  /** Its usual group, where it goes back when it leaves a group. */
  home: TokenGroup | "custom";
  /** Built-in values and those of packs: the standard value (industry default, size grid or pack), and whether it is overridden. */
  standard?: number | string;
  overridden?: boolean;
}

/** The group the values of a pack are listed in. */
export const packGroup = (pack: string) => `pack:${pack}`;

type TokenSource = Pick<CompanyProfile, "dimensionSystem"> & {
  intakeTokens?: readonly IntakeTokenInput[] | undefined;
  intakeTokenGroups?: readonly IntakeTokenGroupInput[] | undefined;
  intakePacks?: readonly IntakePackInput[] | undefined;
};

/** Every value of a profile: the built-in ones (standard, or overridden), the workshop's own with later layers on top, then those of its packs. */
export function tokenValues(profile: TokenSource, ...layers: ReadonlyArray<readonly IntakeTokenInput[]>): Map<string, TokenValue> {
  const d = defaultsFor(profile.dimensionSystem);
  const groups = new Set<string>((profile.intakeTokenGroups ?? DEFAULT_TOKEN_GROUPS).map((g) => g.id));
  // Its own group if it still exists, else its usual group, else none.
  const placed = (group: string | undefined, home: string) => (group && groups.has(group) ? group : groups.has(home) ? home : UNGROUPED);
  const out = new Map<string, TokenValue>();
  for (const t of BUILTIN_TOKENS) {
    out.set(t.key, { key: t.key, value: t.get(d), unit: "mm", builtin: true, group: placed(undefined, t.group), home: t.group, standard: t.get(d), overridden: false });
  }
  for (const layer of [profile.intakeTokens ?? [], ...layers]) {
    for (const t of layer) {
      const b = out.get(t.key);
      const group = (home: string) => placed(t.group, home);
      if (b?.builtin) {
        // A built-in value stays a number in mm: anything else is a problem in the settings, not a value.
        const value = typeof t.value === "number" ? { value: t.value, overridden: t.value !== b.standard } : {};
        out.set(t.key, { ...b, ...value, group: group(b.home) });
      } else {
        out.set(t.key, {
          key: t.key, value: t.value ?? "", ...(t.unit ? { unit: t.unit } : {}), ...(t.label ? { label: t.label } : {}),
          builtin: false, group: group("custom"), home: "custom",
        });
      }
    }
  }
  for (const v of packValues(profile)) {
    out.set(v.key, {
      key: v.key, value: v.value, ...(typeof v.value === "number" ? { unit: "mm" } : {}), builtin: false, pack: v.pack,
      group: packGroup(v.pack), home: "custom", standard: v.standard, overridden: v.value !== v.standard,
    });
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
  return text.replace(TOKEN_REFERENCE, (all, key: string) => {
    const v = values.get(key);
    return v ? tokenText(v) : all;
  });
}
