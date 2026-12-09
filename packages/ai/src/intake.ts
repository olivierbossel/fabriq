import {
  deriveParts, DESIGN_V1_VERSION, downgradeDesign, EngineInputError, migrateDesignPath, parseDesign, parseProfile,
  type AnyDesignInput, type CompanyProfile, type CompanyProfileInput, type Design, type InputIssue,
} from "@timbr/engine";
import { complete } from "./adapters.ts";
import { ProviderError, type ContentPart, type ProviderConfig, type Transport } from "./types.ts";

/**
 * Drawing intake: a drawing image goes to a vision model, which proposes a design.
 * The model answers in the simple version 1 shape (columns of stacked sections), which models read reliably from a
 * drawing; the engine validates it (issues name version 1 paths, which the model knows) and migrates it to version 2.
 * Its issues go back to the model for a corrected answer, a limited number of times.
 * The model never produces parts or prices: only the design, notes for the reviewer and the paths it guessed are kept.
 */

export type DrawingImage = Extract<ContentPart, { type: "image" }>;

/** A problem with an answer: an engine input issue, an overflow of given sizes, or an answer that is not JSON. */
export interface IntakeProblem {
  path: string;
  code: string;
  message: string;
  params?: Record<string, string | number | boolean>;
}

export interface IntakeAttempt {
  /** 1 for the first reading, 2 and up for repairs. */
  number: number;
  /** Raw answer text (empty when the request failed). */
  text: string;
  ms: number;
  problems: IntakeProblem[];
}

export type IntakeResult =
  | { status: "ok"; design: Design; notes: string[]; uncertain: string[]; attempts: IntakeAttempt[] }
  | { status: "invalid"; problems: IntakeProblem[]; attempts: IntakeAttempt[] }
  | { status: "provider_error"; error: string; attempts: IntakeAttempt[] }
  | { status: "cancelled"; attempts: IntakeAttempt[] };

export interface IntakeProgress {
  attempt: number;
  maxAttempts: number;
  /** Problems of the previous answer being corrected (empty on the first attempt). */
  correcting: IntakeProblem[];
}

export interface IntakeOptions {
  transport: Transport;
  provider: ProviderConfig;
  model: string;
  image: DrawingImage;
  /** The workshop's profile: boards are offered to the model and checked by the engine. */
  profile: CompanyProfileInput | CompanyProfile;
  /** Corrections after the first reading. Default 2 (3 attempts in all). */
  maxRepairs?: number;
  signal?: AbortSignal;
  onProgress?: (p: IntakeProgress) => void;
  /** Clock for attempt durations (tests). */
  now?: () => number;
  /** Reviewed past jobs shown to the model as examples (at most two are used). */
  examples?: readonly IntakeExample[];
}

/** A past job of the workshop, read and checked by a person: a short description and its design. */
export interface IntakeExample {
  description: string;
  /** Any version; shown in the version 1 shape, and left out when version 1 cannot describe it. */
  design: AnyDesignInput;
}

/** At most this many examples go into the prompt: more cost tokens and pull the model towards copying. */
export const MAX_EXAMPLES = 2;

export const DEFAULT_MAX_REPAIRS = 2;
const MAX_TOKENS = 4096;
/** Repairs run slightly warmer than the first reading, so that a model does not repeat a rejected answer word for word. */
const REPAIR_TEMPERATURE = 0.3;

/* ---------- prompt ---------- */

/**
 * What every field of the design means. Hand-written because the JSON Schema has the names and types but not the
 * meaning (outside sizes, bottom-to-top order, shared sizes). Tests compare the schema with a snapshot and check that
 * every property name appears here, so a schema change cannot silently leave the prompt behind.
 */
export const DESIGN_DESCRIPTION = `The design object (JSON):
{
  "schemaVersion": ${DESIGN_V1_VERSION},          // always ${DESIGN_V1_VERSION}
  "cabinets": [                  // one entry per cabinet (carcass) drawn; at least one
    {
      "id": "c1",                // short unique reference: "c1", "c2", …
      "name": "Sideboard",       // optional: the cabinet's title or label on the drawing
      "width": 1800,             // overall OUTSIDE width in mm
      "height": 900,             // overall OUTSIDE height in mm, base/plinth INCLUDED
      "depth": 450,              // overall OUTSIDE depth in mm, doors EXCLUDED (often in a side view or a note)
      "carcassBoardId": "…",     // optional, see boards below; omit to use the workshop default
      "frontBoardId": "…",       // optional, see boards below; omit to use the workshop default
      "columns": [               // LEFT TO RIGHT as seen from the front, separated by full-height uprights; at least one
        {
          "width": 600,          // optional: CLEAR width between boards in mm; omit when not given, the space is shared equally
          "sections": [          // BOTTOM TO TOP inside the column, separated by fixed shelves; at least one
            {
              "kind": "door",    // "open" (no front), "door" (hinged door) or "drawers" (stacked drawers)
              "height": 700,     // optional: CLEAR height between boards in mm; omit when not given, the space is shared equally
              "shelves": 1,      // adjustable shelves inside this section (open or behind a door); 0 when none
              "door": "double",  // required when kind = "door": "left" (hinged on the left), "right" (hinged on the right) or "double" (two leaves)
              "drawers": 3       // required when kind = "drawers": number of stacked drawers
            }
          ]
        }
      ]
    }
  ]
}`;

export const RULES = `Rules:
- All lengths are numbers in millimetres (convert cm or m). Write numbers, not strings.
- Sections are listed from the BOTTOM of the column to the TOP. Example: a column with drawers at the bottom and an open shelf space above is [{"kind":"drawers",…},{"kind":"open",…}].
- Columns are listed from LEFT to RIGHT as seen from the front.
- A horizontal board that divides a column into separate fronts or openings is a fixed shelf between two sections. Adjustable shelves inside one opening are counted in "shelves".
- Column "width" and section "height" are CLEAR sizes between boards, always smaller than the outside sizes. Give one only when the drawing states that clear size (for example a dimension chain between the boards). When in doubt, OMIT it: the software then shares the space equally, which is usually right.
- Never put the cabinet's outside width into a column width.
- If the drawing shows several separate cabinets, describe each one as its own cabinet.
- Do not compute parts, materials, hardware or prices. Only describe the furniture.
- If a value is not readable, give your best guess and list its path in "uncertain".`;

const ANSWER = `Answer with ONE JSON object and nothing else:
{
  "design": { …the design object… },
  "notes": ["short sentences for the person who checks your reading: what was unclear, what you assumed"],
  "uncertain": ["paths of values you guessed or could not read clearly, e.g. \\"cabinets.0.depth\\", \\"cabinets.0.columns.1.sections.0.drawers\\""]
}
Paths use dots and zero-based indexes: cabinets.<i>.columns.<j>.sections.<k>.<field>. Values not listed in "uncertain" are taken as read from the drawing.`;

export function boardsText(profile: CompanyProfile): string {
  const lines = profile.boards.map((b) => `- "${b.id}": ${b.name}${b.supplierRef ? ` (${b.supplierRef})` : ""}, ${b.thickness} mm`);
  return `Boards of this workshop (use an id only if the drawing names that board or decor; otherwise omit carcassBoardId and frontBoardId):
${lines.join("\n")}`;
}

export const EXAMPLES_HEADING = "Examples of furniture this workshop has built (read and checked by a person).";

/** The examples block of the prompt, or an empty string without examples. */
export function examplesText(examples: readonly IntakeExample[] = []): string {
  const used = examples
    .map((e) => ({ description: e.description, design: downgradeDesign(e.design) }))
    .filter((e) => e.design !== null)
    .slice(0, MAX_EXAMPLES);
  if (!used.length) return "";
  return [
    `${EXAMPLES_HEADING} They show how this workshop's furniture is usually built and described. Their drawings are not shown. Read every dimension and the structure from THE DRAWING YOU ARE GIVEN; never copy an example's values.`,
    ...used.map((e, i) => `Example ${i + 1}: ${e.description.replace(/\s+/g, " ").trim()}\n${JSON.stringify(e.design)}`),
  ].join("\n\n");
}

/** The system prompt for a profile, with optional examples from past jobs. */
export function intakeSystemPrompt(profileInput: CompanyProfileInput | CompanyProfile, examples: readonly IntakeExample[] = []): string {
  const profile = parseProfile(profileInput as CompanyProfileInput);
  return [
    "You read technical drawings and sketches of panel furniture (cabinets, wardrobes, sideboards, shelving) for a joinery workshop, and describe the furniture as a structured design. The workshop's software computes the parts and the price from your description; you never do.",
    DESIGN_DESCRIPTION,
    RULES,
    boardsText(profile),
    examplesText(examples),
    ANSWER,
  ].filter(Boolean).join("\n\n");
}

export const INTAKE_INSTRUCTION = "Read this drawing and describe the furniture as the design object. Answer with the JSON object only.";

/** A hint on how to fix a problem, for the codes models most often get wrong. */
function hint(p: IntakeProblem): string {
  if (p.code === "dimensions_overflow") {
    return `The ${p.params?.axis === "width" ? "column widths" : "section heights"} you gave are larger than the space inside the cabinet. They are CLEAR sizes between boards, not outside sizes. Remove them (the software then shares the space equally) unless the drawing states them.`;
  }
  if (p.code === "invalid_type" && p.params?.expected === "array" && /sections$/.test(p.path)) return "Every column needs \"sections\": a list of at least one section (bottom to top).";
  if (p.code === "invalid_type" && p.params?.expected === "array" && /columns$/.test(p.path)) return "Every cabinet needs \"columns\": a list of at least one column (left to right).";
  if (p.code === "invalid_type" && p.params?.expected === "number") return "Write the value as a number in mm.";
  if (p.code === "unknown_board") return "Omit this board id: the workshop default is used.";
  if (p.code === "not_json") return "Answer with the JSON object only.";
  return "";
}

export function problemLines(problems: readonly IntakeProblem[]): string {
  return problems.map((p) => {
    const h = hint(p);
    return `- ${p.path || "(answer)"} · ${p.code} · ${p.message}${h ? `\n  Fix: ${h}` : ""}`;
  }).join("\n");
}

/** User-turn text of a repair request: the problems first, then the previous answer. */
export function repairText(previous: string, problems: readonly IntakeProblem[]): string {
  const notJson = problems.some((p) => p.code === "not_json");
  return [
    `Your previous answer was rejected by the software. Problems (path · code · message):\n${problemLines(problems)}`,
    notJson
      ? `Your previous answer (not a JSON object):\n${previous.slice(0, 4000)}`
      : `Your previous answer:\n${previous.slice(0, 8000)}`,
    "Look at the drawing again, fix every problem listed, and return the complete corrected JSON object (design, notes, uncertain). Do not repeat the same values that were rejected.",
  ].join("\n\n");
}

/* ---------- answer ---------- */

/** `cabinets[0].width` and `cabinets/0/width` become `cabinets.0.width`. */
export function normalisePath(path: string): string {
  return path.trim().replace(/^\$\.?/, "").replace(/^design\./, "").replace(/\[(\d+)\]/g, ".$1").replace(/[/]/g, ".").replace(/^\./, "").replace(/\.{2,}/g, ".");
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim()) : typeof v === "string" && v.trim() ? [v.trim()] : []);

/** The parts of an answer that are used: the design (as given), notes and uncertain paths. Everything else is dropped. */
export function extractAnswer(data: unknown): { design: unknown; notes: string[]; uncertain: string[] } {
  const o = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as Record<string, unknown>;
  // A model may answer with the design itself.
  let design: unknown = "design" in o ? o.design : "cabinets" in o ? o : undefined;
  if (design && typeof design === "object" && !Array.isArray(design) && !("schemaVersion" in design)) {
    design = { schemaVersion: DESIGN_V1_VERSION, ...(design as object) };
  }
  return { design, notes: strings(o.notes), uncertain: strings(o.uncertain).map(normalisePath) };
}

/** Whether a dotted path names something in the design. */
export function pathExists(design: unknown, path: string): boolean {
  let v: unknown = design;
  for (const key of path.split(".")) {
    if (v === null || typeof v !== "object") return false;
    if (!(key in (v as object))) return false;
    v = (v as Record<string, unknown>)[key];
  }
  return true;
}

/**
 * The guessed paths of an answer that name something in it, as paths of the parsed (version 2) design. Paths of a
 * version 1 answer are carried over to the migrated design.
 */
export function uncertainPaths(answer: unknown, parsed: Design, paths: readonly string[]): string[] {
  const v1 = (answer as { schemaVersion?: unknown } | null)?.schemaVersion === DESIGN_V1_VERSION;
  return [...new Set(paths.filter((p) => pathExists(answer, p)).map((p) => (v1 ? migrateDesignPath(p, parsed) : p)))];
}

/** Engine path of an overflow message (`c1/col0`) as a design path (`cabinets.0.columns.0.sections`). */
function overflowPath(design: Design, path: string | undefined, axis: unknown): string {
  const [id, col] = (path ?? "").split("/");
  const ci = Math.max(0, design.cabinets.findIndex((c) => c.id === id));
  const m = /^col(\d+)$/.exec(col ?? "");
  if (m) return `cabinets.${ci}.columns.${m[1]}.sections`;
  return axis === "width" ? `cabinets.${ci}.columns` : `cabinets.${ci}`;
}

function problemOfIssue(i: InputIssue): IntakeProblem {
  const p: IntakeProblem = { path: i.path, code: i.code ?? "invalid", message: i.message };
  if (i.params) p.params = i.params;
  return p;
}

/**
 * The engine's verdict on a proposed design: the parsed design (unknown keys such as a price dropped, defaults applied,
 * version 1 migrated to version 2), or the problems to repair, named by paths of the design as proposed. Problems are input issues and `dimensions_overflow` (given sizes that do not fit); other
 * engine messages are facts about the furniture, shown to the reviewer, not reading errors.
 */
export function validateProposal(design: unknown, profileInput: CompanyProfileInput | CompanyProfile): { design: Design; problems: [] } | { design: null; problems: IntakeProblem[] } {
  if (design === undefined || design === null) return { design: null, problems: [{ path: "design", code: "missing", message: "the answer has no design object" }] };
  try {
    const parsed = parseDesign(design);
    // The proposal itself, so that issues name its own (version 1) fields.
    const result = deriveParts(design, profileInput);
    const overflow = result.messages.filter((m) => m.code === "dimensions_overflow");
    if (overflow.length) {
      return {
        design: null,
        problems: overflow.map((m) => ({
          path: overflowPath(parsed, m.path, m.params.axis),
          code: m.code,
          message: `the given ${m.params.axis}s do not fit: only ${m.params.available} mm are available inside (boards subtracted); omit or reduce sizes`,
          params: m.params,
        })),
      };
    }
    return { design: parsed, problems: [] };
  } catch (e) {
    if (e instanceof EngineInputError) return { design: null, problems: (e.issues.length ? e.issues : [{ path: "", message: e.message }]).map(problemOfIssue) };
    throw e;
  }
}

/* ---------- loop ---------- */

export class Cancelled extends Error {}

/** Waits for a promise unless the signal fires first; the request itself cannot be aborted, its answer is ignored. */
export function abortable<T>(p: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return p;
  if (signal.aborted) return Promise.reject(new Cancelled());
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new Cancelled());
    signal.addEventListener("abort", onAbort, { once: true });
    p.then(
      (v) => { signal.removeEventListener("abort", onAbort); resolve(v); },
      (e) => { signal.removeEventListener("abort", onAbort); reject(e); },
    );
  });
}

const NOT_JSON: IntakeProblem = { path: "", code: "not_json", message: "the answer is not a JSON object" };

/** Reads a drawing into a validated design proposal, repairing rejected answers up to `maxRepairs` times. */
export async function runIntake(o: IntakeOptions): Promise<IntakeResult> {
  const profile = parseProfile(o.profile as CompanyProfileInput);
  const system = intakeSystemPrompt(profile, o.examples);
  const maxAttempts = 1 + Math.max(0, o.maxRepairs ?? DEFAULT_MAX_REPAIRS);
  const now = o.now ?? (() => Date.now());
  const attempts: IntakeAttempt[] = [];
  let previous = "";
  let problems: IntakeProblem[] = [];

  for (let n = 1; n <= maxAttempts; n++) {
    if (o.signal?.aborted) return { status: "cancelled", attempts };
    o.onProgress?.({ attempt: n, maxAttempts, correcting: problems });
    const text = n === 1 ? INTAKE_INSTRUCTION : repairText(previous, problems);
    const started = now();
    let answer: { text: string; data?: unknown };
    try {
      answer = await abortable(
        complete(o.transport, o.provider, { model: o.model, system, json: true, maxTokens: MAX_TOKENS, temperature: n === 1 ? 0 : REPAIR_TEMPERATURE, content: [o.image, { type: "text", text }] }),
        o.signal,
      );
    } catch (e) {
      if (e instanceof Cancelled) return { status: "cancelled", attempts };
      if (e instanceof ProviderError && e.answer !== undefined) {
        answer = { text: e.answer }; // answered, but not with JSON: repairable
      } else {
        const error = e instanceof Error ? e.message : String(e);
        attempts.push({ number: n, text: "", ms: now() - started, problems: [] });
        return { status: "provider_error", error, attempts };
      }
    }
    const attempt: IntakeAttempt = { number: n, text: answer.text, ms: now() - started, problems: [] };
    attempts.push(attempt);
    if (answer.data === undefined) {
      problems = [NOT_JSON];
    } else {
      const a = extractAnswer(answer.data);
      const v = validateProposal(a.design, profile);
      if (v.design) {
        const uncertain = uncertainPaths(a.design, v.design, a.uncertain);
        return { status: "ok", design: v.design, notes: a.notes, uncertain, attempts };
      }
      problems = v.problems;
    }
    attempt.problems = problems;
    previous = answer.text;
  }
  return { status: "invalid", problems, attempts };
}
