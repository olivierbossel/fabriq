import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cosineSimilarity, MAX_EXAMPLES, type IntakeExample } from "@timbr/ai";
import { designFeatures, type DesignV1Input } from "@timbr/engine";

/**
 * Past jobs for the `--examples` option: read from a folder of JSON files (`bench/library/`), ranked for a drawing the
 * way the app ranks them for intake (by meaning with an embedding model, else by shared words), and turned into the
 * examples the intake prompt shows. The texts mirror the app's `lib/library/job-text.ts`.
 */

export interface LibraryJob {
  file: string;
  title: string;
  customer: string;
  tags: string[];
  notes: string;
  design: DesignV1Input;
}

export function loadLibrary(dir: string): LibraryJob[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((file) => {
      const j = JSON.parse(readFileSync(join(dir, file), "utf8")) as Omit<LibraryJob, "file">;
      return { file, title: j.title, customer: j.customer ?? "", tags: j.tags ?? [], notes: j.notes ?? "", design: j.design };
    });
}

/** "1 cabinet 1800 × 900 × 450 mm, 3 columns, 2 door leaves, 4 drawers, 2 shelves" (as in the app). */
export function designSummary(design: DesignV1Input): string {
  const f = designFeatures(design);
  const n = (k: number, one: string, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;
  return [
    `${n(f.cabinets, "cabinet")} ${f.width} × ${f.height} × ${f.depth} mm`,
    n(f.columns, "column"),
    f.doors ? n(f.doors, "door leaf", "door leaves") : "",
    f.drawers ? n(f.drawers, "drawer") : "",
    f.openSections ? n(f.openSections, "open section") : "",
    f.shelves ? n(f.shelves, "shelf", "shelves") : "",
  ].filter(Boolean).join(", ");
}

/** The text embedded for a job (as in the app, without documents). */
export function jobText(j: LibraryJob): string {
  return [j.title, j.customer && `Customer: ${j.customer}`, j.tags.length ? `Tags: ${j.tags.join(", ")}` : "", `Furniture: ${designSummary(j.design)}`, j.notes.trim()]
    .filter(Boolean).join("\n");
}

export function exampleOf(j: LibraryJob): IntakeExample {
  const tags = j.tags.length ? ` (${j.tags.join(", ")})` : "";
  return { description: `${j.title}${tags}: ${designSummary(j.design)}`, design: j.design };
}

const words = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2);

/** What a user would have typed: the drawing's name without the `synthetic-` prefix ("synthetic-wall-unit" → "wall unit"). */
export const queryOf = (drawingName: string) => drawingName.replace(/^synthetic-/, "").replace(/[-_]+/g, " ");

/** Minimum similarity (1 − cosine distance) for a job to be shown by meaning; the app's search threshold. */
export const MIN_VECTOR = 0.55;

/**
 * Up to two jobs for a query. With `similarity` (one value per job, from an embedding model) the best above
 * `MIN_VECTOR`; else the jobs sharing the most words with the query (title and tags, prefix match). None when nothing matches.
 */
export function pickExamples(query: string, jobs: readonly LibraryJob[], similarity?: readonly number[]): LibraryJob[] {
  const ranked = jobs.map((job, i) => {
    if (similarity) return { job, i, score: similarity[i]! >= MIN_VECTOR ? similarity[i]! : 0 };
    const q = words(query);
    const hay = words(`${job.title} ${job.tags.join(" ")}`);
    const found = q.filter((w) => hay.some((h) => h === w || h.startsWith(w))).length;
    return { job, i, score: q.length ? found / q.length : 0 };
  });
  return ranked.filter((r) => r.score > 0).sort((a, b) => b.score - a.score || a.i - b.i).slice(0, MAX_EXAMPLES).map((r) => r.job);
}

/** Similarity of every job to the query, from vectors (query first, then the jobs in order). */
export function similarities(vectors: readonly number[][]): number[] {
  const [q, ...rest] = vectors;
  return rest.map((v) => cosineSimilarity(q!, v));
}
