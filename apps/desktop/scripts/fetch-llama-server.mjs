#!/usr/bin/env node
/**
 * Builds the `llama-server` sidecar (llama.cpp, MIT) for the current target from one pinned llama.cpp tag and puts it
 * at `src-tauri/binaries/llama-server-<target triple>[.exe]`, where Tauri's `bundle.externalBin` expects it.
 *
 * Why a build and not the release archive: the prebuilt macOS archive ships `llama-server` with ten shared libraries
 * loaded through `@loader_path`, which a Tauri sidecar cannot carry cleanly (sidecars are single files copied next to
 * the app's executable). A static build (`BUILD_SHARED_LIBS=OFF`, Metal shaders embedded) is one self-contained file
 * that links only system frameworks. See openspec/changes/add-local-models/design.md (decision 1).
 *
 * The source is pinned twice: by tag and by the commit the tag must point to; the build stops if they differ.
 * Needs git, cmake and a C++ toolchain (Xcode command line tools on macOS). Does nothing when the binary for the
 * pinned tag is already there. Run by Tauri's beforeDevCommand / beforeBuildCommand, or by hand:
 * `pnpm --filter @timbr/desktop fetch:llama-server`.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const LLAMA_TAG = "b12991";
export const LLAMA_COMMIT = "7a7142b20f012d06e9a351e3ab0bc9b6553b9475";
const REPO = "https://github.com/ggml-org/llama.cpp.git";

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, "..");
const binaries = join(app, "src-tauri", "binaries");
// Outside src-tauri so `tauri dev` does not watch the build tree.
const cache = join(app, "node_modules", ".cache", `llama.cpp-${LLAMA_TAG}`);

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: "inherit", ...opts });
const out = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: "utf8", ...opts }).trim();

function targetTriple() {
  if (process.env.TAURI_ENV_TARGET_TRIPLE) return process.env.TAURI_ENV_TARGET_TRIPLE;
  const host = out("rustc", ["-vV"]).split("\n").find((l) => l.startsWith("host:"));
  if (!host) throw new Error("cannot read the target triple from `rustc -vV`");
  return host.slice("host:".length).trim();
}

/** CMake options per target: Metal on Apple Silicon, CPU elsewhere (Windows and Linux are scripted, not verified). */
function cmakeOptions(triple) {
  const common = [
    "-DCMAKE_BUILD_TYPE=Release",
    "-DBUILD_SHARED_LIBS=OFF",
    "-DLLAMA_CURL=OFF",
    "-DLLAMA_OPENSSL=OFF",
    "-DLLAMA_BUILD_TESTS=OFF",
    "-DLLAMA_BUILD_EXAMPLES=OFF",
    "-DGGML_RPC=OFF",
    `-DLLAMA_BUILD_NUMBER=${LLAMA_TAG.slice(1)}`,
    `-DLLAMA_BUILD_COMMIT=${LLAMA_COMMIT.slice(0, 9)}`,
  ];
  if (triple === "aarch64-apple-darwin") return [...common, "-DGGML_METAL=ON", "-DGGML_METAL_EMBED_LIBRARY=ON", "-DCMAKE_OSX_DEPLOYMENT_TARGET=13.3"];
  if (triple === "x86_64-apple-darwin") return [...common, "-DGGML_METAL=OFF", "-DCMAKE_OSX_DEPLOYMENT_TARGET=13.3"];
  if (triple.includes("windows")) return [...common, "-DGGML_NATIVE=OFF", "-DGGML_CPU_ALL_VARIANTS=OFF"];
  return [...common, "-DGGML_NATIVE=OFF"];
}

function main() {
  const triple = targetTriple();
  const exe = triple.includes("windows") ? ".exe" : "";
  const target = join(binaries, `llama-server-${triple}${exe}`);
  const stamp = join(binaries, `llama-server-${triple}.version`);
  if (existsSync(target) && existsSync(stamp) && readFileSync(stamp, "utf8").trim() === LLAMA_COMMIT) {
    console.log(`llama-server ${LLAMA_TAG} for ${triple} is ready.`);
    return;
  }
  for (const tool of ["git", "cmake"]) {
    try {
      out(tool, ["--version"]);
    } catch {
      throw new Error(`${tool} is needed to build llama-server (llama.cpp ${LLAMA_TAG}); install it and run again.`);
    }
  }

  const src = join(cache, "src");
  if (!existsSync(join(src, ".git"))) {
    rmSync(cache, { recursive: true, force: true });
    mkdirSync(cache, { recursive: true });
    console.log(`Fetching llama.cpp ${LLAMA_TAG}…`);
    run("git", ["-c", "advice.detachedHead=false", "clone", "--quiet", "--depth", "1", "--branch", LLAMA_TAG, REPO, src]);
  }
  const head = out("git", ["rev-parse", "HEAD"], { cwd: src });
  if (head !== LLAMA_COMMIT) {
    rmSync(cache, { recursive: true, force: true });
    throw new Error(`llama.cpp ${LLAMA_TAG} points to ${head}, expected ${LLAMA_COMMIT}: refusing to build.`);
  }

  const build = join(cache, `build-${triple}`);
  console.log(`Building llama-server ${LLAMA_TAG} for ${triple} (a few minutes the first time)…`);
  run("cmake", ["-S", src, "-B", build, ...cmakeOptions(triple)]);
  run("cmake", ["--build", build, "--config", "Release", "--target", "llama-server", "-j", String(Math.max(2, cpus().length - 2))]);

  const built = [join(build, "bin", `llama-server${exe}`), join(build, "bin", "Release", `llama-server${exe}`)].find(existsSync);
  if (!built) throw new Error("the build finished without a llama-server binary");
  mkdirSync(binaries, { recursive: true });
  copyFileSync(built, target);
  chmodSync(target, 0o755);
  writeFileSync(stamp, `${LLAMA_COMMIT}\n`);
  console.log(`llama-server ${LLAMA_TAG} → ${target}`);
}

try {
  main();
} catch (e) {
  console.error(`fetch-llama-server: ${e instanceof Error ? e.message : e}`);
  process.exit(1);
}
