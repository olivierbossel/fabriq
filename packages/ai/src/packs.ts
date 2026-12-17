import { DIMENSION_SYSTEMS, TOKEN_REFERENCE, type CompanyProfile, type DimensionSystem, type IntakePackInput, type IntakeRule } from "@timbr/engine";

/**
 * Packs of rules for reading drawings (DESIGN.md: Rule packs): a workshop applies one, it never copies it. What a pack
 * holds is here, its texts come from the interface (in its language), and the profile keeps only the workshop's
 * choices (`intakePacks`): rules turned off, values changed, the revision last looked at.
 *
 * To update a pack: change it here and in the texts, raise `revision`, and give a new rule `since` that revision. A key
 * that was released is never renamed, removed or given another meaning (profiles name it; `packs.test.ts` watches):
 * a rule or value no longer wanted gets `systems: []`, or no figure.
 */

type Value = number | string;
/** A value's standard figure per size system (mm when a number); none for a system that has no use for it. */
export type PackValue = Partial<Record<DimensionSystem, Value>>;
export interface PackRule {
  key: string;
  /** Where it comes from, for people to check: the manual's sheets. */
  sheet: string | Record<DimensionSystem, string>;
  /** The size systems it is for; `none`: workshops without one. */
  systems: readonly (DimensionSystem | "none")[];
  /** The revision that brought it; the first one without. */
  since?: number;
}
export interface RulePack {
  id: string;
  revision: number;
  rules: readonly PackRule[];
  values: Readonly<Record<string, PackValue>>;
}

/*
 * General: the industry defaults and reading habits of the intake prompt written as rules, so that people see them, turn
 * them off or word them differently. They name built-in values only, so the pack has none of its own, and they hold with
 * or without a size system.
 */

const ANY = [...DIMENSION_SYSTEMS, "none"] as const;
const GENERAL_RULES = [
  { key: "kitchen_depth", sheet: "", systems: ANY },
  { key: "wardrobe_depth", sheet: "", systems: ANY },
  { key: "sideboard_depth", sheet: "", systems: ANY },
  { key: "wall_units", sheet: "", systems: ANY },
  { key: "shelving_depth", sheet: "", systems: ANY },
  { key: "desk_depth", sheet: "", systems: ANY },
  { key: "base_unit_height", sheet: "", systems: ANY },
  { key: "thicknesses", sheet: "", systems: ANY },
  // A size system has its own widths: round steps would contradict it.
  { key: "module_step", sheet: "", systems: ["none"] },
  { key: "fillers_at_ends", sheet: "", systems: ANY },
  { key: "desk_overhang", sheet: "", systems: ANY },
  { key: "vertical_handles", sheet: "", systems: ANY },
  { key: "equal_drawers", sheet: "", systems: ANY },
] as const satisfies readonly PackRule[];
export type GeneralRuleKey = (typeof GENERAL_RULES)[number]["key"];

/*
 * Swiss kitchens: the industry rules of küche schweiz / Cuisine Suisse, "Manuel technique pour les cuisines" 05/2023,
 * that help read a drawing, written in our own words for every kind of furniture. The sheet of each is kept so it can be
 * checked (see docs/reference/kitchen-standards.md). What a design cannot hold (connections, ventilation, sound…) is
 * left out.
 */

const ALL: readonly DimensionSystem[] = DIMENSION_SYSTEMS;
const SWISS: readonly DimensionSystem[] = ["sms", "sms_plus"];

const RULES = [
  { key: "base_widths", sheet: { sms: "2-01.1", sms_plus: "2-01.1", euro: "2-02.1" }, systems: ALL },
  { key: "wall_widths", sheet: { sms: "2-01.1", sms_plus: "2-01.1", euro: "2-02.1" }, systems: ALL },
  { key: "tall_widths", sheet: { sms: "2-01.1", sms_plus: "2-01.1", euro: "2-02.1" }, systems: ALL },
  { key: "end_panels_extra", sheet: { sms: "2-01.1, 3-03.1", sms_plus: "2-01.1, 3-03.2", euro: "2-02.1, 3-03.3" }, systems: ALL },
  { key: "height_grid", sheet: { sms: "2-01.2", sms_plus: "2-01.3", euro: "2-02.2" }, systems: SWISS },
  { key: "top_drawer", sheet: "2-01.3", systems: ["sms_plus"] },
  { key: "tall_height", sheet: { sms: "2-01.2", sms_plus: "2-01.3", euro: "2-02.2" }, systems: SWISS },
  { key: "tall_height_range", sheet: "2-02.2", systems: ["euro"] },
  { key: "tops_aligned", sheet: { sms: "2-01.2", sms_plus: "2-01.3", euro: "2-02.2" }, systems: ALL },
  { key: "wall_gap", sheet: { sms: "2-01.2", sms_plus: "2-01.3", euro: "2-02.2" }, systems: ALL },
  { key: "plinth_range", sheet: { sms: "2-01.2", sms_plus: "2-01.3", euro: "2-02.2" }, systems: SWISS },
  { key: "plinth_minimum", sheet: "2-02.2", systems: ["euro"] },
  { key: "plinth_setback", sheet: "3-01", systems: ALL },
  { key: "plinth_flush", sheet: "3-01", systems: SWISS },
  { key: "worktop_overhang", sheet: "2-03", systems: ALL },
  { key: "worktop_flush", sheet: "2-03", systems: ALL },
  { key: "worktop_range", sheet: "2-03", systems: ALL },
  { key: "worktop_depth", sheet: { sms: "2-01.2", sms_plus: "2-01.3", euro: "2-02.2" }, systems: ALL },
  { key: "oven_niche", sheet: { sms: "6-01", sms_plus: "6-01", euro: "5-11.2" }, systems: ALL },
  { key: "compact_niche", sheet: { sms: "6-01", sms_plus: "6-01", euro: "2-02.2" }, systems: ALL },
  { key: "appliance_width", sheet: { sms: "5-13.1, 6-05", sms_plus: "5-13.1, 6-05", euro: "5-12, 5-14.1" }, systems: ALL },
  { key: "raised_dishwasher", sheet: "6-05", systems: ALL },
  { key: "hob_clearance", sheet: "5-09", systems: ALL },
  { key: "hood_width", sheet: "7-05.2", systems: ALL },
] as const satisfies readonly PackRule[];
export type SwissRuleKey = (typeof RULES)[number]["key"];

const all = (v: Value) => ({ sms: v, sms_plus: v, euro: v });
const swiss = (sms: Value, plus: Value = sms) => ({ sms, sms_plus: plus });

/** The values the rules name, per size system (mm; lists of widths are texts). `{module}`, `{kitchen_depth}`… are built in. */
const VALUES = {
  base_widths: { ...swiss("275, 400, 450, 500, 550, 600, 800, 825, 900, 1100 mm"), euro: "300, 400, 450, 500, 600, 900, 1200 mm" },
  wall_widths: { ...swiss("275, 400, 450, 500, 550, 600, 800, 825, 900, 1000, 1100, 1200 mm"), euro: "300, 400, 450, 500, 600, 900, 1200 mm" },
  tall_widths: { ...swiss("275, 400, 450, 500, 550, 600 mm"), euro: "300, 400, 450, 500, 600 mm" },
  height_step: swiss(127),
  top_drawer_height: { sms_plus: 162 },
  tall_unit_height: swiss(2032, 2159),
  tall_total_min: { euro: 1900 },
  tall_total_max: { euro: 2400 },
  wall_gap: { ...swiss(478, 570), euro: 450 },
  plinth_min: { ...swiss(50), euro: 80 },
  plinth_max: swiss(160),
  // Sheet 3-01 covers SMS and SMS+; EURO takes the same setback (`DIMENSION_STANDARDS`).
  plinth_setback: all(50),
  worktop_overhang: all(20),
  worktop_flush: all(5),
  worktop_min: all(10),
  worktop_max: all(100),
  worktop_depth: { ...swiss(600, 650), euro: 600 },
  appliance_width: { ...swiss(550), euro: 600 },
  oven_niche_height: { ...swiss(762), euro: 600 },
  compact_niche_height: { ...swiss(381), euro: 450 },
  raised_dishwasher_min: all(230),
  raised_dishwasher_max: all(450),
  hob_clearance: all(600),
  gas_hood_clearance: all(650),
} as const satisfies Record<string, PackValue>;
export type SwissValueKey = keyof typeof VALUES;

/** Every pack this version of the application knows. */
export const RULE_PACKS: readonly RulePack[] = [{ id: "general", revision: 1, rules: GENERAL_RULES, values: {} }, { id: "swiss", revision: 1, rules: RULES, values: VALUES }];
export const rulePack = (id: string): RulePack | undefined => RULE_PACKS.find((p) => p.id === id);

/** A rule's id (as the AI reports it) or a value's key, of a pack. No key of the workshop's own has a dot. */
export const packKey = (pack: string, key: string) => `${pack}.${key}`;
export function splitPackKey(id: string): { pack: string; key: string } | null {
  const at = id.indexOf(".");
  return at < 0 ? null : { pack: id.slice(0, at), key: id.slice(at + 1) };
}

/** The rules of a pack for a size system, or for a workshop without one. */
export const packRulesFor = (pack: RulePack, system: DimensionSystem | undefined): readonly PackRule[] =>
  pack.rules.filter((r) => r.systems.includes(system ?? "none"));

/** A pack that has nothing to say without a size system. */
export const packNeedsSystem = (pack: RulePack): boolean => packRulesFor(pack, undefined).length === 0;

export function packSheet(rule: PackRule, system: DimensionSystem | undefined): string {
  return typeof rule.sheet === "string" ? rule.sheet : system ? rule.sheet[system] : "";
}

/** Texts of the packs' rules, by pack then rule, in the interface language. Values are named without the prefix. */
export type PackTexts = Readonly<Record<string, Readonly<Record<string, string>>>>;

/** A rule of an applied pack as the workshop has it. */
export interface AppliedPackRule extends Pick<IntakeRule, "id" | "text" | "enabled" | "base"> {
  pack: string;
  key: string;
  sheet: string;
  /** Added by an update since the workshop last looked. */
  fresh: boolean;
}

type PackSource = { dimensionSystem?: CompanyProfile["dimensionSystem"] | undefined; intakePacks?: readonly IntakePackInput[] | undefined };

/** The rules of the packs a profile applies, for its size system, off ones included. One without a text is left out. */
export function packRules(profile: PackSource, texts: PackTexts): AppliedPackRule[] {
  return (profile.intakePacks ?? []).flatMap((applied) => {
    const pack = rulePack(applied.id);
    if (!pack) return [];
    return packRulesFor(pack, profile.dimensionSystem).flatMap((r) => {
      const text = texts[pack.id]?.[r.key];
      if (!text) return [];
      return [{
        id: packKey(pack.id, r.key), pack: pack.id, key: r.key, base: r.key, sheet: packSheet(r, profile.dimensionSystem),
        text: text.replace(TOKEN_REFERENCE, (all, key: string) => (key in pack.values ? `{${packKey(pack.id, key)}}` : all)),
        enabled: applied.enabled !== false && !applied.off?.[r.key], fresh: (r.since ?? 1) > (applied.seen ?? 0),
      }];
    });
  });
}

/** The values of the packs a profile applies, for its size system: the standard figure, or the workshop's own. */
export function packValues(profile: PackSource): Array<{ pack: string; key: string; value: Value; standard: Value }> {
  return (profile.intakePacks ?? []).flatMap((applied) => {
    const pack = rulePack(applied.id);
    const system = profile.dimensionSystem;
    if (!pack || !system) return [];
    return Object.entries(pack.values).flatMap(([key, v]) => {
      const standard = v[system];
      if (standard === undefined) return [];
      const own = applied.values?.[key];
      // A number stays a number, a list of widths a text: anything else is not a value of this version.
      return [{ pack: pack.id, key: packKey(pack.id, key), standard, value: typeof own === typeof standard ? own! : standard }];
    });
  });
}
