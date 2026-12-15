import { freeRuleId, IntakeRuleSchema, type CompanyProfileInput, type IntakeRuleInput } from "@timbr/engine";
import { z } from "zod";
import type { ProfileStore, ProfileVersion } from "./profiles";

/**
 * The workshop's rules for reading drawings (DESIGN.md: Drawing rules): adding one approved in a conversion as a new
 * profile version, the rules file (export, import with merge), and how often each rule was used.
 */

type Rules = IntakeRuleInput[];
const rulesOf = (p: CompanyProfileInput): Rules => (p as { intakeRules?: Rules }).intakeRules ?? [];
const withRules = (p: CompanyProfileInput, intakeRules: Rules): CompanyProfileInput => ({ ...p, intakeRules } as CompanyProfileInput);
const today = (now: Date) => now.toISOString().slice(0, 10);
const sameText = (a: string, b: string) => a.replace(/\s+/g, " ").trim().toLowerCase() === b.replace(/\s+/g, " ").trim().toLowerCase();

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
 * place (it keeps its id, so its use count goes on), or a rule turned off.
 */
export function applyRuleChange(p: CompanyProfileInput, c: RuleChange, now = new Date()): CompanyProfileInput {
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
  return withRules(p, rules);
}

/**
 * Publishes the change as the next profile version, with `note` in its history. A draft being edited in the settings
 * gets the same change, so publishing it later does not take the rule away.
 */
export async function publishRuleChange(store: ProfileStore, c: RuleChange, note: string): Promise<ProfileVersion | null> {
  const current = await store.current();
  if (!current) return null;
  const draft = await store.getDraft();
  const v = await store.publish(applyRuleChange(current.profile, c), note);
  if (draft) await store.saveDraft(applyRuleChange(draft.profile, c), v.version);
  return v;
}

/* Rules file ------------------------------------------------------------------------------------ */

export const RULES_FILE_SCHEMA = 1;
const RulesFileSchema = z.object({ schema: z.literal(RULES_FILE_SCHEMA), rules: z.array(IntakeRuleSchema) });

export function rulesFile(rules: Rules): string {
  return `${JSON.stringify({ schema: RULES_FILE_SCHEMA, rules }, null, 2)}\n`;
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

/** `incoming` added after `existing`: rules with a text already there are skipped, the others get free ids. */
export function mergeRules(existing: Rules, incoming: Rules, now = new Date()): { rules: Rules; added: number; skipped: number } {
  const rules = [...existing];
  let added = 0;
  for (const r of incoming) {
    if (rules.some((x) => sameText(x.text, r.text))) continue;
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
