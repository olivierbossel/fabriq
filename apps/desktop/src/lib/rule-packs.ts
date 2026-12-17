import { packKey, packRules, packRulesFor, packValues, rulePack, splitPackKey, tokenText, tokenValues, type AppliedPackRule, type PackTexts } from "@timbr/ai";
import { BASE_GROUP, freeRuleId, MAX_INTAKE_RULES, MAX_RULE_LENGTH, tokensIn, type CompanyProfileInput, type DimensionSystem, type IntakePackInput, type IntakeRuleInput, type IntakeTokenInput } from "@timbr/engine";
import { groupOfRule, removeTokenGroup, ruleGroupsOf, rulesOf, today, tokenGroupsOf, tokensOf, withEveryRuleGrouped, withRuleGroups, withRules, withTokens } from "./intake-rules";

/**
 * Packs of rules in the workshop's profile (DESIGN.md: Rule packs). The profile says which packs it applies, which of
 * their rules are off and which of their values have the workshop's own number; what the packs hold comes with the
 * application (`packages/ai/src/packs.ts`, texts in `i18n/rule-packs.*.ts`), so an update reaches every workspace.
 */

type Packs = IntakePackInput[];
export const packsOf = (p: CompanyProfileInput): Packs => (p as { intakePacks?: Packs }).intakePacks ?? [];
const withPacks = (p: CompanyProfileInput, intakePacks: Packs): CompanyProfileInput => ({ ...p, intakePacks } as CompanyProfileInput);
export const packOf = (p: CompanyProfileInput, id: string): IntakePackInput | undefined => packsOf(p).find((x) => x.id === id);
const change = (p: CompanyProfileInput, id: string, f: (x: IntakePackInput) => IntakePackInput) => withPacks(p, packsOf(p).map((x) => (x.id === id ? f(x) : x)));

/** The texts of the packs' rules in the interface language, as the AI takes them. */
export const packTexts = (t: { rulePacks: { packs: Record<string, { rule: Record<string, string> }> } }): PackTexts =>
  Object.fromEntries(Object.entries(t.rulePacks.packs).map(([id, x]) => [id, x.rule]));

/** Writes into the workshop's own rules the figures of values that are gone after a change (a pack removed, another size system). */
function keepFigures(before: CompanyProfileInput, after: CompanyProfileInput): CompanyProfileInput {
  const was = tokenValues(before as never);
  const is = tokenValues(after as never);
  const gone = (key: string) => splitPackKey(key) !== null && was.has(key) && !is.has(key);
  if (!rulesOf(after).some((r) => tokensIn(r.text).some(gone))) return after;
  return withRules(after, rulesOf(after).map((r) => {
    const text = tokensIn(r.text).filter(gone).reduce((s, key) => s.split(`{${key}}`).join(tokenText(was.get(key)!)), r.text);
    return text === r.text ? r : { ...r, text };
  }));
}

/** Rules of the workshop's own that size in round steps, which a size system contradicts. */
export const stepRules = (p: CompanyProfileInput): IntakeRuleInput[] => rulesOf(p).filter((r) => r.enabled !== false && !r.base && tokensIn(r.text).includes("module_step"));

/**
 * Applies a pack for a size system, or changes its system: `off` are the rules left out, among those of that system.
 * The workshop's numbers stay, and so does what is off for the other systems.
 */
export function applyPack(p: CompanyProfileInput, id: string, system: DimensionSystem, o: { off?: ReadonlySet<string>; keepStepRules?: boolean } = {}): CompanyProfileInput {
  const pack = rulePack(id);
  if (!pack) return p;
  const there = packOf(p, id);
  const off: Record<string, true> = { ...there?.off };
  for (const { key } of packRulesFor(pack, system)) {
    delete off[key];
    if (o.off?.has(key)) off[key] = true;
  }
  const entry: IntakePackInput = there ? { ...there, enabled: true, off } : { id, enabled: true, off, values: {}, seen: pack.revision };
  let next = { ...withPacks(p, there ? packsOf(p).map((x) => (x.id === id ? entry : x)) : [...packsOf(p), entry]), dimensionSystem: system } as CompanyProfileInput;
  const steps = o.keepStepRules ? [] : stepRules(p).map((r) => r.id);
  if (steps.length) next = withRules(next, rulesOf(next).map((r) => (steps.includes(r.id) ? { ...r, enabled: false } : r)));
  return keepFigures(p, next);
}

/** Removes a pack. The workshop's own rules that name its values get the figures in their place. */
export const removePack = (p: CompanyProfileInput, id: string): CompanyProfileInput => keepFigures(p, withPacks(p, packsOf(p).filter((x) => x.id !== id)));

/** The whole pack on or off; which of its rules are off is kept. */
export const switchPack = (p: CompanyProfileInput, id: string, enabled: boolean): CompanyProfileInput => change(p, id, (x) => ({ ...x, enabled }));

export function switchPackRule(p: CompanyProfileInput, id: string, key: string, on: boolean): CompanyProfileInput {
  return change(p, id, (x) => {
    const { [key]: _, ...off } = x.off ?? {};
    return { ...x, off: on ? off : { ...off, [key]: true as const } };
  });
}

/** The workshop's own figure for a pack's value (`swiss.wall_gap`); the standard one is no figure of its own. */
export function setPackValue(p: CompanyProfileInput, key: string, value: number | string): CompanyProfileInput {
  const at = splitPackKey(key);
  const v = packValues(p as never).find((x) => x.key === key);
  if (!at || !v) return p;
  return change(p, at.pack, (x) => {
    const { [at.key]: _, ...values } = x.values ?? {};
    return { ...x, values: value === v.standard ? values : { ...values, [at.key]: value } };
  });
}

/** The rules added since the workshop last looked are no longer marked as new. */
export const markPackSeen = (p: CompanyProfileInput, id: string): CompanyProfileInput => change(p, id, (x) => ({ ...x, seen: Math.max(x.seen ?? 0, rulePack(id)?.revision ?? 0) }));

/** A copy of a pack's rule among the workshop's own, to word it differently; the pack's one is turned off. */
export function copyPackRule(p: CompanyProfileInput, rule: AppliedPackRule, now = new Date()): { profile: CompanyProfileInput; id: string } {
  const id = freeRuleId(rulesOf(p));
  const copy: IntakeRuleInput = { id, text: rule.text, enabled: true, created: today(now) };
  return { profile: withEveryRuleGrouped(withRules(switchPackRule(p, rule.pack, rule.key, false), [...rulesOf(p), copy])), id };
}

/** Rules on, when more than the AI takes; else null. */
export function overLimit(p: CompanyProfileInput, texts: PackTexts): number | null {
  const on = [...rulesOf(p), ...packRules(p as never, texts)].filter((r) => r.enabled !== false).length;
  return on > MAX_INTAKE_RULES ? on : null;
}

/** `incoming` packs after `existing`; one already applied keeps the choices made here. */
export const mergePacks = (existing: Packs, incoming: Packs): Packs => [...existing, ...incoming.filter((x) => !existing.some((y) => y.id === x.id))];

/* Profiles written when a pack's rules and values were copied ------------------------------------------------------ */

const SWISS = "swiss";

/**
 * The profile with copied rules and values turned into the pack applied: an unchanged copy is the pack's rule (off when
 * it was, or when it had been left out), a reworded one stays the workshop's own with the pack's one off, and a value
 * that was changed keeps its number on the pack's. Without copies, or done once, nothing changes.
 */
export function adoptPacks(p: CompanyProfileInput): CompanyProfileInput {
  const copies = rulesOf(p).filter((r) => r.base);
  if (!copies.length) return p;
  const pack = rulePack(SWISS)!;
  const system = p.dimensionSystem;
  const there = packOf(p, SWISS);
  const off: Record<string, true> = { ...there?.off };
  for (const r of copies) if (r.changed || (r.enabled === false && !there)) off[r.base!] = true;
  // Left out when the pack was added. Only the first revision was ever copied.
  if (!there) for (const r of packRulesFor(pack, system)) if ((r.since ?? 1) === 1 && !copies.some((c) => c.base === r.key)) off[r.key] = true;

  const values: Record<string, number | string> = { ...there?.values };
  const moved = new Set<string>();
  const tokens: IntakeTokenInput[] = [];
  for (const t of tokensOf(p)) {
    const standards = Object.values(pack.values[t.key] ?? {});
    const standard = system ? pack.values[t.key]?.[system] : undefined;
    const changed = t.value !== undefined && typeof t.value === typeof standard && (t.unit ?? "mm") === "mm" && !standards.includes(t.value);
    if (standard !== undefined && changed) values[t.key] ??= t.value!;
    // A value of the workshop's that only has the same key stays; the copy goes, its figure kept above.
    if (standard !== undefined && t.group === BASE_GROUP && (changed || standards.includes(t.value!))) moved.add(t.key);
    else tokens.push(t);
  }

  const rules = rulesOf(p).filter((r) => !r.base || r.changed).map((r) => {
    const { base: _b, changed: _c, ...own } = r;
    const named = tokensIn(own.text).filter((k) => moved.has(k));
    const text = named.reduce((s, k) => s.split(`{${k}}`).join(`{${packKey(SWISS, k)}}`), own.text);
    // The longer names must not make a rule too long: it gets the figures then.
    const before = text.length > MAX_RULE_LENGTH ? tokenValues(p as never) : null;
    return { ...own, text: before ? named.reduce((s, k) => s.split(`{${k}}`).join(tokenText(before.get(k)!)), own.text) : text };
  });
  const entry: IntakePackInput = { id: SWISS, enabled: there?.enabled ?? true, off, values, seen: there?.seen ?? 1 };
  let next = withPacks(withTokens(withRules(p, rules), tokens), [...packsOf(p).filter((x) => x.id !== SWISS), entry]);

  // Their groups go, unless the workshop named one and has something else in it.
  const group = ruleGroupsOf(next).find((g) => g.id === BASE_GROUP);
  if (group && !(group.label && rules.some((r) => r.group === BASE_GROUP))) {
    next = withRuleGroups(withRules(next, rules.map(({ group: g, ...r }) => (g && g !== BASE_GROUP ? { ...r, group: g } : r))), ruleGroupsOf(next).filter((g) => g.id !== BASE_GROUP));
  }
  const named = tokenGroupsOf(next).find((g) => g.id === BASE_GROUP)?.label;
  if (tokenGroupsOf(next).some((g) => g.id === BASE_GROUP) && !(named && tokens.some((t) => t.group === BASE_GROUP))) next = removeTokenGroup(next, BASE_GROUP);
  return rulesOf(next).some((r) => groupOfRule(next, r) === null) ? withEveryRuleGrouped(next) : next;
}
