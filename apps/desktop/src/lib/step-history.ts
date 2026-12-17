/**
 * Undo history of a project (and of the profile), one list per step. Every change is an entry: the values it changed,
 * before and after, at their path (`["design"]` as a whole; a scene's values one by one, `["room", "wallColor"]`).
 *
 * A step sees its own entries; Design sees every change of the furniture, wherever it was made. A step never undoes
 * another one's work: an entry whose value was changed since from a step it does not see is out of its list, and so are
 * the older ones it depends on. So on any path, undoing always puts back the value that was there just before.
 */

export type HistoryStep = "drawing" | "design" | "scene" | "render" | "build" | "profile";
export type Path = readonly string[];

export interface Change {
  path: Path;
  /** Undefined: the value was not there. */
  before: unknown;
  after: unknown;
}

export interface Entry {
  id: number;
  step: HistoryStep;
  changes: readonly Change[];
  /** Changes with the same key within `MERGE_MS` (typing, a slider) are one entry. */
  key: string | null;
  at: number;
  undone: boolean;
  /** What happened, when the values do not say it. */
  note?: "drawing" | "import" | undefined;
}

/** A value to put at a path (undefined: nothing there). */
export interface Value {
  path: Path;
  value: unknown;
}

export interface Moved {
  entries: readonly Entry[];
  /** The values to put back, in order. */
  values: Value[];
}

export const MERGE_MS = 1000;
/** Entries kept for each step. */
export const MAX_STEPS = 100;

const overlap = (a: Path, b: Path) => {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false;
  return true;
};
const touch = (a: Entry, paths: readonly Path[]) => a.changes.some((c) => paths.some((p) => overlap(c.path, p)));
const share = (a: Entry, b: Entry) => touch(a, b.changes.map((c) => c.path));

const sees = (step: HistoryStep, e: Entry) => e.step === step || (step === "design" && e.changes.some((c) => c.path[0] === "design"));

/** The entries of `list`, nearest first, that a step can go through: none behind a change it does not see. */
function reachable(list: readonly Entry[], step: HistoryStep): Entry[] {
  const closed: Path[] = [];
  const out: Entry[] = [];
  for (const e of list) {
    if (sees(step, e) && !touch(e, closed)) out.push(e);
    else closed.push(...e.changes.map((c) => c.path));
  }
  return out;
}

export interface StepView {
  /** What can be undone, the last change first. */
  done: Entry[];
  /** What can be redone, the next one first. */
  undone: Entry[];
}

export function viewOf(entries: readonly Entry[], step: HistoryStep): StepView {
  return {
    done: reachable(entries.filter((e) => !e.undone).reverse(), step),
    undone: reachable(entries.filter((e) => e.undone), step),
  };
}

/** One entry out of two on end: the values before the first, after the second. */
function joined(a: Entry, b: Entry): readonly Change[] {
  const out = a.changes.map((c) => {
    const later = b.changes.find((x) => x.path.length === c.path.length && overlap(x.path, c.path));
    return later ? { ...c, after: later.after } : c;
  });
  const known = new Set(a.changes.map((c) => c.path.join("\0")));
  return [...out, ...b.changes.filter((c) => !known.has(c.path.join("\0")))];
}

/** Whether `b` can be one entry with `a`: no value of one lies inside a value of the other. */
const joinable = (a: Entry, b: Entry) => a.changes.every((c) => b.changes.every((x) => x.path.length === c.path.length || !overlap(x.path, c.path)));

/** Records a change. What was undone and no longer follows from what is there goes. */
export function add(entries: readonly Entry[], e: Omit<Entry, "undone">): readonly Entry[] {
  if (!e.changes.length) return entries;
  const entry: Entry = { ...e, undone: false };
  const last = entries[entries.length - 1];
  if (last && !last.undone && entry.key !== null && last.key === entry.key && last.step === entry.step && entry.at - last.at < MERGE_MS && joinable(last, entry)) {
    return [...entries.slice(0, -1), { ...last, changes: joined(last, entry), at: entry.at }];
  }
  const gone: Entry[] = [entry];
  let out = entries.filter((x) => {
    if (!x.undone || !(sees(entry.step, x) || gone.some((g) => share(x, g)))) return true;
    gone.push(x);
    return false;
  });
  out = [...out, entry];
  if (out.filter((x) => x.step === entry.step).length > MAX_STEPS) {
    const oldest = out.find((x) => x.step === entry.step)!;
    const at = out.indexOf(oldest);
    out = out.filter((x, i) => i > at || (i < at && !share(x, oldest)));
  }
  return out;
}

const flip = (entries: readonly Entry[], e: Entry): readonly Entry[] => entries.map((x) => (x.id === e.id ? { ...x, undone: !e.undone } : x));
const valuesOf = (e: Entry): Value[] => e.changes.map((c) => ({ path: c.path, value: e.undone ? c.after : c.before }));

export function undoStep(entries: readonly Entry[], step: HistoryStep): Moved {
  const e = viewOf(entries, step).done[0];
  return e ? { entries: flip(entries, e), values: valuesOf(e) } : { entries, values: [] };
}

export function redoStep(entries: readonly Entry[], step: HistoryStep): Moved {
  const e = viewOf(entries, step).undone[0];
  return e ? { entries: flip(entries, e), values: valuesOf(e) } : { entries, values: [] };
}

/** To the point just after entry `id` (null: before the first one of the step's list). */
export function goTo(entries: readonly Entry[], step: HistoryStep, id: number | null): Moved {
  const view = viewOf(entries, step);
  const back = id === null ? view.done.length : view.done.findIndex((e) => e.id === id);
  const move = back >= 0 ? undoStep : redoStep;
  const times = back >= 0 ? back : view.undone.findIndex((e) => e.id === id) + 1;
  let at: Moved = { entries, values: [] };
  for (let i = 0; i < times; i++) {
    const next = move(at.entries, step);
    at = { entries: next.entries, values: [...at.values, ...next.values] };
  }
  return at;
}

/** Whether `id` can be undone by itself: nothing it changed was changed since. */
export function isLast(entries: readonly Entry[], id: number): boolean {
  const i = entries.findIndex((e) => e.id === id);
  const e = entries[i];
  return !!e && !e.undone && !entries.some((x, k) => k > i && !x.undone && share(x, e));
}

export function undoOne(entries: readonly Entry[], id: number): Moved {
  const e = isLast(entries, id) ? entries.find((x) => x.id === id) : undefined;
  return e ? { entries: flip(entries, e), values: valuesOf(e) } : { entries, values: [] };
}

/** The entries left once those on `root` are forgotten. */
export const without = (entries: readonly Entry[], root: (path: Path) => boolean): readonly Entry[] => {
  const left = entries.filter((e) => !e.changes.some((c) => root(c.path)));
  return left.length === entries.length ? entries : left;
};

/* Values ------------------------------------------------------------------------------------------ */

const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Same value, whatever the order of the keys; a key set to undefined is one not there. */
export function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (!isPlain(a) || !isPlain(b)) return false;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!same(a[k], b[k])) return false;
  return true;
}

/** The scene's groups are compared value by value; a placement one level further, by unit. Lists are one value. */
const depthOf = (key: string) => (key === "placements" ? 3 : 2);

/** What differs between two scenes, as separate values. */
export function changedValues(before: object, after: object): Change[] {
  const out: Change[] = [];
  const look = (a: unknown, b: unknown, path: Path, depth: number) => {
    if (same(a, b)) return;
    if (path.length < depth && isPlain(a) && isPlain(b)) {
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) look(a[k], b[k], [...path, k], path.length ? depth : depthOf(k));
    } else out.push({ path, before: a, after: b });
  };
  look(before, after, [], 1);
  return out;
}

/** A copy with the values at their paths. */
export function withValues<T extends object>(to: T, values: readonly Value[]): T {
  const put = (o: Record<string, unknown>, path: Path, value: unknown): Record<string, unknown> => {
    const [k, ...rest] = path as [string, ...string[]];
    const next = { ...o };
    if (rest.length) next[k] = put(isPlain(o[k]) ? o[k] : {}, rest, value);
    else if (value === undefined) delete next[k];
    else next[k] = value;
    return next;
  };
  return values.reduce((o, v) => put(o, v.path, v.value), to as Record<string, unknown>) as T;
}
