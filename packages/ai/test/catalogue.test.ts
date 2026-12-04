import { describe, expect, it } from "vitest";
import {
  autoRoutes, BUILTIN_ID, CATALOGUE, checksFor, downloadSize, emptySettings, ensureBuiltin, forgetModel, KINDS, parseSettings, recommend, resolveRoute,
  TASKS, tooLarge, type AiSettings, type ModelCheck, type Task,
} from "../src/index.ts";

const GB = 1024 ** 3;

describe("catalogue", () => {
  it("has unique ids and well-formed files", () => {
    expect(new Set(CATALOGUE.map((m) => m.id)).size).toBe(CATALOGUE.length);
    for (const m of CATALOGUE) {
      expect(m.id).toMatch(/^[a-z0-9][a-z0-9._-]*$/);
      expect(m.repo).toMatch(/^[\w.-]+\/[\w.-]+$/);
      expect(m.revision).toMatch(/^[0-9a-f]{40}$/);
      expect(m.files.filter((f) => f.role === "weights")).toHaveLength(1);
      for (const f of m.files) {
        expect(f.sha256).toMatch(/^[0-9a-f]{64}$/);
        expect(f.name).toMatch(/^[\w.-]+\.gguf$/);
        expect(f.size).toBeGreaterThan(10_000_000);
      }
      expect(m.licence.url).toMatch(/^https:\/\//);
    }
  });

  it("gives vision models a projector and only vision models", () => {
    for (const m of CATALOGUE) {
      expect(m.files.some((f) => f.role === "mmproj")).toBe(m.capabilities.includes("vision"));
      expect(m.kind === "embedding").toBe(m.capabilities.includes("embedding"));
    }
  });

  it("serves every task, and only with the capabilities the task needs", () => {
    for (const task of Object.keys(TASKS) as Task[]) {
      const models = CATALOGUE.filter((m) => m.tasks.includes(task));
      expect(models.length, task).toBeGreaterThan(0);
      for (const m of models) expect(TASKS[task].every((c) => m.capabilities.includes(c)), `${m.id} ${task}`).toBe(true);
    }
    expect(checksFor(CATALOGUE.find((m) => m.id === "qwen3-4b")!)).toEqual(["text", "json"]);
  });

  it("sizes downloads", () => {
    expect(downloadSize(CATALOGUE.find((m) => m.id === "gemma-3-4b")!)).toBe(2_489_757_856 + 851_251_104);
  });
});

describe("recommend", () => {
  it("one vision model for intake and extraction on 16 GB, multilingual embeddings", () => {
    expect(recommend(CATALOGUE, 16 * GB)).toEqual({ drawing_intake: "gemma-3-4b", extraction: "gemma-3-4b", embedding: "bge-m3" });
  });

  it("larger models with more memory", () => {
    expect(recommend(CATALOGUE, 36 * GB).drawing_intake).toBe("gemma-3-12b");
  });

  it("the smallest that fits on a small computer, nothing that does not fit", () => {
    expect(recommend(CATALOGUE, 8 * GB)).toEqual({ drawing_intake: "gemma-3-4b", extraction: "gemma-3-4b", embedding: "bge-m3" });
    expect(recommend(CATALOGUE, 4 * GB)).toEqual({ embedding: "nomic-embed-text-v1.5" });
  });

  it("assumes 16 GB when the memory is unknown", () => {
    expect(recommend(CATALOGUE, null)).toEqual(recommend(CATALOGUE, 16 * GB));
  });

  it("flags models too large for the computer", () => {
    const big = CATALOGUE.find((m) => m.id === "gemma-3-12b")!;
    expect(tooLarge(big, 8 * GB)).toBe(true);
    expect(tooLarge(big, 32 * GB)).toBe(false);
  });
});

const passed = (...caps: string[]): ModelCheck => ({ checkedAt: "2026-12-04T00:00:00Z", results: Object.fromEntries(caps.map((c) => [c, { ok: true }])) });

function withCheck(s: AiSettings, model: string, check: ModelCheck): AiSettings {
  const b = ensureBuiltin(s);
  return { ...b, providers: b.providers.map((p) => (p.id === BUILTIN_ID ? { ...p, checks: { ...p.checks, [model]: check } } : p)) };
}

describe("built-in provider and automatic routes", () => {
  it("adds one built-in provider at the fixed address", () => {
    const s = ensureBuiltin(ensureBuiltin(emptySettings()));
    expect(s.providers).toHaveLength(1);
    expect(s.providers[0]!).toMatchObject({ id: BUILTIN_ID, kind: "builtin", baseUrl: "http://timbr.local/v1" });
    expect(KINDS.builtin).toMatchObject({ wire: "openai", location: "local", auth: "none" });
  });

  it("older settings still parse", () => {
    const old = { version: 1, providers: [{ id: "o", kind: "ollama", name: "Ollama", baseUrl: "http://localhost:11434/v1", checks: {} }], routes: {} };
    expect(parseSettings(old).providers[0]?.kind).toBe("ollama");
  });

  it("routes the tasks a new vision model passed when nothing is routed", () => {
    const s = withCheck(emptySettings(), "gemma-3-4b", passed("text", "json", "vision"));
    const r = autoRoutes(s, BUILTIN_ID, "gemma-3-4b", () => false);
    expect(r.tasks).toEqual(["drawing_intake", "extraction"]);
    expect(resolveRoute(r.settings, "drawing_intake", () => false).ok).toBe(true);
    expect(r.settings.routes.embedding).toBeUndefined();
  });

  it("never replaces a working route, but replaces a broken one", () => {
    let s: AiSettings = {
      ...emptySettings(),
      providers: [{ id: "cloud", kind: "openai", name: "OpenAI", baseUrl: "", checks: { "gpt-x": passed("text", "json", "vision") } }],
      routes: { drawing_intake: { providerId: "cloud", model: "gpt-x" }, extraction: { providerId: "gone", model: "y" } },
    };
    s = withCheck(s, "gemma-3-4b", passed("text", "json", "vision"));
    const r = autoRoutes(s, BUILTIN_ID, "gemma-3-4b", (id) => id === "cloud");
    expect(r.tasks).toEqual(["extraction"]);
    expect(r.settings.routes.drawing_intake).toEqual({ providerId: "cloud", model: "gpt-x" });
  });

  it("does not route a task whose check failed", () => {
    const s = withCheck(emptySettings(), "qwen3-4b", { checkedAt: "x", results: { text: { ok: true }, json: { ok: false, error: "no" } } });
    expect(autoRoutes(s, BUILTIN_ID, "qwen3-4b", () => false).tasks).toEqual([]);
  });

  it("forgetting a deleted model leaves its route not checked", () => {
    const s = autoRoutes(withCheck(emptySettings(), "bge-m3", passed("embedding")), BUILTIN_ID, "bge-m3", () => false).settings;
    const after = forgetModel(s, BUILTIN_ID, "bge-m3");
    expect(resolveRoute(after, "embedding", () => false)).toMatchObject({ ok: false, reason: "not_checked" });
  });
});
