import { KINDS, ProviderError, type CompleteRequest, type CompleteResult, type HttpRequest, type ProviderConfig, type TokenUsage, type Transport } from "./types.ts";

const trim = (url: string) => url.replace(/\/+$/, "");

export function request(p: ProviderConfig, method: HttpRequest["method"], path: string, body?: unknown, headers: Record<string, string> = {}): HttpRequest {
  return {
    providerId: p.id,
    auth: KINDS[p.kind].auth,
    method,
    url: `${trim(p.baseUrl || KINDS[p.kind].defaultBaseUrl)}${path}`,
    headers: { ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  };
}

export const ANTHROPIC_HEADERS = { "anthropic-version": "2023-06-01" };
const CACHE = { type: "ephemeral" } as const;

/** Short readable text from a provider's error body. */
function errorText(status: number, body: string): string {
  try {
    const j = JSON.parse(body) as { error?: { message?: string } | string; message?: string };
    const msg = typeof j.error === "string" ? j.error : (j.error?.message ?? j.message);
    if (msg) return `HTTP ${status}: ${msg}`;
  } catch {
    /* not JSON */
  }
  return `HTTP ${status}${body ? `: ${body.slice(0, 200)}` : ""}`;
}

export async function send(transport: Transport, req: HttpRequest): Promise<unknown> {
  let res;
  try {
    res = await transport(req);
  } catch (e) {
    throw new ProviderError(e instanceof Error ? e.message : String(e));
  }
  if (res.status < 200 || res.status >= 300) throw new ProviderError(errorText(res.status, res.body), res.status);
  try {
    return JSON.parse(res.body);
  } catch {
    throw new ProviderError(`HTTP ${res.status}: response is not JSON`, res.status);
  }
}

/** OpenAI reasoning models (o1, o3, o4-mini, gpt-5…): they refuse a temperature other than the default. */
const OPENAI_REASONING = /^(o\d|gpt-5)/i;
/** Claude models from generation 5 on refuse `temperature`. */
const ANTHROPIC_NO_TEMPERATURE = /^claude-(opus|sonnet|haiku|fable)-([5-9]|\d{2})/i;
/** Hidden reasoning counts against the output limit: room for it on top of the answer's own budget. */
export const REASONING_ALLOWANCE = 16_384;

/**
 * Mammouth serves many makers' models under their own names. These answer without hidden reasoning and take a temperature;
 * any other model is treated as a reasoning model, so a new one works without a change here.
 */
const MAMMOUTH_PLAIN = /^(gpt-4|claude-(opus|sonnet|haiku)-4-[56]|mistral|codestral|devstral|llama|sonar)/i;
/** OpenAI's chat variants (gpt-5.2-chat): output capped at 16 384 tokens, no room for the allowance. */
const MAMMOUTH_CHAT = /^gpt-.*-chat/i;
/** Models that draw instead of writing: of no use to any task. */
const MAMMOUTH_IMAGE = /image|nano-banana/i;

function mammouthLimits(r: CompleteRequest, maxTokens: number): Record<string, number> {
  if (MAMMOUTH_PLAIN.test(r.model)) return { max_tokens: maxTokens, ...(r.temperature === undefined ? {} : { temperature: r.temperature }) };
  return { max_tokens: MAMMOUTH_CHAT.test(r.model) ? maxTokens : maxTokens + REASONING_ALLOWANCE };
}

/**
 * Output limit and temperature fields of an OpenAI-wire request. OpenAI itself takes `max_completion_tokens` (its newer
 * models refuse `max_tokens`), and its reasoning models no temperature; local and other compatible servers keep `max_tokens`.
 */
function openaiLimits(p: ProviderConfig, r: CompleteRequest, maxTokens: number): Record<string, number> {
  const temperature: Record<string, number> = r.temperature === undefined ? {} : { temperature: r.temperature };
  if (p.kind === "mammouth") return mammouthLimits(r, maxTokens);
  if (p.kind !== "openai") return { max_tokens: maxTokens, ...temperature };
  if (OPENAI_REASONING.test(r.model)) return { max_completion_tokens: maxTokens + REASONING_ALLOWANCE };
  return { max_completion_tokens: maxTokens, ...temperature };
}

/** Build the request for a completion, per wire format. Exported for tests. */
export function completionRequest(p: ProviderConfig, r: CompleteRequest): HttpRequest {
  const maxTokens = r.maxTokens ?? 1024;
  const jsonHint = "Answer with one JSON object only, no prose, no code fences.";
  switch (KINDS[p.kind].wire) {
    case "anthropic":
      return request(p, "POST", "/v1/messages", {
        model: r.model,
        // Claude 5 models always think, and thinking counts against max_tokens: leave room for it on top of the answer.
        max_tokens: ANTHROPIC_NO_TEMPERATURE.test(r.model) ? maxTokens + REASONING_ALLOWANCE : maxTokens,
        ...(r.temperature === undefined || ANTHROPIC_NO_TEMPERATURE.test(r.model) ? {} : { temperature: r.temperature }),
        ...(r.effort && ANTHROPIC_NO_TEMPERATURE.test(r.model) ? { output_config: { effort: r.effort } } : {}),
        // Cache breakpoints after the system prompt and after the first block (the drawing): repairs and checks resend both.
        ...(r.system || r.json ? { system: [{ type: "text", text: [r.system, r.json ? jsonHint : ""].filter(Boolean).join("\n\n"), cache_control: CACHE }] } : {}),
        messages: [{
          role: "user",
          content: r.content.map((c, i) => ({
            ...(c.type === "text"
              ? { type: "text", text: c.text }
              : { type: "image", source: { type: "base64", media_type: c.mediaType, data: c.base64 } }),
            ...(i === 0 && c.type === "image" && r.content.length > 1 ? { cache_control: CACHE } : {}),
          })),
        }],
      }, ANTHROPIC_HEADERS);
    case "openai":
      return request(p, "POST", "/chat/completions", {
        model: r.model,
        ...openaiLimits(p, r, maxTokens),
        // Claude has no JSON mode: behind Mammouth it relies on the instruction alone, as with Anthropic itself.
        ...(r.json && !(p.kind === "mammouth" && /^claude-/i.test(r.model)) ? { response_format: { type: "json_object" } } : {}),
        messages: [
          ...(r.system || r.json ? [{ role: "system", content: [r.system, r.json ? jsonHint : ""].filter(Boolean).join("\n\n") }] : []),
          {
            role: "user",
            content: r.content.map((c) => c.type === "text"
              ? { type: "text", text: c.text }
              : { type: "image_url", image_url: { url: `data:${c.mediaType};base64,${c.base64}` } }),
          },
        ],
      });
    case "google":
      return request(p, "POST", `/models/${encodeURIComponent(r.model)}:generateContent`, {
        ...(r.system ? { systemInstruction: { parts: [{ text: r.system }] } } : {}),
        contents: [{
          role: "user",
          parts: r.content.map((c) => c.type === "text" ? { text: c.text } : { inline_data: { mime_type: c.mediaType, data: c.base64 } }),
        }],
        generationConfig: {
          maxOutputTokens: maxTokens,
          ...(r.temperature === undefined ? {} : { temperature: r.temperature }),
          ...(r.json ? { responseMimeType: "application/json" } : {}),
        },
      });
  }
}

/** Text of a completion response, per wire format. Exported for tests. */
export function completionText(p: ProviderConfig, body: unknown): string {
  const b = body as Record<string, any>;
  switch (KINDS[p.kind].wire) {
    case "anthropic":
      return (b.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("");
    case "openai": {
      const content = b.choices?.[0]?.message?.content;
      return typeof content === "string" ? content : Array.isArray(content) ? content.map((c: any) => c.text ?? "").join("") : "";
    }
    case "google":
      return (b.candidates?.[0]?.content?.parts ?? []).map((x: any) => x.text ?? "").join("");
  }
}

/** Reasoning models (deepseek-r1, qwen3) may wrap thoughts in <think>; strip them, then strip code fences. */
export function cleanAnswer(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
}

/** Parses the JSON object in an answer, tolerating surrounding prose. */
export function parseJsonAnswer(text: string): unknown {
  const clean = cleanAnswer(text);
  try {
    return JSON.parse(clean);
  } catch {
    const start = clean.indexOf("{");
    const end = clean.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(clean.slice(start, end + 1));
      } catch {
        /* not JSON either */
      }
    }
    throw new ProviderError("The answer is not JSON");
  }
}

/** Tokens billed, per wire format, when the response reports them. Exported for tests. */
export function completionUsage(p: ProviderConfig, body: unknown): TokenUsage | undefined {
  const b = body as Record<string, any>;
  const pair = (input: unknown, output: unknown) => (typeof input === "number" && typeof output === "number" ? { input, output } : undefined);
  switch (KINDS[p.kind].wire) {
    case "anthropic": {
      // input_tokens leaves out what was written to or read from the prompt cache.
      const u = pair(b.usage?.input_tokens, b.usage?.output_tokens);
      if (!u) return undefined;
      const written = Number(b.usage.cache_creation_input_tokens) || 0;
      const read = Number(b.usage.cache_read_input_tokens) || 0;
      return { input: u.input + written + read, output: u.output, ...(written ? { cacheWritten: written } : {}), ...(read ? { cacheRead: read } : {}) };
    }
    case "openai":
      return pair(b.usage?.prompt_tokens, b.usage?.completion_tokens);
    case "google":
      return pair(b.usageMetadata?.promptTokenCount, b.usageMetadata?.candidatesTokenCount);
  }
}

export async function complete(transport: Transport, p: ProviderConfig, r: CompleteRequest): Promise<CompleteResult> {
  const body = await send(transport, completionRequest(p, r));
  const text = cleanAnswer(completionText(p, body));
  const usage = completionUsage(p, body);
  const billed = usage ? { usage } : {};
  if (!r.json) return { text, ...billed };
  try {
    return { text, data: parseJsonAnswer(text), ...billed };
  } catch (e) {
    if (e instanceof ProviderError) {
      e.answer = text;
      if (usage) e.usage = usage;
    }
    throw e;
  }
}

/** Model ids the provider reports, sorted. */
export async function listModels(transport: Transport, p: ProviderConfig): Promise<string[]> {
  const wire = KINDS[p.kind].wire;
  const path = wire === "anthropic" ? "/v1/models?limit=1000" : wire === "google" ? "/models?pageSize=1000" : "/models";
  const req = request(p, "GET", path, undefined, wire === "anthropic" ? ANTHROPIC_HEADERS : {});
  // Mammouth's published API has no /v1/models; this is its list for a key, so it also checks the key.
  if (p.kind === "mammouth") req.url = req.url.replace(/(\/v1)?\/models$/, "/cursor/v1/models");
  const body = (await send(transport, req)) as Record<string, any>;
  const ids: string[] = wire === "google"
    ? (body.models ?? [])
        .filter((m: any) => !m.supportedGenerationMethods || ["generateContent", "embedContent", "batchEmbedContents"].some((x) => m.supportedGenerationMethods.includes(x)))
        .map((m: any) => String(m.name).replace(/^models\//, ""))
    : (body.data ?? []).map((m: any) => String(m.id));
  const useful = p.kind === "mammouth" ? ids.filter((id) => !MAMMOUTH_IMAGE.test(id)) : ids;
  return [...new Set(useful)].sort((a, b) => a.localeCompare(b));
}
