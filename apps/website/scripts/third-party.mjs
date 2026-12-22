// Writes src/data/third-party.json: the open-source software inside the Fabriq app,
// for the "Third-party licences" page. Run with `pnpm --filter @timbr/website licenses`
// after the app's dependencies change.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../../..");
const desktop = resolve(root, "apps/desktop");
const out = resolve(here, "../src/data/third-party.json");

const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });

/** JavaScript packages shipped in the app (production dependencies only). */
function npm() {
  const byLicence = JSON.parse(run("pnpm", ["licenses", "list", "--json", "--prod"], desktop));
  const list = [];
  for (const [licence, pkgs] of Object.entries(byLicence)) {
    for (const p of pkgs) {
      if (p.name.startsWith("@timbr/")) continue;
      for (const version of p.versions) list.push({ name: p.name, version, licence, url: p.homepage ?? `https://www.npmjs.com/package/${p.name}` });
    }
  }
  return list;
}

/** Rust crates compiled into the app. */
function rust() {
  const meta = JSON.parse(run("cargo", ["metadata", "--format-version", "1", "--locked"], resolve(desktop, "src-tauri")));
  const own = new Set(meta.workspace_members);
  return meta.packages
    .filter((p) => !own.has(p.id))
    .map((p) => ({ name: p.name, version: p.version, licence: p.license ?? (p.license_file ? "See licence file" : "Unknown"), url: p.repository ?? p.homepage ?? `https://crates.io/crates/${p.name}` }));
}

/** Not found by the package managers: bundled programs, downloaded assets and models. */
const other = [
  { name: "llama.cpp (llama-server)", note: "bundled", licence: "MIT", url: "https://github.com/ggml-org/llama.cpp" },
  { name: "Poly Haven HDRIs", note: "downloaded", licence: "CC0-1.0", url: "https://polyhaven.com/license" },
  { name: "Public Sans", note: "bundled", licence: "OFL-1.1", url: "https://github.com/uswds/public-sans" },
  { name: "Gemma 3", note: "model", licence: "Gemma Terms of Use", url: "https://ai.google.dev/gemma/terms" },
  { name: "Qwen2.5-VL", note: "model", licence: "Apache-2.0", url: "https://huggingface.co/Qwen/Qwen2.5-VL-7B-Instruct" },
  { name: "Qwen3", note: "model", licence: "Apache-2.0", url: "https://huggingface.co/Qwen/Qwen3-8B" },
  { name: "BGE-M3", note: "model", licence: "MIT", url: "https://huggingface.co/BAAI/bge-m3" },
];

const byName = (a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version);
const data = { generated: new Date().toISOString().slice(0, 10), other, npm: npm().sort(byName), rust: rust().sort(byName) };
writeFileSync(out, JSON.stringify(data, null, 1) + "\n");
console.log(`${data.npm.length} npm packages, ${data.rust.length} crates → ${out}`);
