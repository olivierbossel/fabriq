import type { Messages } from "../../i18n";
import type { AddResult } from "./service";

/** Messages after adding files: duplicates and refused files. */
export function addMessages(t: Messages, r: Pick<AddResult, "duplicates" | "refused">): string[] {
  return [
    ...r.duplicates.map((d) => t.library.duplicate(d.name, d.jobTitle)),
    ...(r.refused.length ? [t.library.refused(r.refused.join(", "))] : []),
  ];
}
