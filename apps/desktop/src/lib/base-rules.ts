import { tokenValues, BUILTIN_TOKENS } from "@timbr/ai";
import { BASE_GROUP, DIMENSION_SYSTEMS, freeRuleId, isBaseRule, MAX_INTAKE_RULES, tokensIn, type CompanyProfileInput, type DimensionSystem, type IntakeRuleInput, type IntakeTokenInput } from "@timbr/engine";
import { rulesOf, ruleGroupsOf, sameText, today, tokenGroupsOf, tokensOf, withRuleGroups, withRules, withTokens } from "./intake-rules";

/**
 * The "Base" rules (DESIGN.md: Drawing rules): the industry rules of küche schweiz / Cuisine Suisse, "Manuel technique
 * pour les cuisines" 05/2023, that help read a drawing, written in our own words for every kind of furniture. Their
 * figures are values in a "Base" group, for the workshop's size system; the sheet of each is kept so it can be checked
 * (see docs/reference/kitchen-standards.md). What a design cannot hold (connections, ventilation, sound…) is left out.
 */

const ALL: readonly DimensionSystem[] = DIMENSION_SYSTEMS;
const SWISS: readonly DimensionSystem[] = ["sms", "sms_plus"];

export const BASE_RULES = [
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
] as const satisfies ReadonlyArray<{ key: string; sheet: string | Record<DimensionSystem, string>; systems: readonly DimensionSystem[] }>;
export type BaseRuleKey = (typeof BASE_RULES)[number]["key"];

type Value = number | string;
const all = (v: Value) => ({ sms: v, sms_plus: v, euro: v });
const swiss = (sms: Value, plus: Value = sms) => ({ sms, sms_plus: plus });

/** The values the rules name, per size system (mm; lists of widths are texts). `{module}`, `{kitchen_depth}`… are built in. */
export const BASE_VALUES = {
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
} as const satisfies Record<string, Partial<Record<DimensionSystem, Value>>>;
export type BaseValueKey = keyof typeof BASE_VALUES;

export interface BaseTexts {
  rule: Record<BaseRuleKey, string>;
  value: Record<BaseValueKey, string>;
}

const isBaseValue = (key: string): key is BaseValueKey => key in BASE_VALUES;
const valueOf = (key: BaseValueKey, system: DimensionSystem) => (BASE_VALUES[key] as Partial<Record<DimensionSystem, Value>>)[system];
/** A value as it was added, for one system or another: not changed by the workshop. */
const untouched = (key: BaseValueKey, v: IntakeTokenInput) => Object.values(BASE_VALUES[key] as Partial<Record<DimensionSystem, Value>>).includes(v.value as Value);

/** The manual's sheets of an industry rule for a size system (every system's without one), "" for another rule. */
export function sheetOf(key: string | undefined, system: DimensionSystem | undefined): string {
  const sheet = BASE_RULES.find((r) => r.key === key)?.sheet ?? "";
  if (typeof sheet === "string") return sheet;
  return system ? sheet[system] : [...new Set(Object.values(sheet).flatMap((x) => x.split(", ")))].join(", ");
}

export interface BasePlan {
  profile: CompanyProfileInput;
  /** Rules to add, by key; `skip` leaves some out. */
  added: Array<{ key: BaseRuleKey; text: string; sheet: string }>;
  /** Unchanged industry rules the size system has no use for. */
  removed: IntakeRuleInput[];
  values: {
    added: IntakeTokenInput[];
    changed: Array<{ key: string; before: IntakeTokenInput; after: IntakeTokenInput }>;
    removed: IntakeTokenInput[];
    /** Already there with a value of the workshop's: left alone. */
    kept: IntakeTokenInput[];
  };
  /** Built-in values that follow the size system, with what they become. */
  builtin: Array<{ key: string; before: number; after: number }>;
  /** Rules on sizing in round steps, which a size system contradicts. */
  stepRules: IntakeRuleInput[];
}

/**
 * The profile with the industry rules for `system`, and what that changes. Run again after a change of system it
 * brings them up to date. New rules go to `group` (their own by default), their values to theirs. Never touches a rule the workshop reworded nor a value it changed; rules turned off stay off.
 */
export function planBase(p: CompanyProfileInput, system: DimensionSystem, texts: BaseTexts, o: { skip?: ReadonlySet<string>; keepStepRules?: boolean; group?: string; now?: Date } = {}): BasePlan {
  const wanted = BASE_RULES.filter((r) => (r.systems as readonly DimensionSystem[]).includes(system));
  const keys = new Set<string>(wanted.map((r) => r.key));
  const before = rulesOf(p);
  const removed = before.filter((r) => isBaseRule(r) && !keys.has(r.base!));
  const there = new Set(before.map((r) => r.base));
  const added = wanted.filter((r) => !there.has(r.key)).map((r) => ({ key: r.key, sheet: sheetOf(r.key, system), text: texts.rule[r.key] }));
  const stepRules = before.filter((r) => r.enabled !== false && !r.base && tokensIn(r.text).includes("module_step"));

  let rules = before.filter((r) => !removed.includes(r));
  if (!o.keepStepRules) rules = rules.map((r) => (stepRules.includes(r) ? { ...r, enabled: false } : r));
  // Numbered after every rule there was, removed ones included: use counts are kept by id.
  const ids = [...before];
  for (const a of added) {
    if (o.skip?.has(a.key) || rules.some((r) => sameText(r.text, a.text))) continue;
    const rule: IntakeRuleInput = { id: freeRuleId(ids), text: a.text, enabled: true, created: today(o.now ?? new Date()), group: o.group ?? BASE_GROUP, base: a.key };
    ids.push(rule);
    rules = [...rules, rule];
  }

  const used = new Set(rules.flatMap((r) => tokensIn(r.text)));
  const needed = new Set(rules.filter(isBaseRule).flatMap((r) => tokensIn(r.text)).filter(isBaseValue));
  const values: BasePlan["values"] = { added: [], changed: [], removed: [], kept: [] };
  const tokens: IntakeTokenInput[] = [];
  for (const t of tokensOf(p)) {
    const mine = isBaseValue(t.key) && untouched(t.key, t);
    const value = isBaseValue(t.key) ? valueOf(t.key, system) : undefined;
    if (mine && t.group === BASE_GROUP && !used.has(t.key)) values.removed.push(t);
    else if (mine && needed.has(t.key as BaseValueKey) && value !== undefined && value !== t.value) {
      const after = { ...t, value };
      values.changed.push({ key: t.key, before: t, after });
      tokens.push(after);
    } else {
      if (!mine && isBaseValue(t.key) && needed.has(t.key)) values.kept.push(t);
      tokens.push(t);
    }
  }
  for (const key of needed) {
    const value = valueOf(key, system);
    if (value === undefined || tokens.some((t) => t.key === key)) continue;
    const token: IntakeTokenInput = { key, label: texts.value[key], value, ...(typeof value === "number" ? { unit: "mm" as const } : {}), group: BASE_GROUP };
    values.added.push(token);
    tokens.push(token);
  }

  let next = withTokens(withRules({ ...p, dimensionSystem: system }, rules), tokens);
  if (rules.some((r) => r.group === BASE_GROUP) && !ruleGroupsOf(next).some((g) => g.id === BASE_GROUP)) next = withRuleGroups(next, [...ruleGroupsOf(next), { id: BASE_GROUP }]);
  if (tokens.some((t) => t.group === BASE_GROUP) && !tokenGroupsOf(next).some((g) => g.id === BASE_GROUP)) {
    next = { ...next, intakeTokenGroups: [...tokenGroupsOf(next), { id: BASE_GROUP }] } as CompanyProfileInput;
  }
  const was = tokenValues(p as never);
  const is = tokenValues(next as never);
  const builtin = BUILTIN_TOKENS.map((t) => ({ key: t.key, before: was.get(t.key)!.value as number, after: is.get(t.key)!.value as number })).filter((v) => v.before !== v.after);
  return { profile: next, added, removed, values, builtin, stepRules };
}

/** Whether the profile already has industry rules, and whether `planBase` would change anything for its size system. */
export function baseState(p: CompanyProfileInput, texts: BaseTexts): { present: boolean; current: boolean } {
  const present = rulesOf(p).some((r) => r.base);
  const system = p.dimensionSystem;
  if (!present || !system) return { present, current: false };
  const { added, removed, values } = planBase(p, system, texts);
  return { present, current: !added.length && !removed.length && !values.added.length && !values.changed.length && !values.removed.length };
}

/** Rules on after the plan, when more than the AI takes; else null. */
export function overLimit(p: CompanyProfileInput): number | null {
  const on = rulesOf(p).filter((r) => r.enabled !== false).length;
  return on > MAX_INTAKE_RULES ? on : null;
}
