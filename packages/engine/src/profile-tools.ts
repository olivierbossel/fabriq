import { EngineInputError, type InputIssue } from "./errors.ts";
import { parseProfile } from "./normalize.ts";
import {
  BoardSchema, CompanyProfileSchema, ConstructionSchema, ContactSchema, DocumentsSchema, EdgeBandSchema, HardwareSchema, IntakePackSchema, IntakeRuleGroupSchema, IntakeRuleSchema, IntakeTokenGroupSchema, IntakeTokenSchema, MachineSchema, MarketSchema, PaymentSchema,
  PricingSchema,
  DEFAULT_TOKEN_GROUPS, MAX_INTAKE_RULES,
  type CompanyProfileInput,
} from "./profile.ts";

/**
 * Tools for editing and comparing company profiles: validation as a list of coded issues, a field-level comparison
 * of two profiles, and where an item of the profile is used by the construction standards.
 */

/** Every problem of a profile (schema, references, duplicate codes); empty when the engine accepts it. */
export function validateProfile(input: unknown): InputIssue[] {
  try {
    parseProfile(input as CompanyProfileInput);
    return [];
  } catch (e) {
    if (e instanceof EngineInputError) return e.issues.length ? e.issues : [{ path: "", message: e.message }];
    throw e;
  }
}

export type ProfileChangeKind = "added" | "removed" | "changed";

export interface ProfileChange {
  /**
   * Where the change is. Entity lists use the item's code instead of its position:
   * `["boards", "W1000-19", "sheetPrice"]`, `["pricing", "markets", "CH", "vatRate"]`, `["pricing", "channels", "pro"]`,
   * `["construction", "hingeTable", "1", "count"]`.
   */
  path: string[];
  kind: ProfileChangeKind;
  before?: unknown;
  after?: unknown;
}

/** Lists matched by a key field rather than by position. */
const KEYED: Record<string, string> = { machines: "id", boards: "id", edgeBands: "id", hardware: "id", intakeRules: "id", intakePacks: "id", intakeRuleGroups: "id", intakeTokens: "key", intakeTokenGroups: "id", "pricing.markets": "code" };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

type Schema = { safeParse(v: unknown): { success: boolean; data?: unknown }; shape?: Record<string, Schema> };

/** Parsed with its schema when valid; when not, its missing fields that have a default get the default. */
function lenient(schema: Schema, v: unknown): unknown {
  const r = schema.safeParse(v);
  if (r.success) return r.data;
  if (!isObject(v) || !schema.shape) return v;
  const out: Record<string, unknown> = { ...v };
  for (const [k, field] of Object.entries(schema.shape)) {
    if (k in out) continue;
    const d = field.safeParse(undefined);
    if (d.success && d.data !== undefined) out[k] = d.data;
  }
  return out;
}

/**
 * With the schema's defaults filled in, so an omitted default is not a change. An invalid draft is filled in part by
 * part (each machine, board, edge band, hardware item, market, the construction standards), so one bad value does not
 * make every default look changed.
 */
function normalised(p: unknown): unknown {
  const whole = CompanyProfileSchema.safeParse(p);
  if (whole.success) return whole.data;
  if (!isObject(p)) return p;
  const list = (v: unknown, schema: Schema) => (Array.isArray(v) ? v.map((x) => lenient(schema, x)) : v);
  const out: Record<string, unknown> = { ...p };
  out.machines = list(p.machines, MachineSchema as unknown as Schema);
  out.boards = list(p.boards, BoardSchema as unknown as Schema);
  out.edgeBands = list(p.edgeBands, EdgeBandSchema as unknown as Schema);
  out.hardware = list(p.hardware, HardwareSchema as unknown as Schema);
  out.intakeRules = list(p.intakeRules ?? [], IntakeRuleSchema as unknown as Schema);
  out.intakePacks = list(p.intakePacks ?? [], IntakePackSchema as unknown as Schema);
  out.intakeRuleGroups = list(p.intakeRuleGroups ?? [], IntakeRuleGroupSchema as unknown as Schema);
  out.intakeTokens = list(p.intakeTokens ?? [], IntakeTokenSchema as unknown as Schema);
  out.intakeTokenGroups = list(p.intakeTokenGroups ?? DEFAULT_TOKEN_GROUPS, IntakeTokenGroupSchema as unknown as Schema);
  out.construction = lenient(ConstructionSchema as unknown as Schema, p.construction);
  out.contact = lenient(ContactSchema as unknown as Schema, p.contact ?? {});
  out.payment = lenient(PaymentSchema as unknown as Schema, p.payment ?? {});
  out.documents = lenient(DocumentsSchema as unknown as Schema, p.documents ?? {});
  if (isObject(p.pricing)) {
    const pricing = { ...p.pricing, markets: list(p.pricing.markets, MarketSchema as unknown as Schema) };
    out.pricing = lenient(PricingSchema as unknown as Schema, pricing);
  }
  for (const k of Object.keys(out)) if (out[k] === undefined && !(k in p)) delete out[k];
  return out;
}

function walk(path: string[], a: unknown, b: unknown, out: ProfileChange[]): void {
  if (same(a, b)) return;
  if (a === undefined) {
    out.push({ path, kind: "added", after: b });
    return;
  }
  if (b === undefined) {
    out.push({ path, kind: "removed", before: a });
    return;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    const keyField = KEYED[path.join(".")];
    if (keyField) {
      const key = (x: unknown, i: number) => (isObject(x) && typeof x[keyField] === "string" ? (x[keyField] as string) : `#${i + 1}`);
      const before = new Map(a.map((x, i) => [key(x, i), x]));
      const after = new Map(b.map((x, i) => [key(x, i), x]));
      for (const [k, x] of before) walk([...path, k], x, after.get(k), out);
      for (const [k, x] of after) if (!before.has(k)) walk([...path, k], undefined, x, out);
    } else {
      for (let i = 0; i < Math.max(a.length, b.length); i++) walk([...path, String(i)], a[i], b[i], out);
    }
    return;
  }
  if (isObject(a) && isObject(b)) {
    const keys = [...Object.keys(a), ...Object.keys(b).filter((k) => !(k in a))];
    for (const k of keys) {
      if (path.length === 0 && k === "version") continue;
      walk([...path, k], a[k], b[k], out);
    }
    return;
  }
  out.push({ path, kind: "changed", before: a, after: b });
}

/**
 * Field-level changes from `before` to `after`. Machines, boards, edge bands and hardware are matched by code, markets
 * by code, sales channels by name, hinge-table rows by position. The version number is ignored.
 */
export function diffProfiles(before: CompanyProfileInput | unknown, after: CompanyProfileInput | unknown): ProfileChange[] {
  const out: ProfileChange[] = [];
  walk([], normalised(before), normalised(after), out);
  return out;
}

export type ProfileItemKind = "board" | "edgeBand" | "hardware";

/** Fittings of the construction standards (`construction.fittings.<key>`), each a hardware reference. */
export const FITTING_KEYS = ["rail", "railFoldDown", "railPullOut", "liftUpStay", "dropDownStay", "pushLatch", "glassHinge", "wideHinge", "panelClip", "wallHanger"] as const;

const USES: Record<ProfileItemKind, readonly string[]> = {
  board: ["carcassBoardId", "frontBoardId", "backBoardId", "drawerBoxBoardId", "drawerBottomBoardId", "glassBoardId"],
  edgeBand: ["carcassEdgeId", "frontEdgeId"],
  hardware: ["hingeId", "shelfPinId", "connectorId", "footId", "handleId", ...FITTING_KEYS.map((k) => `fittings.${k}`)],
};

/** The value at a dotted key of the construction standards (`fittings.rail`). */
export function constructionValue(construction: unknown, key: string): unknown {
  let v: unknown = construction;
  for (const k of key.split(".")) v = v && typeof v === "object" ? (v as Record<string, unknown>)[k] : undefined;
  return v;
}

/** The construction settings (`construction.carcassBoardId`, …) that use the board, edge band or hardware item `id`. */
export function profileReferences(profile: Pick<CompanyProfileInput, "construction">, kind: ProfileItemKind, id: string): string[] {
  const out = USES[kind].filter((key) => constructionValue(profile.construction, key) === id).map((key) => `construction.${key}`);
  // The edging rules may name a band of their own (`{ band }`).
  if (kind === "edgeBand") {
    for (const [role, rule] of Object.entries(profile.construction.edging ?? {})) {
      for (const [side, choice] of Object.entries(rule ?? {})) if (typeof choice === "object" && choice.band === id) out.push(`construction.edging.${role}.${side}`);
    }
  }
  return out;
}

/** The edging rules with band `from` renamed `to`. */
export function renameEdgingBand<T extends { edging?: CompanyProfileInput["construction"]["edging"] }>(construction: T, from: string, to: string): T {
  if (!construction.edging) return construction;
  const edging = Object.fromEntries(Object.entries(construction.edging).map(([role, rule]) => [role, rule && Object.fromEntries(
    Object.entries(rule).map(([side, choice]) => [side, typeof choice === "object" && choice.band === from ? { band: to } : choice]),
  )]));
  return { ...construction, edging };
}

/** The construction setting keys that hold a reference of each kind. */
export const PROFILE_REFERENCE_KEYS = USES;

/** The next free rule id (`r1`, `r2`…), never reusing a number in use. */
export function freeRuleId(rules: readonly { id: string }[]): string {
  const used = rules.map((r) => /^r(\d+)$/.exec(r.id)).filter((m): m is RegExpExecArray => m !== null).map((m) => Number(m[1]));
  return `r${used.length ? Math.max(...used) + 1 : 1}`;
}

/** A rule of a pack: it ranks below the workshop's habits and own rules. */
export const isBaseRule = (r: { base?: string | undefined; changed?: boolean | undefined }): boolean => r.base !== undefined && !r.changed;

/**
 * Active rules in their order, at most `MAX_INTAKE_RULES`: with more, those of packs are left out first (the last
 * ones), then the workshop's oldest.
 */
export function activeRules<T extends { enabled?: boolean; base?: string | undefined; changed?: boolean | undefined }>(rules: readonly T[] | undefined): T[] {
  const on = (rules ?? []).filter((r) => r.enabled !== false);
  if (on.length <= MAX_INTAKE_RULES) return on;
  const own = on.filter((r) => !isBaseRule(r)).slice(-MAX_INTAKE_RULES);
  const keep = new Set<T>([...own, ...on.filter(isBaseRule).slice(0, MAX_INTAKE_RULES - own.length)]);
  return on.filter((r) => keep.has(r));
}

/** A reference to a value in a text: `{key}`, or `{pack.key}` for a pack's. Global, with the key as its group. */
export const TOKEN_REFERENCE = /\{([a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)?)\}/g;

/** The keys a text refers to as `{key}`, in order, each once. */
export function tokensIn(text: string): string[] {
  return [...new Set([...text.matchAll(TOKEN_REFERENCE)].map((m) => m[1]!))];
}
