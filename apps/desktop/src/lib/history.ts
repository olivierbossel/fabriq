/**
 * Undo history of a value (the design being edited). Consecutive changes with the same key within `MERGE_MS`
 * (typing in one field) count as one step.
 */
export interface History<T> {
  past: T[];
  present: T;
  future: T[];
  /** Key and time of the last change, to merge typing. */
  lastKey: string | null;
  lastAt: number;
}

export const MERGE_MS = 1000;
export const MAX_STEPS = 100;

export function initHistory<T>(present: T): History<T> {
  return { past: [], present, future: [], lastKey: null, lastAt: 0 };
}

/** Records a change. `key` names the field for merging (null: never merge). */
export function record<T>(h: History<T>, next: T, key: string | null, now: number): History<T> {
  if (Object.is(next, h.present)) return h;
  const merge = key !== null && key === h.lastKey && now - h.lastAt < MERGE_MS && h.past.length > 0;
  const past = merge ? h.past : [...h.past, h.present].slice(-MAX_STEPS);
  return { past, present: next, future: [], lastKey: key, lastAt: now };
}

export function undo<T>(h: History<T>): History<T> {
  if (h.past.length === 0) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1] as T, future: [h.present, ...h.future], lastKey: null, lastAt: 0 };
}

export function redo<T>(h: History<T>): History<T> {
  if (h.future.length === 0) return h;
  return { past: [...h.past, h.present], present: h.future[0] as T, future: h.future.slice(1), lastKey: null, lastAt: 0 };
}

export const canUndo = (h: History<unknown>) => h.past.length > 0;
export const canRedo = (h: History<unknown>) => h.future.length > 0;
