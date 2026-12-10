import { describe, expect, it } from "vitest";
import { downloadEntries, downloadSource, mtexturUrl, parseBrowserSettings } from "./browser";

describe("mtextur browser", () => {
  it("is off until the terms are confirmed", () => {
    expect(parseBrowserSettings(null)).toEqual({ enabled: false, acceptedAt: null, watchDownloads: false });
    expect(parseBrowserSettings({ enabled: true }).enabled).toBe(false);
    expect(parseBrowserSettings({ enabled: true, acceptedAt: "2026-12-10T10:00:00.000Z" }).enabled).toBe(true);
    expect(parseBrowserSettings({ enabled: "yes", watchDownloads: true })).toEqual({ enabled: false, acceptedAt: null, watchDownloads: true });
  });

  it("opens mtextur in the interface language", () => {
    expect(mtexturUrl("fr")).toBe("https://www.mtextur.com/?locale=fr");
  });

  it("reads a zip's entries or a single file", async () => {
    const files = {
      available: true,
      archiveEntries: async () => [{ name: "oak_Color.jpg", size: 1 }, { name: "oak_NormalGL.png", size: 1 }],
      archiveEntry: async (_p: string, name: string) => new TextEncoder().encode(name),
      readFile: async () => new Uint8Array([1, 2]),
    };
    const zip = await downloadEntries({ path: "/d/1f.zip", fileName: "Oak.zip" }, files);
    expect(zip.map((e) => e.name)).toEqual(["oak_Color.jpg", "oak_NormalGL.png"]);
    const one = await downloadEntries({ path: "/d/2a.png", fileName: "walnut.png" }, files);
    expect(one).toEqual([{ name: "walnut.png", bytes: new Uint8Array([1, 2]) }]);
  });

  it("takes the source from mtextur pages only", () => {
    expect(downloadSource({ pageUrl: "https://www.mtextur.com/de/oak" }, "note")).toEqual({ kind: "mtextur", url: "https://www.mtextur.com/de/oak", licenceNote: "note" });
    expect(downloadSource({ pageUrl: "" }, "note")).toEqual({ kind: "file" });
    expect(downloadSource({ pageUrl: "https://evil.example/mtextur.com" }, "note")).toEqual({ kind: "file" });
  });
});
