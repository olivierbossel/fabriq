import { complete } from "./adapters.ts";
import { probeEmbedding } from "./embeddings.ts";
import { CAPABILITIES, KINDS, TASKS, type AiSettings, type Capability, type ModelCheck, type ProbeResult, type ProviderConfig, type Route, type Task, type Transport } from "./types.ts";

/** 64×64 PNG filled with red (#e01010), the image for the vision probe. */
export const RED_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAT0lEQVR42u3PQQkAAAgEsItw/dMZxQi+hcEKLNO+FgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQGBywLQTQDx3uY1cQAAAABJRU5ErkJggg==";

/* Generous token budget: reasoning models spend tokens thinking before they answer. */
const PROBE_TOKENS = 2048;

type Probe = (t: Transport, p: ProviderConfig, model: string) => Promise<ProbeResult>;

const PROBES: Record<Capability, Probe> = {
  text: async (t, p, model) => {
    const r = await complete(t, p, { model, maxTokens: PROBE_TOKENS, temperature: 0, content: [{ type: "text", text: "Reply with the single word: ready" }] });
    return /ready/i.test(r.text) ? { ok: true } : { ok: false, error: `Unexpected answer: ${r.text.slice(0, 80)}` };
  },
  json: async (t, p, model) => {
    const r = await complete(t, p, {
      model, json: true, maxTokens: PROBE_TOKENS, temperature: 0,
      content: [{ type: "text", text: 'Return a JSON object with one key "sum" whose value is 2 + 3 as a number.' }],
    });
    const sum = (r.data as { sum?: unknown } | undefined)?.sum;
    return Number(sum) === 5 ? { ok: true } : { ok: false, error: `Unexpected answer: ${r.text.slice(0, 80)}` };
  },
  vision: async (t, p, model) => {
    const r = await complete(t, p, {
      model, maxTokens: PROBE_TOKENS, temperature: 0,
      content: [
        { type: "image", mediaType: "image/png", base64: RED_PNG_BASE64 },
        { type: "text", text: "What colour fills this image? Answer with one English word." },
      ],
    });
    return /\bred\b/i.test(r.text) ? { ok: true } : { ok: false, error: `Unexpected answer: ${r.text.slice(0, 80)}` };
  },
  embedding: probeEmbedding,
};

/** Runs the probes for a model. A failed request counts as a failed probe and keeps its error text. */
export async function checkModel(transport: Transport, p: ProviderConfig, model: string, now: Date, capabilities: readonly Capability[] = CAPABILITIES): Promise<ModelCheck> {
  const results: ModelCheck["results"] = {};
  for (const cap of capabilities) {
    try {
      results[cap] = await PROBES[cap](transport, p, model);
    } catch (e) {
      results[cap] = { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }
  return { checkedAt: now.toISOString(), results };
}

export type RouteProblem = "no_route" | "provider_missing" | "missing_key" | "not_checked" | "capability_failed";

export type RouteStatus =
  | { ok: true; route: Route; provider: ProviderConfig }
  | { ok: false; reason: RouteProblem; route?: Route; missing?: Capability[] };

/**
 * Whether a task can run, and if not, why. `hasKey` tells whether a provider's key is stored.
 * The interface translates the reason codes.
 */
export function resolveRoute(settings: AiSettings, task: Task, hasKey: (providerId: string) => boolean): RouteStatus {
  const route = settings.routes[task];
  if (!route) return { ok: false, reason: "no_route" };
  const provider = settings.providers.find((p) => p.id === route.providerId);
  if (!provider) return { ok: false, reason: "provider_missing", route };
  if (KINDS[provider.kind].location === "cloud" && !hasKey(provider.id)) return { ok: false, reason: "missing_key", route };
  const check = provider.checks[route.model];
  const needed = TASKS[task];
  if (!check || needed.some((c) => check.results[c] === undefined)) return { ok: false, reason: "not_checked", route };
  const missing = needed.filter((c) => !check.results[c]?.ok);
  if (missing.length) return { ok: false, reason: "capability_failed", route, missing };
  return { ok: true, route, provider };
}
