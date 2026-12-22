import { describe, expect, it, vi } from "vitest";
import { LATEST_API, bySystem, detectOs, fetchLatest, installersOf, megabytes, releaseOf, type GithubRelease } from "@/lib/assets";

const asset = (name: string, size = 1000) => ({ name, size, browser_download_url: `https://example.test/${name}` });
// The files of the v0.1.4 release, as the release workflow names them.
const files = [
  "Fabriq.app.tar.gz", "Fabriq.app.tar.gz.sig", "Fabriq_0.1.4_aarch64.dmg", "Fabriq_0.1.4_x64-setup.exe", "Fabriq_0.1.4_x64-setup.exe.sig",
  "Fabriq_0.1.4_x64_en-US.msi", "Fabriq_0.1.4_x64_en-US.msi.sig", "Fabriq_0.1.4_amd64.AppImage", "Fabriq_0.1.4_amd64.AppImage.sig",
  "Fabriq_0.1.4_amd64.deb", "Fabriq-0.1.4-1.x86_64.rpm", "latest.json",
].map((n) => asset(n));
const release: GithubRelease = { tag_name: "v0.1.4", published_at: "2026-12-18T10:00:00Z", html_url: "https://github.com/x/releases/tag/v0.1.4", assets: files };

describe("installers", () => {
  it("keeps the installers of each system and leaves out update files and signatures", () => {
    expect(installersOf(files).map((i) => [i.os, i.kind, i.name])).toEqual([
      ["mac", "dmg", "Fabriq_0.1.4_aarch64.dmg"],
      ["windows", "exe", "Fabriq_0.1.4_x64-setup.exe"],
      ["windows", "msi", "Fabriq_0.1.4_x64_en-US.msi"],
      ["linux", "appimage", "Fabriq_0.1.4_amd64.AppImage"],
      ["linux", "deb", "Fabriq_0.1.4_amd64.deb"],
      ["linux", "rpm", "Fabriq-0.1.4-1.x86_64.rpm"],
    ]);
  });
  it("reads the version without its v, and ignores drafts", () => {
    expect(releaseOf(release)?.version).toBe("0.1.4");
    expect(releaseOf({ ...release, draft: true })).toBeNull();
  });
  it("puts the visitor's system first", () => {
    const list = installersOf(files);
    expect(bySystem(list, "linux").map((g) => g.os)).toEqual(["linux", "mac", "windows"]);
    expect(bySystem(list, null).map((g) => g.os)).toEqual(["mac", "windows", "linux"]);
    expect(bySystem(list, "windows")[0]?.installers.map((i) => i.kind)).toEqual(["exe", "msi"]);
  });
  it("writes sizes in megabytes", () => {
    expect(megabytes(5_400_000)).toBe("5.4");
    expect(megabytes(118_700_000)).toBe("119");
  });
});

describe("system detection", () => {
  it("recognises each desktop system, and no system on phones", () => {
    expect(detectOs({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", platform: "MacIntel" })).toBe("mac");
    expect(detectOs({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", platform: "Win32" })).toBe("windows");
    expect(detectOs({ userAgent: "x", userAgentData: { platform: "Windows" } })).toBe("windows");
    expect(detectOs({ userAgent: "Mozilla/5.0 (X11; Linux x86_64)", platform: "Linux x86_64" })).toBe("linux");
    expect(detectOs({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", platform: "iPhone" })).toBeNull();
    expect(detectOs({ userAgent: "Mozilla/5.0 (Linux; Android 15)", platform: "Linux armv8l" })).toBeNull();
  });
});

describe("latest release", () => {
  it("asks GitHub for the latest published release", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify(release), { status: 200 }));
    const latest = await fetchLatest(fetcher as unknown as typeof fetch);
    expect(fetcher).toHaveBeenCalledWith(LATEST_API, expect.anything());
    expect(latest?.installers).toHaveLength(6);
  });
  it("answers none when nothing is published, and fails when GitHub fails", async () => {
    await expect(fetchLatest((async () => new Response("", { status: 404 })) as unknown as typeof fetch)).resolves.toBeNull();
    await expect(fetchLatest((async () => new Response("", { status: 500 })) as unknown as typeof fetch)).rejects.toThrow("500");
  });
});
