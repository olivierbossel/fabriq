import type { CalibrationJob, CalibrationResult, CompanyProfileInput } from "@timbr/engine";

/**
 * Calibration runs: the library's past jobs re-priced under one profile. A run keeps the profile it used (a snapshot),
 * the jobs as they were priced and the results, so it can be compared with later runs and re-priced with suggested
 * changes even after the jobs or the draft changed. Runs never change; the user may delete one.
 * Desktop: SQLite in the Rust shell (`calibration_runs`). Browser preview: one localStorage document.
 */

export type ProfileSource = "published" | "draft";

export interface CalibrationRunInput {
  profileSource: ProfileSource;
  /** The published version used, or the version the draft is based on. */
  profileVersion: number;
  engineVersion: string;
  profileId: string;
  profileName: string;
  profile: CompanyProfileInput;
  jobs: CalibrationJob[];
  results: CalibrationResult[];
}

export interface CalibrationRun extends CalibrationRunInput {
  id: string;
  createdAt: string;
}

export interface CalibrationStore {
  /** Every run, newest first. */
  list(): Promise<CalibrationRun[]>;
  create(input: CalibrationRunInput): Promise<CalibrationRun>;
  remove(id: string): Promise<boolean>;
}

/** What travels as the `run` JSON column; the other fields have their own columns. */
export const runBody = ({ profileId, profileName, profile, jobs, results }: CalibrationRunInput) => ({ profileId, profileName, profile, jobs, results });

export function checkRun(i: CalibrationRunInput) {
  if (i.profileSource !== "published" && i.profileSource !== "draft") throw new Error(`unknown profile source ${String(i.profileSource)}`);
  if (!i.engineVersion.trim()) throw new Error("a calibration run needs the engine version");
  if (!Array.isArray(i.results)) throw new Error("a calibration run needs its results");
  if (!i.profile || typeof i.profile !== "object") throw new Error("a calibration run needs the profile it used");
}

const KEY = "timbr.calibration";
const SCHEMA_VERSION = 1;
interface Doc {
  schemaVersion: number;
  runs: CalibrationRun[];
}

/** Runs in one JSON document of a Storage (localStorage in the browser preview). */
export function localCalibrationStore(
  storage: Pick<Storage, "getItem" | "setItem">,
  now: () => Date = () => new Date(),
  newId: () => string = () => crypto.randomUUID().replace(/-/g, ""),
): CalibrationStore {
  const read = (): Doc => {
    const raw = storage.getItem(KEY);
    if (raw === null) return { schemaVersion: SCHEMA_VERSION, runs: [] };
    const doc = JSON.parse(raw) as Doc;
    if (doc.schemaVersion > SCHEMA_VERSION) {
      throw new Error(`the calibration runs were written by a newer version of Fabriq (schema ${doc.schemaVersion}, this version knows ${SCHEMA_VERSION})`);
    }
    return doc;
  };
  const write = (doc: Doc) => storage.setItem(KEY, JSON.stringify(doc));
  return {
    async list() {
      return read().runs.map((r, i) => ({ r, i })).sort((a, b) => b.r.createdAt.localeCompare(a.r.createdAt) || b.i - a.i).map(({ r }) => structuredClone(r));
    },
    async create(input) {
      checkRun(input);
      const doc = read();
      const run: CalibrationRun = { ...structuredClone(input), engineVersion: input.engineVersion.trim(), id: newId(), createdAt: now().toISOString() };
      doc.runs.push(run);
      write(doc);
      return structuredClone(run);
    },
    async remove(id) {
      const doc = read();
      const before = doc.runs.length;
      doc.runs = doc.runs.filter((r) => r.id !== id);
      write(doc);
      return doc.runs.length < before;
    },
  };
}
