import { describe, expect, it, vi } from "vitest";
import tauriConf from "../../../src-tauri/tauri.conf.json";
import { addPendingSave, flushPendingSaves } from "../pending-saves";
import { DOWNLOAD_PAGE, updatesApi, type UpdatesApi } from "./api";
import { createUpdater, offeredVersion, updateErrorCode, type UpdateState } from "./updater";

const api = (over: Partial<UpdatesApi> = {}): UpdatesApi => ({
  available: true, check: async () => ({ version: "0.2.0" }), download: async () => {}, install: async () => {}, ...over,
});
const saved = async () => null;

function run(a: UpdatesApi, save: Parameters<typeof createUpdater>[1] = saved) {
  const updater = createUpdater(a, save);
  const seen: UpdateState[] = [];
  updater.subscribe(() => seen.push(updater.state()));
  return { updater, seen };
}

describe("updater", () => {
  it("offers the version found, downloads, saves, then installs", async () => {
    const order: string[] = [];
    const { updater, seen } = run(api({
      download: async (progress) => {
        order.push("download");
        progress({ downloaded: 50, total: 200 });
      },
      install: async () => void order.push("install"),
    }), async () => {
      order.push("save");
      return null;
    });
    await updater.check();
    expect(updater.state()).toEqual({ kind: "available", version: "0.2.0" });
    await updater.install();
    expect(order).toEqual(["download", "save", "install"]);
    expect(seen).toContainEqual({ kind: "downloading", version: "0.2.0", percent: 25 });
    expect(updater.state()).toEqual({ kind: "installing", version: "0.2.0" });
  });

  it("stays offered when the user keeps working on unsaved changes", async () => {
    const install = vi.fn(async () => {});
    let leave = false;
    const updater = createUpdater(api({ install }), saved, async () => leave);
    await updater.check();
    await updater.install();
    expect(updater.state()).toEqual({ kind: "available", version: "0.2.0" });
    expect(install).not.toHaveBeenCalled();
    leave = true;
    await updater.install();
    expect(install).toHaveBeenCalledOnce();
  });

  it("does not install while work cannot be saved, and can be asked again", async () => {
    const install = vi.fn(async () => {});
    let block: "invalid" | null = "invalid";
    const { updater } = run(api({ install }), async () => block);
    await updater.check();
    await updater.install();
    expect(updater.state()).toEqual({ kind: "blocked", version: "0.2.0", block: "invalid" });
    expect(install).not.toHaveBeenCalled();
    block = null;
    await updater.install();
    expect(install).toHaveBeenCalledOnce();
  });

  it("says nothing about a failed check at launch, and tells a failed check asked for", async () => {
    const { updater } = run(api({ check: async () => Promise.reject("network: offline") }));
    await updater.check({ quiet: true });
    expect(updater.state()).toEqual({ kind: "idle" });
    await updater.check();
    expect(updater.state()).toEqual({ kind: "error", code: "network" });
    expect(offeredVersion(updater.state())).toBeNull();
  });

  it("keeps offering an update whose install failed", async () => {
    const { updater } = run(api({ download: async () => Promise.reject("signature: bad") }));
    await updater.check();
    await updater.install();
    expect(updater.state()).toEqual({ kind: "error", code: "signature", version: "0.2.0" });
    expect(offeredVersion(updater.state())).toBe("0.2.0");
  });

  it("says timbr is up to date only when asked", async () => {
    const { updater } = run(api({ check: async () => null }));
    await updater.check({ quiet: true });
    expect(updater.state().kind).toBe("idle");
    await updater.check();
    expect(updater.state().kind).toBe("current");
  });

  it("runs one step at a time", async () => {
    const check = vi.fn(async () => null);
    const { updater } = run(api({ check }));
    await Promise.all([updater.check(), updater.check()]);
    expect(check).toHaveBeenCalledOnce();
  });

  it("reads the shell's error codes", () => {
    expect(updateErrorCode("platform: none")).toBe("platform");
    expect(updateErrorCode(new Error("boom"))).toBe("failed");
  });
});

describe("pending saves", () => {
  it("writes every source and gives the first reason", async () => {
    const last = vi.fn(async () => null);
    const stop = [addPendingSave(async () => "render"), addPendingSave(() => Promise.reject(new Error("disk"))), addPendingSave(last)];
    expect(await flushPendingSaves()).toBe("render");
    expect(last).toHaveBeenCalledOnce();
    stop.forEach((s) => s());
    expect(await flushPendingSaves()).toBeNull();
  });
});

it("is off outside the installed app, and downloads from the place the shell checks", () => {
  expect(updatesApi.available).toBe(false);
  expect(tauriConf.plugins.updater.endpoints).toEqual([`${DOWNLOAD_PAGE}/download/latest.json`]);
  expect(tauriConf.version).toBe("../package.json");
});
