import { DESIGN_V1_VERSION, parseProfile, type CompanyProfile, type CompanyProfileInput, type Design } from "@timbr/engine";
import { complete } from "./adapters.ts";
import {
  abortable, boardsText, Cancelled, DEFAULT_MAX_REPAIRS, DESIGN_DESCRIPTION, normalisePath, problemLines, uncertainPaths, rulesText, validateProposal,
  type DrawingImage, type IntakeAttempt, type IntakeProblem, type IntakeProgress,
} from "./intake.ts";
import { ProviderError, type ContentPart, type ProviderConfig, type Transport } from "./types.ts";

/**
 * Document extraction for the library: a past quote, invoice or drawing becomes a proposal for a library job
 * (metadata, prices, dimensions and, when the document shows enough, a design); a supplier price list becomes a list
 * of priced items. Like drawing intake, answers are validated (schema, and the engine for a design) and problems are
 * sent back for a corrected answer a limited number of times. The model never sets a price used by the engine:
 * prices read here are facts about past work or a supplier's offer, reviewed by a person.
 */

export const MAX_TEXT = 12_000;
const MAX_TOKENS = 4096;
const REPAIR_TEMPERATURE = 0.3;

/* ---------- lenient values ---------- */

/** A number from a model: 1234.5, "1'234.50", "1 234,50", "CHF 1’234.–". Null when there is none. */
export function parseAmount(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  let s = v.replace(/[^\d.,'’\s-]/g, "").replace(/[\s'’]/g, "").replace(/[.,]-+$/, "").replace(/-+$/, "");
  if (!/\d/.test(s)) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) {
    // "1.234,50" or "1234,5": the comma is the decimal mark when 1–2 digits follow it.
    s = /,\d{1,2}$/.test(s) ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else {
    s = s.replace(/,/g, "");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** A date as YYYY-MM-DD from "2025-03-14", "14.03.2025", "14/03/2025". Null otherwise. */
export function parseDate(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  let y: number, mo: number, d: number;
  if (m) [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  else if ((m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(s))) [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  else return null;
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > 2200) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const strings = (v: unknown, max = 20): string[] =>
  (Array.isArray(v) ? v : typeof v === "string" ? [v] : []).filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim()).slice(0, max);
const positive = (v: unknown): number | null => {
  const n = parseAmount(v);
  return n !== null && n > 0 ? n : null;
};
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/* ---------- shared loop ---------- */

interface LoopOptions {
  transport: Transport;
  provider: ProviderConfig;
  model: string;
  maxRepairs?: number;
  signal?: AbortSignal;
  onProgress?: (p: IntakeProgress) => void;
  now?: () => number;
}

type Check<T> = { ok: true; value: T } | { ok: false; problems: IntakeProblem[]; partial?: T };
type LoopResult<T> =
  | { status: "ok"; value: T; attempts: IntakeAttempt[] }
  | { status: "invalid"; problems: IntakeProblem[]; partial: T | undefined; attempts: IntakeAttempt[] }
  | { status: "provider_error"; error: string; attempts: IntakeAttempt[] }
  | { status: "cancelled"; attempts: IntakeAttempt[] };

const NOT_JSON: IntakeProblem = { path: "", code: "not_json", message: "the answer is not a JSON object" };

function repairRequest(previous: string, problems: readonly IntakeProblem[]): string {
  return [
    `Your previous answer was rejected by the software. Problems (path · code · message):\n${problemLines(problems)}`,
    `Your previous answer:\n${previous.slice(0, 8000)}`,
    "Look at the document again, fix every problem listed, and return the complete corrected JSON object. Use null for a value the document does not give.",
  ].join("\n\n");
}

async function repairLoop<T>(o: LoopOptions, system: string, content: ContentPart[], check: (data: unknown) => Check<T>): Promise<LoopResult<T>> {
  const maxAttempts = 1 + Math.max(0, o.maxRepairs ?? DEFAULT_MAX_REPAIRS);
  const now = o.now ?? (() => Date.now());
  const attempts: IntakeAttempt[] = [];
  let previous = "";
  let problems: IntakeProblem[] = [];
  let partial: T | undefined;
  for (let n = 1; n <= maxAttempts; n++) {
    if (o.signal?.aborted) return { status: "cancelled", attempts };
    o.onProgress?.({ attempt: n, maxAttempts, correcting: problems });
    const turn: ContentPart[] = n === 1 ? content : [...content.filter((c) => c.type === "image"), { type: "text", text: `${content.filter((c) => c.type === "text").map((c) => (c as { text: string }).text).join("\n\n")}\n\n${repairRequest(previous, problems)}` }];
    const started = now();
    let answer: { text: string; data?: unknown };
    try {
      answer = await abortable(
        complete(o.transport, o.provider, { model: o.model, system, json: true, maxTokens: MAX_TOKENS, temperature: n === 1 ? 0 : REPAIR_TEMPERATURE, content: turn }),
        o.signal,
      );
    } catch (e) {
      if (e instanceof Cancelled) return { status: "cancelled", attempts };
      if (e instanceof ProviderError && e.answer !== undefined) answer = { text: e.answer };
      else {
        attempts.push({ number: n, text: "", ms: now() - started, problems: [] });
        return { status: "provider_error", error: e instanceof Error ? e.message : String(e), attempts };
      }
    }
    const attempt: IntakeAttempt = { number: n, text: answer.text, ms: now() - started, problems: [] };
    attempts.push(attempt);
    if (answer.data === undefined || !isObject(answer.data)) {
      problems = [NOT_JSON];
    } else {
      const c = check(answer.data);
      if (c.ok) return { status: "ok", value: c.value, attempts };
      problems = c.problems;
      if (c.partial !== undefined) partial = c.partial;
    }
    attempt.problems = problems;
    previous = answer.text;
  }
  return { status: "invalid", problems, partial, attempts };
}

/* ---------- past jobs ---------- */

export const JOB_DOCUMENT_KINDS = ["quote", "invoice", "drawing", "other"] as const;
export type JobDocumentKind = (typeof JOB_DOCUMENT_KINDS)[number];

/** Fields of a job proposal the reviewer may see marked as uncertain. */
export const JOB_FIELDS = ["title", "customer", "date", "currency", "priceNet", "priceGross", "cost", "dimensions"] as const;
export type JobField = (typeof JOB_FIELDS)[number];

export interface JobProposal {
  kind: JobDocumentKind;
  title: string | null;
  customer: string | null;
  /** YYYY-MM-DD */
  date: string | null;
  currency: string | null;
  /** Total excluding VAT, as written in the document. */
  priceNet: number | null;
  /** Total including VAT. */
  priceGross: number | null;
  /** Production cost, when the document states one (rare). */
  cost: number | null;
  /** Outside size of the main piece in mm. */
  dimensions: { width: number; height: number; depth: number | null } | null;
  tags: string[];
}

export type JobExtractionResult =
  | {
      status: "ok";
      job: JobProposal;
      /** The design the engine accepted, or null when the document had none or it was never accepted. */
      design: Design | null;
      /** Problems of a proposed design that was never accepted (the design was dropped). */
      designProblems: IntakeProblem[];
      notes: string[];
      /** Job fields the model marked as uncertain. */
      uncertainFields: JobField[];
      /** Design paths the model marked as uncertain (`cabinets.0.depth`). */
      uncertainDesign: string[];
      attempts: IntakeAttempt[];
    }
  | { status: "invalid"; problems: IntakeProblem[]; attempts: IntakeAttempt[] }
  | { status: "provider_error"; error: string; attempts: IntakeAttempt[] }
  | { status: "cancelled"; attempts: IntakeAttempt[] };

export interface JobExtractionOptions extends LoopOptions {
  /** Text of the documents (PDF text layer, CSV…), already joined; cut at `MAX_TEXT`. */
  text?: string;
  /** A drawing or a scanned page; only the first is sent (needs a vision route). */
  images?: readonly DrawingImage[];
  fileNames: readonly string[];
  profile: CompanyProfileInput | CompanyProfile;
}

const JOB_ANSWER = `Answer with ONE JSON object and nothing else:
{
  "kind": "quote",              // "quote", "invoice", "drawing" or "other"
  "title": "Oak sideboard, 3 doors", // short name of the job or furniture
  "customer": "…",              // customer name, or null
  "date": "2025-03-14",         // date of the document as YYYY-MM-DD, or null
  "currency": "CHF",            // currency of the amounts, or null
  "priceNet": 3150.00,          // total price EXCLUDING VAT, or null
  "priceGross": 3405.15,        // total price INCLUDING VAT, or null
  "cost": null,                 // production cost only if the document states it, else null
  "dimensions": {"width": 1800, "height": 900, "depth": 450}, // outside size in mm of the main piece, or null
  "tags": ["sideboard", "oak"], // up to 5 lowercase words: furniture type, material, room
  "design": { …the design object… } or null, // only when the document shows the furniture's structure
  "notes": ["short sentences for the person who checks your reading"],
  "uncertain": ["priceNet", "design.cabinets.0.depth"] // fields or design paths you guessed
}
Use null for anything the document does not say. Never compute a price: copy the amounts written in the document.`;

/** System prompt for reading a past job's documents. */
export function jobSystemPrompt(profileInput: CompanyProfileInput | CompanyProfile): string {
  const profile = parseProfile(profileInput as CompanyProfileInput);
  return [
    "You read documents of a joinery workshop's past jobs (quotes, invoices, order confirmations, drawings of panel furniture) and extract facts for the workshop's library of past jobs. The workshop's software computes parts and prices itself; you only report what the documents say.",
    `When the documents show the furniture's structure (columns, doors, drawers, shelves), also describe it as a design.\n\n${DESIGN_DESCRIPTION}`,
    rulesText(profile.dimensionSystem),
    boardsText(profile),
    JOB_ANSWER,
  ].join("\n\n");
}

/** User-turn text for a job: the file names and the documents' text. */
export function jobUserText(fileNames: readonly string[], text: string | undefined): string {
  const body = (text ?? "").trim();
  return [
    `Files: ${fileNames.join(", ") || "—"}`,
    body ? `Text of the documents:\n<<<\n${body.slice(0, MAX_TEXT)}${body.length > MAX_TEXT ? "\n[…cut]" : ""}\n>>>` : "The documents have no text layer: read the image.",
    "Extract the job as the JSON object.",
  ].join("\n\n");
}

const DESIGN_PREFIX = /^design\./;

/** Reads a job's documents into a proposal; the design, when there is one, must pass the engine. */
export async function runJobExtraction(o: JobExtractionOptions): Promise<JobExtractionResult> {
  const profile = parseProfile(o.profile as CompanyProfileInput);
  const system = jobSystemPrompt(profile);
  const content: ContentPart[] = [...(o.images ?? []).slice(0, 1), { type: "text", text: jobUserText(o.fileNames, o.text) }];

  type Value = { job: JobProposal; design: Design | null; answer: unknown; notes: string[]; uncertain: string[] };
  const r = await repairLoop<Value>(o, system, content, (data) => {
    const d = data as Record<string, unknown>;
    const kind = (JOB_DOCUMENT_KINDS as readonly string[]).includes(String(d.kind)) ? (d.kind as JobDocumentKind) : "other";
    const dims = isObject(d.dimensions) ? d.dimensions : null;
    const width = dims ? positive(dims.width) : null;
    const height = dims ? positive(dims.height) : null;
    const job: JobProposal = {
      kind,
      title: str(d.title),
      customer: str(d.customer),
      date: parseDate(d.date),
      currency: str(d.currency)?.toUpperCase().slice(0, 3) ?? null,
      priceNet: positive(d.priceNet),
      priceGross: positive(d.priceGross),
      cost: positive(d.cost),
      dimensions: width && height ? { width, height, depth: dims ? positive(dims.depth) : null } : null,
      tags: [...new Set(strings(d.tags, 5).map((t) => t.toLowerCase()))],
    };
    const notes = strings(d.notes);
    const uncertain = strings(d.uncertain, 100).map((p) => p.trim());
    let design: unknown = d.design ?? null;
    if (isObject(design) && !("schemaVersion" in design) && "cabinets" in design) design = { schemaVersion: DESIGN_V1_VERSION, ...design };
    if (design === null || !isObject(design)) return { ok: true, value: { job, design: null, answer: null, notes, uncertain } };
    const v = validateProposal(design, profile);
    if (v.design) return { ok: true, value: { job, design: v.design, answer: design, notes, uncertain } };
    const problems = v.problems.map((p) => ({ ...p, path: p.path ? `design.${p.path}` : "design" }));
    return { ok: false, problems, partial: { job, design: null, answer: null, notes, uncertain } };
  });

  if (r.status === "provider_error" || r.status === "cancelled") return r;
  const value = r.status === "ok" ? r.value : r.partial;
  if (!value) return { status: "invalid", problems: r.status === "invalid" ? r.problems : [], attempts: r.attempts };
  const designProblems = r.status === "invalid" ? r.problems : [];
  const uncertainFields = [...new Set(value.uncertain.filter((p): p is JobField => (JOB_FIELDS as readonly string[]).includes(p)))];
  const uncertainDesign = value.design
    ? uncertainPaths(value.answer, value.design, value.uncertain.filter((p) => DESIGN_PREFIX.test(p) || p.startsWith("cabinets")).map((p) => normalisePath(p.replace(DESIGN_PREFIX, ""))))
    : [];
  return { status: "ok", job: value.job, design: value.design, designProblems, notes: value.notes, uncertainFields, uncertainDesign, attempts: r.attempts };
}

/* ---------- price lists ---------- */

export const PRICE_CATEGORIES = ["board", "edge_band", "hardware", "other"] as const;
export type PriceCategory = (typeof PRICE_CATEGORIES)[number];
export const PRICE_UNITS = ["sheet", "m2", "m", "piece", "pair", "pack", "other"] as const;
export type PriceUnit = (typeof PRICE_UNITS)[number];

export interface PriceItem {
  ref: string | null;
  name: string;
  category: PriceCategory;
  thickness: number | null;
  price: number;
  unit: PriceUnit;
  packSize: number | null;
}

export interface PriceListProposal {
  supplier: string | null;
  currency: string | null;
  items: PriceItem[];
  notes: string[];
}

export type PriceListResult =
  | ({ status: "ok"; attempts: IntakeAttempt[] } & PriceListProposal)
  | { status: "invalid"; problems: IntakeProblem[]; attempts: IntakeAttempt[] }
  | { status: "provider_error"; error: string; attempts: IntakeAttempt[] }
  | { status: "cancelled"; attempts: IntakeAttempt[] };

export interface PriceListOptions extends LoopOptions {
  text: string;
  fileName: string;
  profile: CompanyProfileInput | CompanyProfile;
}

const PRICE_ANSWER = `Answer with ONE JSON object and nothing else:
{
  "supplier": "…",          // supplier name, or null
  "currency": "CHF",        // currency of the prices, or null
  "items": [
    {
      "ref": "W1000 ST9",   // supplier's article number or decor code, or null
      "name": "Premium white chipboard 19 mm",
      "category": "board",  // "board", "edge_band", "hardware" or "other"
      "thickness": 19,      // mm, or null
      "price": 81.5,        // the price as written (excluding VAT), a number
      "unit": "sheet",      // "sheet", "m2", "m", "piece", "pair", "pack" or "other"
      "packSize": null      // pieces per pack when unit is "pack", else null
    }
  ],
  "notes": ["short remarks for the person who checks the list"]
}
List only lines that have a price. Copy prices; never compute them.`;

/** The workshop's priced items, so the model looks for their lines first. */
function itemsText(profile: CompanyProfile): string {
  const lines = [
    ...profile.boards.map((b) => `- board "${b.id}": ${b.name}${b.supplierRef ? `, ref ${b.supplierRef}` : ""}, ${b.thickness} mm`),
    ...profile.edgeBands.map((e) => `- edge band "${e.id}": ${e.name}, ${e.thickness} mm`),
    ...profile.hardware.map((h) => `- hardware "${h.id}": ${h.name}${h.supplierRef ? `, ref ${h.supplierRef}` : ""}`),
  ];
  return `Items this workshop buys (extract their lines first; other priced lines may follow):\n${lines.join("\n")}`;
}

export function priceListSystemPrompt(profileInput: CompanyProfileInput | CompanyProfile): string {
  const profile = parseProfile(profileInput as CompanyProfileInput);
  return [
    "You read supplier price lists (boards, edge bands, hardware) for a joinery workshop and list the priced items as JSON. The workshop reviews every line before using a price.",
    itemsText(profile),
    PRICE_ANSWER,
  ].join("\n\n");
}

/** One item of an answer, or null when it has no usable price or name. */
export function priceItem(v: unknown): PriceItem | null {
  if (!isObject(v)) return null;
  const price = positive(v.price);
  const ref = str(v.ref);
  const name = str(v.name) ?? ref;
  if (price === null || !name) return null;
  const category = (PRICE_CATEGORIES as readonly string[]).includes(String(v.category)) ? (v.category as PriceCategory) : "other";
  const rawUnit = String(v.unit ?? "").toLowerCase().replace(/[²\s]/g, (c) => (c === "²" ? "2" : ""));
  const unit = (PRICE_UNITS as readonly string[]).includes(rawUnit) ? (rawUnit as PriceUnit) : rawUnit === "sqm" ? "m2" : rawUnit === "pc" || rawUnit === "pcs" || rawUnit === "stk" ? "piece" : "other";
  return { ref, name, category, thickness: positive(v.thickness), price, unit, packSize: positive(v.packSize) };
}

/** Reads a supplier price list into priced items. */
export async function runPriceListExtraction(o: PriceListOptions): Promise<PriceListResult> {
  const system = priceListSystemPrompt(o.profile);
  const text = o.text.trim();
  const content: ContentPart[] = [{
    type: "text",
    text: `File: ${o.fileName}\n\nPrice list:\n<<<\n${text.slice(0, MAX_TEXT)}${text.length > MAX_TEXT ? "\n[…cut]" : ""}\n>>>\n\nList the priced items as the JSON object.`,
  }];
  const r = await repairLoop<PriceListProposal>(o, system, content, (data) => {
    const d = data as Record<string, unknown>;
    if (!Array.isArray(d.items)) return { ok: false, problems: [{ path: "items", code: "invalid_type", message: "\"items\" must be a list of priced lines", params: { expected: "array" } }] };
    const items = d.items.map(priceItem).filter((x): x is PriceItem => x !== null);
    if (d.items.length > 0 && items.length === 0) {
      return { ok: false, problems: [{ path: "items", code: "no_prices", message: "no item has both a name and a price as a number" }] };
    }
    return { ok: true, value: { supplier: str(d.supplier), currency: str(d.currency)?.toUpperCase().slice(0, 3) ?? null, items, notes: strings(d.notes) } };
  });
  if (r.status === "ok") return { status: "ok", attempts: r.attempts, ...r.value };
  if (r.status === "invalid") return { status: "invalid", problems: r.problems, attempts: r.attempts };
  return r;
}
