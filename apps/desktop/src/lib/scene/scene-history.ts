import { defaultPlacement, type SceneSettings } from "@timbr/project-file";
import type { HistoryBook } from "../history-store";
import { changedValues, same, withValues, type Change, type Value } from "../step-history";

/**
 * A scene's changes for the undo history. A unit the scene does not name yet stands at its default placement: its first
 * change is recorded value by value like the next ones, so a front opened in Render is not tied to a move in Scene.
 */
const CREATED = "createdPlacements";
const created = (book: HistoryBook): Set<string> => {
  const known = book.left.get(CREATED) as Set<string> | undefined;
  if (known) return known;
  const made = new Set<string>();
  book.left.set(CREATED, made);
  return made;
};

export function sceneChanges(book: HistoryBook, before: SceneSettings, after: SceneSettings): Change[] {
  const fresh = Object.keys(after.placements).filter((id) => !before.placements[id]);
  for (const id of fresh) created(book).add(id);
  const from = fresh.length ? { ...before, placements: { ...before.placements, ...Object.fromEntries(fresh.map((id) => [id, defaultPlacement()])) } } : before;
  return changedValues(from, after);
}

/** The scene with these values put back. A placement that only exists because of a change goes with the last of them. */
export function sceneWith(book: HistoryBook, scene: SceneSettings, values: readonly Value[]): SceneSettings {
  const next = withValues(scene, values);
  const idle = Object.keys(next.placements).filter((id) => created(book).has(id) && same(next.placements[id], defaultPlacement()));
  if (!idle.length) return next;
  return { ...next, placements: Object.fromEntries(Object.entries(next.placements).filter(([id]) => !idle.includes(id))) };
}

/** The sketches (by hash) that the scene's plan, or a plan the history can bring back, was read from. */
export function sketchesIn(book: HistoryBook, now: SceneSettings): Set<string> {
  const out = new Set<string>();
  const keep = (plan: unknown) => {
    const sha = (plan as SceneSettings["room"]["plan"] | undefined)?.sourceSha;
    if (sha) out.add(sha);
  };
  keep(now.room.plan);
  for (const e of book.entries()) {
    for (const c of e.changes) {
      if (c.path.join("/") !== "room/plan") continue;
      keep(c.before);
      keep(c.after);
    }
  }
  return out;
}
