import type { ProjectDesignInput } from "@timbr/engine";
import { sceneSettings, type Scene } from "@timbr/project-file";
import type { HistoryBook } from "./history-store";
import { same } from "./step-history";

/**
 * A project opened again goes on with its history when it is still what the history left; else the part that was changed
 * elsewhere starts anew. A drawing just read into it is one more change of the design. Returns the design to show: the
 * history's own object when it is the same one (the editor's selection memory is keyed by it).
 */
export function openDesign(book: HistoryBook, stored: ProjectDesignInput): ProjectDesignInput {
  const left = book.left.get("design") as ProjectDesignInput | undefined;
  const note = book.expected;
  book.expected = undefined;
  if (left && same(left, stored)) return left;
  if (left && note) book.record("design", [{ path: ["design"], before: left, after: stored }], { note });
  else book.forget((p) => p[0] === "design");
  book.left.set("design", stored);
  return stored;
}

export function openScene(book: HistoryBook, stored: Scene): void {
  const now = sceneSettings(stored);
  const left = book.left.get("scene");
  if (left && same(left, now)) return;
  book.forget((p) => p[0] !== "design");
  book.left.set("scene", now);
}
