import type { Page } from "@playwright/test";
import { expect, type App } from "./fixtures";

/** When each file of a shared disk was written, by the one clock of its server. */
const clocks = new WeakMap<Map<string, string>, Map<string, number>>();

/**
 * Connected folders for the browser preview, which has none: the module that calls the shell
 * (`src/lib/folders/api.ts`) is replaced by one over `files` (path → colour, or text). What a test sees of it is in
 * `window.folders`: `offline` cuts the connection, `reads` lists the files read, `files` can be changed, and `password`
 * is the one the server takes (kept after a reload).
 *
 * `disk`: files written in a shared folder, kept by the test so that two pages (two computers) see the same.
 */
export async function withFolders(page: Page, files: Record<string, string>, disk: Map<string, string> = new Map(), user = "Anna") {
  const times = clocks.get(disk) ?? new Map<string, number>();
  clocks.set(disk, times);
  await page.exposeFunction("sharedDisk", (op: "list" | "read" | "create" | "replace" | "delete" | "rename", path: string, data?: string) => {
    if (op === "list") return [...disk].map(([name, v]) => [name, v.length, times.get(name) ?? 0]);
    if (op === "read") return disk.get(path) ?? null;
    if (op === "delete") return disk.delete(path);
    if (op === "rename") {
      for (const k of [...disk.keys()].filter((x) => x === path || x.startsWith(`${path}/`))) {
        const to = data! + k.slice(path.length);
        disk.set(to, disk.get(k)!);
        times.set(to, times.get(k) ?? 0);
        disk.delete(k);
      }
      return true;
    }
    if (op === "create" && disk.has(path)) return false;
    disk.set(path, data!);
    times.set(path, Date.now());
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
      /** Where a connected folder is on the shared disk. */
      const at = (id, path) => { const f = s.connected.find((c) => c.id === id); const root = f?.kind === "smb" ? f.path : f?.inside ?? ""; return [root, path].filter(Boolean).join("/"); };
      const write = (op, path, b) => window.sharedDisk(op, path, btoa(Array.from(b, (c) => String.fromCharCode(c)).join("")));
      const same = (a, b) => a.server === b.server && a.share === b.share && a.username === b.username;
      /** Each workspace has a password of its own. */
      const keyName = () => "fake.password." + JSON.parse(localStorage.getItem("timbr.workspaces")).active;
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
          browse: async (id, path) => {
            shareOf(id);
            const made = JSON.parse(localStorage.getItem("fake.dirs") ?? "[]"), root = path ? path + "/" : "";
            const files = (await window.sharedDisk("list", "")).map(([n]) => n).filter((n) => /^Atelier/.test(n)).map((n) => n.split("/").slice(0, -1).join("/"));
            return [...new Set([...(path ? [] : ["Textures", "Photos"]), ...[...made, ...files].filter((n) => n.startsWith(root) && n !== path).map((n) => n.slice(root.length).split("/")[0])])];
          },
          createDir: async (id, path, name) => {
            shareOf(id);
            if (/[:/?*]/.test(name)) throw "invalid: name";
            localStorage.setItem("fake.dirs", JSON.stringify([...JSON.parse(localStorage.getItem("fake.dirs") ?? "[]"), [path, name].filter(Boolean).join("/")]));
          },
          shared: async (known) => { const out = known.filter((k) => s.shares.some((c) => same(c, k))); return [...out, ...s.shares.map(plain).filter((c) => !out.some((o) => same(o, c)))]; },
          apply: async (next) => {
            const used = new Set(JSON.parse(localStorage.getItem("timbr.workspaces")).list.map((w) => s.connected.find((c) => c.id === w.folder)?.connection));
            s.shares = [...s.shares.filter((c) => used.has(c.id) || next.some((n) => same(n, c))), ...next.filter((n) => !s.shares.some((c) => same(n, c)))];
            keepShares();
          },
        },
        addSmb: async (share, path, id) => { const c = plain(shareOf(share)); return keep({ id: id ?? "smb" + crypto.randomUUID().slice(0, 8), kind: "smb", server: c.server, share: c.share, path, username: c.username, connection: share }); },
        remove: async (id) => { s.connected = s.connected.filter((c) => c.id !== id); localStorage.setItem("fake.connected", JSON.stringify(s.connected)); },
        read: async (id, p) => { online(); s.reads.push(p); const d = await window.sharedDisk("read", at(id, p)); return d === null ? bytes(p) : Uint8Array.from(atob(d), (c) => c.charCodeAt(0)); },
        index: async (id) => index[id] ?? null,
        scan: async (id, found) => { reach(id); const files = Object.keys(s.files).map((path) => ({ path, size: size(path), modified: 1 })); found(files.length); return (index[id] = { scannedAt: Date.now(), files, truncated: false }); },
        thumbs: async (id, keys) => Object.fromEntries(keys.filter((k) => thumbs[k]).map((k) => [k, thumbs[k]])),
        putThumb: async (id, k, image) => { thumbs[k] = image; },
        forget: async () => {},
        adopt: async (f) => { keep(f); },
        userName: async () => window.sharedUser,
        list: async (id, path) => {
          reach(id);
          const root = at(id, path) ? at(id, path) + "/" : "";
          const inside = (await window.sharedDisk("list", "")).filter(([n]) => n.startsWith(root)).map(([n, ...x]) => [n.slice(root.length), ...x]).filter(([n]) => !n.startsWith("."));
          if (path && !inside.length) throw "not_found: " + path;
          const out = new Map();
          for (const [n, size, modified] of inside) { const name = n.split("/")[0]; out.set(name, { name, dir: n.includes("/"), size, modified }); }
          return [...out.values()];
        },
        create: async (id, path, b) => { reach(id); if (!(await write("create", at(id, path), b))) throw "exists: " + path; },
        replace: async (id, path, b) => { reach(id); await write("replace", at(id, path), b); },
        delete: async (id, path) => { reach(id); await window.sharedDisk("delete", at(id, path)); },
        // An empty folder is kept as a hidden name.
        makeDir: async (id, path) => {
          reach(id);
          const p = at(id, path);
          if ((await window.sharedDisk("list", "")).some(([n]) => n.toLowerCase().startsWith(p.toLowerCase() + "/"))) throw "exists: " + path;
          await window.sharedDisk("create", p + "/.dir", "");
        },
        rename: async (id, from, to) => {
          reach(id);
          const [a, b] = [at(id, from), at(id, to)], all = (await window.sharedDisk("list", "")).map(([n]) => n);
          if (!all.some((n) => n === a || n.startsWith(a + "/"))) throw "not_found: " + from;
          if (a.toLowerCase() !== b.toLowerCase() && all.some((n) => n.toLowerCase().startsWith(b.toLowerCase() + "/"))) throw "exists: " + to;
          await window.sharedDisk("rename", a, b);
        },
        removeDir: async (id, path) => {
          reach(id);
          const p = at(id, path);
          if ((await window.sharedDisk("list", "")).some(([n]) => n.startsWith(p + "/") && n !== p + "/.dir")) throw "exists: not empty";
          await window.sharedDisk("delete", p + "/.dir");
        },
        enter: async (id, name) => {
          reach(id);
          const f = s.connected.find((c) => c.id === id);
          s.connected = s.connected.filter((c) => c.id !== id);
          return seen(keep({ ...f, id: crypto.randomUUID().replaceAll("-", ""), ...(f.kind === "smb" ? { path: [f.path, name].filter(Boolean).join("/") } : { inside: at(id, name) || name, path: f.path + "/" + name }) }));
        },
        // "Encrypted": the password in front of the ids of the services.
        keys: {
          hasPassword: async () => localStorage.getItem(keyName()) !== null,
          seal: async (sealed, services, shares, next) => {
            const p = next ?? localStorage.getItem(keyName());
            if (p === null) throw "no_password: none";
            localStorage.setItem(keyName(), p);
            return p + "|" + services.map((s) => s.id).join(",");
          },
          open: async (sealed, services, shares, typed) => {
            const p = typed ?? localStorage.getItem(keyName());
            if (p === null) throw "no_password: none";
            if (sealed.split("|")[0] !== p) throw "wrong_password: no";
            localStorage.setItem(keyName(), p);
          },
        },
      };`,
  }));
}

/** The workspace has its folder already, as it must before anything else shows. */
export const placed = (page: Page) => page.addInitScript(() => {
  if (localStorage.getItem("timbr.workspaces") !== null) return;
  const home = { id: "home", kind: "local", path: "/Users/anna/Fabriq", inside: "home" };
  localStorage.setItem("fake.connected", JSON.stringify([home]));
  (window as unknown as { folders: { connected: unknown[] } }).folders.connected = [home];
  localStorage.setItem("timbr.workspaces", JSON.stringify({ active: "w1", list: [{ id: "w1", name: "Fabriq", first: true, folder: "home", ready: true, openedAt: Date.now() }] }));
});

/** A computer Fabriq has never run on: no workspace is open. */
export const newComputer = (page: Page) => page.addInitScript(() => {
  if (localStorage.getItem("timbr.workspaces") === null) localStorage.setItem("timbr.workspaces", JSON.stringify({ active: null, list: [] }));
});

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

/** Connects the fake share as a texture folder, "Décors atelier", its images 1200 mm wide unless their name says. */
export async function connectShare(app: App, page: Page) {
  const tab = await app.overlayTab("Textures");
  await tab.getByRole("button", { name: "Add a folder…" }).click();
  const dialog = page.getByRole("dialog", { name: /^Add a texture folder/ });
  await dialog.getByRole("button", { name: /^New SMB share…/ }).click();
  await dialog.getByRole("textbox", { name: "Server" }).fill("nas.local");
  await dialog.getByRole("textbox", { name: "User name" }).fill("anna");
  await dialog.getByRole("textbox", { name: "Password" }).fill("wrong");
  await dialog.getByRole("button", { name: "Connect" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Wrong user name or password");
  await dialog.getByRole("textbox", { name: "Password" }).fill("secret");
  await dialog.getByRole("button", { name: "Connect" }).click();
  await dialog.getByRole("button", { name: "atelier" }).click();
  await dialog.getByRole("button", { name: "Textures" }).click();
  await dialog.getByRole("button", { name: "Use Textures" }).click();
  const edit = page.getByRole("dialog", { name: "Texture folder" });
  await edit.getByRole("textbox", { name: "Name" }).fill("Décors atelier");
  await edit.getByRole("textbox", { name: "Width" }).fill("1200");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  return tab;
}
