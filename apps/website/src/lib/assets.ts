/**
 * The installers of a release (GitHub API `releases/latest` of olivierbossel/timbr-releases), sorted by system.
 * File names as the release workflow makes them: Fabriq_0.1.4_aarch64.dmg, Fabriq_0.1.4_x64-setup.exe,
 * Fabriq_0.1.4_x64_en-US.msi, Fabriq_0.1.4_amd64.AppImage, Fabriq_0.1.4_amd64.deb, Fabriq-0.1.4-1.x86_64.rpm.
 * Update files (.app.tar.gz, .sig, latest.json) are not installers and are left out.
 */
export const RELEASES_REPO = "olivierbossel/timbr-releases";
export const RELEASES_PAGE = `https://github.com/${RELEASES_REPO}/releases`;
export const LATEST_API = `https://api.github.com/repos/${RELEASES_REPO}/releases/latest`;

export type Os = "mac" | "windows" | "linux";
export type Kind = "dmg" | "exe" | "msi" | "appimage" | "deb" | "rpm";
export const OSES: readonly Os[] = ["mac", "windows", "linux"];

export interface GithubAsset { name: string; browser_download_url: string; size: number }
export interface GithubRelease { tag_name: string; published_at: string | null; html_url: string; draft?: boolean; assets: GithubAsset[] }

export interface Installer { os: Os; kind: Kind; name: string; url: string; size: number }
export interface Release { version: string; published: string | null; page: string; installers: Installer[] }

const KINDS: { kind: Kind; os: Os; test: RegExp }[] = [
  { kind: "dmg", os: "mac", test: /\.dmg$/i },
  { kind: "exe", os: "windows", test: /-setup\.exe$|\.exe$/i },
  { kind: "msi", os: "windows", test: /\.msi$/i },
  { kind: "appimage", os: "linux", test: /\.AppImage$/i },
  { kind: "deb", os: "linux", test: /\.deb$/i },
  { kind: "rpm", os: "linux", test: /\.rpm$/i },
];

/** The installers of a release, in a fixed order (macOS, Windows, Linux; the usual file first). */
export function installersOf(assets: readonly GithubAsset[]): Installer[] {
  const found: Installer[] = [];
  for (const { kind, os, test } of KINDS) {
    const asset = assets.find((a) => test.test(a.name) && !/\.sig$/i.test(a.name));
    if (asset) found.push({ os, kind, name: asset.name, url: asset.browser_download_url, size: asset.size });
  }
  return found;
}

export function releaseOf(json: GithubRelease): Release | null {
  if (json.draft) return null;
  return {
    version: json.tag_name.replace(/^v/, ""),
    published: json.published_at,
    page: json.html_url,
    installers: installersOf(json.assets),
  };
}

/** The visitor's system, from the browser. Apple's ARM Macs report "MacIntel" too: any Mac counts as macOS. */
export function detectOs(nav: { userAgent: string; platform?: string; userAgentData?: { platform?: string } }): Os | null {
  const platform = (nav.userAgentData?.platform || nav.platform || "").toLowerCase();
  const ua = nav.userAgent.toLowerCase();
  if (/iphone|ipad|android/.test(ua)) return null;
  if (platform.startsWith("mac") || platform === "macos" || /mac os x|macintosh/.test(ua)) return "mac";
  if (platform.startsWith("win") || /windows/.test(ua)) return "windows";
  if (platform.includes("linux") || /linux|x11/.test(ua)) return "linux";
  return null;
}

/** The installers for one system, the visitor's system first in the list of systems. */
export function bySystem(installers: readonly Installer[], first: Os | null): { os: Os; installers: Installer[] }[] {
  const order = first ? [first, ...OSES.filter((o) => o !== first)] : [...OSES];
  return order.map((os) => ({ os, installers: installers.filter((i) => i.os === os) }));
}

export function megabytes(bytes: number): string {
  return (bytes / 1_000_000).toFixed(bytes < 10_000_000 ? 1 : 0);
}

/** The latest published release, or null when none is published yet; throws when GitHub cannot be reached. */
export async function fetchLatest(fetcher: typeof fetch = fetch): Promise<Release | null> {
  const res = await fetcher(LATEST_API, { headers: { accept: "application/vnd.github+json" } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  return releaseOf((await res.json()) as GithubRelease);
}
