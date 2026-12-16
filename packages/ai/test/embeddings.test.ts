import { describe, expect, it } from "vitest";
import {
  checkModel, cosineSimilarity, embed, embeddingRequest, embeddingVectors, hasEmbeddings, KINDS, ProviderError,
  type HttpRequest, type HttpResponse, type ProviderConfig, type ProviderKind,
} from "../src/index.ts";

const provider = (kind: ProviderKind, o: Partial<ProviderConfig> = {}): ProviderConfig => ({
  id: `p-${kind}`, kind, name: KINDS[kind].name, baseUrl: KINDS[kind].defaultBaseUrl, checks: {}, ...o,
});
function fake(handler: (req: HttpRequest) => HttpResponse) {
  const calls: HttpRequest[] = [];
  return { calls, transport: async (req: HttpRequest) => { calls.push(req); return handler(req); } };
}
const ok = (body: unknown): HttpResponse => ({ status: 200, body: JSON.stringify(body) });

describe("embedding requests", () => {
  it.each(["openai", "mistral", "mammouth", "ollama", "lmstudio", "llamacpp"] as const)("%s: POST /embeddings with the model and every input", (kind) => {
    const req = embeddingRequest(provider(kind), "bge-m3:latest", ["a", "b"]);
    expect(req.method).toBe("POST");
    expect(req.url).toBe(`${KINDS[kind].defaultBaseUrl}/embeddings`);
    expect(req.auth).toBe(KINDS[kind].auth);
    expect(JSON.parse(req.body!)).toEqual({ model: "bge-m3:latest", input: ["a", "b"] });
  });

  it("custom compatible endpoint uses its base URL", () => {
    const req = embeddingRequest(provider("openai_compatible", { baseUrl: "http://10.0.0.2:8000/v1/" }), "e5", ["x"]);
    expect(req.url).toBe("http://10.0.0.2:8000/v1/embeddings");
  });

  it("Google: batchEmbedContents with one request per text", () => {
    const req = embeddingRequest(provider("google"), "text-embedding-004", ["a", "b"]);
    expect(req.url).toBe("https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:batchEmbedContents");
    expect(req.auth).toBe("x-goog-api-key");
    expect(JSON.parse(req.body!)).toEqual({ requests: [
      { model: "models/text-embedding-004", content: { parts: [{ text: "a" }] } },
      { model: "models/text-embedding-004", content: { parts: [{ text: "b" }] } },
    ] });
  });

  it("Anthropic has no embeddings API: no request is built", () => {
    expect(hasEmbeddings("anthropic")).toBe(false);
    expect(hasEmbeddings("ollama")).toBe(true);
    expect(() => embeddingRequest(provider("anthropic"), "m", ["a"])).toThrow(ProviderError);
    try {
      embeddingRequest(provider("anthropic"), "m", ["a"]);
    } catch (e) {
      expect((e as ProviderError).code).toBe("no_embeddings");
      expect((e as Error).message).toBe("Anthropic has no embeddings API");
    }
  });
});

describe("embedding responses", () => {
  it("OpenAI-compatible: vectors in input order, whatever the order of data", () => {
    const body = { data: [{ index: 1, embedding: [0, 1] }, { index: 0, embedding: [1, 0] }] };
    expect(embeddingVectors(provider("ollama"), body, 2)).toEqual([[1, 0], [0, 1]]);
  });

  it("Google: embeddings[].values", () => {
    expect(embeddingVectors(provider("google"), { embeddings: [{ values: [0.5, 0.5] }] }, 1)).toEqual([[0.5, 0.5]]);
  });

  it("refuses an answer with missing or non-numeric vectors", () => {
    expect(() => embeddingVectors(provider("openai"), { data: [{ index: 0, embedding: [1] }] }, 2)).toThrow(/1 vectors for 2 texts/);
    expect(() => embeddingVectors(provider("openai"), { data: [{ index: 0, embedding: ["x"] }] }, 1)).toThrow(ProviderError);
  });

  it("embed sends one request and returns nothing for no input", async () => {
    const { transport, calls } = fake(() => ok({ data: [{ index: 0, embedding: [1, 2, 3] }] }));
    expect(await embed(transport, provider("ollama"), "bge-m3", ["x"])).toEqual([[1, 2, 3]]);
    expect(await embed(transport, provider("ollama"), "bge-m3", [])).toEqual([]);
    expect(calls).toHaveLength(1);
  });

  it("cosine similarity", () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBe(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBe(0);
    expect(cosineSimilarity([1, 0], [0.6, 0.8])).toBeCloseTo(0.6);
    expect(cosineSimilarity([1], [1, 2])).toBe(0);
  });
});

describe("embedding probe", () => {
  const now = new Date("2026-12-04T10:00:00Z");

  it("passes an embedding model and fails its chat probes", async () => {
    const { transport } = fake((req) => req.url.endsWith("/embeddings")
      ? ok({ data: [{ index: 0, embedding: [0.1, 0.2] }, { index: 1, embedding: [0.3, 0.4] }] })
      : { status: 400, body: JSON.stringify({ error: { message: "\"bge-m3\" does not support chat" } }) });
    const check = await checkModel(transport, provider("ollama"), "bge-m3:latest", now);
    expect(check.results.embedding).toEqual({ ok: true });
    expect(check.results.text).toMatchObject({ ok: false });
  });

  it("fails for Anthropic without sending an embedding request", async () => {
    const { transport, calls } = fake(() => ok({ content: [{ type: "text", text: "ready" }] }));
    const check = await checkModel(transport, provider("anthropic"), "claude-x", now, ["embedding"]);
    expect(check.results.embedding).toEqual({ ok: false, error: "Anthropic has no embeddings API" });
    expect(calls).toHaveLength(0);
  });

  it("fails when the two vectors differ in length", async () => {
    const { transport } = fake(() => ok({ data: [{ index: 0, embedding: [1, 2] }, { index: 1, embedding: [1] }] }));
    const check = await checkModel(transport, provider("ollama"), "m", now, ["embedding"]);
    expect(check.results.embedding).toEqual({ ok: false, error: "vectors of different lengths" });
  });
});
