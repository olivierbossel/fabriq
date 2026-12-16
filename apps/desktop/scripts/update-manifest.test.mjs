import { expect, it } from "vitest";
import { manifest } from "./update-manifest.mjs";

const NAMES = [
  "Fabriq_0.2.0_x64-setup.exe", "Fabriq_0.2.0_x64_en-US.msi", "Fabriq_0.2.0_aarch64.app.tar.gz", "Fabriq_0.2.0_x64.app.tar.gz",
  "Fabriq_0.2.0_amd64.AppImage", "Fabriq_0.2.0_amd64.deb", "Fabriq-0.2.0-1.x86_64.rpm",
];
const build = (files) => manifest({ files, signature: (n) => `${n} text\n`, version: "0.2.0", url: "https://x.test/v0.2.0" });

it("names each system's installer the way the updater looks it up", () => {
  const m = build(["Fabriq_0.2.0_aarch64.dmg", ...NAMES, ...NAMES.map((n) => `${n}.sig`)]);
  expect(Object.keys(m.platforms).sort()).toEqual([
    "darwin-aarch64-app", "darwin-x86_64-app", "linux-x86_64-appimage", "linux-x86_64-deb", "linux-x86_64-rpm", "windows-x86_64-msi", "windows-x86_64-nsis",
  ]);
  expect(m.platforms["windows-x86_64-nsis"]).toEqual({
    url: "https://x.test/v0.2.0/Fabriq_0.2.0_x64-setup.exe", signature: "Fabriq_0.2.0_x64-setup.exe.sig text",
  });
});

it("refuses an installer without signature, an unknown file and an empty release", () => {
  expect(() => build([NAMES[0]])).toThrow("no signature for Fabriq_0.2.0_x64-setup.exe");
  expect(() => build(["notes.txt"])).toThrow("unknown installer");
  expect(() => build([])).toThrow("no installer found");
});
