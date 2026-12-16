import type { Page } from "@playwright/test";

/**
 * Connected folders for the browser preview, which has none: the module that calls the shell
 * (`src/lib/folders/api.ts`) is replaced by one over `files` (path → colour, or text). What a test sees of it is in
 * `window.folders`: `offline` cuts the connection, `reads` lists the files read, `files` can be changed.
 */
export async function withFolders(page: Page, files: Record<string, string>) {
  await page.addInitScript((given) => {
    Object.assign(window, { folders: { files: { ...given }, offline: false, reads: [], connected: JSON.parse(localStorage.getItem("fake.connected") ?? "[]") } });
  }, files);
  await page.route("**/src/lib/folders/api.ts*", (route) => route.fulfill({
    contentType: "text/javascript",
    body: `
      const s = window.folders;
      const index = {}, thumbs = {};
      const keep = (f) => { s.connected = [...s.connected.filter((c) => c.id !== f.id), f]; localStorage.setItem("fake.connected", JSON.stringify(s.connected)); return f; };
      const online = () => { if (s.offline) throw "offline: no answer"; };
      const size = (p) => s.files[p].length;
      const bytes = async (p) => {
        const v = s.files[p];
        if (v === undefined) throw "not_found: " + p;
        if (!v.startsWith("#")) return new TextEncoder().encode(v);
        const c = new OffscreenCanvas(48, 32), x = c.getContext("2d");
        x.fillStyle = v; x.fillRect(0, 0, 48, 32);
        // Each file has its own bytes, like real decors.
        x.fillStyle = "#" + [...p].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) & 0xffffff, 7).toString(16).padStart(6, "0"); x.fillRect(0, 0, 8, 8);
        return new Uint8Array(await (await c.convertToBlob()).arrayBuffer());
      };
      export const foldersApi = {
        available: true,
        locations: async () => s.connected,
        pickLocal: async (id) => keep({ id: id ?? "local1", kind: "local", path: "/Users/anna/Decors" }),
        smbShares: async (l) => { online(); if (l.username && l.password !== "secret") throw "auth: refused"; return ["atelier", "public"]; },
        smbBrowse: async (l, share, path) => { online(); if (share === "nope") throw "not_found: share"; return path ? [] : ["Textures", "Photos"]; },
        addSmb: async (l, share, path, id) => keep({ id: id ?? "smb1", kind: "smb", server: l.server, share, path, username: l.username }),
        remove: async (id) => { s.connected = s.connected.filter((c) => c.id !== id); localStorage.setItem("fake.connected", JSON.stringify(s.connected)); },
        read: async (id, p) => { online(); s.reads.push(p); return bytes(p); },
        index: async (id) => index[id] ?? null,
        scan: async (id, found) => { online(); const files = Object.keys(s.files).map((path) => ({ path, size: size(path), modified: 1 })); found(files.length); return (index[id] = { scannedAt: Date.now(), files, truncated: false }); },
        thumbs: async (id, keys) => Object.fromEntries(keys.filter((k) => thumbs[k]).map((k) => [k, thumbs[k]])),
        putThumb: async (id, k, image) => { thumbs[k] = image; },
        forget: async () => {},
      };`,
  }));
}

interface Fake { files: Record<string, string>; offline: boolean; reads: string[] }
export const fake = {
  offline: (page: Page, offline: boolean) => page.evaluate((v) => { (window as unknown as { folders: Fake }).folders.offline = v; }, offline),
  reads: (page: Page) => page.evaluate(() => (window as unknown as { folders: Fake }).folders.reads),
};
