import { describe, expect, it } from "vitest";
import {
  checkModel, complete, completionRequest, completionUsage, emptySettings, KINDS, listModels, parseJsonAnswer, parseSettings, REASONING_ALLOWANCE, resolveRoute,
  type AiSettings, type HttpRequest, type HttpResponse, type ProviderConfig, type ProviderKind,
} from "../src/index.ts";

const provider = (kind: ProviderKind, o: Partial<ProviderConfig> = {}): ProviderConfig => ({
  id: `p-${kind}`, kind, name: KINDS[kind].name, baseUrl: KINDS[kind].defaultBaseUrl, checks: {}, ...o,
});

/** Fake transport: records requests and answers with the given handler. */
function fake(handler: (req: HttpRequest) => HttpResponse | Promise<HttpResponse>) {
  const calls: HttpRequest[] = [];
  return { calls, transport: async (req: HttpRequest) => { calls.push(req); return handler(req); } };
}
const ok = (body: unknown): HttpResponse => ({ status: 200, body: JSON.stringify(body) });
const openaiAnswer = (text: string) => ok({ choices: [{ message: { role: "assistant", content: text } }] });

const image = { type: "image" as const, mediaType: "image/png" as const, base64: "AAAA" };

describe("completion requests", () => {
  it("Anthropic: messages endpoint, version header, base64 image block, JSON by instruction", () => {
    const req = completionRequest(provider("anthropic"), { model: "claude-x", json: true, content: [image, { type: "text", text: "hi" }] });
    expect(req.url).toBe("https://api.anthropic.com/v1/messages");
    expect(req.auth).toBe("x-api-key");
    expect(req.headers["anthropic-version"]).toBe("2023-06-01");
    const body = JSON.parse(req.body!);
    expect(body.messages[0].content[0]).toEqual({ type: "image", source: { type: "base64", media_type: "image/png", data: "AAAA" }, cache_control: { type: "ephemeral" } });
    expect(body.system[0].text).toMatch(/JSON object/);
    expect(body.system[0].cache_control).toEqual({ type: "ephemeral" });
  });

  it("Anthropic: Claude 5 gets thinking room on top of max_tokens and the effort asked", () => {
    const body = JSON.parse(completionRequest(provider("anthropic"), { model: "claude-opus-5-5", maxTokens: 4096, effort: "high", content: [] }).body!);
    expect(body.max_tokens).toBe(4096 + REASONING_ALLOWANCE);
    expect(body.output_config).toEqual({ effort: "high" });
    const older = JSON.parse(completionRequest(provider("anthropic"), { model: "claude-x", maxTokens: 4096, effort: "high", content: [] }).body!);
    expect(older.max_tokens).toBe(4096);
    expect(older.output_config).toBeUndefined();
  });

  it("Anthropic: usage counts cache writes and reads as input", () => {
    const usage = completionUsage(provider("anthropic"), { usage: { input_tokens: 100, output_tokens: 50, cache_creation_input_tokens: 3000, cache_read_input_tokens: 2000 } });
    expect(usage).toEqual({ input: 5100, output: 50, cacheWritten: 3000, cacheRead: 2000 });
  });

  it("OpenAI-compatible: chat completions, data URL image, json_object format, no key for Ollama", () => {
    const req = completionRequest(provider("ollama"), { model: "gemma3:12b", json: true, content: [image] });
    expect(req.url).toBe("http://localhost:11434/v1/chat/completions");
    expect(req.auth).toBe("none");
    const body = JSON.parse(req.body!);
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.messages.at(-1).content[0]).toEqual({ type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } });
  });

  it("OpenAI: max_completion_tokens, temperature kept for chat models", () => {
    const body = JSON.parse(completionRequest(provider("openai"), { model: "gpt-4.1", maxTokens: 4096, temperature: 0, content: [] }).body!);
    expect(body.max_completion_tokens).toBe(4096);
    expect(body.max_tokens).toBeUndefined();
    expect(body.temperature).toBe(0);
  });

  it("OpenAI reasoning models: no temperature, room for reasoning on top of the answer", () => {
    for (const model of ["gpt-5-mini", "gpt-5.5", "o4-mini"]) {
      const body = JSON.parse(completionRequest(provider("openai"), { model, maxTokens: 4096, temperature: 0, content: [] }).body!);
      expect(body.max_completion_tokens).toBe(4096 + REASONING_ALLOWANCE);
      expect(body.max_tokens).toBeUndefined();
      expect(body.temperature).toBeUndefined();
    }
  });

  it("Anthropic: no temperature for Claude 5 models, kept for older ones", () => {
    const body = (model: string) => JSON.parse(completionRequest(provider("anthropic"), { model, temperature: 0, content: [] }).body!);
    expect(body("claude-opus-5-5").temperature).toBeUndefined();
    expect(body("claude-sonnet-5-5").temperature).toBeUndefined();
    expect(body("claude-3-5-sonnet-latest").temperature).toBe(0);
  });

  it("other OpenAI-wire servers keep max_tokens and temperature", () => {
    const body = JSON.parse(completionRequest(provider("lmstudio"), { model: "gpt-5-local", maxTokens: 512, temperature: 0, content: [] }).body!);
    expect(body).toMatchObject({ max_tokens: 512, temperature: 0 });
    expect(body.max_completion_tokens).toBeUndefined();
  });

  it("Mammouth: limits, temperature and JSON mode follow the model behind the gateway", () => {
    const send = (model: string) => {
      const req = completionRequest(provider("mammouth"), { model, maxTokens: 4096, temperature: 0, effort: "high", json: true, content: [image] });
      expect(req.url).toBe("https://api.mammouth.ai/v1/chat/completions");
      expect(req.auth).toBe("bearer");
      return JSON.parse(req.body!);
    };
    for (const model of ["claude-opus-5-5", "claude-fable-5.2", "claude-opus-4-8", "gpt-5.5", "gpt-6.2-sol", "gemini-4-argon", "kimi-k3"]) {
      const body = send(model);
      expect(body.max_tokens).toBe(4096 + REASONING_ALLOWANCE);
      expect(body.temperature).toBeUndefined();
    }
    for (const model of ["gpt-4o", "claude-sonnet-4-6", "mistral-large-4", "llama-4-scout"]) expect(send(model)).toMatchObject({ max_tokens: 4096, temperature: 0 });
    expect(send("gpt-5.2-chat").max_tokens).toBe(4096);
    expect(send("gpt-5.2-chat").temperature).toBeUndefined();
    expect(send("claude-opus-5-5").response_format).toBeUndefined();
    expect(send("gpt-5.5").response_format).toEqual({ type: "json_object" });
  });

  it("Google: generateContent with inline data and JSON mime type", () => {
    const req = completionRequest(provider("google"), { model: "gemini-x", json: true, content: [image] });
    expect(req.url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-x:generateContent");
    expect(req.auth).toBe("x-goog-api-key");
    const body = JSON.parse(req.body!);
    expect(body.contents[0].parts[0]).toEqual({ inline_data: { mime_type: "image/png", data: "AAAA" } });
    expect(body.generationConfig.responseMimeType).toBe("application/json");
  });

  it("uses the edited base URL without a trailing slash", () => {
    const req = completionRequest(provider("lmstudio", { baseUrl: "http://10.0.0.5:1234/v1/" }), { model: "m", content: [] });
    expect(req.url).toBe("http://10.0.0.5:1234/v1/chat/completions");
  });
});

describe("token usage", () => {
  it("reads billed tokens per wire format", () => {
    expect(completionUsage(provider("anthropic"), { usage: { input_tokens: 10, output_tokens: 3 } })).toEqual({ input: 10, output: 3 });
    expect(completionUsage(provider("openai"), { usage: { prompt_tokens: 7, completion_tokens: 2 } })).toEqual({ input: 7, output: 2 });
    expect(completionUsage(provider("google"), { usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 1 } })).toEqual({ input: 5, output: 1 });
    expect(completionUsage(provider("ollama"), {})).toBeUndefined();
  });
});

describe("responses", () => {
  it("parses text per wire format", async () => {
    const cases: Array<[ProviderKind, unknown]> = [
      ["anthropic", { content: [{ type: "text", text: "ready" }] }],
      ["openai", { choices: [{ message: { content: "ready" } }] }],
      ["google", { candidates: [{ content: { parts: [{ text: "ready" }] } }] }],
    ];
    for (const [kind, body] of cases) {
      const { transport } = fake(() => ok(body));
      expect((await complete(transport, provider(kind), { model: "m", content: [] })).text).toBe("ready");
    }
  });

  it("strips reasoning and code fences from JSON answers", () => {
    expect(parseJsonAnswer('<think>2+3=5</think>\n```json\n{"sum": 5}\n```')).toEqual({ sum: 5 });
    expect(parseJsonAnswer('Here it is: {"sum": 5} done')).toEqual({ sum: 5 });
  });

  it("reports HTTP status and the provider's error message", async () => {
    const { transport } = fake(() => ({ status: 401, body: JSON.stringify({ error: { message: "invalid x-api-key" } }) }));
    await expect(complete(transport, provider("anthropic"), { model: "m", content: [] })).rejects.toMatchObject({ status: 401, message: "HTTP 401: invalid x-api-key" });
  });

  it("reports an unreachable provider", async () => {
    const { transport } = fake(() => { throw new Error("connection refused"); });
    await expect(listModels(transport, provider("ollama"))).rejects.toThrow("connection refused");
  });
});

describe("model listing", () => {
  it("Mammouth: the list for the key, without image generators", async () => {
    const { transport, calls } = fake(() => ok({ data: [{ id: "gpt-image-2" }, { id: "gemini-nano-banana-3" }, { id: "gemini-3.1-flash-image-preview" }, { id: "text-embedding-3-small" }, { id: "claude-opus-5-5" }] }));
    expect(await listModels(transport, provider("mammouth"))).toEqual(["claude-opus-5-5", "text-embedding-3-small"]);
    expect(calls[0]!.url).toBe("https://api.mammouth.ai/cursor/v1/models");
  });

  it("lists OpenAI-compatible models sorted and unique", async () => {
    const { transport, calls } = fake(() => ok({ data: [{ id: "qwen3:8b" }, { id: "gemma3:12b" }, { id: "qwen3:8b" }] }));
    expect(await listModels(transport, provider("ollama"))).toEqual(["gemma3:12b", "qwen3:8b"]);
    expect(calls[0]!.url).toBe("http://localhost:11434/v1/models");
  });

  it("lists Google models that can generate content or embed, without the models/ prefix", async () => {
    const { transport } = fake(() => ok({ models: [
      { name: "models/gemini-a", supportedGenerationMethods: ["generateContent"] },
      { name: "models/embed-b", supportedGenerationMethods: ["embedContent"] },
      { name: "models/tuning-c", supportedGenerationMethods: ["createTunedModel"] },
    ] }));
    expect(await listModels(transport, provider("google"))).toEqual(["embed-b", "gemini-a"]);
  });
});

describe("capability checks", () => {
  const now = new Date("2026-12-04T10:00:00Z");

  it("records a vision-capable model as passing every check", async () => {
    const { transport } = fake((req) => {
      if (req.url.endsWith("/embeddings")) return { status: 400, body: JSON.stringify({ error: { message: "this model does not support embeddings" } }) };
      const body = JSON.parse(req.body!);
      const user = JSON.stringify(body.messages.at(-1).content);
      if (user.includes("image_url")) return openaiAnswer("Red");
      if (body.response_format) return openaiAnswer('{"sum": 5}');
      return openaiAnswer("ready");
    });
    const check = await checkModel(transport, provider("ollama"), "gemma3:12b", now);
    expect(check).toEqual({ checkedAt: "2026-12-04T10:00:00.000Z", results: {
      text: { ok: true }, json: { ok: true }, vision: { ok: true }, embedding: { ok: false, error: "HTTP 400: this model does not support embeddings" },
    } });
  });

  it("records a text-only model as failing vision with the error, passing text and JSON", async () => {
    const { transport } = fake((req) => {
      const body = JSON.parse(req.body!);
      if (req.url.endsWith("/embeddings")) return { status: 404, body: "" };
      if (JSON.stringify(body).includes("image_url")) return { status: 400, body: JSON.stringify({ error: { message: "model does not support images" } }) };
      if (body.response_format) return openaiAnswer('{"sum": 5}');
      return openaiAnswer("ready");
    });
    const check = await checkModel(transport, provider("ollama"), "qwen3:8b", now);
    expect(check.results.text).toEqual({ ok: true });
    expect(check.results.json).toEqual({ ok: true });
    expect(check.results.vision).toEqual({ ok: false, error: "HTTP 400: model does not support images" });
  });
});

describe("routing", () => {
  const passed = { checkedAt: "2026-12-04T10:00:00.000Z", results: { text: { ok: true }, json: { ok: true }, vision: { ok: true } } };
  const settings = (p: ProviderConfig, model = "m"): AiSettings => ({ ...emptySettings(), providers: [p], routes: { drawing_intake: { providerId: p.id, model } } });
  const keys = (...ids: string[]) => (id: string) => ids.includes(id);

  it("usable when the model passed vision and JSON", () => {
    const p = provider("ollama", { checks: { m: passed } });
    expect(resolveRoute(settings(p), "drawing_intake", keys()).ok).toBe(true);
  });

  it("not_checked when the model was never checked", () => {
    expect(resolveRoute(settings(provider("ollama")), "drawing_intake", keys())).toMatchObject({ ok: false, reason: "not_checked" });
  });

  it("capability_failed with the missing checks", () => {
    const p = provider("ollama", { checks: { m: { ...passed, results: { ...passed.results, vision: { ok: false, error: "no" } } } } });
    expect(resolveRoute(settings(p), "drawing_intake", keys())).toMatchObject({ ok: false, reason: "capability_failed", missing: ["vision"] });
  });

  it("extraction does not need vision", () => {
    const p = provider("ollama", { checks: { m: { ...passed, results: { text: { ok: true }, json: { ok: true } } } } });
    const s = { ...settings(p), routes: { extraction: { providerId: p.id, model: "m" } } };
    expect(resolveRoute(s, "extraction", keys()).ok).toBe(true);
  });

  it("embedding needs only the embedding check", () => {
    const p = provider("ollama", { checks: { e: { checkedAt: passed.checkedAt, results: { text: { ok: false, error: "no chat" }, embedding: { ok: true } } } } });
    const s = { ...emptySettings(), providers: [p], routes: { embedding: { providerId: p.id, model: "e" } } };
    expect(resolveRoute(s, "embedding", keys()).ok).toBe(true);
    expect(resolveRoute({ ...s, routes: { embedding: { providerId: p.id, model: "m" } } }, "embedding", keys())).toMatchObject({ ok: false, reason: "not_checked" });
  });

  it("missing_key for a cloud provider without a key, usable once the key is set", () => {
    const p = provider("openai", { checks: { m: passed } });
    expect(resolveRoute(settings(p), "drawing_intake", keys())).toMatchObject({ ok: false, reason: "missing_key" });
    expect(resolveRoute(settings(p), "drawing_intake", keys(p.id)).ok).toBe(true);
  });

  it("no_route and provider_missing", () => {
    expect(resolveRoute(emptySettings(), "drawing_intake", keys())).toMatchObject({ ok: false, reason: "no_route" });
    const s = { ...emptySettings(), routes: { drawing_intake: { providerId: "gone", model: "m" } } };
    expect(resolveRoute(s, "drawing_intake", keys())).toMatchObject({ ok: false, reason: "provider_missing" });
  });
});

describe("settings", () => {
  it("never contains a key field and falls back to empty settings when unreadable", () => {
    expect(parseSettings({ nonsense: true })).toEqual(emptySettings());
    const s = parseSettings({ version: 1, providers: [{ id: "a", kind: "openai", name: "OpenAI", baseUrl: "", apiKey: "sk-should-be-dropped" }] });
    expect(JSON.stringify(s)).not.toContain("sk-");
  });

  it("intake examples are off by default and kept when set", () => {
    expect(parseSettings({ version: 1 }).intakeExamples).toBe(false);
    expect(parseSettings({ version: 1, intakeExamples: true }).intakeExamples).toBe(true);
  });
});
