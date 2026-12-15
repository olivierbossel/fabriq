import { diffDesigns, valueAtPath, type DesignInput } from "@timbr/engine";
import { z } from "zod";
import { initialConversion, lockedAfterEdit, type ConversionState, type Version } from "./session";

/**
 * The record of a drawing conversion, kept with the meuble it produced (DESIGN.md: Conversion record): a project asset
 * of role `other` with this media type, linked to the meuble, so it travels in `.timbr` files. Versions keep their
 * designs; the reading in progress, the draft and pointed parts in progress are not kept.
 */

export const RECORD_MEDIA_TYPE = "application/vnd.timbr.conversion+json";
export const RECORD_SCHEMA = 1;

const part = z.object({ path: z.string(), label: z.string() });
const kept = z.object({ path: z.string(), value: z.unknown() });
const conflict = z.object({ path: z.string(), value: z.unknown(), proposed: z.unknown(), kept: z.boolean() });

const versionSchema = z.object({
  n: z.number().int().positive(),
  by: z.enum(["ai", "edit"]),
  basedOn: z.number().int().positive().nullable(),
  feedback: z.string().optional(),
  pointed: z.array(part).optional(),
  design: z.custom<DesignInput>((v) => v !== null && typeof v === "object" && Array.isArray((v as { cabinets?: unknown }).cabinets)),
  notes: z.array(z.string()),
  uncertain: z.array(z.string()),
  locked: z.array(kept),
  conflicts: z.array(conflict).optional(),
  boxes: z.record(z.string(), z.tuple([z.number(), z.number(), z.number(), z.number()])).optional(),
  model: z.string().optional(),
  ms: z.number().optional(),
  at: z.number(),
  rulesApplied: z.array(z.string()).optional(),
  suggestion: z.object({
    text: z.string(), replaces: z.string().optional(), conflict: z.string().optional(), state: z.enum(["pending", "kept", "dismissed"]),
  }).optional(),
});

export const ConversionRecordSchema = z.object({
  schema: z.literal(RECORD_SCHEMA),
  /** SHA-256 of the source drawing asset. */
  source: z.string(),
  fileName: z.string(),
  page: z.number().int().positive().optional(),
  versions: z.array(versionSchema).min(1),
  /** The version validated into the meuble. */
  kept: z.number().int().positive(),
}).refine((r) => r.versions.some((v) => v.n === r.kept), { message: "kept version missing" });

export type ConversionRecord = z.infer<typeof ConversionRecordSchema>;

/** The record of a session validated at version `kept`. */
export function toRecord(s: ConversionState, { source, fileName, page, kept }: { source: string; fileName: string; page?: number; kept: number }): ConversionRecord {
  const record: ConversionRecord = { schema: RECORD_SCHEMA, source, fileName, versions: s.versions as ConversionRecord["versions"], kept };
  if (page !== undefined) record.page = page;
  return record;
}

export function recordBytes(r: ConversionRecord): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(r));
}

/** A stored record, or null when it is not one this version of the app reads (another schema, broken JSON). */
export function parseRecord(bytes: Uint8Array | string): ConversionRecord | null {
  try {
    const text = typeof bytes === "string" ? bytes : new TextDecoder().decode(bytes);
    const r = ConversionRecordSchema.safeParse(JSON.parse(text));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

export function keptVersion(r: ConversionRecord): Version {
  return r.versions.find((v) => v.n === r.kept)! as Version;
}

/** The changes made to the meuble since its conversion (empty when it is still the kept version). */
export function editedSince(r: ConversionRecord, design: DesignInput) {
  return diffDesigns(keptVersion(r).design, design);
}

/**
 * A session reopened from a record: its versions, the kept version shown. When the meuble's design changed since,
 * it becomes a new edit version made from the kept one (its changes locked), and is shown.
 */
export function sessionFromRecord(r: ConversionRecord, design: DesignInput | null, now: number): ConversionState {
  const restored: ConversionState = { ...initialConversion, versions: r.versions as Version[], current: r.kept };
  if (!design || editedSince(r, design).length === 0) return restored;
  const base = keptVersion(r);
  const changed = new Set(editedSince(r, design).map((c) => c.path));
  const v: Version = {
    n: Math.max(...r.versions.map((x) => x.n)) + 1, by: "edit", basedOn: base.n, design, notes: [], at: now,
    uncertain: base.uncertain.filter((p) => !changed.has(p) && valueAtPath(design, p) !== undefined),
    locked: lockedAfterEdit(base, design),
    ...(base.boxes ? { boxes: base.boxes } : {}),
  };
  return { ...restored, versions: [...restored.versions, v], current: v.n };
}

/**
 * The values of the kept version still to check in the meuble (DESIGN.md: Values to check in Design): the model's
 * unsure paths that still exist and that were not changed since the conversion.
 */
export function toCheck(r: ConversionRecord, design: DesignInput): string[] {
  const changed = new Set(editedSince(r, design).map((c) => c.path));
  return keptVersion(r).uncertain.filter((p) => !changed.has(p) && valueAtPath(design, p) !== undefined);
}

/** The record with these paths of the kept version confirmed (no longer to check). Unchanged when none was. */
export function withConfirmed(r: ConversionRecord, paths: readonly string[]): ConversionRecord {
  const gone = new Set(paths);
  const kept = keptVersion(r);
  if (!kept.uncertain.some((p) => gone.has(p))) return r;
  return { ...r, versions: r.versions.map((v) => (v.n === r.kept ? { ...v, uncertain: v.uncertain.filter((p) => !gone.has(p)) } : v)) };
}
