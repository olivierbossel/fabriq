import { stable } from "./settings";

/**
 * Puts two people's changes of the same document together, field by field. What only one changed is taken from that one;
 * where both changed the same field, `mine` is kept. Lists of things with an id (boards, hardware, rules, services) are
 * merged by id; a thing one removed and the other changed stays.
 */
export function merge(base: unknown, mine: unknown, theirs: unknown): unknown {
  const same = (a: unknown, b: unknown) => stable(a) === stable(b);
  if (same(mine, theirs) || same(theirs, base)) return mine;
  if (same(mine, base)) return theirs;
  if (isObject(mine) && isObject(theirs)) {
    const b = isObject(base) ? base : {};
    const out: Record<string, unknown> = {};
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
      const v = merge(b[k], mine[k], theirs[k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  const key = Array.isArray(mine) && Array.isArray(theirs) ? keyFor([...mine, ...theirs, ...(Array.isArray(base) ? base : [])]) : null;
  if (key) {
    const by = (list: unknown) => new Map((Array.isArray(list) ? list as Array<Record<string, unknown>> : []).map((x) => [x[key] as string, x]));
    const [b, m, t] = [by(base), by(mine), by(theirs)];
    // A list with the same id twice cannot be matched.
    if (m.size === (mine as unknown[]).length && t.size === (theirs as unknown[]).length) {
      const out: unknown[] = [];
      for (const id of new Set([...m.keys(), ...t.keys()])) {
        const v = merge(b.get(id), m.get(id), t.get(id));
        if (v !== undefined) out.push(v);
      }
      return out;
    }
  }
  return mine === undefined ? theirs : mine;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** What names each thing of a list. */
function keyFor(list: readonly unknown[]): "id" | "code" | "key" | null {
  if (list.length === 0) return null;
  return (["id", "code", "key"] as const).find((k) => list.every((x) => isObject(x) && typeof x[k] === "string")) ?? null;
}
