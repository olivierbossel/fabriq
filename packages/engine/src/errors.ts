/** A problem with the input itself (invalid design or profile). Not a manufacturing message. */
export interface InputIssue {
  /** Dotted path to the faulty value, for example "cabinets.0.columns.1.sections.0.door". */
  path: string;
  /** English text, for logs and for AI repair prompts. Interfaces translate `code` instead. */
  message: string;
  /**
   * What is wrong: a zod issue code (`invalid_type`, `too_small`, `too_big`, `invalid_value`, …) or a design check
   * (`door_required`, `drawers_required`, `duplicate_id`, `unknown_board`, `unsupported_version`).
   */
  code?: string;
  /** Values for the message, for example `{ origin: "number", minimum: 0, inclusive: false }` or `{ boardId: "B-404" }`. */
  params?: Record<string, string | number | boolean>;
}

export class EngineInputError extends Error {
  readonly issues: InputIssue[];
  constructor(message: string, issues: InputIssue[] = []) {
    super(issues.length ? `${message}: ${issues.map((i) => `${i.path} ${i.message}`).join("; ")}` : message);
    this.name = "EngineInputError";
    this.issues = issues;
  }
}

type ZodIssueLike = { path: ReadonlyArray<PropertyKey>; message: string; code?: string };

/** Path, message, code and the parameters an interface needs to say the same thing in its own words. */
export function issuesFromZod(error: { issues: ReadonlyArray<ZodIssueLike> }): InputIssue[] {
  return error.issues.map((issue) => {
    const i = issue as ZodIssueLike & Record<string, unknown>;
    const params: Record<string, string | number | boolean> = {};
    for (const k of ["expected", "origin", "minimum", "maximum", "inclusive"] as const) {
      const v = i[k];
      if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") params[k] = v;
      else if (typeof v === "bigint") params[k] = Number(v);
    }
    const custom = (i.params as { code?: unknown } | undefined)?.code;
    const code = i.code === "custom" && typeof custom === "string" ? custom : i.code;
    const out: InputIssue = { path: i.path.map(String).join("."), message: i.message };
    if (code !== undefined) out.code = code;
    if (Object.keys(params).length) out.params = params;
    return out;
  });
}
