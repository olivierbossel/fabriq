import type { Page } from "@playwright/test";

/**
 * Connected folders for the browser preview, which has none: the module that calls the shell
 * (`src/lib/folders/api.ts`) is replaced by one over `files` (path → colour, or text). What a test sees of it is in
 * `window.folders`: `offline` cuts the connection, `reads` lists the files read, `files` can be changed, and `password`
 * is the one the server takes (kept after a reload).
 *
 * `disk`: files written in a shared folder, kept by the test so that two pages (two computers) see the same.
 */
export async function withFolders(page: Page, files: Record<string, string>, disk: Map<string, string> = new Map(), user = "Anna") {
  await page.exposeFunction("sharedDisk", (op: "list" | "read" | "create" | "replace" | "delete", path: string, data?: string) => {
    if (op === "list") return [...disk].map(([name, v]) => [name, v.length]);
    if (op === "read") return disk.get(path) ?? null;
    if (op === "delete") return disk.delete(path);
    if (op === "create" && disk.has(path)) return false;
    disk.set(path, data!);
    return true;
  });
  await page.addInitScript((given) => {
    Object.assign(window, { folders: { files: { ...given }, offline: false, reads: [], password: localStorage.getItem("fake.server") ?? "secret", shares: JSON.parse(localStorage.getItem("fake.shares") ?? "[]"), connected: JSON.parse(localStorage.getItem("fake.connected") ?? "[]") } });
  }, files);
  await page.addInitScript((name) => Object.assign(window, { sharedUser: name }), user);
  await page.route("**/src/lib/folders/api.ts*", (route) => route.fulfill({
    contentType: "text/javascript",
    body: `
      const s = window.folders;
      const index = {}, thumbs = {};
      const keep = (f) => { s.connected = [...s.connected.filter((c) => c.id !== f.id), f]; localStorage.setItem("fake.connected", JSON.stringify(s.connected)); return f; };
      const online = () => { if (s.offline) throw "offline: no answer"; };
      const keepShares = () => localStorage.setItem("fake.shares", JSON.stringify(s.shares));
      const login = (l) => { online(); if (l.username && l.password !== s.password) throw "auth: refused"; };
      const shareOf = (id) => { const c = s.shares.find((x) => x.id === id); if (!c) throw "not_found: share"; login(c); return c; };
      const plain = ({ password, ...c }) => c;
      /** A connected folder with the server and login of its share. */
      const seen = (f) => { if (f.kind !== "smb") return f; const c = s.shares.find((x) => x.id === f.connection); return c && { ...f, server: c.server, share: c.share, username: c.username }; };
      const reach = (id) => { online(); const f = s.connected.find((c) => c.id === id); if (f?.kind === "smb") shareOf(f.connection); };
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
        locations: async () => s.connected.map(seen).filter(Boolean),
        pickLocal: async (id) => keep({ id: id ?? "local1", kind: "local", path: "/Users/anna/Decors" }),
        shares: {
          list: async () => s.shares.map(plain),
          onServer: async (l) => { login(l); return ["atelier", "public"]; },
          add: async (l, names) => {
            login(l);
            if (names.includes("nope")) throw "not_found: share";
            return names.map((share) => {
              let c = s.shares.find((x) => x.server === l.server && x.share === share && x.username === l.username);
              if (c) c.password = l.password; else s.shares.push(c = { id: crypto.randomUUID().replaceAll("-", ""), share, ...l });
              keepShares();
              return plain(c);
            });
          },
          update: async (id, l) => { login(l); const c = s.shares.find((x) => x.id === id); Object.assign(c, l); keepShares(); return plain(c); },
          remove: async (id) => {
            s.shares = s.shares.filter((c) => c.id !== id); keepShares();
            s.connected = s.connected.filter((c) => c.connection !== id); localStorage.setItem("fake.connected", JSON.stringify(s.connected));
          },
          browse: async (id, path) => { shareOf(id); return path ? [] : ["Textures", "Photos"]; },
        },
        addSmb: async (share, path, id) => { const c = plain(shareOf(share)); return keep({ id: id ?? "smb" + (s.connected.length + 1), kind: "smb", server: c.server, share: c.share, path, username: c.username, connection: share }); },
        remove: async (id) => { s.connected = s.connected.filter((c) => c.id !== id); localStorage.setItem("fake.connected", JSON.stringify(s.connected)); },
        read: async (id, p) => { online(); s.reads.push(p); const d = await window.sharedDisk("read", p); return d === null ? bytes(p) : Uint8Array.from(atob(d), (c) => c.charCodeAt(0)); },
        index: async (id) => index[id] ?? null,
        scan: async (id, found) => { reach(id); const files = Object.keys(s.files).map((path) => ({ path, size: size(path), modified: 1 })); found(files.length); return (index[id] = { scannedAt: Date.now(), files, truncated: false }); },
        thumbs: async (id, keys) => Object.fromEntries(keys.filter((k) => thumbs[k]).map((k) => [k, thumbs[k]])),
        putThumb: async (id, k, image) => { thumbs[k] = image; },
        forget: async () => {},
        adopt: async (f) => { keep(f); },
        userName: async () => window.sharedUser,
        list: async (id, path) => {
          reach(id);
          const at = path ? path + "/" : "";
          const inside = (await window.sharedDisk("list", "")).filter(([n]) => n.startsWith(at)).map(([n, size]) => [n.slice(at.length), size]);
          if (path && !inside.length) throw "not_found: " + path;
          const out = new Map();
          for (const [n, size] of inside) { const name = n.split("/")[0]; out.set(name, { name, dir: n.includes("/"), size, modified: 1 }); }
          return [...out.values()];
        },
        create: async (id, path, b) => { online(); if (!(await window.sharedDisk("create", path, btoa(Array.from(b, (c) => String.fromCharCode(c)).join(""))))) throw "exists: " + path; },
        replace: async (id, path, b) => { reach(id); await window.sharedDisk("replace", path, btoa(Array.from(b, (c) => String.fromCharCode(c)).join(""))); },
        delete: async (id, path) => { reach(id); await window.sharedDisk("delete", path); },
        // "Encrypted": the password in front of the ids of the services.
        keys: {
          hasPassword: async (id) => localStorage.getItem("fake.password." + id) !== null,
          setPassword: async (id, p) => { localStorage.setItem("fake.password." + id, p); },
          seal: async (id, services) => { const p = localStorage.getItem("fake.password." + id); return p === null ? null : p + "|" + services.map((s) => s.id).join(","); },
          open: async (id, sealed, services, shares, typed) => {
            const p = typed ?? localStorage.getItem("fake.password." + id);
            if (p === null) throw "no_password: none";
            if (sealed.split("|")[0] !== p) throw "wrong_password: no";
            localStorage.setItem("fake.password." + id, p);
            return [];
          },
        },
      };`,
  }));
}

interface Fake { files: Record<string, string>; offline: boolean; reads: string[]; password: string }
export const fake = {
  offline: (page: Page, offline: boolean) => page.evaluate((v) => { (window as unknown as { folders: Fake }).folders.offline = v; }, offline),
  /** The server takes another password from now on. */
  password: (page: Page, password: string) => page.evaluate((v) => {
    (window as unknown as { folders: Fake }).folders.password = v;
    localStorage.setItem("fake.server", v);
  }, password),
  reads: (page: Page) => page.evaluate(() => (window as unknown as { folders: Fake }).folders.reads),
};
