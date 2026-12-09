import { createQuote, designFeatures, ENGINE_VERSION, type CompanyProfile, type AnyDesignInput, type Quote } from "@timbr/engine";
import type { IntakeExample } from "@timbr/ai";
import type { Job, JobEngine } from "./store";

/**
 * Text about a job, in English whatever the interface language: what is embedded for vector search and what the
 * drawing intake prompt shows as an example. Plus the engine result stored with a reviewed job.
 */

/** "1 cabinet 1800 × 900 × 450 mm, 3 columns, 2 doors, 4 drawers, 2 shelves". */
export function designSummary(design: AnyDesignInput): string {
  const f = designFeatures(design);
  const n = (k: number, one: string, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;
  const parts = [
    `${n(f.cabinets, "cabinet")} ${f.width} × ${f.height} × ${f.depth} mm`,
    n(f.columns, "column"),
    f.doors ? n(f.doors, "door leaf", "door leaves") : "",
    f.drawers ? n(f.drawers, "drawer") : "",
    f.openSections ? n(f.openSections, "open section") : "",
    f.shelves ? n(f.shelves, "shelf", "shelves") : "",
  ];
  return parts.filter(Boolean).join(", ");
}

/** The text embedded for a job: title, customer, tags, design summary, notes and the start of its documents' text. */
export function jobText(job: Pick<Job, "title" | "customer" | "tags" | "notes" | "design">, documentText = ""): string {
  return [
    job.title,
    job.customer && `Customer: ${job.customer}`,
    job.tags.length ? `Tags: ${job.tags.join(", ")}` : "",
    job.design ? `Furniture: ${designSummary(job.design)}` : "",
    job.notes.trim(),
    documentText.trim().slice(0, 1500),
  ].filter(Boolean).join("\n");
}

/** FNV-1a (32 bit) of a text as hex: tells when a job's text changed and its vector must be computed again. */
export function textHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** A reviewed job as a drawing intake example. */
export function exampleOf(job: Job): IntakeExample | null {
  if (!job.design) return null;
  const tags = job.tags.length ? ` (${job.tags.join(", ")})` : "";
  return { description: `${job.title}${tags}: ${designSummary(job.design)}`, design: job.design };
}

/** The part of a quote a job keeps. */
export function engineOfQuote(q: Quote): JobEngine {
  return {
    engineVersion: q.engineVersion, profileId: q.profileId, profileVersion: q.profileVersion, market: q.market.code, channel: q.channel,
    currency: q.market.currency, costCurrency: q.costCurrency, partCount: q.parts.reduce((n, p) => n + p.quantity, 0), partLines: q.parts.length,
    totalCost: q.totalCost, net: q.price?.net ?? null, computedAt: q.createdAt,
  };
}

/** The engine's result for a job's design under a profile (first market, default channel), or null when it cannot run. */
export function jobEngine(design: AnyDesignInput, profile: CompanyProfile, market: string, channel: string, now: Date): JobEngine | null {
  try {
    return engineOfQuote(createQuote(design, profile, { market, channel, now }));
  } catch {
    return null;
  }
}

export { ENGINE_VERSION };
