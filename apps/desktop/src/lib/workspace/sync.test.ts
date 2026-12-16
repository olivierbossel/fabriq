import { emptySettings } from "@timbr/ai";
import { projectOf, sampleSwissWorkshop, type CompanyProfileInput } from "@timbr/engine";
import { sha256Hex } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../../sample-project";
import type { ConnectedFolder, FoldersApi, SmbShare } from "../folders/api";
import { memoryBlobStore } from "../library/store";
import { localProfileStore } from "../profiles";
import { localProjectStore } from "../projects";
import { listItems, readItem } from "./files";
import { previewItems } from "./items";
import type { Workspace, WorkspacesApi } from "./registry";
import type { WorkspaceSettings } from "./settings";
import { createSync } from "./sync";
import { diskFiles, type Disk } from "./testing";

const FOLDER: ConnectedFolder = { id: "f1", kind: "smb", server: "nas", share: "timbr", path: "", username: "anna" };
const profile = (name: string, patch: Partial<CompanyProfileInput> = {}) => ({ ...sampleSwissWorkshop, name, ...patch }) as typeof sampleSwissWorkshop;

/** One computer. Keys are "encrypted" as `password|id=key,…`. */
async function computer(disk: Disk, name: string, o: { ready?: boolean; placed?: boolean } = {}) {
  const ready = o.ready ?? true;
  const placed = o.placed ?? ready;
  const memory = new Map<string, string>();
  const storage = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) };
  const at = { online: true, now: Date.parse("2026-12-16T10:00:00Z"), typing: false };
  const keys = new Map<string, string>();
  const live = { settings: { locale: "en", theme: "light", ai: emptySettings() } as WorkspaceSettings, shares: [] as SmbShare[], password: null as string | null };
  let w: Workspace = { id: "w1", name: "Atelier", first: true, folder: placed ? FOLDER.id : ready ? null : FOLDER.id, ready, openedAt: 0 };
  const registry = {
    state: async () => ({ active: w.id, list: [w] }),
    update: async (_id: string, p: Partial<Workspace>) => (w = { ...w, ...p }),
  } as unknown as WorkspacesApi;
  const f = diskFiles(disk, () => at.now, () => at.online);
  const folders = {
    locations: async () => [FOLDER], remove: async () => {}, adopt: async () => {},
    list: (_: string, p: string) => f.list(p), read: (_: string, p: string) => f.read(p), create: (_: string, p: string, b: Uint8Array) => f.create(p, b),
    replace: (_: string, p: string, b: Uint8Array) => f.replace(p, b), delete: (_: string, p: string) => f.delete(p),
    shares: { shared: async () => live.shares, apply: async (s: SmbShare[]) => void (live.shares = s) },
    keys: {
      hasPassword: async () => live.password !== null,
      seal: async (sealed: string | null, services: Array<{ id: string }>, _s: unknown, next?: string) => {
        const p = next ?? live.password;
        if (p === null) throw new Error("no_password: none");
        if (sealed && sealed.split("|")[0] !== (live.password ?? p)) throw new Error("wrong_password: no");
        const all = new Map(sealed ? sealed.split("|")[1]!.split(",").filter(Boolean).map((x) => x.split("=") as [string, string]) : []);
        for (const s of services) if (keys.has(s.id)) all.set(s.id, keys.get(s.id)!);
        live.password = p;
        return `${p}|${[...all].map(([k, v]) => `${k}=${v}`).join(",")}`;
      },
      open: async (sealed: string, services: Array<{ id: string }>, _s: unknown, typed?: string) => {
        const p = typed ?? live.password;
        if (p === null) throw new Error("no_password: none");
        if (sealed.split("|")[0] !== p) throw new Error("wrong_password: no");
        live.password = p;
        for (const x of sealed.split("|")[1]!.split(",").filter(Boolean)) {
          const [id, key] = x.split("=") as [string, string];
          if (services.some((s) => s.id === id)) keys.set(id, key);
        }
      },
    },
  } as unknown as FoldersApi;
  const blobs = memoryBlobStore();
  const profiles = localProfileStore(storage);
  const projects = localProjectStore(storage, () => new Date(at.now), undefined, blobs);
  const items = previewItems(storage, blobs, memoryBlobStore());
  const sync = createSync({
    registry, items, folders, profiles,
    capture: async () => structuredClone(live.settings), apply: async (s) => void (live.settings = { ...live.settings, ...structuredClone(s) }),
    deleteSecret: async (id) => void keys.delete(id), settle: async () => {}, typing: () => at.typing,
    copyName: (n, author) => `${n} (${author})`, me: { computer: name, name }, app: "1", now: () => new Date(at.now),
  });
  if (ready) await profiles.seed(profile("Atelier"), "");
  await sync.start();
  return {
    at, keys, live, profiles, projects, items, sync,
    rename: async (n: string) => profiles.publish({ ...(await profiles.current())!.profile, name: n }, ""),
    prof: async () => (await profiles.current())!.profile,
    list: async () => (await projects.list()).map((p) => p.name).sort(),
  };
}
type Computer = Awaited<ReturnType<typeof computer>>;
const design = () => projectOf(sampleDesign, "Unit");
const addProject = (c: Computer, name: string) => c.projects.create({ name, customer: "", notes: "", design: design() });

/** Anna puts her workspace in the folder with a project; Marc opens it on an empty computer. */
async function pair() {
  const disk: Disk = new Map();
  const anna = await computer(disk, "Anna", { placed: false });
  const p = await addProject(anna, "Kitchen");
  await anna.projects.addAsset(p.id, { name: "plan.png", mediaType: "image/png", role: "source", bytes: new Uint8Array([1, 2, 3]) });
  await anna.sync.place(FOLDER);
  const marc = await computer(disk, "Marc", { ready: false });
  await marc.sync.open();
  return { disk, anna, marc, id: p.id, files: diskFiles(disk) };
}
const both = async (a: Computer, b: Computer) => {
  await a.sync.sync();
  await b.sync.sync();
  await a.sync.sync();
};

describe("a workspace on two computers", () => {
  it("opens with everything: projects, profile, settings, files", async () => {
    const { anna, marc, id } = await pair();
    expect(anna.sync.state()).toMatchObject({ phase: "saved", waiting: 0 });
    expect(marc.sync.state()).toMatchObject({ phase: "saved", workspace: { ready: true } });
    expect(await marc.list()).toEqual(["Kitchen"]);
    expect((await marc.prof()).name).toBe("Atelier");
    expect(marc.live.settings.theme).toBe("light");
    const [asset] = await marc.projects.listAssets(id);
    expect(await marc.items.missingFiles()).toEqual([asset!.sha256]);
    await marc.sync.fillFiles();
    expect(await marc.projects.readAsset(id, asset!.sha256)).toEqual(new Uint8Array([1, 2, 3]));
    expect(await sha256Hex(new Uint8Array([1, 2, 3]))).toBe(asset!.sha256);
  });

  it("writes nothing when nothing changed", async () => {
    const { disk, anna, marc } = await pair();
    const before = [...disk.keys()].sort();
    for (let i = 0; i < 3; i++) await both(anna, marc);
    expect([...disk.keys()].sort()).toEqual(before);
    expect(await marc.sync.pending()).toBe("");
  });

  it("changes go both ways, deletions too", async () => {
    const { anna, marc, id } = await pair();
    await marc.projects.update(id, { name: "Kitchen 2" });
    await addProject(anna, "Bath");
    marc.live.settings.theme = "dark";
    await both(anna, marc);
    expect(await anna.list()).toEqual(["Bath", "Kitchen 2"]);
    expect(await marc.list()).toEqual(["Bath", "Kitchen 2"]);
    expect(anna.live.settings.theme).toBe("dark");
    await anna.projects.remove(id);
    await both(anna, marc);
    expect(await marc.list()).toEqual(["Bath"]);
  });

  it("profile and settings changed by both are put together", async () => {
    const { anna, marc } = await pair();
    await anna.rename("Atelier Anna");
    const p = await marc.prof();
    await marc.profiles.publish({ ...p, boards: p.boards.map((b, i) => (i === 0 ? { ...b, sheetPrice: 12 } : b)) }, "");
    anna.live.settings.theme = "dark";
    marc.live.settings.locale = "fr";
    await both(anna, marc);
    for (const c of [anna, marc]) {
      expect((await c.prof()).name).toBe("Atelier Anna");
      expect((await c.prof()).boards[0]!.sheetPrice).toBe(12);
      expect(c.live.settings).toMatchObject({ theme: "dark", locale: "fr" });
    }
  });

  it("a project changed by both is kept twice", async () => {
    const { anna, marc, id } = await pair();
    await anna.projects.update(id, { customer: "Anna's" });
    await marc.projects.update(id, { customer: "Marc's" });
    await both(anna, marc);
    await both(anna, marc);
    for (const c of [anna, marc]) {
      const all = await Promise.all((await c.projects.list()).map((p) => c.projects.get(p.id)));
      expect(all.map((p) => [p!.name, p!.customer]).sort((a, b) => a[0]!.length - b[0]!.length)).toEqual([["Kitchen", "Anna's"], ["Kitchen (Marc)", "Marc's"]]);
      for (const p of all) expect(await c.projects.listAssets(p!.id)).toHaveLength(1);
    }
  });

  it("the same change on both is no conflict", async () => {
    const { anna, marc, id } = await pair();
    const p = (await anna.projects.update(id, { customer: "Same" }));
    const c = await anna.items.read("project", id);
    const l = (await marc.items.list()).find((x) => x.id === id)!;
    await marc.items.write("project", id, c!.data, l.number, l.changes);
    await marc.items.mark("project", id, l.number, -1);
    await both(anna, marc);
    expect(p.customer).toBe("Same");
    expect(await marc.list()).toEqual(["Kitchen"]);
  });

  it("a change wins over a deletion, whoever is first", async () => {
    for (const first of ["edit", "delete"]) {
      const { anna, marc, id } = await pair();
      await anna.projects.remove(id);
      await marc.projects.update(id, { customer: "Still needed" });
      const [a, b] = first === "delete" ? [anna, marc] : [marc, anna];
      await both(a, b);
      await both(a, b);
      expect(await anna.list()).toEqual(["Kitchen"]);
      expect(await marc.list()).toEqual(["Kitchen"]);
    }
  });

  it("goes on offline, and sends it later", async () => {
    const { anna, marc, id } = await pair();
    marc.at.online = false;
    await marc.projects.update(id, { customer: "Offline" });
    await expect(marc.sync.sync()).rejects.toThrow("offline");
    expect(marc.sync.state()).toMatchObject({ phase: "offline", waiting: 1 });
    marc.at.online = true;
    await both(marc, anna);
    expect(marc.sync.state()).toMatchObject({ phase: "saved", waiting: 0 });
    expect((await anna.projects.get(id))!.customer).toBe("Offline");
  });

  it("a version cut short does not stop the others, and is written over", async () => {
    const { disk, anna, marc, id } = await pair();
    disk.set(`items/project.${id}.000002.json`, { bytes: new Uint8Array([123]), modified: 0 });
    await addProject(anna, "Bath");
    await both(anna, marc);
    expect(await marc.list()).toEqual(["Bath", "Kitchen"]);
    await marc.projects.update(id, { customer: "After" });
    await both(marc, anna);
    expect((await anna.projects.get(id))!.customer).toBe("After");
  });

  it("stops at what a later Timbr wrote", async () => {
    const { disk, anna, id } = await pair();
    disk.set(`items/project.${id}.000002.json`, { bytes: new TextEncoder().encode('{"format":"timbr.workspace","v":2}'), modified: 0 });
    await anna.projects.update(id, { customer: "Mine" });
    await anna.sync.sync();
    expect(anna.sync.state().phase).toBe("newer");
    expect(disk.has(`items/project.${id}.000003.json`)).toBe(false);
  });

  it("keeps twenty versions of a project, and the profile's history without each keystroke", async () => {
    const { anna, files, id } = await pair();
    for (let i = 0; i < 25; i++) {
      await anna.projects.update(id, { customer: `c${i}` });
      await anna.sync.sync();
    }
    expect((await listItems(files)).get(`project.${id}`)!.numbers).toHaveLength(20);
    for (const n of ["A", "AB", "ABC"]) {
      await anna.rename(n);
      await anna.sync.sync();
    }
    anna.at.now += 11 * 60_000;
    await anna.rename("Later");
    await anna.sync.sync();
    const names = await Promise.all((await anna.sync.versions("profile")).map(async (n) => (JSON.parse(((await readItem(files, "profile", "main", n)).data as { profile: string }).profile) as { name: string }).name));
    expect(names[0]).toBe("Later");
    expect(names).toContain("ABC");
    expect(names).not.toContain("AB");
  });

  it("an earlier profile is put in use again for everyone", async () => {
    const { anna, marc } = await pair();
    const [first] = await anna.sync.versions("profile");
    anna.at.now += 11 * 60_000;
    await anna.rename("New");
    await both(anna, marc);
    expect((await marc.prof()).name).toBe("New");
    await marc.sync.restore(await marc.sync.version("profile", first!));
    await both(marc, anna);
    expect((await anna.prof()).name).toBe("Atelier");
  });

  it("the profile waits while it is being typed in", async () => {
    const { anna, marc } = await pair();
    await anna.rename("New");
    await anna.sync.sync();
    marc.at.typing = true;
    await marc.sync.sync();
    expect((await marc.prof()).name).toBe("Atelier");
    marc.at.typing = false;
    await marc.sync.sync();
    expect((await marc.prof()).name).toBe("New");
  });

  it("a new name reaches the others", async () => {
    const { anna, marc } = await pair();
    await anna.sync.rename("Dupont");
    await marc.sync.sync();
    expect(marc.sync.state().workspace!.name).toBe("Dupont");
  });
});

describe("a project open in a workspace", () => {
  it("stays locked when it is closed and opened again at once", async () => {
    const { anna, marc, id } = await pair();
    const first = anna.sync.openProject(id, () => {});
    const second = anna.sync.openProject(id, () => {});
    await (await first).close();
    const other = await marc.sync.openProject(id, () => {});
    expect(other.access()).toEqual({ kind: "read", by: "Anna" });
    await (await second).close();
    await other.check();
    expect(other.access()).toEqual({ kind: "edit" });
    await marc.sync.closeProjects();
    const again = await anna.sync.openProject(id, () => {});
    expect(again.access()).toEqual({ kind: "edit" });
    await again.close();
  });
});

describe("the keys of a workspace", () => {
  const service = (baseUrl: string) => ({ ...emptySettings(), providers: [{ id: "p1", kind: "openai" as const, name: "AI", baseUrl, checks: {} }] }) as WorkspaceSettings["ai"];
  async function withKey() {
    const s = await pair();
    s.anna.live.settings.ai = service("https://api.example");
    s.anna.keys.set("p1", "k1");
    await s.anna.sync.keysChanged();
    return s;
  }
  const inFolder = (disk: Disk, what: string) => [...disk.values()].some((f) => new TextDecoder().decode(f.bytes).includes(what));

  it("stay on the computer until there is a password", async () => {
    const { disk, anna, marc } = await withKey();
    await both(anna, marc);
    expect(anna.sync.state()).toMatchObject({ phase: "saved", protected: false });
    expect(inFolder(disk, "k1")).toBe(false);
    expect(marc.sync.state().locked).toBe(false);
  });

  it("open with the password, typed once", async () => {
    const { anna, marc } = await withKey();
    await anna.sync.setPassword("right");
    await marc.sync.sync();
    expect(marc.sync.state()).toMatchObject({ locked: true, protected: true });
    await expect(marc.sync.unlock("wrong")).rejects.toThrow("wrong_password");
    expect(marc.keys.size).toBe(0);
    await marc.sync.unlock("right");
    expect(marc.keys.get("p1")).toBe("k1");
    anna.keys.set("p1", "k2");
    await anna.sync.keysChanged();
    await both(anna, marc);
    expect(marc.keys.get("p1")).toBe("k2");
    expect(marc.sync.state().locked).toBe(false);
  });

  it("a key is forgotten when its service's address is changed elsewhere", async () => {
    const { anna, marc } = await withKey();
    await anna.sync.setPassword("right");
    await marc.sync.sync();
    await marc.sync.unlock("right");
    anna.keys.delete("p1");
    anna.live.settings.ai = service("https://elsewhere.example");
    await anna.sync.sync();
    const { open } = { open: marc.keys.has("p1") };
    expect(open).toBe(true);
    const forgotten: string[] = [];
    const del = marc.keys.delete.bind(marc.keys);
    marc.keys.delete = (id) => (forgotten.push(id), del(id));
    await marc.sync.sync();
    expect(forgotten).toEqual(["p1"]);
  });

  it("a computer without the new password keeps working, locked", async () => {
    const { anna, marc } = await withKey();
    await anna.sync.setPassword("one");
    await marc.sync.sync();
    await marc.sync.unlock("one");
    await anna.sync.setPassword("two");
    await marc.sync.sync();
    expect(marc.sync.state()).toMatchObject({ locked: true, phase: "saved" });
    expect(marc.keys.get("p1")).toBe("k1");
  });
});
