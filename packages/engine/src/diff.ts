/**
 * What changed between two designs, as a list of leaf values. Used to compare two versions of a drawing conversion, to
 * find the values a person set by hand, and to say whether a meuble was edited since it was converted.
 *
 * Objects are compared key by key; arrays of objects that all carry an `id` (cabinets, columns, compartments, elements)
 * are matched by id, other arrays by index. Paths use dotted indices of the design they belong to (`after` for changed
 * and added values, `before` for removed ones), the same notation as drawing intake's guessed paths:
 * `cabinets.0.columns.1.root.split.children.0.size`.
 */

export type DiffKind = "changed" | "added" | "removed";

export interface DesignChange {
  path: string;
  kind: DiffKind;
  /** The value in the first design (absent when added). */
  before?: unknown;
  /** The value in the second design (absent when removed). */
  after?: unknown;
}

const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);

function idOf(v: unknown): string | null {
  return isObject(v) && typeof v.id === "string" ? v.id : null;
}

function byId(list: readonly unknown[]): boolean {
  return list.length > 0 && list.every((v) => idOf(v) !== null) && new Set(list.map(idOf)).size === list.length;
}

/** Designs are plain JSON. */
const clone = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)) as T);

const join = (base: string, key: string | number) => (base ? `${base}.${key}` : String(key));

function walk(a: unknown, b: unknown, path: string, out: DesignChange[]): void {
  if (Object.is(a, b)) return;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (byId(a) && byId(b)) {
      const indexA = new Map(a.map((v, i) => [idOf(v)!, i]));
      const seen = new Set<string>();
      b.forEach((v, i) => {
        const id = idOf(v)!;
        const j = indexA.get(id);
        if (j === undefined) out.push({ path: join(path, i), kind: "added", after: v });
        else {
          seen.add(id);
          walk(a[j], v, join(path, i), out);
        }
      });
      a.forEach((v, i) => {
        if (!seen.has(idOf(v)!)) out.push({ path: join(path, i), kind: "removed", before: v });
      });
      return;
    }
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) {
      if (i >= a.length) out.push({ path: join(path, i), kind: "added", after: b[i] });
      else if (i >= b.length) out.push({ path: join(path, i), kind: "removed", before: a[i] });
      else walk(a[i], b[i], join(path, i), out);
    }
    return;
  }
  if (isObject(a) && isObject(b)) {
    for (const key of Object.keys(b)) {
      if (!(key in a) || a[key] === undefined) {
        if (b[key] !== undefined) out.push({ path: join(path, key), kind: "added", after: b[key] });
      } else walk(a[key], b[key], join(path, key), out);
    }
    for (const key of Object.keys(a)) {
      if (a[key] !== undefined && (!(key in b) || b[key] === undefined)) out.push({ path: join(path, key), kind: "removed", before: a[key] });
    }
    return;
  }
  out.push({ path, kind: "changed", before: a, after: b });
}

/** The changes from design `a` to design `b` (any version, both the same version); empty when they are equal. */
export function diffDesigns(a: unknown, b: unknown): DesignChange[] {
  const out: DesignChange[] = [];
  walk(a, b, "", out);
  return out.filter((c) => c.path !== "schemaVersion");
}

/**
 * The value at a dotted path, or undefined. Shared by the diff's users to read what a person set by hand.
 */
export function valueAtPath(design: unknown, path: string): unknown {
  let v: unknown = design;
  for (const key of path ? path.split(".") : []) {
    if (v === null || typeof v !== "object") return undefined;
    v = (v as Record<string, unknown>)[key];
  }
  return v;
}

/**
 * A copy of `design` with the value at `path` set, or null when the path's container does not exist. Arrays are
 * indexed by number; nothing is created along the way except the last key.
 */
export function withValueAtPath<T>(design: T, path: string, value: unknown): T | null {
  const keys = path.split(".");
  const root: unknown = clone(design);
  let v: unknown = root;
  for (const key of keys.slice(0, -1)) {
    if (v === null || typeof v !== "object" || !(key in (v as object))) return null;
    v = (v as Record<string, unknown>)[key];
  }
  if (v === null || typeof v !== "object") return null;
  const last = keys[keys.length - 1]!;
  if (Array.isArray(v) && !/^\d+$/.test(last)) return null;
  (v as Record<string, unknown>)[last] = clone(value);
  return root as T;
}
