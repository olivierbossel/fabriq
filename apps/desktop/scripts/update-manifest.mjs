// Writes latest.json, the file installed copies of timbr read to find an update (src-tauri/src/updates.rs), from the
// installers of one release and their signatures (<installer>.sig, made by `tauri build` with the signing key).
//   node update-manifest.mjs <folder> <version> <download URL of the folder>
// Fails when an installer has no signature or an unknown name, rather than leave a system without updates.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ARCH = { x64: "x86_64", x86_64: "x86_64", amd64: "x86_64", aarch64: "aarch64", arm64: "aarch64" };
/** Installer file names, and the keys the updater looks up: "<os>-<arch>-<installer>". */
const KINDS = [
  [/_(x64|arm64)-setup\.exe$/, "windows", "nsis"],
  [/_(x64|arm64)_[\w-]+\.msi$/, "windows", "msi"],
  [/_(x64|aarch64)\.app\.tar\.gz$/, "darwin", "app"],
  [/_(amd64|aarch64|arm64)\.AppImage$/, "linux", "appimage"],
  [/_(amd64|arm64)\.deb$/, "linux", "deb"],
  [/\.(x86_64|aarch64)\.rpm$/, "linux", "rpm"],
];

/** The manifest for `files` (names); `signature` reads the signature file of a name. */
export function manifest({ files, signature, version, url, date = new Date() }) {
  const platforms = {};
  for (const name of files) {
    // Disk images are for a first install: an installed copy updates from the .app.tar.gz.
    if (name.endsWith(".sig") || name.endsWith(".dmg") || name === "latest.json") continue;
    const kind = KINDS.find(([re]) => re.test(name));
    if (!kind) throw new Error(`unknown installer: ${name}`);
    if (!files.includes(`${name}.sig`)) throw new Error(`no signature for ${name}`);
    const [re, os, installer] = kind;
    const key = `${os}-${ARCH[re.exec(name)[1]]}-${installer}`;
    if (platforms[key]) throw new Error(`two installers for ${key}`);
    platforms[key] = { url: `${url}/${encodeURIComponent(name)}`, signature: signature(`${name}.sig`).trim() };
  }
  if (Object.keys(platforms).length === 0) throw new Error("no installer found");
  return { version, pub_date: date.toISOString(), platforms };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [dir, version, url] = process.argv.slice(2);
  if (!dir || !version || !url) throw new Error("usage: update-manifest.mjs <folder> <version> <url>");
  const m = manifest({ files: readdirSync(dir), signature: (n) => readFileSync(join(dir, n), "utf8"), version, url });
  writeFileSync(join(dir, "latest.json"), `${JSON.stringify(m, null, 2)}\n`);
  console.log(`latest.json: ${version} for ${Object.keys(m.platforms).join(", ")}`);
}
