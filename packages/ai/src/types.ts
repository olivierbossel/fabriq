import { z } from "zod";

/** Provider kinds the application knows how to talk to. */
export const PROVIDER_KINDS = ["anthropic", "openai", "mistral", "google", "mammouth", "builtin", "ollama", "lmstudio", "llamacpp", "openai_compatible"] as const;
export type ProviderKind = (typeof PROVIDER_KINDS)[number];

export type WireFormat = "anthropic" | "openai" | "google";
export type AuthScheme = "bearer" | "x-api-key" | "x-goog-api-key" | "none";

export interface KindInfo {
  wire: WireFormat;
  /** Cloud providers need a key; local ones do not (a key is optional for a custom compatible endpoint). */
  location: "cloud" | "local" | "custom";
  defaultBaseUrl: string;
  auth: AuthScheme;
  /** Display name: a product name, the same in every language. */
  name: string;
}

export const KINDS: Record<ProviderKind, KindInfo> = {
  anthropic: { wire: "anthropic", location: "cloud", defaultBaseUrl: "https://api.anthropic.com", auth: "x-api-key", name: "Anthropic" },
  openai: { wire: "openai", location: "cloud", defaultBaseUrl: "https://api.openai.com/v1", auth: "bearer", name: "OpenAI" },
  mistral: { wire: "openai", location: "cloud", defaultBaseUrl: "https://api.mistral.ai/v1", auth: "bearer", name: "Mistral" },
  google: { wire: "google", location: "cloud", defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta", auth: "x-goog-api-key", name: "Google Gemini" },
  // One key for models of many makers (Claude, GPT, Gemini, Mistral…), behind an OpenAI-compatible gateway.
  mammouth: { wire: "openai", location: "cloud", defaultBaseUrl: "https://api.mammouth.ai/v1", auth: "bearer", name: "Mammouth AI" },
  // Models downloaded from the catalogue and run by the desktop app itself; the shell serves this fixed address.
  builtin: { wire: "openai", location: "local", defaultBaseUrl: "http://timbr.local/v1", auth: "none", name: "On this computer" },
  ollama: { wire: "openai", location: "local", defaultBaseUrl: "http://localhost:11434/v1", auth: "none", name: "Ollama" },
  lmstudio: { wire: "openai", location: "local", defaultBaseUrl: "http://localhost:1234/v1", auth: "none", name: "LM Studio" },
  llamacpp: { wire: "openai", location: "local", defaultBaseUrl: "http://localhost:8080/v1", auth: "none", name: "llama.cpp" },
  openai_compatible: { wire: "openai", location: "custom", defaultBaseUrl: "", auth: "bearer", name: "OpenAI-compatible" },
};

export const CAPABILITIES = ["text", "json", "vision", "embedding"] as const;
export type Capability = (typeof CAPABILITIES)[number];

/** AI tasks and the checks a model must pass to serve them. */
export const TASKS = {
  drawing_intake: ["text", "json", "vision"],
  extraction: ["text", "json"],
  embedding: ["embedding"],
} as const satisfies Record<string, readonly Capability[]>;
export type Task = keyof typeof TASKS;

const ProbeResult = z.object({ ok: z.boolean(), error: z.string().optional() });
export type ProbeResult = z.infer<typeof ProbeResult>;

const ModelCheck = z.object({
  checkedAt: z.string(),
  results: z.partialRecord(z.enum(CAPABILITIES), ProbeResult),
});
export type ModelCheck = z.infer<typeof ModelCheck>;

export const ProviderConfig = z.object({
  id: z.string().min(1),
  kind: z.enum(PROVIDER_KINDS),
  name: z.string().min(1),
  baseUrl: z.string(),
  /** Probe results by model id. */
  checks: z.record(z.string(), ModelCheck).default({}),
});
export type ProviderConfig = z.infer<typeof ProviderConfig>;

const Route = z.object({ providerId: z.string(), model: z.string() });
export type Route = z.infer<typeof Route>;

export const AiSettings = z.object({
  version: z.literal(1),
  providers: z.array(ProviderConfig).default([]),
  routes: z.partialRecord(z.enum(Object.keys(TASKS) as [Task, ...Task[]]), Route).default({}),
  /** Drawing intake: show the model up to two similar reviewed past jobs from the library as examples. */
  intakeExamples: z.boolean().default(false),
});
export type AiSettings = z.infer<typeof AiSettings>;

export const emptySettings = (): AiSettings => ({ version: 1, providers: [], routes: {}, intakeExamples: false });

/** Reads stored settings; anything unreadable gives empty settings rather than blocking the app. */
export function parseSettings(raw: unknown): AiSettings {
  const r = AiSettings.safeParse(raw);
  return r.success ? r.data : emptySettings();
}

/* ---------- transport ---------- */

/** An HTTP request built by an adapter. The transport adds the provider's key according to `auth`. */
export interface HttpRequest {
  providerId: string;
  auth: AuthScheme;
  method: "GET" | "POST";
  url: string;
  headers: Record<string, string>;
  body?: string;
}

export interface HttpResponse {
  status: number;
  body: string;
}

export type Transport = (req: HttpRequest) => Promise<HttpResponse>;

/* ---------- prompts ---------- */

export type ContentPart = { type: "text"; text: string } | { type: "image"; mediaType: "image/png" | "image/jpeg" | "image/webp"; base64: string };

export interface CompleteRequest {
  model: string;
  system?: string;
  /** One user turn: text and images. */
  content: ContentPart[];
  /** Ask for a JSON object as the whole answer. */
  json?: boolean;
  maxTokens?: number;
  temperature?: number;
  /** How hard a reasoning model thinks, where the provider takes it (Claude 5 models). Provider default when absent. */
  effort?: "low" | "medium" | "high" | "xhigh" | "max";
}

export interface CompleteResult {
  text: string;
  /** Parsed object when `json` was asked and the answer parsed. */
  data?: unknown;
  /** Tokens billed, when the provider reports them. */
  usage?: TokenUsage;
}

/** Tokens a request used: what the provider bills. */
export interface TokenUsage {
  /** All input tokens, cached ones included. */
  input: number;
  output: number;
  /** Input tokens written to the provider's prompt cache (billed a little above input). */
  cacheWritten?: number;
  /** Input tokens read from the prompt cache (billed at a tenth of input). */
  cacheRead?: number;
}

/** Error from a provider, with the HTTP status when there was one. */
export class ProviderError extends Error {
  readonly status: number | undefined;
  /** A known reason the interface can translate, for example `no_embeddings`. */
  code: string | undefined;
  /** The answer's text, when the provider answered but the answer could not be used (for example not JSON). */
  answer: string | undefined;
  /** Tokens billed for that answer, when reported. */
  usage: TokenUsage | undefined;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "ProviderError";
    this.status = status;
  }
}
