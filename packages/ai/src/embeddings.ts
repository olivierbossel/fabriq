import { request, send } from "./adapters.ts";
import { KINDS, ProviderError, type HttpRequest, type ProbeResult, type ProviderConfig, type ProviderKind, type Transport } from "./types.ts";

/**
 * Embeddings: one vector per text, used by the library to find past jobs close in meaning.
 * OpenAI-compatible providers (OpenAI, Mistral, Mammouth, Ollama, LM Studio, llama.cpp) use `POST /embeddings`;
 * Google uses `batchEmbedContents`; Anthropic has no embeddings API.
 */

/** Whether a provider kind has an embeddings API at all. */
export const hasEmbeddings = (kind: ProviderKind): boolean => KINDS[kind].wire !== "anthropic";

function noEmbeddings(p: ProviderConfig): ProviderError {
  const e = new ProviderError(`${KINDS[p.kind].name} has no embeddings API`);
  e.code = "no_embeddings";
  return e;
}

/** The request for embedding `input`, per wire format. Exported for tests. */
export function embeddingRequest(p: ProviderConfig, model: string, input: readonly string[]): HttpRequest {
  switch (KINDS[p.kind].wire) {
    case "anthropic":
      throw noEmbeddings(p);
    case "openai":
      return request(p, "POST", "/embeddings", { model, input });
    case "google": {
      const name = model.startsWith("models/") ? model : `models/${model}`;
      return request(p, "POST", `/${name}:batchEmbedContents`, {
        requests: input.map((text) => ({ model: name, content: { parts: [{ text }] } })),
      });
    }
  }
}

const isVector = (v: unknown): v is number[] => Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === "number" && Number.isFinite(x));

/** The vectors of an embeddings response, in input order. Exported for tests. */
export function embeddingVectors(p: ProviderConfig, body: unknown, count: number): number[][] {
  const b = (body ?? {}) as Record<string, any>;
  let vectors: unknown[];
  switch (KINDS[p.kind].wire) {
    case "anthropic":
      throw noEmbeddings(p);
    case "openai": {
      const data: Array<{ index?: number; embedding?: unknown }> = Array.isArray(b.data) ? b.data : [];
      vectors = [...data].sort((x, y) => (x.index ?? 0) - (y.index ?? 0)).map((d) => d.embedding);
      break;
    }
    case "google":
      vectors = (Array.isArray(b.embeddings) ? b.embeddings : []).map((e: { values?: unknown }) => e?.values);
      break;
  }
  if (vectors.length !== count || !vectors.every(isVector)) {
    throw new ProviderError(`the answer has ${vectors.filter(isVector).length} vectors for ${count} texts`);
  }
  return vectors as number[][];
}

/** One vector per text, in the same order. Throws `ProviderError` (code `no_embeddings` for Anthropic). */
export async function embed(transport: Transport, p: ProviderConfig, model: string, input: readonly string[]): Promise<number[][]> {
  if (input.length === 0) return [];
  const body = await send(transport, embeddingRequest(p, model, input));
  return embeddingVectors(p, body, input.length);
}

/** Embedding probe: two short texts must give two vectors of the same length. */
export async function probeEmbedding(transport: Transport, p: ProviderConfig, model: string): Promise<ProbeResult> {
  if (!hasEmbeddings(p.kind)) return { ok: false, error: noEmbeddings(p).message };
  const v = await embed(transport, p, model, ["oak sideboard with three drawers", "white wardrobe"]);
  const [a, b] = v;
  return a && b && a.length === b.length ? { ok: true } : { ok: false, error: "vectors of different lengths" };
}

/** Cosine similarity of two vectors (0 when either is zero or the lengths differ). */
export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}
