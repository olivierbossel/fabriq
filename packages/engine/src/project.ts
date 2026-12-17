import { z } from "zod";
import { createBuild, type Build, type BuildOptions } from "./build.ts";
import { computeCost, type CostLine } from "./cost.ts";
import { CabinetSchema, HandleRefSchema, MaterialsSchema, SUPPORTED_SCHEMA_VERSION, TrimsSchema, type Design, type DesignInput, type Placement, type Trim } from "./design.ts";
import { fillersOf, liftTrims, renameTrims } from "./trims.ts";

type CabinetInputOf = DesignInput["cabinets"][number];
import { DESIGN_V1_VERSION, type DesignV1Input } from "./design-v1.ts";
import { deriveParts } from "./engine.ts";
import { EngineInputError, type InputIssue } from "./errors.ts";
import type { EngineMessage } from "./messages.ts";
import { migrateDesign } from "./migrate.ts";
import { nestingInput, nestingKey, nestParts } from "./nesting.ts";
import { parseDesign, parseProfile } from "./normalize.ts";
import { computePrice, findChannel, findMarket, type Price } from "./price.ts";
import { CuttingPrioritySchema, MaxRecutsSchema, type CompanyProfile, type CompanyProfileInput, type Market } from "./profile.ts";
import type { Quote, QuoteOptions } from "./quote.ts";
import { fromMinor, toMinor } from "./money.ts";
import { ENGINE_VERSION } from "./version.ts";

/**
 * Project design, version 3: a project holds one or more meubles (pieces of furniture), each with its own name,
 * cabinets, defaults and source drawing. A meuble is exactly a version 2 design (`meubleDesign`), so derivation,
 * layout, machining, the edit operations and the editor work on one meuble at a time; the whole project is built by
 * putting every meuble's cabinets side by side (`flattenProject`).
 *
 * Design paths inside a project are prefixed by the meuble id: `m_1/c1/col0/sec1/shelf0` (`meublePath`).
 *
 * Version 1 and 2 designs migrate to one meuble named after the project, with the id `m_1` (deterministic, so the same
 * stored design always gives the same id and the scene can key its placement by it).
 */

export const PROJECT_SCHEMA_VERSION = 3 as const;
/** The id of the single meuble a version 1 or 2 design migrates to. */
export const LEGACY_MEUBLE_ID = "m_1";
/** The most meubles a project holds (keys ⌥⌘1–9 reach the first nine). */
export const MAX_MEUBLES = 24;
/** Space left between meubles laid out side by side (whole-project build, thumbnail). */
export const MEUBLE_GAP = 400;

const IdSchema = z.string().min(1).max(64).regex(/^[^/]+$/, { message: "may not contain /" });

export const MeubleSchema = z.object({
  id: IdSchema,
  name: z.string().trim().min(1).max(200),
  /** Defaults of this meuble, between its cabinets and the project's defaults. */
  defaults: z.object({ materials: MaterialsSchema.optional(), handle: HandleRefSchema.optional() }).optional(),
  /** SHA-256 of the drawing the meuble was read from (an asset of the project). */
  sourceAssetSha: z.string().regex(/^[0-9a-f]{64}$/).optional(),
  cabinets: z.array(CabinetSchema).min(1),
  /** The pieces of the meuble that belong to no cabinet: fascias and fillers. */
  trims: TrimsSchema.optional(),
});
export type Meuble = z.infer<typeof MeubleSchema>;
export type MeubleInput = z.input<typeof MeubleSchema>;

export const ProjectDesignSchema = z.object({
  schemaVersion: z.literal(PROJECT_SCHEMA_VERSION),
  /** Defaults of the whole project, between the meubles and the company profile. */
  defaults: z.object({ materials: MaterialsSchema.optional(), handle: HandleRefSchema.optional() }).optional(),
  /** How this project's sheets are cut, where it differs from the workshop's settings. */
  cutting: z.object({ maxRecuts: MaxRecutsSchema.optional(), priority: CuttingPrioritySchema.optional() }).optional(),
  meubles: z.array(MeubleSchema).min(1).max(MAX_MEUBLES),
});
export type ProjectDesign = z.infer<typeof ProjectDesignSchema>;
/** A project design being edited (not validated: a meuble may be invalid while it is edited). */
export type ProjectDesignInput = z.input<typeof ProjectDesignSchema>;

/** Whether a stored design is a version 3 project design. */
export function isProjectDesign(input: unknown): input is ProjectDesignInput {
  return (input as { schemaVersion?: unknown } | null)?.schemaVersion === PROJECT_SCHEMA_VERSION;
}

/* Migration ------------------------------------------------------------------------------------- */

/**
 * Any stored design (version 1, 2 or 3) as a version 3 project design. Pure and total: version 1 is migrated to 2
 * first; a version 2 design becomes one meuble `m_1` named `name` holding all its cabinets, its defaults staying the
 * project's. Nothing is validated (a design being edited may be invalid); a version 3 design is returned as it is.
 * Unknown versions are returned unchanged inside one meuble only when they have cabinets; otherwise the input is
 * returned as it is, so that parsing reports the unsupported version.
 */
export function migrateProjectDesign(stored: unknown, name: string): ProjectDesignInput {
  const v = (stored as { schemaVersion?: unknown } | null)?.schemaVersion;
  if (v === PROJECT_SCHEMA_VERSION) {
    // Meubles written before trims carry their fillers and fascias on the cabinets.
    const p = stored as ProjectDesignInput;
    if (!Array.isArray(p.meubles)) return p;
    const meubles = p.meubles.map((m) => liftTrims(m));
    return meubles.some((m, i) => m !== p.meubles[i]) ? { ...p, meubles } : p;
  }
  if (v !== DESIGN_V1_VERSION && v !== SUPPORTED_SCHEMA_VERSION) return stored as ProjectDesignInput;
  const d = liftTrims((v === DESIGN_V1_VERSION ? migrateDesign(stored as DesignV1Input) : stored) as DesignInput);
  const meuble: MeubleInput = { id: LEGACY_MEUBLE_ID, name: meubleName(name), cabinets: d.cabinets ?? [] };
  if (d.trims?.length) meuble.trims = d.trims;
  return d.defaults ? { schemaVersion: PROJECT_SCHEMA_VERSION, defaults: d.defaults, meubles: [meuble] } : { schemaVersion: PROJECT_SCHEMA_VERSION, meubles: [meuble] };
}

/** A usable meuble name (trimmed, not empty, at most 200 characters). */
export function meubleName(name: string, fallback = "Meuble"): string {
  const n = name.trim().slice(0, 200);
  return n || fallback;
}

/* Reading one meuble ---------------------------------------------------------------------------- */

const meubleDesigns = new WeakMap<object, Map<string, DesignInput>>();

/** The defaults a meuble's cabinets inherit: the meuble's over the project's (materials slot by slot). */
function mergedDefaults(p: Pick<ProjectDesignInput, "defaults">, m: Pick<MeubleInput, "defaults">): DesignInput["defaults"] {
  const a = p.defaults;
  const b = m.defaults;
  if (!a) return b;
  if (!b) return a;
  const materials = a.materials || b.materials ? { ...a.materials, ...b.materials } : undefined;
  const handle = b.handle ?? a.handle;
  return { ...(materials ? { materials } : {}), ...(handle ? { handle } : {}) };
}

/**
 * One meuble as a version 2 design (the project's defaults under the meuble's). The same object for the same project
 * object and meuble, so an editor keyed by identity keeps its state across undo. Throws when there is no such meuble.
 */
export function meubleDesign(project: ProjectDesignInput, meubleId: string): DesignInput {
  let byId = meubleDesigns.get(project);
  if (!byId) meubleDesigns.set(project, (byId = new Map()));
  const known = byId.get(meubleId);
  if (known) return known;
  const m = project.meubles.find((x) => x.id === meubleId);
  if (!m) throw new Error(`no meuble ${meubleId}`);
  const defaults = mergedDefaults(project, m);
  const d: DesignInput = { schemaVersion: SUPPORTED_SCHEMA_VERSION, ...(defaults ? { defaults } : {}), cabinets: m.cabinets, ...(m.trims ? { trims: m.trims } : {}) };
  byId.set(meubleId, d);
  return d;
}

/** The meuble with this id, or the first one. */
export function meubleOf(project: Pick<ProjectDesignInput, "meubles">, meubleId: string | null | undefined): MeubleInput {
  return project.meubles.find((m) => m.id === meubleId) ?? project.meubles[0]!;
}

/** A design path of a meuble as a path of the project: `m_1/c1/col0/…`. */
export const meublePath = (meubleId: string, path: string) => `${meubleId}/${path}`;

/** The meuble id and the meuble's own path of a project path. */
export function splitMeublePath(path: string): { meubleId: string; path: string } {
  const i = path.indexOf("/");
  return i < 0 ? { meubleId: path, path: "" } : { meubleId: path.slice(0, i), path: path.slice(i + 1) };
}

/* Edits ----------------------------------------------------------------------------------------- */

/**
 * The project with one meuble's design replaced (cabinets and defaults; the defaults it inherited from the project
 * are kept as the meuble's own only when they differ). Returns the project unchanged when nothing changed.
 */
export function withMeubleDesign(project: ProjectDesignInput, meubleId: string, design: DesignInput): ProjectDesignInput {
  const i = project.meubles.findIndex((m) => m.id === meubleId);
  if (i < 0) return project;
  const before = meubleDesign(project, meubleId);
  if (before === design) return project;
  const m = project.meubles[i]!;
  const { defaults: _old, ...rest } = m;
  const own = JSON.stringify(design.defaults) === JSON.stringify(project.defaults) ? undefined : design.defaults;
  const { trims: _trims, ...base } = rest;
  const next: MeubleInput = { ...base, ...(own ? { defaults: own } : {}), cabinets: design.cabinets, ...(design.trims?.length ? { trims: design.trims } : {}) };
  const out: ProjectDesignInput = { ...project, meubles: project.meubles.map((x, k) => (k === i ? next : x)) };
  // The meuble's design is the one given: the editor gets its own object back.
  meubleDesigns.set(out, new Map([[meubleId, design]]));
  return out;
}

const ID_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";

/** A new meuble id (`m_` + 8 base-36 characters) not used in the project. */
export function newMeubleId(project: Pick<ProjectDesignInput, "meubles"> | null, random: () => number = Math.random): string {
  const used = new Set(project?.meubles.map((m) => m.id) ?? []);
  for (;;) {
    let id = "m_";
    for (let i = 0; i < 8; i++) id += ID_CHARS[Math.floor(random() * ID_CHARS.length) % ID_CHARS.length];
    if (!used.has(id)) return id;
  }
}

/** A name not used by another meuble: `name`, then `name 2`, `name 3`… */
export function freeMeubleName(project: Pick<ProjectDesignInput, "meubles">, name: string, except?: string): string {
  const base = meubleName(name);
  const used = new Set(project.meubles.filter((m) => m.id !== except).map((m) => m.name.trim().toLowerCase()));
  if (!used.has(base.toLowerCase())) return base;
  const stem = base.replace(/\s+\d+$/, "");
  for (let n = 2; ; n++) {
    const candidate = `${stem} ${n}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}

/** A project of one meuble from a version 1 or 2 design (a drawing read, a template, a library job). */
export function projectOf(design: DesignInput | DesignV1Input, name: string, opts: { id?: string; sourceAssetSha?: string } = {}): ProjectDesignInput {
  const p = migrateProjectDesign(design, name);
  if (!opts.id && !opts.sourceAssetSha) return p;
  return { ...p, meubles: p.meubles.map((m) => ({ ...m, ...(opts.id ? { id: opts.id } : {}), ...(opts.sourceAssetSha ? { sourceAssetSha: opts.sourceAssetSha } : {}) })) };
}

/**
 * Adds a meuble made of a design (version 1 or 2): its cabinets, and its defaults as the meuble's own. Returns the new
 * project and the meuble's id. The name is made unique among the project's meubles.
 */
export function addMeuble(project: ProjectDesignInput, design: DesignInput | DesignV1Input, name: string, opts: { id?: string; sourceAssetSha?: string } = {}): { project: ProjectDesignInput; id: string } {
  if (project.meubles.length >= MAX_MEUBLES) throw new EngineInputError("too many meubles", [{ path: "meubles", message: `at most ${MAX_MEUBLES} meubles`, code: "too_many_meubles", params: { max: MAX_MEUBLES } }]);
  const d = ((design as { schemaVersion?: unknown }).schemaVersion === DESIGN_V1_VERSION ? migrateDesign(design as DesignV1Input) : design) as DesignInput;
  const id = opts.id ?? newMeubleId(project);
  const lifted = liftTrims(d);
  const m: MeubleInput = { id, name: freeMeubleName(project, name), cabinets: lifted.cabinets };
  if (lifted.trims?.length) m.trims = lifted.trims;
  if (d.defaults) m.defaults = d.defaults;
  if (opts.sourceAssetSha) m.sourceAssetSha = opts.sourceAssetSha;
  return { project: { ...project, meubles: [...project.meubles, m] }, id };
}

/** A copy of a meuble after it, with a new id and the name "<name> 2". */
export function duplicateMeuble(project: ProjectDesignInput, meubleId: string, opts: { id?: string } = {}): { project: ProjectDesignInput; id: string } | null {
  const i = project.meubles.findIndex((m) => m.id === meubleId);
  if (i < 0 || project.meubles.length >= MAX_MEUBLES) return null;
  const src = project.meubles[i]!;
  const id = opts.id ?? newMeubleId(project);
  const copy: MeubleInput = { ...(JSON.parse(JSON.stringify(src)) as MeubleInput), id, name: freeMeubleName(project, `${src.name} 2`) };
  const meubles = [...project.meubles];
  meubles.splice(i + 1, 0, copy);
  return { project: { ...project, meubles }, id };
}

export function renameMeuble(project: ProjectDesignInput, meubleId: string, name: string): ProjectDesignInput {
  const n = name.trim();
  if (!n) return project;
  const target = project.meubles.find((m) => m.id === meubleId);
  if (!target || target.name === n) return project;
  return { ...project, meubles: project.meubles.map((m) => (m.id === meubleId ? { ...m, name: freeMeubleName(project, n, meubleId) } : m)) };
}

/** The project without the meuble; null when it is the last one (a project keeps at least one). */
export function removeMeuble(project: ProjectDesignInput, meubleId: string): ProjectDesignInput | null {
  if (project.meubles.length <= 1 || !project.meubles.some((m) => m.id === meubleId)) return null;
  return { ...project, meubles: project.meubles.filter((m) => m.id !== meubleId) };
}

/** Moves a meuble by one place (−1 earlier, +1 later); unchanged at the ends. */
export function moveMeuble(project: ProjectDesignInput, meubleId: string, by: -1 | 1): ProjectDesignInput {
  const i = project.meubles.findIndex((m) => m.id === meubleId);
  const j = i + by;
  if (i < 0 || j < 0 || j >= project.meubles.length) return project;
  const meubles = [...project.meubles];
  [meubles[i], meubles[j]] = [meubles[j]!, meubles[i]!];
  return { ...project, meubles };
}

/* Parsing --------------------------------------------------------------------------------------- */

/**
 * A stored design of any version as a valid version 3 project design (migrated first). Every meuble is validated as
 * a version 2 design; issue paths name the meuble (`meubles.1.cabinets.0.width`). Throws `EngineInputError`.
 */
export function parseProjectDesign(input: unknown, name = "Meuble"): ProjectDesign {
  const migrated = migrateProjectDesign(input, name);
  const version = (migrated as { schemaVersion?: unknown } | null)?.schemaVersion;
  if (version !== PROJECT_SCHEMA_VERSION) {
    throw new EngineInputError(`unsupported schema version ${String(version)} (supported: ${DESIGN_V1_VERSION} to ${PROJECT_SCHEMA_VERSION})`, [
      { path: "schemaVersion", message: "unsupported schema version", code: "unsupported_version", params: { version: String(version), supported: PROJECT_SCHEMA_VERSION } },
    ]);
  }
  const parsed = ProjectDesignSchema.safeParse(migrated);
  if (!parsed.success) {
    throw new EngineInputError("invalid design", parsed.error.issues.map((i) => ({ path: i.path.map(String).join("."), message: i.message, code: i.code })));
  }
  const issues: InputIssue[] = [];
  const ids = new Set<string>();
  parsed.data.meubles.forEach((m, i) => {
    if (ids.has(m.id)) issues.push({ path: `meubles.${i}.id`, message: `duplicate meuble id ${m.id}`, code: "duplicate_id", params: { id: m.id } });
    ids.add(m.id);
    try {
      parseDesign(meubleDesign(parsed.data, m.id));
    } catch (e) {
      if (!(e instanceof EngineInputError)) throw e;
      for (const issue of e.issues) issues.push({ ...issue, path: issue.path.startsWith("cabinets") ? `meubles.${i}.${issue.path}` : `meubles.${i}${issue.path ? `.${issue.path}` : ""}` });
    }
  });
  if (issues.length) throw new EngineInputError("invalid design", issues);
  return parsed.data;
}

/* Whole project --------------------------------------------------------------------------------- */

/** The flattened cabinet id of a meuble's cabinet: `<meuble position>.<cabinet id>`. */
export const flatCabinetId = (meubleIndex: number, cabinetId: string) => `${meubleIndex + 1}.${cabinetId}`;

/** Rough horizontal extent of a meuble's cabinets as the layout places them (x from its left, mm). */
function meubleExtent(cabinets: readonly CabinetInputOf[], trims: MeubleInput["trims"]): { minX: number; maxX: number; placements: Placement[] } {
  let cursor = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  const placements: Placement[] = [];
  for (const c of cabinets) {
    const { left, right } = fillersOf({ trims }, c.id);
    const p: Placement = c.placement ? { ...c.placement } : { x: cursor + left, y: 0 };
    const r = c.placement?.rotation ?? 0;
    if (!c.placement || (r === 0 && !c.placement.z)) cursor = p.x + c.width + right;
    // A turned cabinet's footprint along x: its depth (90°/270°) or its width (180°), on the side the turn puts it.
    const span = r === 90 || r === 270 ? c.depth : c.width;
    const lo = r === 180 || r === 90 ? p.x - span : p.x;
    minX = Math.min(minX, lo - (r === 0 ? left : 0));
    maxX = Math.max(maxX, lo + span + (r === 0 ? right : 0));
    placements.push(p);
  }
  if (!cabinets.length) return { minX: 0, maxX: 0, placements };
  return { minX, maxX, placements };
}

/**
 * The whole project as one version 2 design: every meuble's cabinets, side by side in meuble order with
 * `MEUBLE_GAP` between them (each cabinet gets an explicit placement), ids `<n>.<cabinet id>` and names
 * `<meuble> – <cabinet>` (the meuble's name alone for its only cabinet or one of the same name). A one-meuble project gives that meuble's design unchanged.
 */
export function flattenProject(project: ProjectDesignInput): DesignInput {
  if (project.meubles.length === 1) return meubleDesign(project, project.meubles[0]!.id);
  const cabinets: CabinetInputOf[] = [];
  const trims: Trim[] = [];
  let offset = 0;
  project.meubles.forEach((m, i) => {
    const ext = meubleExtent(m.cabinets, m.trims);
    const shift = offset - ext.minX;
    const defaults = m.defaults;
    m.cabinets.forEach((c, k) => {
      const p = ext.placements[k]!;
      // The meuble's name alone when the cabinet adds nothing to it (its only cabinet, or the same name).
      const own = c.name ?? c.id;
      const name = m.cabinets.length === 1 || own.trim().toLowerCase() === m.name.trim().toLowerCase() ? m.name : `${m.name} – ${own}`;
      const flat: CabinetInputOf = { ...c, id: flatCabinetId(i, c.id), name, placement: { ...p, x: p.x + shift } };
      // The meuble's own defaults move onto its cabinets (under their own materials and handle).
      if (defaults?.materials) flat.materials = { ...defaults.materials, ...c.materials };
      if (defaults?.handle && !c.handle) flat.handle = defaults.handle;
      cabinets.push(flat);
    });
    if (m.trims) trims.push(...renameTrims(m.trims, (id) => flatCabinetId(i, id), (id) => flatCabinetId(i, id)));
    offset += ext.maxX - ext.minX + MEUBLE_GAP;
  });
  return { schemaVersion: SUPPORTED_SCHEMA_VERSION, ...(project.defaults ? { defaults: project.defaults } : {}), cabinets, ...(trims.length ? { trims } : {}) };
}

/** The meuble a cabinet of the whole-project build belongs to (its id in a one-meuble project). */
export function meubleOfCabinet(project: Pick<ProjectDesignInput, "meubles">, cabinetId: string): MeubleInput | null {
  if (project.meubles.length === 1) return project.meubles[0]!.cabinets.some((c) => c.id === cabinetId) ? project.meubles[0]! : null;
  const dot = cabinetId.indexOf(".");
  const n = dot > 0 ? Number(cabinetId.slice(0, dot)) : NaN;
  return Number.isInteger(n) ? project.meubles[n - 1] ?? null : null;
}

export interface MeubleBuild {
  meubleId: string;
  name: string;
  build: Build;
}

export interface ProjectBuild {
  /** One build per meuble, in project order (no cutting plan). */
  meubles: MeubleBuild[];
  /** The whole project (`flattenProject`), with the cutting plan when asked for. */
  all: Build;
}

/** Every meuble's build and the whole project's. Throws `EngineInputError` (paths name the meuble) when one is invalid. */
export function createProjectBuild(project: ProjectDesignInput | unknown, profileInput: CompanyProfileInput | CompanyProfile, opts: BuildOptions & { name?: string } = {}): ProjectBuild {
  const p = parseProjectDesign(project, opts.name);
  const profile = parseProfile(profileInput as CompanyProfileInput);
  const meubles = p.meubles.map((m, i) => {
    try {
      return { meubleId: m.id, name: m.name, build: createBuild(meubleDesign(p, m.id), profile, { nesting: false }) };
    } catch (e) {
      if (e instanceof EngineInputError) throw new EngineInputError(e.message, e.issues.map((x) => ({ ...x, path: `meubles.${i}.${x.path}` })));
      throw e;
    }
  });
  const all = createBuild(flattenProject(p), profile, { cutting: p.cutting, ...(opts.nesting === undefined ? {} : { nesting: opts.nesting }) });
  return { meubles, all };
}

/* Quote ----------------------------------------------------------------------------------------- */

/** One meuble's line of a project quote: priced on its own (its own cutting plan). */
export interface QuoteLine {
  meubleId: string;
  name: string;
  /** Null when the meuble is not manufacturable. */
  price: Price | null;
  totalCost: number;
  costLines: CostLine[];
  messages: EngineMessage[];
  manufacturable: boolean;
}

/** A quote of a whole project: the snapshot fields of a `Quote` for the whole project, plus one line per meuble. */
export interface ProjectQuote extends Omit<Quote, "design" | "price"> {
  design: ProjectDesignInput;
  lines: QuoteLine[];
  /** The sum of the lines (net, VAT and gross added); null when any meuble is not manufacturable. */
  price: Price | null;
}

function deepFreeze<T>(o: T): T {
  if (o && typeof o === "object" && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}

/** Adds prices of the same market: each amount in minor units, so the total is exactly the sum of the lines. */
export function sumPrices(prices: readonly Price[], market: Pick<Market, "currency" | "vatRate">): Price {
  const add = (k: "net" | "vat" | "gross") => fromMinor(prices.reduce((s, p) => s + toMinor(p[k]), 0));
  return { currency: market.currency, net: add("net"), vat: add("vat"), vatRate: market.vatRate, gross: add("gross") };
}

/**
 * Project design → one priced line per meuble and their total, as one frozen snapshot. The whole-project fields
 * (parts, hardware, messages, cost lines, cutting plan) are those of the flattened design; each line is the meuble
 * priced alone.
 */
export function createProjectQuote(project: ProjectDesignInput | unknown, profileInput: CompanyProfileInput | CompanyProfile, opts: QuoteOptions & { name?: string }): ProjectQuote {
  const p = parseProjectDesign(project, opts.name);
  const profile = parseProfile(profileInput as CompanyProfileInput);
  const market = findMarket(profile, opts.market);
  const coefficient = findChannel(profile, opts.channel);
  const priceOf = (design: DesignInput) => {
    const d = deriveParts(design, profile);
    const input = nestingInput(d.parts, profile, p.cutting);
    const key = nestingKey(input);
    const found = opts.nesting ? opts.nesting(input, key) : nestParts(input);
    const nesting = found && found.key === key ? found : null;
    const cost = computeCost(d, profile, nesting);
    return { d, cost, nesting, price: d.manufacturable ? computePrice(cost.total, coefficient, market) : null };
  };
  const lines: QuoteLine[] = p.meubles.map((m) => {
    const r = priceOf(meubleDesign(p, m.id));
    return { meubleId: m.id, name: m.name, price: r.price, totalCost: r.cost.total, costLines: r.cost.lines, messages: r.d.messages, manufacturable: r.d.manufacturable };
  });
  const whole = priceOf(flattenProject(p));
  const priced = lines.every((l) => l.price !== null);
  return deepFreeze({
    createdAt: new Date(opts.now).toISOString(),
    engineVersion: ENGINE_VERSION,
    profileId: profile.id,
    profileVersion: profile.version,
    market: JSON.parse(JSON.stringify(market)) as Market,
    channel: opts.channel,
    coefficient,
    design: JSON.parse(JSON.stringify(p)) as ProjectDesignInput,
    cabinets: whole.d.cabinets,
    parts: whole.d.parts,
    hardware: whole.d.hardware,
    messages: whole.d.messages,
    manufacturable: lines.every((l) => l.manufacturable),
    costCurrency: whole.cost.currency,
    costLines: whole.cost.lines,
    totalCost: lines.reduce((s, l) => s + l.totalCost, 0),
    weightKg: whole.cost.weightKg,
    nesting: whole.nesting,
    lines,
    price: priced ? sumPrices(lines.map((l) => l.price!), market) : null,
    requiresReview: !lines.every((l) => l.manufacturable),
  });
}

/**
 * The lines of any stored quote: a project quote's own, or one line for a quote made before projects had several
 * meubles (named `name`).
 */
export function quoteLines(q: Quote | ProjectQuote, name: string): QuoteLine[] {
  if ("lines" in q && Array.isArray(q.lines)) return q.lines;
  const old = q as Quote;
  return [{ meubleId: LEGACY_MEUBLE_ID, name, price: old.price, totalCost: old.totalCost, costLines: old.costLines, messages: old.messages, manufacturable: old.manufacturable }];
}

/** Narrowing helper for callers holding a parsed version 2 design. */
export type { Design as MeubleDesign };
