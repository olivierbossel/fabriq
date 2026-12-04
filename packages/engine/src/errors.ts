/** A problem with the input itself (invalid design or profile). Not a manufacturing message. */
export interface InputIssue {
  /** Dotted path to the faulty value, for example "cabinets.0.columns.1.sections.0.door". */
  path: string;
  message: string;
}

export class EngineInputError extends Error {
  readonly issues: InputIssue[];
  constructor(message: string, issues: InputIssue[] = []) {
    super(issues.length ? `${message}: ${issues.map((i) => `${i.path} ${i.message}`).join("; ")}` : message);
    this.name = "EngineInputError";
    this.issues = issues;
  }
}

export function issuesFromZod(error: { issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }> }): InputIssue[] {
  return error.issues.map((i) => ({ path: i.path.map(String).join("."), message: i.message }));
}
