import type { Page } from "@playwright/test";

/** Files outside the workspace, by path, with when each was written. Kept by the test: a reload finds them again. */
export type Disk = Map<string, { data: string; at: number }>;

/**
 * Project files at paths of this computer, which the browser preview has not: its module (`src/lib/browser-files.ts`) is
 * replaced by one over `disk`. The file dialogs answer what `choose` said last; null is Cancel.
 */
export async function withDisk(page: Page, disk: Disk = new Map()): Promise<Disk> {
  let clock = 1000;
  for (const f of disk.values()) clock = Math.max(clock, f.at);
  await page.exposeFunction("projectDisk", (op: "read" | "write" | "stat", path: string, data?: string) => {
    if (op === "write") disk.set(path, { data: data!, at: ++clock });
    return op === "read" ? disk.get(path)?.data ?? null : disk.get(path)?.at ?? null;
  });
  await page.route("**/src/lib/browser-files.ts*", (route) => route.fulfill({
    contentType: "text/javascript",
    body: `
      const recents = () => JSON.parse(localStorage.getItem("fake.recent") ?? "[]");
      const keep = (l) => localStorage.setItem("fake.recent", JSON.stringify(l));
      export const browserFiles = {
        native: true,
        pickOpen: async () => window.chosen ?? null,
        pickSave: async (name) => window.chosen?.endsWith("/") ? window.chosen + name : window.chosen ?? null,
        read: async (path) => {
          const d = await window.projectDisk("read", path);
          if (d === null) throw "not_found: " + path;
          return Uint8Array.from(atob(d), (c) => c.charCodeAt(0));
        },
        write: async (path, b) => String(await window.projectDisk("write", path, btoa(Array.from(b, (c) => String.fromCharCode(c)).join("")))),
        stat: async (path) => { const at = await window.projectDisk("stat", path); return at === null ? null : String(at); },
        pending: async () => [],
        onOpen: () => () => {},
        recent: async () => recents(),
        addRecent: async (path, name) => keep([{ path, name, openedAt: new Date().toISOString(), missing: false }, ...recents().filter((r) => r.path !== path)]),
        removeRecent: async (path) => keep(recents().filter((r) => r.path !== path)),
        download: () => {},
        upload: async () => null,
      };`,
  }));
  return disk;
}

/** What the next file dialogs answer; a folder ("/usb/") takes the name offered. */
export const choose = (page: Page, path: string | null) => page.evaluate((p) => { (window as unknown as { chosen: string | null }).chosen = p; }, path);
