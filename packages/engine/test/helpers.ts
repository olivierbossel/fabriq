import type { CompanyProfileInput } from "../src/profile.ts";
import { sampleSwissWorkshop } from "../src/samples/swiss-workshop.ts";

/** Deep copy of the sample profile with optional overrides of the construction standards. */
export function profileWith(mutate?: (p: CompanyProfileInput) => void): CompanyProfileInput {
  const p = JSON.parse(JSON.stringify(sampleSwissWorkshop));
  mutate?.(p);
  return p;
}

const OLD_UNIT = /\/(plinthFront|fillerL|fillerR|fascia)$/;
const isUnitSource = (s: string) => s.startsWith("@unit/") || OLD_UNIT.test(s);
const RESOLVED_UNIT_KEYS = new Set(["plinthFront", "plinthId", "fasciaOver", "fillerIds", "fasciaId", "fasciaRun"]);
/** What a resolved handle carries for `placeHandle`, which the older engines did not. */
const RESOLVED_HANDLE_KEYS = new Set(["holeSpacing", "inset", "holeDiameter"]);

/**
 * An engine result (`deriveParts`) with the pieces of the unit taken out (plinth fronts, fillers, fascias), for
 * comparing with the older engines kept in `legacy-*`, which made them per cabinet. Part ids are renumbered in order
 * (`K1`, `K2`…), wherever a line, a placed piece or a program names them.
 *
 * Handle holes are left out too: the older engines drilled them apart from where the handle was drawn (a drawer's in
 * its middle), `placeHandle` now drills them under the handle (tested in handle-place.test.ts).
 */
export function withoutUnitPieces<T>(value: T, parts: readonly { id: string; sources: readonly string[] }[]): T {
  const ids = new Map<string, string>();
  const gone = new Set<string>();
  for (const line of parts) {
    if (line.sources.length && line.sources.every(isUnitSource)) gone.add(line.id);
    else ids.set(line.id, `K${ids.size + 1}`);
  }
  const walk = (v: unknown, key?: string): unknown => {
    if (Array.isArray(v)) {
      return v.filter((x) => {
        if (!x || typeof x !== "object") return true;
        const o = x as Record<string, unknown>;
        if (typeof o.partId === "string" && gone.has(o.partId)) return false;
        if (o.purpose === "handle") return false;
        if (typeof o.source === "string" && isUnitSource(o.source)) return false;
        if (Array.isArray(o.sources) && o.sources.length && o.sources.every((s) => typeof s === "string" && isUnitSource(s)) && typeof o.id === "string" && gone.has(o.id)) return false;
        return true;
      }).map((x) => walk(x));
    }
    if (v && typeof v === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v)) {
        if (RESOLVED_UNIT_KEYS.has(k) || (key === "handle" && RESOLVED_HANDLE_KEYS.has(k))) continue;
        out[k] = (k === "partId" || (k === "id" && typeof x === "string" && ids.has(x) && key !== "cabinet")) && typeof x === "string" ? ids.get(x) ?? x : walk(x, k);
      }
      return out;
    }
    return v;
  };
  return walk(value) as T;
}
