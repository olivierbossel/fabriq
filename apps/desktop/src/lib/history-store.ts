import { useMemo, useSyncExternalStore } from "react";
import { add, goTo, isLast, redoStep, undoOne, undoStep, viewOf, without, type Change, type Entry, type HistoryStep, type Moved, type Path, type StepView, type Value } from "./step-history";

/**
 * The undo histories, kept in memory until the app quits: one book per project, one for the profile. Closing a project
 * and opening it again finds its book, as long as the project is still what the book left (`left`).
 */
export interface HistoryBook {
  entries: () => readonly Entry[];
  subscribe: (f: () => void) => () => void;
  /** Records a change; the id of its entry (the one it was merged into), null when nothing changed. */
  record: (step: HistoryStep, changes: readonly Change[], o?: { key?: string | null; note?: Entry["note"] }) => number | null;
  undo: (step: HistoryStep) => Value[];
  redo: (step: HistoryStep) => Value[];
  goTo: (step: HistoryStep, id: number | null) => Value[];
  undoOne: (id: number) => Value[];
  isLast: (id: number) => boolean;
  /** Forgets the entries on these paths, or everything. */
  forget: (root?: (path: Path) => boolean) => void;
  /** The values as the last change or undo left them, by name; what is stored is compared with them on opening. */
  left: Map<string, unknown>;
  /** A change about to come from outside the project's screen (a drawing read into it), to be recorded on opening. */
  expected: Entry["note"];
}

let nextId = 1;

export function createBook(now: () => number = Date.now): HistoryBook {
  let entries: readonly Entry[] = [];
  const listeners = new Set<() => void>();
  const set = (next: readonly Entry[]) => {
    if (next === entries) return;
    entries = next;
    for (const l of [...listeners]) l();
  };
  const moved = (m: Moved) => {
    set(m.entries);
    return m.values;
  };
  const left = new Map<string, unknown>();
  return {
    entries: () => entries,
    subscribe: (f) => {
      listeners.add(f);
      return () => void listeners.delete(f);
    },
    record: (step, changes, o = {}) => {
      if (!changes.length) return null;
      set(add(entries, { id: nextId++, step, changes, key: o.key ?? null, at: now(), ...(o.note ? { note: o.note } : {}) }));
      return entries[entries.length - 1]!.id;
    },
    undo: (step) => moved(undoStep(entries, step)),
    redo: (step) => moved(redoStep(entries, step)),
    goTo: (step, id) => moved(goTo(entries, step, id)),
    undoOne: (id) => moved(undoOne(entries, id)),
    isLast: (id) => isLast(entries, id),
    forget: (root) => set(root ? without(entries, root) : []),
    left,
    expected: undefined,
  };
}

const books = new Map<string, HistoryBook>();

export function projectHistory(id: string): HistoryBook {
  const known = books.get(id);
  if (known) return known;
  const made = createBook();
  books.set(id, made);
  return made;
}

/** The project is gone, or back to what was saved. A screen showing it keeps its book, emptied. */
export function forgetProjectHistory(id: string): void {
  books.get(id)?.forget();
}

/** The profile's history: of one profile in use at a time (`generation` changes when another one is put in use). */
let profileBook: { generation: unknown; book: HistoryBook } | null = null;
export function profileHistory(generation: unknown): HistoryBook {
  if (profileBook?.generation !== generation || !profileBook) profileBook = { generation, book: createBook() };
  return profileBook.book;
}

export function useStepHistory(book: HistoryBook, step: HistoryStep): StepView {
  const entries = useSyncExternalStore(book.subscribe, book.entries);
  return useMemo(() => viewOf(entries, step), [entries, step]);
}

/** A change just made, for the message that offers to undo it. */
export interface Made {
  /** Its entry in the history. */
  id: number;
  /** Undoes this very change; nothing once something it touched was changed again. */
  undo: () => void;
  /** Calls back once it can no longer be undone by itself. */
  onGone: (f: () => void) => void;
}

export function madeOf(book: HistoryBook, id: number, undo: () => void): Made {
  return {
    id,
    undo: () => {
      if (book.isLast(id)) undo();
    },
    onGone: (f) => {
      const stop = book.subscribe(() => {
        if (book.isLast(id)) return;
        stop();
        f();
      });
    },
  };
}
