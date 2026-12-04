import { resolveRoute } from "./probes.ts";
import { KINDS, TASKS, type AiSettings, type Capability, type ProviderConfig, type Task } from "./types.ts";

/**
 * Local models the desktop app can download and run itself (llama.cpp `llama-server`).
 * Every repository, pinned commit, file size and sha256 was checked against Hugging Face (2026-12-04); the shell
 * downloads only `https://huggingface.co/<repo>/resolve/<revision>/<file>` and checks each sha256 before use.
 */
export interface CatalogueFile {
  name: string;
  /** Bytes. */
  size: number;
  sha256: string;
  /** `weights` for `--model`, `mmproj` for a vision model's projector. */
  role: "weights" | "mmproj";
}

export interface CatalogueModel {
  /** Also the model name in requests to the built-in provider. */
  id: string;
  family: string;
  /** Display name: a product name, the same in every language. */
  name: string;
  repo: string;
  /** Hugging Face commit the files are taken from. */
  revision: string;
  files: CatalogueFile[];
  /** Which llama-server slot runs it. */
  kind: "chat" | "embedding";
  capabilities: Capability[];
  tasks: Task[];
  /** Memory the computer should have to run it comfortably, in GB. */
  minMemoryGb: number;
  /** Context size given to the server, in tokens. */
  context: number;
  licence: { name: string; url: string };
}

const HF = "https://huggingface.co";
const GEMMA_TERMS = { name: "Gemma Terms of Use", url: "https://ai.google.dev/gemma/terms" };
const APACHE = (repo: string) => ({ name: "Apache-2.0", url: `${HF}/${repo}` });

export const CATALOGUE: readonly CatalogueModel[] = [
  {
    id: "gemma-3-4b", family: "Gemma 3", name: "Gemma 3 4B", kind: "chat",
    repo: "ggml-org/gemma-3-4b-it-GGUF", revision: "d0976223747697cb51e056d85c532013931fe52e",
    files: [
      { name: "gemma-3-4b-it-Q4_K_M.gguf", size: 2_489_757_856, sha256: "882e8d2db44dc554fb0ea5077cb7e4bc49e7342a1f0da57901c0802ea21a0863", role: "weights" },
      { name: "mmproj-model-f16.gguf", size: 851_251_104, sha256: "8c0fb064b019a6972856aaae2c7e4792858af3ca4561be2dbf649123ba6c40cb", role: "mmproj" },
    ],
    capabilities: ["text", "json", "vision"], tasks: ["drawing_intake", "extraction"], minMemoryGb: 8, context: 8192, licence: GEMMA_TERMS,
  },
  {
    id: "qwen2.5-vl-7b", family: "Qwen2.5-VL", name: "Qwen2.5-VL 7B", kind: "chat",
    repo: "ggml-org/Qwen2.5-VL-7B-Instruct-GGUF", revision: "508edd0afaa66bb9e9f40587acc2184f02daf1f6",
    files: [
      { name: "Qwen2.5-VL-7B-Instruct-Q4_K_M.gguf", size: 4_683_072_032, sha256: "9258bf05b12686d097ff3b6b18d968ab393649780aa2b3cd67fec43d50554392", role: "weights" },
      { name: "mmproj-Qwen2.5-VL-7B-Instruct-Q8_0.gguf", size: 853_119_712, sha256: "2ddb555391bae966e412deab9e07b58afa18bcc06930ba0f1c78a3695ab9e506", role: "mmproj" },
    ],
    capabilities: ["text", "json", "vision"], tasks: ["drawing_intake", "extraction"], minMemoryGb: 12, context: 8192,
    licence: APACHE("ggml-org/Qwen2.5-VL-7B-Instruct-GGUF"),
  },
  {
    id: "gemma-3-12b", family: "Gemma 3", name: "Gemma 3 12B", kind: "chat",
    repo: "ggml-org/gemma-3-12b-it-GGUF", revision: "ec0cbabd8dbff316f659876a50202295c3c4a314",
    files: [
      { name: "gemma-3-12b-it-Q4_K_M.gguf", size: 7_300_574_976, sha256: "7bb69bff3f48a7b642355d64a90e481182a7794707b3133890646b1efa778ff5", role: "weights" },
      { name: "mmproj-model-f16.gguf", size: 854_200_224, sha256: "30c02d056410848227001830866e0a269fcc28aaf8ca971bded494003de9f5a5", role: "mmproj" },
    ],
    capabilities: ["text", "json", "vision"], tasks: ["drawing_intake", "extraction"], minMemoryGb: 16, context: 8192, licence: GEMMA_TERMS,
  },
  {
    id: "qwen3-4b", family: "Qwen3", name: "Qwen3 4B", kind: "chat",
    repo: "Qwen/Qwen3-4B-GGUF", revision: "bc640142c66e1fdd12af0bd68f40445458f3869b",
    files: [{ name: "Qwen3-4B-Q4_K_M.gguf", size: 2_497_280_256, sha256: "7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5", role: "weights" }],
    capabilities: ["text", "json"], tasks: ["extraction"], minMemoryGb: 8, context: 16384, licence: APACHE("Qwen/Qwen3-4B-GGUF"),
  },
  {
    id: "qwen3-8b", family: "Qwen3", name: "Qwen3 8B", kind: "chat",
    repo: "Qwen/Qwen3-8B-GGUF", revision: "7c41481f57cb95916b40956ab2f0b139b296d974",
    files: [{ name: "Qwen3-8B-Q4_K_M.gguf", size: 5_027_783_488, sha256: "d98cdcbd03e17ce47681435b5150e34c1417f50b5c0019dd560e4882c5745785", role: "weights" }],
    capabilities: ["text", "json"], tasks: ["extraction"], minMemoryGb: 12, context: 16384, licence: APACHE("Qwen/Qwen3-8B-GGUF"),
  },
  {
    id: "bge-m3", family: "BGE-M3", name: "BGE-M3", kind: "embedding",
    repo: "ggml-org/bge-m3-Q8_0-GGUF", revision: "9eba04c5d75ba5a1595e45de734d36bef4e5cb98",
    files: [{ name: "bge-m3-q8_0.gguf", size: 634_553_760, sha256: "aa473d51f451a22f0fcf39ba3330c14bed38a385712b1113440f69df4047a173", role: "weights" }],
    capabilities: ["embedding"], tasks: ["embedding"], minMemoryGb: 4, context: 8192,
    licence: { name: "MIT", url: `${HF}/BAAI/bge-m3` },
  },
  {
    id: "nomic-embed-text-v1.5", family: "Nomic Embed", name: "nomic-embed-text v1.5", kind: "embedding",
    repo: "nomic-ai/nomic-embed-text-v1.5-GGUF", revision: "0188c9bf409793f810680a5a431e7b899c46104c",
    files: [{ name: "nomic-embed-text-v1.5.Q8_0.gguf", size: 146_146_432, sha256: "3e24342164b3d94991ba9692fdc0dd08e3fd7362e0aacc396a9a5c54a544c3b7", role: "weights" }],
    capabilities: ["embedding"], tasks: ["embedding"], minMemoryGb: 2, context: 2048, licence: APACHE("nomic-ai/nomic-embed-text-v1.5-GGUF"),
  },
];

export const catalogueModel = (id: string): CatalogueModel | undefined => CATALOGUE.find((m) => m.id === id);

/** Bytes to download for a model. */
export const downloadSize = (m: CatalogueModel): number => m.files.reduce((n, f) => n + f.size, 0);

/** What the desktop shell needs to download and run a model. */
export const modelSpec = (m: CatalogueModel) => ({ id: m.id, repo: m.repo, revision: m.revision, files: m.files, kind: m.kind, context: m.context });
export type ModelSpec = ReturnType<typeof modelSpec>;

const GB = 1024 ** 3;
/** Assumed when the memory is unknown. */
const DEFAULT_MEMORY = 16 * GB;

/** Whether a model needs more memory than the computer has. */
export const tooLarge = (m: CatalogueModel, totalMemory: number | null | undefined): boolean => m.minMemoryGb * GB > (totalMemory ?? DEFAULT_MEMORY);

/**
 * One recommended model per task for a computer's memory. A model is chosen among those that need at most half the
 * memory (the rest is for the system, timbr and the other model), the most capable (largest need) first; with nothing
 * that small, the smallest that fits. Extraction takes the drawing-intake model when it can serve both, so one chat
 * model covers both tasks (the runtime runs one chat model at a time).
 */
export function recommend(catalogue: readonly CatalogueModel[], totalMemory: number | null | undefined): Partial<Record<Task, string>> {
  const memory = totalMemory ?? DEFAULT_MEMORY;
  const pick = (task: Task): CatalogueModel | undefined => {
    const fits = catalogue.filter((m) => m.tasks.includes(task) && m.minMemoryGb * GB <= memory);
    const comfortable = fits.filter((m) => m.minMemoryGb * GB <= memory / 2);
    if (comfortable.length) return comfortable.reduce((a, b) => (b.minMemoryGb > a.minMemoryGb ? b : a));
    return fits.reduce<CatalogueModel | undefined>((a, b) => (!a || b.minMemoryGb < a.minMemoryGb ? b : a), undefined);
  };
  const out: Partial<Record<Task, string>> = {};
  const intake = pick("drawing_intake");
  if (intake) out.drawing_intake = intake.id;
  const extraction = intake?.tasks.includes("extraction") ? intake : pick("extraction");
  if (extraction) out.extraction = extraction.id;
  const embedding = pick("embedding");
  if (embedding) out.embedding = embedding.id;
  return out;
}

/** The checks worth running for a catalogue model: the ones it can pass. */
export const checksFor = (m: CatalogueModel): Capability[] => [...m.capabilities];

/** The id of the single built-in provider. */
export const BUILTIN_ID = "builtin";

/** Settings with the built-in provider, added when missing. */
export function ensureBuiltin(settings: AiSettings): AiSettings {
  if (settings.providers.some((p) => p.kind === "builtin")) return settings;
  const p: ProviderConfig = { id: BUILTIN_ID, kind: "builtin", name: KINDS.builtin.name, baseUrl: KINDS.builtin.defaultBaseUrl, checks: {} };
  return { ...settings, providers: [...settings.providers, p] };
}

export const builtinProvider = (settings: AiSettings): ProviderConfig | undefined => settings.providers.find((p) => p.kind === "builtin");

/**
 * Routes to `model` of `providerId` every task whose checks it passed and that has no usable route. A usable route is
 * never changed. Returns the new settings and the tasks that now use the model.
 */
export function autoRoutes(settings: AiSettings, providerId: string, model: string, hasKey: (providerId: string) => boolean): { settings: AiSettings; tasks: Task[] } {
  const provider = settings.providers.find((p) => p.id === providerId);
  const check = provider?.checks[model];
  if (!check) return { settings, tasks: [] };
  const tasks = (Object.keys(TASKS) as Task[]).filter((task) =>
    TASKS[task].every((c) => check.results[c]?.ok) && !resolveRoute(settings, task, hasKey).ok);
  if (!tasks.length) return { settings, tasks };
  const routes = { ...settings.routes };
  for (const task of tasks) routes[task] = { providerId, model };
  return { settings: { ...settings, routes }, tasks };
}

/** Settings without the checks of a deleted model (its routes then report `not_checked`). */
export function forgetModel(settings: AiSettings, providerId: string, model: string): AiSettings {
  return {
    ...settings,
    providers: settings.providers.map((p) => {
      if (p.id !== providerId || !(model in p.checks)) return p;
      const { [model]: _, ...checks } = p.checks;
      return { ...p, checks };
    }),
  };
}
