import { isBuiltinToken, splitPackKey, tokenText, tokenValues, type TokenValue } from "@timbr/ai";
import { BASE_GROUP, DEFAULT_TOKEN_GROUPS, freeRuleId, IntakePackSchema, IntakeRuleGroupSchema, IntakeRuleSchema, IntakeTokenSchema, tokensIn, type CompanyProfileInput, type InputIssue, type IntakePackInput, type IntakeRuleGroupInput, type IntakeRuleInput, type IntakeTokenGroupInput, type IntakeTokenInput } from "@timbr/engine";
import { z } from "zod";
import type { ProfileStore, ProfileVersion } from "./profiles";
import { adoptPacks, packOf, switchPackRule } from "./rule-packs";

/**
 * The workshop's rules for reading drawings (DESIGN.md: Drawing rules): adding one approved in a conversion as a new
 * profile version, the rules file (export, import with merge), and how often each rule was used.
 */

type Rules = IntakeRuleInput[];
export const rulesOf = (p: CompanyProfileInput): Rules => (p as { intakeRules?: Rules }).intakeRules ?? [];
export const withRules = (p: CompanyProfileInput, intakeRules: Rules): CompanyProfileInput => ({ ...p, intakeRules } as CompanyProfileInput);
export const today = (now: Date) => now.toISOString().slice(0, 10);
export const sameText = (a: string, b: string) => a.replace(/\s+/g, " ").trim().toLowerCase() === b.replace(/\s+/g, " ").trim().toLowerCase();

export interface RuleChange {
  /** A new rule, or the new text of `replaces`. */
  text?: string;
  replaces?: string;
  /** Turn this rule off. */
  disable?: string;
  source?: { fileName: string; version: number };
}

/**
 * The profile with the change made: a new rule (none when the same text exists), the text of `replaces` changed in
 * place (it keeps its id, so its use count goes on), or a rule turned off. A new rule goes to the general group. A rule
 * of a pack is never changed: the new text becomes a rule of the workshop's own, and the pack's one is turned off.
 */
export function applyRuleChange(p: CompanyProfileInput, c: RuleChange, now = new Date()): CompanyProfileInput {
  const ofPack = (id: string | undefined) => { const at = id ? splitPackKey(id) : null; return at && packOf(p, at.pack) ? at : null; };
  const out = [ofPack(c.disable), c.text?.trim() ? ofPack(c.replaces) : null].filter((x) => x !== null);
  if (out.length) {
    const off = out.reduce((q, x) => switchPackRule(q, x.pack, x.key, false), p);
    const { disable, replaces, ...rest } = c;
    return applyRuleChange(off, { ...rest, ...(disable && !ofPack(disable) ? { disable } : {}), ...(replaces && !ofPack(replaces) ? { replaces } : {}) }, now);
  }
  let rules = [...rulesOf(p)];
  if (c.disable) rules = rules.map((r) => (r.id === c.disable ? { ...r, enabled: false } : r));
  const text = c.text?.replace(/\s+/g, " ").trim();
  if (text) {
    const old = c.replaces ? rules.find((r) => r.id === c.replaces) : undefined;
    if (old) rules = rules.map((r) => (r === old ? { ...r, text, enabled: true, ...(c.source ? { source: c.source } : {}) } : r));
    else if (!rules.some((r) => sameText(r.text, text))) {
      rules.push({ id: freeRuleId(rules), text, enabled: true, created: today(now), ...(c.source ? { source: c.source } : {}) });
    }
  }
  return withEveryRuleGrouped(withRules(p, rules));
}

/**
 * Publishes the change as the next profile version, with `note` in its history. A draft being edited in the settings
 * gets the same change, so publishing it later does not take the rule away.
 */
export async function publishRuleChange(store: ProfileStore, c: RuleChange, note: string): Promise<ProfileVersion | null> {
  const current = await store.current();
  if (!current) return null;
  const draft = await store.getDraft();
  const v = await store.publish(applyRuleChange(adoptPacks(current.profile), c), note);
  if (draft) await store.saveDraft(applyRuleChange(adoptPacks(draft.profile), c), v.version);
  return v;
}

/* Values (tokens) ------------------------------------------------------------------------------- */

type Tokens = IntakeTokenInput[];
export const tokensOf = (p: CompanyProfileInput): Tokens => (p as { intakeTokens?: Tokens }).intakeTokens ?? [];
export const withTokens = (p: CompanyProfileInput, intakeTokens: Tokens): CompanyProfileInput => ({ ...p, intakeTokens } as CompanyProfileInput);
const keyPattern = (key: string) => new RegExp(`\\{${key}\\}`, "g");

/** Rules that refer to `key`, with their positions in the list. */
export function rulesUsing(p: CompanyProfileInput, key: string): Array<{ index: number; rule: IntakeRuleInput }> {
  return rulesOf(p).map((rule, index) => ({ index, rule })).filter(({ rule }) => tokensIn(rule.text).includes(key));
}

/** A number in a rule replaced by the value it stands for. */
export interface ValueSwap {
  /** The text replaced, as written ("560", "19 mm"). */
  from: string;
  key: string;
}

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** The first four letters of each word of four letters or more: "bureaux" and "bureau" meet on "bure". */
const stems = (s: string) => new Set(fold(s).split(/[^a-z]+/).filter((w) => w.length >= 4).map((w) => w.slice(0, 4)));
/** A number standing alone (not in "2×19", "r3" or "1,5"), with its unit if it has one. */
const NUMBER = /(?<![\p{L}\d.,×\/{_])(\d+(?:[.,]\d+)?)(?:\s?(mm|°|%)(?!\p{L}))?(?![\p{L}\d}_]|[.,]\d)/gu;

/**
 * A rule's numbers written as the values they stand for: a number becomes `{key}` when a value has it (same unit,
 * mm when none is written) and the rule's words name that value (its name or key: "bureaux … 600" is the desk depth,
 * "module courant est 600" the module). A number no value has, or that several values fit equally, stays as written.
 */
export function valuesToTokens(text: string, values: ReadonlyMap<string, TokenValue>, label: (key: string) => string): { text: string; swaps: ValueSwap[] } {
  const words = stems(text);
  const swaps: ValueSwap[] = [];
  const out = text.replace(NUMBER, (match, num: string, unit: string | undefined) => {
    const n = Number(num.replace(",", "."));
    const scored = [...values.values()]
      .filter((v) => typeof v.value === "number" && v.value === n && (unit ? v.unit === unit : v.unit === "mm"))
      .map((v) => ({ key: v.key, score: [...stems(`${label(v.key)} ${v.key.replace(/_/g, " ")}`)].filter((w) => words.has(w)).length }))
      .sort((a, b) => b.score - a.score);
    const best = scored[0];
    if (!best || best.score === 0 || scored[1]?.score === best.score) return match;
    swaps.push({ from: match, key: best.key });
    return `{${best.key}}`;
  });
  return { text: out, swaps };
}

/** The rules whose numbers can be written as values, with their new text (see `valuesToTokens`). */
export function rulesToTokens(p: CompanyProfileInput, label: (key: string) => string): Array<{ index: number; id: string; before: string; after: string; swaps: ValueSwap[] }> {
  const values = tokenValues(p as never);
  return rulesOf(p).flatMap((r, index) => {
    const { text, swaps } = valuesToTokens(r.text, values, label);
    return swaps.length ? [{ index, id: r.id, before: r.text, after: text, swaps }] : [];
  });
}

/** The chosen rules (by id) get their new text. */
export function applyRulesToTokens(p: CompanyProfileInput, changes: ReadonlyArray<{ id: string; after: string }>): CompanyProfileInput {
  const next = new Map(changes.map((c) => [c.id, c.after]));
  return withRules(p, rulesOf(p).map((r) => (next.has(r.id) ? { ...r, text: next.get(r.id)! } : r)));
}

/** A value's key changed, and every rule that refers to it with it. */
export function renameToken(p: CompanyProfileInput, from: string, to: string): CompanyProfileInput {
  if (from === to) return p;
  const tokens = tokensOf(p).map((t) => (t.key === from ? { ...t, key: to } : t));
  const rules = rulesOf(p).map((r) => (tokensIn(r.text).includes(from) ? { ...r, text: r.text.replace(keyPattern(from), `{${to}}`) } : r));
  return withRules(withTokens(p, tokens), rules);
}

/**
 * The workshop's own value removed. The rules that referred to it get its value written in its place ("750 mm"), so
 * they keep their meaning.
 */
export function removeToken(p: CompanyProfileInput, key: string): CompanyProfileInput {
  const v = tokenValues(p as never).get(key);
  const text = v ? tokenText(v) : key;
  const rules = rulesOf(p).map((r) => (tokensIn(r.text).includes(key) ? { ...r, text: r.text.replace(keyPattern(key), text) } : r));
  return withRules(withTokens(p, tokensOf(p).filter((t) => t.key !== key)), rules);
}

/** A built-in value set to `value`; its standard value removes the override. */
export function setBuiltinToken(p: CompanyProfileInput, key: string, value: number): CompanyProfileInput {
  const standard = tokenValues({ ...(p as object), intakeTokens: [] } as never).get(key)?.standard;
  const own = tokensOf(p).find((t) => t.key === key);
  const rest = tokensOf(p).filter((t) => t.key !== key);
  // The standard value is no override; the entry stays only for the group the value was moved to.
  const entry: IntakeTokenInput = { key, ...(value === standard ? {} : { value, unit: "mm" as const }), ...(own?.group ? { group: own.group } : {}) };
  return withTokens(p, entry.value === undefined && !entry.group ? rest : [...rest, entry]);
}

/* Groups of rules (display only) ----------------------------------------------------------------------------------- */

type RuleGroups = IntakeRuleGroupInput[];
export const ruleGroupsOf = (p: CompanyProfileInput): RuleGroups => (p as { intakeRuleGroups?: RuleGroups }).intakeRuleGroups ?? [];
export const withRuleGroups = (p: CompanyProfileInput, intakeRuleGroups: RuleGroups): CompanyProfileInput => ({ ...p, intakeRuleGroups } as CompanyProfileInput);

/** The first free `g1`, `g2`… */
function freeGroupId(groups: readonly { id: string }[]): string {
  const used = new Set(groups.map((g) => g.id));
  let n = 1;
  while (used.has(`g${n}`)) n++;
  return `g${n}`;
}

/** The group a rule is listed in, or null: none, or one that is gone. */
export const groupOfRule = (p: CompanyProfileInput, r: IntakeRuleInput): string | null => (r.group && ruleGroupsOf(p).some((g) => g.id === r.group) ? r.group : null);

/** The group of the rules listed nowhere else; the interface names it until it is renamed. */
export const GENERAL_GROUP = "general";

/**
 * The profile with every rule in a group: one without (written before groups existed, kept from a conversion, or
 * whose group is gone) goes to the general group, first in the list and made when missing.
 */
export function withEveryRuleGrouped(p: CompanyProfileInput): CompanyProfileInput {
  if (rulesOf(p).every((r) => groupOfRule(p, r) !== null)) return p;
  const groups = ruleGroupsOf(p).some((g) => g.id === GENERAL_GROUP) ? ruleGroupsOf(p) : [{ id: GENERAL_GROUP }, ...ruleGroupsOf(p)];
  return withRuleGroups(withRules(p, rulesOf(p).map((r) => (groupOfRule(p, r) === null ? { ...r, group: GENERAL_GROUP } : r))), groups);
}

/** A new group of rules, after the others; returns its id. */
export function addRuleGroup(p: CompanyProfileInput, label: string): { profile: CompanyProfileInput; id: string } {
  const id = freeGroupId(ruleGroupsOf(p));
  return { profile: withRuleGroups(p, [...ruleGroupsOf(p), { id, label }]), id };
}

/** Renames a group; the general group left blank takes its usual name again. */
export function renameRuleGroup(p: CompanyProfileInput, id: string, label: string): CompanyProfileInput {
  return withRuleGroups(p, ruleGroupsOf(p).map((g) => (g.id !== id ? g : id === GENERAL_GROUP && !label.trim() ? { id } : { ...g, label })));
}

/** Where the rules of a removed group go: the general group, else the first one left; null when it is the only group. */
export function groupAfter(p: CompanyProfileInput, id: string): string | null {
  const rest = ruleGroupsOf(p).filter((g) => g.id !== id);
  return (rest.find((g) => g.id === GENERAL_GROUP) ?? rest[0])?.id ?? null;
}

/** Removes a group; its rules go to `groupAfter`. The only group stays as long as it has rules. */
export function removeRuleGroup(p: CompanyProfileInput, id: string): CompanyProfileInput {
  const to = groupAfter(p, id);
  if (!to && rulesOf(p).some((r) => r.group === id)) return p;
  return withRuleGroups(withRules(p, rulesOf(p).map((r) => (r.group === id ? { ...r, group: to! } : r))), ruleGroupsOf(p).filter((g) => g.id !== id));
}

/** Lists a rule in another group. */
export function moveRule(p: CompanyProfileInput, ruleId: string, group: string): CompanyProfileInput {
  return withRules(p, rulesOf(p).map((r) => (r.id === ruleId ? { ...r, group } : r)));
}

/** Turns every rule of a group on or off. */
export function switchRuleGroup(p: CompanyProfileInput, group: string, enabled: boolean): CompanyProfileInput {
  return withRules(p, rulesOf(p).map((r) => (r.group === group ? { ...r, enabled } : r)));
}

/* Groups of values (display only) ------------------------------------------------------------------------------------------ */

type Groups = IntakeTokenGroupInput[];
/** The groups values are listed in; a profile that never changed them has the starting ones. */
export const tokenGroupsOf = (p: CompanyProfileInput): Groups => (p as { intakeTokenGroups?: Groups }).intakeTokenGroups ?? DEFAULT_TOKEN_GROUPS.map((g) => ({ ...g }));
const withGroups = (p: CompanyProfileInput, intakeTokenGroups: Groups): CompanyProfileInput => ({ ...p, intakeTokenGroups } as CompanyProfileInput);

/** A new group of values, after the others; returns its id (`g1`, `g2`…). */
export function addTokenGroup(p: CompanyProfileInput, label: string): { profile: CompanyProfileInput; id: string } {
  const id = freeGroupId(tokenGroupsOf(p));
  return { profile: withGroups(p, [...tokenGroupsOf(p), { id, label }]), id };
}

/** Renames a group; a starting group left blank takes its usual name again. */
export function renameTokenGroup(p: CompanyProfileInput, id: string, label: string): CompanyProfileInput {
  const starting = DEFAULT_TOKEN_GROUPS.some((g) => g.id === id);
  return withGroups(p, tokenGroupsOf(p).map((g) => (g.id !== id ? g : starting && !label.trim() ? { id } : { ...g, label })));
}

/** Lists a value in a group; `null` or its usual group puts it back there. */
export function moveToken(p: CompanyProfileInput, key: string, group: string | null): CompanyProfileInput {
  const home = tokenValues(p as never).get(key)?.home;
  const to = group === home ? null : group;
  const own = tokensOf(p).find((t) => t.key === key);
  if (!own) return to && isBuiltinToken(key) ? withTokens(p, [...tokensOf(p), { key, group: to }]) : p;
  const { group: _g, ...rest } = own;
  const next: IntakeTokenInput = to ? { ...rest, group: to } : rest;
  // A built-in value with neither its own value nor a group is the standard one: no entry.
  const keep = !(isBuiltinToken(key) && next.value === undefined && !next.group);
  return withTokens(p, keep ? tokensOf(p).map((t) => (t.key === key ? next : t)) : tokensOf(p).filter((t) => t.key !== key));
}

/** Removes a group: its values go back to their usual groups, or to none when that group is gone too. */
export function removeTokenGroup(p: CompanyProfileInput, id: string): CompanyProfileInput {
  const moved = tokensOf(p).filter((t) => t.group === id).reduce((q, t) => moveToken(q, t.key, null), p);
  return withGroups(moved, tokenGroupsOf(p).filter((g) => g.id !== id));
}

/** A key free for a new value, from its label ("Hauteur bureau" → "hauteur_bureau", then "_2"…). */
export function freeTokenKey(p: CompanyProfileInput, label: string): string {
  const base = label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^[^a-z]+|_+$/g, "") || "valeur";
  const used = new Set([...tokensOf(p).map((t) => t.key), ...tokenValues({ dimensionSystem: undefined }).keys()]);
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}_${n}`)) n++;
  return `${base}_${n}`;
}

/**
 * Problems of the values and of the rules' references the engine cannot see (it does not know the built-in values):
 * a rule naming an unknown value, the workshop's own value without a name, a built-in value that is not a number.
 */
export function tokenProblems(p: CompanyProfileInput): InputIssue[] {
  const issues: InputIssue[] = [];
  const known = tokenValues(p as never);
  tokensOf(p).forEach((t, i) => {
    if (isBuiltinToken(t.key)) {
      if (t.value !== undefined && typeof t.value !== "number") issues.push({ path: `intakeTokens.${i}.value`, message: "a number is required", code: "token_number" });
    } else {
      if (!t.label?.trim()) issues.push({ path: `intakeTokens.${i}.label`, message: "required", code: "required" });
      if (t.value === undefined || t.value === "") issues.push({ path: `intakeTokens.${i}.value`, message: "required", code: "required" });
    }
  });
  ruleGroupsOf(p).forEach((g, i) => {
    if (g.label !== undefined && !g.label.trim()) issues.push({ path: `intakeRuleGroups.${i}.label`, message: "required", code: "required" });
  });
  tokenGroupsOf(p).forEach((g, i) => {
    if (g.label !== undefined && !g.label.trim()) issues.push({ path: `intakeTokenGroups.${i}.label`, message: "required", code: "required" });
  });
  rulesOf(p).forEach((r, i) => {
    const unknown = tokensIn(r.text).filter((k) => !known.has(k));
    if (unknown.length) issues.push({ path: `intakeRules.${i}.text`, message: `unknown value ${unknown.join(", ")}`, code: "unknown_token", params: { keys: unknown.join(", ") } });
  });
  return issues;
}

/* Rules file ------------------------------------------------------------------------------------ */

export const RULES_FILE_SCHEMA = 4;
const RulesFileSchema = z.union([
  z.object({ schema: z.literal(1), rules: z.array(IntakeRuleSchema) }),
  z.object({ schema: z.literal(2), rules: z.array(IntakeRuleSchema), tokens: z.array(IntakeTokenSchema).default([]) }),
  z.object({ schema: z.literal(3), rules: z.array(IntakeRuleSchema), groups: z.array(IntakeRuleGroupSchema).default([]), tokens: z.array(IntakeTokenSchema).default([]) }),
  z.object({ schema: z.literal(4), rules: z.array(IntakeRuleSchema), groups: z.array(IntakeRuleGroupSchema).default([]), tokens: z.array(IntakeTokenSchema).default([]), packs: z.array(IntakePackSchema).default([]) }),
]);

/**
 * The rules file: the workshop's rules with their groups, its own values they refer to (built-in values exist
 * everywhere), and the packs it applies with what is off and changed in them.
 */
export function rulesFile(rules: Rules, tokens: Tokens = [], groups: RuleGroups = [], packs: IntakePackInput[] = []): string {
  const used = new Set(rules.flatMap((r) => tokensIn(r.text)));
  // Groups of values belong to this profile's Values: the file carries the values without them.
  const own = tokens.filter((t) => used.has(t.key) && !isBuiltinToken(t.key)).map(({ group: _g, ...t }) => t);
  return `${JSON.stringify({ schema: RULES_FILE_SCHEMA, rules, groups, tokens: own, packs }, null, 2)}\n`;
}

/** The packs a rules file applies; none before schema 4. */
export function parseRulesFilePacks(text: string): IntakePackInput[] {
  try {
    const r = RulesFileSchema.safeParse(JSON.parse(text));
    return r.success && "packs" in r.data ? r.data.packs : [];
  } catch {
    return [];
  }
}

/** The values of a rules file, or null when it is not one. */
export function parseRulesFileTokens(text: string): Tokens | null {
  try {
    const r = RulesFileSchema.safeParse(JSON.parse(text));
    return r.success ? ("tokens" in r.data ? r.data.tokens : []) : null;
  } catch {
    return null;
  }
}

/** `incoming` values added after `existing`; a key already there keeps its value. */
export function mergeTokens(existing: Tokens, incoming: Tokens): { tokens: Tokens; added: number; kept: number } {
  const keys = new Set(existing.map((t) => t.key));
  const add = incoming.filter((t) => !keys.has(t.key)).map(({ group: _g, ...t }) => t);
  return { tokens: [...existing, ...add], added: add.length, kept: incoming.length - add.length };
}

export const rulesFileName = (profileId: string) => `${profileId.replace(/[^\w.-]+/g, "-")}.rules.json`;

/** The rules of a rules file, or null when it is not one (another schema, broken JSON, an invalid rule). */
export function parseRulesFile(text: string): Rules | null {
  try {
    const r = RulesFileSchema.safeParse(JSON.parse(text));
    return r.success ? r.data.rules : null;
  } catch {
    return null;
  }
}

/** The groups of rules of a rules file; none before schema 3. */
export function parseRulesFileGroups(text: string): RuleGroups {
  try {
    const r = RulesFileSchema.safeParse(JSON.parse(text));
    return r.success && "groups" in r.data ? r.data.groups : [];
  } catch {
    return [];
  }
}

/**
 * `incoming` groups added after `existing`, and what each one's id becomes: a group with the same name (as `nameOf`
 * gives it) is the same group, whatever its id.
 */
export function mergeRuleGroups(existing: RuleGroups, incoming: RuleGroups, nameOf: (g: IntakeRuleGroupInput) => string): { groups: RuleGroups; ids: Map<string, string> } {
  const groups = [...existing];
  const ids = new Map<string, string>();
  for (const g of incoming) {
    const same = groups.find((x) => sameText(nameOf(x), nameOf(g)));
    const id = same?.id ?? (g.id === BASE_GROUP && !groups.some((x) => x.id === BASE_GROUP) ? BASE_GROUP : freeGroupId(groups));
    if (!same) groups.push({ ...g, id });
    ids.set(g.id, id);
  }
  return { groups, ids };
}

/** `incoming` added after `existing`: rules with a text already there are skipped, the others get free ids. */
export function mergeRules(existing: Rules, incoming: Rules, now = new Date()): { rules: Rules; added: number; skipped: number } {
  const rules = [...existing];
  let added = 0;
  for (const r of incoming) {
    if (rules.some((x) => sameText(x.text, r.text) || (r.base !== undefined && x.base === r.base))) continue;
    rules.push({ ...r, id: freeRuleId(rules), created: r.created ?? today(now) });
    added++;
  }
  return { rules, added, skipped: incoming.length - added };
}

/* Use counts ------------------------------------------------------------------------------------ */

/** How often each rule was followed in validated conversions, and how many conversions were validated since it came. */
export interface RuleUse {
  uses: number;
  /** ISO date of the last validated conversion that followed it. */
  last?: string;
  /** Validated conversions since the rule was first seen, followed or not. */
  seen: number;
}
export type RuleUsage = Record<string, RuleUse>;

/** A rule seen this many times and never followed is shown as unused. */
export const UNUSED_AFTER = 10;

export const isUnused = (u: RuleUse | undefined) => !!u && u.uses === 0 && u.seen >= UNUSED_AFTER;

/** Usage after one validated conversion: every active rule seen once, the followed ones used. */
export function countUse(usage: RuleUsage, active: readonly string[], applied: readonly string[], now = new Date()): RuleUsage {
  const out: RuleUsage = { ...usage };
  for (const id of active) {
    const u = out[id] ?? { uses: 0, seen: 0 };
    out[id] = applied.includes(id) ? { uses: u.uses + 1, last: today(now), seen: u.seen + 1 } : { ...u, seen: u.seen + 1 };
  }
  return out;
}

const usageKey = (profileId: string) => `timbr.ruleUsage.${profileId}`;

/** Use counts are kept on this computer, outside the profile, so a use does not make a profile version. */
export function loadUsage(profileId: string, storage: Pick<Storage, "getItem"> = localStorage): RuleUsage {
  try {
    const v = JSON.parse(storage.getItem(usageKey(profileId)) ?? "{}") as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as RuleUsage) : {};
  } catch {
    return {};
  }
}

export function saveUsage(profileId: string, usage: RuleUsage, storage: Pick<Storage, "setItem"> = localStorage): void {
  storage.setItem(usageKey(profileId), JSON.stringify(usage));
}
