import { emptySettings } from "@timbr/ai";
import { projectOf, sampleSwissWorkshop, type CompanyProfileInput } from "@timbr/engine";
import { readProjectFile, sha256Hex } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../../sample-project";
import type { ConnectedFolder, FoldersApi, SmbShare } from "../folders/api";
import { memoryBlobStore } from "../library/store";
import { localProfileStore } from "../profiles";
import { localProjectStore } from "../projects";
import { listItems, readItem } from "./files";
import { previewItems } from "./items";
import { buildWorkspaceFile } from "../project-files";
import type { Workspace, WorkspacesApi } from "./registry";
import type { WorkspaceSettings } from "./settings";
import { createSync } from "./sync";
import { diskFiles, type Disk } from "./testing";

const FOLDER: ConnectedFolder = { id: "f1", kind: "smb", server: "nas", share: "timbr", path: "", username: "anna" };
const profile = (name: string, patch: Partial<CompanyProfileInput> = {}) => ({ ...sampleSwissWorkshop, name, ...patch }) as typeof sampleSwissWorkshop;

const OTHER: ConnectedFolder = { ...FOLDER, id: "f2", path: "Atelier/Fabriq" };

/** One computer. Keys are "encrypted" as `password|id=key,…`. */
async function computer(disk: Disk, name: string, o: { ready?: boolean; placed?: boolean; other?: Disk } = {}) {
  const ready = o.ready ?? true;
  const placed = o.placed ?? ready;
  const memory = new Map<string, string>();
  const storage = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) };
  const at = { online: true, other: true, now: Date.parse("2026-12-16T10:00:00Z"), typing: false, /** A file someone has open: it cannot be replaced, nor its folder renamed. */ inUse: "" };
  const keys = new Map<string, string>();
  const live = { settings: { locale: "en", theme: "light", ai: emptySettings() } as WorkspaceSettings, shares: [] as SmbShare[], password: null as string | null };
  let w: Workspace = { id: "w1", name: "Atelier", first: true, folder: placed ? FOLDER.id : ready ? null : FOLDER.id, ready, openedAt: 0 };
  const registry = {
    state: async () => ({ active: w.id, list: [w] }),
    update: async (_id: string, p: Partial<Workspace>) => (w = { ...w, ...p }),
  } as unknown as WorkspacesApi;
  const at1 = diskFiles(disk, () => at.now, () => at.online);
  const at2 = diskFiles(o.other ?? new Map(), () => at.now, () => at.other);
  const on = (id: string) => (id === OTHER.id ? at2 : at1);
  const free = (path: string) => {
    if (at.inUse && `${at.inUse}/`.startsWith(`${path}/`)) throw new Error("denied: in use");
  };
  const folders = {
    locations: async () => [FOLDER, OTHER], remove: async () => {}, adopt: async () => {},
    list: (id: string, p: string) => on(id).list(p), read: (id: string, p: string) => on(id).read(p), create: (id: string, p: string, b: Uint8Array) => on(id).create(p, b),
    replace: async (id: string, p: string, b: Uint8Array) => (free(p), on(id).replace(p, b)), delete: (id: string, p: string) => on(id).delete(p),
    makeDir: (id: string, p: string) => on(id).makeDir(p), rename: async (id: string, a: string, b: string) => (free(a), on(id).rename(a, b)), removeDir: (id: string, p: string) => on(id).removeDir(p),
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
  const start = () => createSync({
    registry, items, folders, profiles,
    capture: async () => structuredClone(live.settings), apply: async (s) => void (live.settings = { ...live.settings, ...structuredClone(s) }),
    deleteSecret: async (id) => void keys.delete(id), settle: async () => {}, typing: () => at.typing,
    copyName: (n, author) => `${n} (${author})`, projectFile: { build: (c, asset, at, origin) => buildWorkspaceFile(c, asset, at, origin, { projects, files: null as never }), read: readProjectFile, textures: async () => {} },
    me: { computer: name, name }, app: "1", now: () => new Date(at.now),
  });
  let sync = start();
  if (ready) await profiles.seed(profile("Atelier"), "");
  await sync.start();
  return {
    at, keys, live, profiles, projects, items,
    get sync() { return sync; },
    /** Fabriq is closed and started again. */
    again: async () => {
      sync = start();
      await sync.start();
    },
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
  const other: Disk = new Map();
  const anna = await computer(disk, "Anna", { placed: false, other });
  const p = await addProject(anna, "Kitchen");
  await anna.projects.addAsset(p.id, { name: "plan.png", mediaType: "image/png", role: "source", bytes: new Uint8Array([1, 2, 3]) });
  await anna.projects.save(p.id);
  await anna.sync.place(FOLDER);
  const marc = await computer(disk, "Marc", { ready: false, other });
  await marc.sync.open();
  return { disk, other, anna, marc, id: p.id, files: diskFiles(disk) };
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

  it("a draft stays on its computer until it is saved", async () => {
    const { anna, marc, id } = await pair();
    const bigger = projectOf(sampleDesign, "Bigger");
    await anna.projects.update(id, { design: bigger });
    const sha = (await anna.projects.addAsset(id, { name: "r.png", mediaType: "image/png", role: "render", bytes: new Uint8Array([9]) })).sha256;
    expect(await anna.sync.pending()).toBe("");
    await both(anna, marc);
    expect((await marc.projects.get(id))!.design.meubles[0]!.name).toBe("Unit");
    // A new name is saved at once, and goes without the rest.
    await anna.projects.update(id, { name: "Kitchen 2" });
    await both(anna, marc);
    expect(await marc.projects.get(id)).toMatchObject({ name: "Kitchen 2", design: { meubles: [{ name: "Unit" }] } });
    expect(await anna.projects.get(id)).toMatchObject({ unsaved: true, design: { meubles: [{ name: "Bigger" }] } });
    await anna.projects.save(id);
    await both(anna, marc);
    expect(await marc.projects.get(id)).toMatchObject({ unsaved: false, design: { meubles: [{ name: "Bigger" }] } });
    await marc.sync.fillFiles();
    expect(await marc.projects.readAsset(id, sha)).toEqual(new Uint8Array([9]));
  });

  it("a draft is kept as a copy when someone else saved the project", async () => {
    const { anna, marc, id } = await pair();
    await anna.projects.update(id, { design: projectOf(sampleDesign, "Anna's") });
    await marc.projects.update(id, { design: projectOf(sampleDesign, "Marc's") });
    await marc.projects.save(id);
    await marc.sync.sync();
    await both(anna, marc);
    for (const c of [anna, marc]) expect(await c.list()).toEqual(["Kitchen", "Kitchen (Anna)"]);
    expect(await anna.projects.get(id)).toMatchObject({ unsaved: false, design: { meubles: [{ name: "Marc's" }] } });
    const copy = (await marc.projects.list()).find((p) => p.name === "Kitchen (Anna)")!;
    expect(await marc.projects.get(copy.id)).toMatchObject({ unsaved: false, design: { meubles: [{ name: "Anna's" }] } });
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

  it("stops at what a later Fabriq wrote", async () => {
    const { disk, anna, id } = await pair();
    disk.set(`items/project.${id}.000002.json`, { bytes: new TextEncoder().encode('{"format":"timbr.workspace","v":3}'), modified: 0 });
    await anna.projects.update(id, { customer: "Mine" });
    await anna.sync.sync();
    expect(anna.sync.state().phase).toBe("newer");
    expect(disk.has(`items/project.${id}.000003.json`)).toBe(false);
  });

  it("keeps the last version of a project, and the profile's history without each keystroke", async () => {
    const { anna, files, id } = await pair();
    for (let i = 0; i < 25; i++) {
      await anna.projects.update(id, { customer: `c${i}` });
      await anna.sync.sync();
    }
    expect((await listItems(files)).get(`project.${id}`)!.numbers).toEqual([26]);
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

describe("the folders of projects", () => {
  const AT = "projects/2026/12";
  const shown = (disk: Disk) => [...disk.keys()].filter((k) => k.startsWith("projects/") && !k.endsWith("/.dir")).map((k) => k.slice(AT.length + 1)).sort();
  const put = (disk: Disk, path: string, bytes: Uint8Array | string) => disk.set(path, { bytes: typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes, modified: Math.random() });
  const fileOf = (disk: Disk, name: string) => disk.get(`${AT}/${name}/${name}.timbr`)!.bytes;
  const render = (c: Computer, id: string, n: number) => c.projects.addAsset(id, { name: `r${n}.png`, mediaType: "image/png", role: "render", bytes: new Uint8Array([n, n]) });
  const edit = async (c: Computer, id: string) => {
    const l = await c.sync.openProject(id, () => {});
    await c.sync.pending();
    await c.sync.sync();
    await l.close();
  };

  it("hold the project file, its drawings and its renders; the drawings reach the others through the file", async () => {
    const { disk, anna, marc, id } = await pair();
    expect(shown(disk)).toEqual(["Kitchen/Drawings/plan.png", "Kitchen/Kitchen.timbr"]);
    expect([...disk.keys()].filter((k) => k.startsWith("assets/"))).toEqual([]);
    const c = await readProjectFile(fileOf(disk, "Kitchen"));
    expect(c.manifest).toMatchObject({ name: "Kitchen", project: { id, workspace: "w1" } });
    expect(await marc.sync.projectAt("projects/2026/12/kitchen/Kitchen.timbr")).toBe(id);
    expect(await marc.sync.projectAt("projects/2026/12/Other/Other.timbr")).toBeNull();
    expect(c.assets.map((a) => [a.name, a.role])).toEqual([["plan.png", "source"]]);
    await render(anna, id, 7);
    const second = await render(anna, id, 8);
    await anna.sync.sync();
    expect(shown(disk)).toHaveLength(2); // not saved yet
    await anna.projects.save(id);
    await both(anna, marc);
    expect(shown(disk).slice(0, 2)).toEqual(["Kitchen/Drawings/plan.png", "Kitchen/Kitchen.timbr"]);
    // Named after when they were made; two of the same minute have a number.
    expect(shown(disk).slice(2)).toHaveLength(2);
    for (const k of shown(disk).slice(2)) expect(k).toMatch(/^Kitchen\/Renders\/Render \d{4}-\d\d-\d\d \d\d\.\d\d( 2)?\.png$/);
    await marc.sync.fillFiles();
    expect(await marc.projects.readAsset(id, second.sha256)).toEqual(new Uint8Array([8, 8]));
    // Marc saves it with what came from the folder; a render taken out goes from there too.
    await marc.projects.removeAsset(id, second.sha256);
    await marc.projects.save(id);
    await both(marc, anna);
    expect(shown(disk)).toHaveLength(3);
    expect((await readProjectFile(fileOf(disk, "Kitchen"))).assets).toHaveLength(2);
  });

  it("a computer without the drawings yet saves them all the same", async () => {
    const { disk, marc, id } = await pair();
    await marc.projects.update(id, { customer: "Marc's" });
    await marc.sync.sync();
    const c = await readProjectFile(fileOf(disk, "Kitchen"));
    expect(c.manifest.customer).toBe("Marc's");
    expect(c.assets).toHaveLength(1);
  });

  it("follow a new name, with what people put there; when a file is open the old name stays until the next save", async () => {
    const { disk, anna, marc, id } = await pair();
    put(disk, `${AT}/Kitchen/Quote.pdf`, "mine");
    await anna.projects.update(id, { name: "Kitchen Dupont" });
    await both(anna, marc);
    const named = (n: string) => [`${n}/Drawings/plan.png`, `${n}/${n}.timbr`, `${n}/Quote.pdf`].sort();
    expect(shown(disk)).toEqual(named("Kitchen Dupont"));
    await marc.projects.update(id, { name: "kitchen dupont" });
    await both(marc, anna);
    expect(shown(disk)).toEqual(named("kitchen dupont"));
    anna.at.inUse = `${AT}/kitchen dupont/Quote.pdf`;
    await anna.projects.update(id, { name: "Bath" });
    await both(anna, marc);
    expect(shown(disk)).toEqual(named("kitchen dupont"));
    expect((await readProjectFile(fileOf(disk, "kitchen dupont"))).manifest.name).toBe("Bath");
    anna.at.inUse = "";
    await anna.projects.update(id, { customer: "Muller" });
    await both(anna, marc);
    expect(shown(disk)).toEqual(named("Bath"));
    expect(await marc.list()).toEqual(["Bath"]);
  });

  it("two projects of one name have a folder each", async () => {
    const { disk, anna, marc } = await pair();
    put(disk, `${AT}/Bath/photo.jpg`, "a folder someone made");
    marc.at.online = false;
    await addProject(marc, "Kitchen");
    await addProject(anna, "Bath");
    await anna.sync.sync();
    marc.at.online = true;
    await both(marc, anna);
    expect(shown(disk).filter((k) => k.endsWith(".timbr"))).toEqual(["Bath 2/Bath 2.timbr", "Kitchen 2/Kitchen 2.timbr", "Kitchen/Kitchen.timbr"]);
    expect(await anna.list()).toEqual(["Bath", "Kitchen", "Kitchen"]);
  });

  it("a deletion removes only what Fabriq wrote", async () => {
    const { disk, anna, marc, id } = await pair();
    const bath = await addProject(anna, "Bath");
    await anna.sync.sync();
    put(disk, `${AT}/Kitchen/Quote.pdf`, "mine");
    put(disk, `${AT}/Kitchen/Drawings/plan.png`, "drawn over");
    await anna.projects.remove(id);
    await anna.projects.remove(bath.id);
    await both(anna, marc);
    expect(shown(disk)).toEqual(["Kitchen/Drawings/plan.png", "Kitchen/Quote.pdf"]);
    expect([...disk.keys()].some((k) => k.includes("Bath"))).toBe(false);
    expect(await marc.list()).toEqual([]);
    expect((await anna.items.base("project", id))).toBeNull();
  });

  it("a drawing changed by hand stays, and ours is written beside it", async () => {
    const { disk, anna, id } = await pair();
    put(disk, `${AT}/Kitchen/Drawings/plan.png`, "drawn over");
    await anna.projects.update(id, { customer: "Muller" });
    await anna.sync.sync();
    expect(shown(disk)).toEqual(["Kitchen/Drawings/plan 2.png", "Kitchen/Drawings/plan.png", "Kitchen/Kitchen.timbr"]);
    expect(disk.get(`${AT}/Kitchen/Drawings/plan.png`)!.bytes).toHaveLength(10);
  });

  it("a save cut short is finished later, and the old file is not taken for a change", async () => {
    const { disk, anna, marc, id, files } = await pair();
    anna.at.inUse = `${AT}/Kitchen/Kitchen.timbr`;
    await anna.projects.update(id, { customer: "Muller" });
    await anna.sync.sync();
    expect(anna.sync.state()).toMatchObject({ phase: "saving", waiting: 1 });
    expect((await listItems(files)).get(`project.${id}`)!.numbers).toEqual([2, 1]);
    await marc.sync.sync();
    await edit(marc, id);
    expect((await marc.projects.get(id))!.customer).toBe("Muller");
    expect(marc.sync.state().waiting).toBe(0);
    expect((await readProjectFile(fileOf(disk, "Kitchen"))).manifest.customer).toBe("");
    // Also when the app was closed meanwhile.
    anna.at.inUse = "";
    anna.at.now += 60_000;
    await anna.again();
    await anna.sync.sync();
    expect((await readProjectFile(fileOf(disk, "Kitchen"))).manifest.customer).toBe("Muller");
    expect(anna.sync.state()).toMatchObject({ phase: "saved", waiting: 0 });
    expect((await listItems(files)).get(`project.${id}`)!.numbers).toEqual([2]);
  });

  it("a file put there by hand counts when the project is opened; unsaved changes are kept as a copy", async () => {
    const { disk, anna, marc, id } = await pair();
    const path = `${AT}/Kitchen/Kitchen.timbr`;
    const backup = fileOf(disk, "Kitchen");
    await anna.projects.update(id, { customer: "Wrong" });
    await both(anna, marc);
    await edit(anna, id);
    expect((await anna.projects.get(id))!.customer).toBe("Wrong");
    put(disk, path, backup);
    await edit(anna, id);
    await both(anna, marc);
    for (const c of [anna, marc]) expect(await c.projects.get(id)).toMatchObject({ customer: "", name: "Kitchen" });
    expect(await marc.projects.listAssets(id)).toHaveLength(1);
    expect(await anna.list()).toEqual(["Kitchen"]);

    const now = fileOf(disk, "Kitchen");
    await anna.projects.update(id, { customer: "Wrong again" });
    await anna.sync.sync();
    put(disk, path, now);
    await anna.projects.update(id, { design: projectOf(sampleDesign, "Mine") });
    await edit(anna, id);
    expect(await anna.list()).toEqual(["Kitchen", "Kitchen (Anna)"]);
    expect(await anna.projects.get(id)).toMatchObject({ customer: "", unsaved: false, design: { meubles: [{ name: "Unit" }] } });
    // Not a project any more: the project stays as it is.
    put(disk, path, "broken");
    await edit(anna, id);
    expect((await anna.projects.get(id))!.customer).toBe("");
  });

  it("moved or deleted by hand, the next save makes it again", async () => {
    const { disk, anna, id } = await pair();
    for (const k of [...disk.keys()].filter((x) => x.startsWith("projects/"))) disk.delete(k);
    await edit(anna, id);
    expect(shown(disk)).toEqual([]);
    expect(await anna.list()).toEqual(["Kitchen"]);
    await anna.projects.update(id, { customer: "Muller" });
    await anna.sync.sync();
    expect(shown(disk)).toEqual(["Kitchen/Drawings/plan.png", "Kitchen/Kitchen.timbr"]);
  });

  /** The folder as a Fabriq from before project folders left it, and both computers as they were then. */
  async function before() {
    const s = await pair();
    await s.marc.sync.fillFiles();
    for (const k of [...s.disk.keys()].filter((x) => x.startsWith("projects/"))) s.disk.delete(k);
    put(s.disk, `assets/${await sha256Hex(new Uint8Array([1, 2, 3]))}`, new Uint8Array([1, 2, 3]));
    const path = `items/project.${s.id}.000001.json`;
    const { file: _, ...data } = (JSON.parse(new TextDecoder().decode(s.disk.get(path)!.bytes)) as { data: { file: unknown } }).data;
    const doc = { format: "timbr.workspace", app: "1", kind: "project", id: s.id, number: 1, at: "2026-12-16T10:00:00Z", author: "Anna", deleted: false, data, v: 1, checksum: "" };
    put(s.disk, path, JSON.stringify({ ...doc, checksum: await sha256Hex(new TextEncoder().encode(JSON.stringify(doc))) }));
    for (const c of [s.anna, s.marc]) {
      const l = (await c.items.list()).find((x) => x.id === s.id)!;
      await c.items.mark("project", s.id, 1, l.changes, null);
      await c.again();
    }
    return s;
  }

  it("projects from before get theirs once, also when two computers start together", async () => {
    const { disk, anna, marc, id, files } = await before();
    await marc.projects.update(id, { design: projectOf(sampleDesign, "Draft") });
    await Promise.all([anna.sync.sync(), marc.sync.sync()]);
    await both(anna, marc);
    await both(marc, anna);
    expect(shown(disk)).toEqual(["Kitchen/Drawings/plan.png", "Kitchen/Kitchen.timbr"]);
    expect((await listItems(files)).get(`project.${id}`)!.numbers).toEqual([2]);
    expect(await anna.list()).toEqual(["Kitchen"]);
    expect(await marc.list()).toEqual(["Kitchen"]);
    // A draft is no reason for a copy: only the folder is new.
    expect(await marc.projects.get(id)).toMatchObject({ unsaved: true, design: { meubles: [{ name: "Draft" }] } });
    const eve = await computer(disk, "Eve", { ready: false });
    await eve.sync.open();
    await eve.sync.fillFiles();
    expect(await eve.items.missingFiles()).toEqual([]);
  });

  it("a computer that comes later still reads a project from before", async () => {
    const { disk } = await before();
    const eve = await computer(disk, "Eve", { ready: false });
    await eve.sync.open();
    expect(await eve.list()).toEqual(["Kitchen"]);
    await eve.sync.fillFiles();
    expect(await eve.items.missingFiles()).toEqual([]);
  });
});

describe("a project open in a workspace", () => {
  it("outside it, the others never see it, until it is added", async () => {
    const { disk, anna, marc } = await pair();
    const files = [...disk.keys()].sort();
    const p = await anna.projects.create({ name: "Kitchen", customer: "", notes: "", design: design() }, { path: "/usb/k.timbr", modified: "1", createdAt: "2026-01-02T00:00:00.000Z", origin: null });
    await anna.projects.update(p.id, { customer: "Muller" });
    await (await anna.sync.openProject(p.id, () => {})).close();
    await both(anna, marc);
    expect([...disk.keys()].filter((k) => !k.startsWith("locks/")).sort()).toEqual(files);
    await anna.projects.toWorkspace(p.id, false);
    await both(anna, marc);
    expect(await marc.list()).toEqual(["Kitchen", "Kitchen"]);
    expect([...disk.keys()]).toContain("projects/2026/01/Kitchen/Kitchen.timbr");
  });

  it("stays locked when it is closed and opened again at once", async () => {
    const { anna, marc, id } = await pair();
    const first = anna.sync.openProject(id, () => {});
    const second = anna.sync.openProject(id, () => {});
    await (await first).close();
    const other = await marc.sync.openProject(id, () => {});
    expect(other.access()).toEqual({ kind: "read", by: "Anna" });
    expect(await marc.sync.openedBy(id)).toBe("Anna");
    expect(await anna.sync.openedBy(id)).toBeNull();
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

describe("another folder", () => {
  const copies = (d: Disk) => [...d.keys()].filter((k) => !k.startsWith("locks/") && !k.endsWith("/.dir") && k !== "items/moved.json").sort();

  it("takes everything along, history and numbers included; the others are told, then go on from there", async () => {
    const { disk, other, anna, marc, id } = await pair();
    await anna.rename("Atelier 2");
    anna.at.now += 11 * 60_000;
    await anna.sync.sync();
    await anna.sync.move(OTHER);
    expect(anna.sync.state()).toMatchObject({ phase: "saved", waiting: 0, folder: { id: "f2" }, workspace: { folder: "f2" }, progress: null });
    expect(copies(other)).toEqual(copies(disk));
    expect(await anna.sync.versions("profile")).toEqual([2, 1]);

    // Marc had a change of his own: it waits, nothing more goes to the old folder.
    await marc.projects.update(id, { name: "Marc's kitchen" });
    const old = copies(disk);
    await marc.sync.sync();
    expect(marc.sync.state()).toMatchObject({ phase: "moved", moved: "\\\\nas\\timbr\\Atelier\\Fabriq", waiting: 1 });
    expect(copies(disk)).toEqual(old);
    await addProject(anna, "Bath");
    await anna.sync.sync();
    await marc.sync.place(OTHER);
    await both(anna, marc);
    expect(marc.sync.state()).toMatchObject({ phase: "saved", moved: null, folder: { id: "f2" } });
    expect(await marc.list()).toEqual(["Bath", "Marc's kitchen"]);
    expect(await anna.list()).toEqual(["Bath", "Marc's kitchen"]);
    expect((await marc.prof()).name).toBe("Atelier 2");
  });

  it("and back again", async () => {
    const { disk, other, anna, id } = await pair();
    await anna.sync.move(OTHER);
    await anna.projects.update(id, { name: "Kitchen 2" });
    await anna.sync.sync();
    await anna.sync.move(FOLDER);
    expect(anna.sync.state()).toMatchObject({ phase: "saved", folder: { id: "f1" } });
    expect(disk.has("items/moved.json")).toBe(false);
    expect(other.has("items/moved.json")).toBe(true);
    expect((await listItems(diskFiles(disk))).get(`project.${id}`)?.numbers[0]).toBe(2);
    expect(copies(disk).filter((k) => k.startsWith("projects/"))).toEqual(["projects/2026/12/Kitchen 2/Drawings/plan.png", "projects/2026/12/Kitchen 2/Kitchen 2.timbr"]);
  });

  it("a folder that does not answer changes nothing", async () => {
    const { disk, other, anna, marc } = await pair();
    anna.at.other = false;
    await expect(anna.sync.move(OTHER)).rejects.toThrow(/^offline/);
    expect(anna.sync.state()).toMatchObject({ phase: "saved", folder: { id: "f1" }, progress: null });
    anna.at.other = true;
    anna.at.online = false;
    await expect(anna.sync.move(OTHER)).rejects.toThrow(/^offline/);
    expect(other.size).toBe(0);
    expect(disk.has("items/moved.json")).toBe(false);
    anna.at.online = true;
    await both(anna, marc);
    expect(marc.sync.state().phase).toBe("saved");
  });

  it("a new computer is told when it opens the old folder", async () => {
    const { disk, other, anna } = await pair();
    await anna.sync.move(OTHER);
    const eve = await computer(disk, "Eve", { ready: false, other });
    await expect(eve.sync.open()).rejects.toThrow(/^moved:/);
    expect(eve.sync.state().workspace!.ready).toBe(false);
  });

  it("without the old folder, the copy of this computer is sent above the numbers the others know", async () => {
    const { other, anna, marc, id } = await pair();
    await anna.projects.update(id, { name: "Kitchen 2" });
    await anna.sync.sync();
    await marc.sync.sync();
    anna.at.online = false;
    await anna.projects.update(id, { name: "Kitchen 3" });
    await anna.sync.place(OTHER);
    expect(anna.sync.state()).toMatchObject({ phase: "saved", waiting: 0 });
    expect((await listItems(diskFiles(other))).get(`project.${id}`)?.numbers).toEqual([3]);
    expect([...(await listItems(diskFiles(other))).keys()].sort()).toEqual(["profile.main", `project.${id}`, "settings.main"]);
    await marc.sync.place(OTHER);
    expect(await marc.list()).toEqual(["Kitchen 3"]);
    await both(anna, marc);
    expect(await anna.list()).toEqual(["Kitchen 3"]);
  });
});
