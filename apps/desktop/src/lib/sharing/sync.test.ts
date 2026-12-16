import { emptySettings, parseSettings } from "@timbr/ai";
import { sampleSwissWorkshop, textureIdOf, type Texture } from "@timbr/engine";
import { sha256Hex } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import type { ConnectedFolder, FoldersApi } from "../folders/api";
import { localProfileStore } from "../profiles";
import { TEXTURE_BROWSER_SETTINGS } from "../textures/browser";
import { TEXTURE_FOLDERS_SETTINGS } from "../textures/folder-list";
import type { StoredTexture } from "../textures/store";
import { folderNameOf, readVersion, writeVersion, type SharedFiles, type SharedVersion } from "./files";
import { foreignKeys, mergeAi, mergeTextureFolders, parseProfileSettings, settingChanges, type ProfileSettings } from "./settings";
import { changeCount, ConflictError, createSync, SHARING_SETTINGS } from "./sync";

type Disk = Map<string, Uint8Array>;

/** A shared folder in memory. */
function filesOf(disk: Disk): SharedFiles {
  return {
    async list(path) {
      const at = path ? `${path}/` : "";
      const inside = [...disk.keys()].filter((k) => k.startsWith(at)).map((k) => k.slice(at.length));
      if (path && !inside.length) throw new Error("not_found: folder");
      return [...new Set(inside.map((k) => k.split("/")[0]!))].map((name) => ({ name, dir: !disk.has(at + name), size: disk.get(at + name)?.length ?? 0, modified: 0 }));
    },
    async read(path) {
      const b = disk.get(path);
      if (!b) throw new Error("not_found: file");
      return b;
    },
    async create(path, bytes) {
      if (disk.has(path)) throw new Error("exists: file");
      disk.set(path, bytes);
    },
  };
}

const FOLDER: ConnectedFolder = { id: "shared", kind: "smb", server: "nas", share: "timbr", path: "", username: "anna" };
const provider = (baseUrl: string) => ({ ...emptySettings(), providers: [{ id: "p1", kind: "openai", name: "AI", baseUrl }] });

/** One computer on the shared folder. Keys are "encrypted" as `password|id=key`. */
async function computer(disk: Disk, name: string) {
  const memory = new Map<string, string>();
  const settings = new Map<string, unknown>();
  const textures = new Map<string, StoredTexture>();
  const maps = new Map<string, Uint8Array>();
  const me = {
    live: { locale: "fr", theme: "light" } as ProfileSettings,
    keys: new Map<string, string>(),
    passwords: new Map<string, string>(),
    online: true,
    locations: [FOLDER] as ConnectedFolder[],
    textures, maps,
    profiles: localProfileStore({ getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, v) }),
    settings,
  };
  const f = filesOf(disk);
  const up = <A extends unknown[], R>(run: (...a: A) => Promise<R>) => async (_id: string, ...a: A) => {
    if (!me.online) throw new Error("offline: no answer");
    return run(...a);
  };
  const folders = {
    available: true, locations: async () => me.locations, remove: async () => {}, adopt: async () => {}, userName: async () => name,
    list: up(f.list), read: up(f.read), create: up(f.create),
    keys: {
      hasPassword: async (id: string) => me.passwords.has(id),
      setPassword: async (id: string, p: string) => void me.passwords.set(id, p),
      seal: async (id: string, services: Array<{ id: string }>) => {
        const list = services.filter((s) => me.keys.has(s.id)).map((s) => `${s.id}=${me.keys.get(s.id)}`);
        return list.length ? `${me.passwords.get(id)}|${list.join(",")}` : null;
      },
      open: async (id: string, sealed: string, _s: unknown, _f: unknown, typed?: string) => {
        const p = typed ?? me.passwords.get(id);
        if (p === undefined) throw new Error("no_password: none");
        const [right, list] = sealed.split("|");
        if (p !== right) throw new Error("wrong_password: no");
        me.passwords.set(id, p);
        for (const kv of list!.split(",")) me.keys.set(kv.split("=")[0]!, kv.split("=")[1]!);
        return [];
      },
    },
  } as unknown as FoldersApi;
  const sync = createSync({
    profiles: me.profiles, folders,
    textures: {
      get: async (id) => textures.get(id) ?? null,
      addMap: async (b) => {
        const h = await sha256Hex(b);
        maps.set(h, b);
        return h;
      },
      put: async (texture, thumbnail = null) => {
        const s = { texture, thumbnail, createdAt: "", updatedAt: "" };
        textures.set(texture.id, s);
        return s;
      },
      readMap: async (h) => maps.get(h)!,
    },
    readSettings: async (n) => settings.get(n) ?? null,
    writeSettings: async (n, v) => void settings.set(n, structuredClone(v)),
    deleteSecret: async (id) => void me.keys.delete(id),
    capture: async () => structuredClone(me.live),
    apply: async (s) => void (me.live = { ...me.live, ...structuredClone(s) }),
    settle: async () => {}, reload: async () => {}, thumbnail: async () => "data:thumb", app: "1",
  });
  await me.profiles.seed({ ...sampleSwissWorkshop, name: `Atelier ${name}` }, "");
  await sync.start();
  await sync.connect(FOLDER);
  return { ...me, sync, me };
}
const edit = async (c: { me: { profiles: ReturnType<typeof localProfileStore> } }, name: string) => {
  const current = (await c.me.profiles.current())!;
  return c.me.profiles.publish({ ...current.profile, name }, "");
};
const nameOf = async (c: { me: { profiles: ReturnType<typeof localProfileStore> } }) => (await c.me.profiles.current())!.profile.name;

/** Anna publishes her profile and Marc uses it. */
async function pair() {
  const disk: Disk = new Map();
  const anna = await computer(disk, "Anna");
  await anna.sync.publish({ note: "First", author: "Anna" });
  const marc = await computer(disk, "Marc");
  const id = anna.sync.state().active!.id;
  return { disk, anna, marc, id };
}

describe("shared profiles", () => {
  it("a profile published on one computer is used on another, with its settings", async () => {
    const { anna, marc, id } = await pair();
    anna.me.live = { ...anna.me.live, theme: "dark" };
    await anna.sync.changed();
    expect(anna.sync.state().changes?.settings).toEqual(["theme"]);
    await anna.sync.publish({ note: "Dark", author: "Anna" });
    expect(changeCount(anna.sync.state().changes)).toBe(0);

    // Connecting showed what is there: no notice for it.
    expect(marc.sync.state().fresh).toBeNull();
    const own = marc.sync.state().active!.id;
    await marc.sync.use(id);
    expect(await nameOf(marc)).toBe("Atelier Anna");
    expect(marc.me.live.theme).toBe("dark");
    expect(marc.sync.state().active!.shared!.number).toBe(2);
    expect(changeCount(marc.sync.state().changes)).toBe(0);
    // His own profile comes back with its own settings.
    await marc.sync.use(own);
    expect(await nameOf(marc)).toBe("Atelier Marc");
    expect(marc.me.live.theme).toBe("light");
  });

  it("a new version is offered once when put off, and used with own edits put aside", async () => {
    const { anna, marc, id } = await pair();
    await marc.sync.use(id);
    await edit(anna, "Atelier v2");
    await anna.sync.publish({ note: "Prices", author: "Anna" });
    await marc.sync.check();
    expect(marc.sync.state()).toMatchObject({ update: { number: 2, note: "Prices", author: "Anna" }, quiet: false });
    await marc.sync.later();
    await marc.sync.check();
    expect(marc.sync.state()).toMatchObject({ update: { number: 2 }, quiet: true });

    await edit(marc, "Marc's edits");
    await marc.sync.useVersion(marc.sync.state().update!);
    expect(await nameOf(marc)).toBe("Atelier v2");
    const link = marc.sync.state().active!.shared!;
    expect(link.number).toBe(2);
    expect(link.kept.map((k) => k.profile.name)).toEqual(["Marc's edits"]);
    expect(marc.sync.state().update).toBeNull();
    // They come back as changes to publish.
    await marc.sync.restore(link.kept[0]!);
    expect(await nameOf(marc)).toBe("Marc's edits");
    expect(changeCount(marc.sync.state().changes)).toBeGreaterThan(0);
  });

  it("publishing over a version not seen is refused until it is accepted", async () => {
    const { disk, anna, marc, id } = await pair();
    await marc.sync.use(id);
    await edit(anna, "Anna's");
    await anna.sync.publish({ note: "", author: "Anna" });
    await edit(marc, "Marc's");
    const refused = await marc.sync.publish({ note: "", author: "Marc" }).catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(ConflictError);
    expect((refused as ConflictError).latest?.profile.name).toBe("Anna's");
    const before = new Map(disk);
    await marc.sync.publish({ note: "", author: "Marc", over: 2 });
    expect(marc.sync.state().active!.shared!.number).toBe(3);
    for (const [path, bytes] of before) expect(disk.get(path)).toBe(bytes); // nothing replaced
    await anna.sync.check();
    expect(anna.sync.state().update?.profile.name).toBe("Marc's");
  });

  it("two publishing at the same moment: one gets the number, the other is told", async () => {
    const { anna, marc, id } = await pair();
    await marc.sync.use(id);
    await edit(anna, "A");
    await edit(marc, "B");
    const r = await Promise.allSettled([anna.sync.publish({ note: "", author: "A" }), marc.sync.publish({ note: "", author: "B" })]);
    expect(r.map((x) => x.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect((r.find((x) => x.status === "rejected") as PromiseRejectedResult).reason).toBeInstanceOf(ConflictError);
  });

  it("keys travel encrypted, and stay as they are while a computer has no password", async () => {
    const disk: Disk = new Map();
    const anna = await computer(disk, "Anna");
    anna.me.live.ai = parseSettings(provider("https://ai.example/v1"));
    anna.me.keys.set("p1", "sk-1");
    await anna.sync.publish({ note: "", author: "Anna", password: "pw" });
    const marc = await computer(disk, "Marc");
    await marc.sync.use(anna.sync.state().active!.id);
    expect(marc.sync.state().active!.shared!.locked).toBe(true);
    expect(marc.me.keys.has("p1")).toBe(false);
    await edit(marc, "By Marc");
    await marc.sync.publish({ note: "", author: "Marc" });
    await anna.sync.check();
    expect(anna.sync.state().update!.secrets).toBe("pw|p1=sk-1");

    await expect(marc.sync.unlock("no")).rejects.toThrow("wrong_password");
    expect(marc.sync.state().active!.shared!.locked).toBe(true);
    await marc.sync.unlock("pw");
    expect(marc.me.keys.get("p1")).toBe("sk-1");
    expect(marc.sync.state().active!.shared!.locked).toBe(false);
  });

  it("a key is forgotten when a version gives its service another address", async () => {
    const disk: Disk = new Map();
    const anna = await computer(disk, "Anna");
    anna.me.live.ai = parseSettings(provider("https://ai.example/v1"));
    await anna.sync.publish({ note: "", author: "Anna" });
    const marc = await computer(disk, "Marc");
    await marc.sync.use(anna.sync.state().active!.id);
    marc.me.keys.set("p1", "sk-own");
    anna.me.live.ai = parseSettings(provider("https://elsewhere.example/v1"));
    await anna.sync.publish({ note: "", author: "Anna" });
    await marc.sync.check();
    await marc.sync.useVersion(marc.sync.state().update!);
    expect(marc.me.keys.has("p1")).toBe(false);
  });

  it("the images of the boards come along", async () => {
    const disk: Disk = new Map();
    const anna = await computer(disk, "Anna");
    const image = new Uint8Array([1, 2, 3]);
    const sha256 = await sha256Hex(image);
    const texture = {
      id: textureIdOf(sha256), name: "Oak", maps: { albedo: { sha256, ext: "jpg" } }, normalConvention: "gl", roughnessFrom: "roughness",
      tile: { width: 600, height: 600 }, grain: "horizontal", defaults: {}, source: { kind: "file" }, importedAt: "2026-12-16T10:00:00.000Z",
    } as Texture;
    anna.me.textures.set(texture.id, { texture, thumbnail: null, createdAt: "", updatedAt: "" });
    anna.me.maps.set(sha256, image);
    const p = (await anna.me.profiles.current())!.profile;
    await anna.me.profiles.publish({ ...p, boards: p.boards.map((b, i) => (i ? b : { ...b, finish: { textureId: texture.id } })) }, "");
    await anna.sync.publish({ note: "", author: "Anna" });
    const marc = await computer(disk, "Marc");
    await marc.sync.use(anna.sync.state().active!.id);
    expect(marc.me.maps.get(sha256)).toEqual(image);
    expect(marc.me.textures.get(texture.id)?.thumbnail).toBe("data:thumb");
  });

  it("offline: the profile stays in use and the folder says why", async () => {
    const { marc, id } = await pair();
    await marc.sync.use(id);
    marc.me.online = false;
    await marc.sync.check();
    expect(marc.sync.state()).toMatchObject({ offline: "offline", checking: false });
    await expect(marc.sync.publish({ note: "", author: "Marc" })).rejects.toThrow("offline");
    await marc.sync.create("Essais", null);
    expect(marc.sync.state().active!.name).toBe("Essais");
  });

  it("a profile new in the folder is told once", async () => {
    const { anna, marc } = await pair();
    await anna.sync.create("Cuisines", null);
    await anna.sync.publish({ note: "", author: "Anna" });
    await marc.sync.check();
    const fresh = marc.sync.state().fresh!;
    expect(fresh.name).toBe("Cuisines");
    await marc.sync.ignore(fresh.id);
    await marc.sync.check();
    expect(marc.sync.state().fresh).toBeNull();
    expect(marc.sync.state().found).toHaveLength(2);
  });

  it("a switch cut short is repaired at the next start", async () => {
    const { marc } = await pair();
    const a = marc.sync.state().active!;
    await marc.me.profiles.updateSlot(a.id, { settings: { theme: "system" } });
    marc.settings.set("sharing", { settingsOf: "" });
    const sync = createSync({
      profiles: marc.me.profiles, readSettings: async (n: string) => marc.settings.get(n), writeSettings: async () => {}, capture: async () => marc.me.live,
      apply: async (s: ProfileSettings) => void Object.assign(marc.me.live, s), folders: { locations: async () => [], userName: async () => "" },
    } as unknown as Parameters<typeof createSync>[0]);
    await sync.start();
    expect(marc.me.live.theme).toBe("system");
  });
});

describe("the share of the profiles folder", () => {
  it("moved, the folder is read at its new place; removed, the profiles go on without it", async () => {
    const { marc } = await pair();
    const moved = { id: FOLDER.id, kind: "smb", server: "nas2", share: "profiles", path: "", username: "marc", connection: "s" } as const;
    marc.me.locations = [moved];
    await marc.sync.folderMoved();
    expect(marc.sync.state()).toMatchObject({ folder: moved, offline: null });
    marc.me.locations = [];
    await marc.sync.folderMoved();
    expect(marc.sync.state()).toMatchObject({ folder: null, found: null });
    expect(await nameOf(marc)).toBeTruthy();
  });
});

describe("files of a shared profile", () => {
  const version: SharedVersion = {
    app: "1", id: "abcdef123", name: "Atelier", number: 1, parent: null, publishedAt: "2026-12-16T10:00:00.000Z", author: "Anna", note: "",
    profile: sampleSwissWorkshop, settings: { theme: "dark" }, secrets: null, textures: [],
  };
  it("an incomplete, changed or newer version is not used", async () => {
    const disk: Disk = new Map();
    const files = filesOf(disk);
    await writeVersion(files, "d", version);
    const at = { dir: "d", id: version.id };
    expect((await readVersion(files, at, 1)).settings.theme).toBe("dark");
    const path = "d/versions/000001.json";
    const text = new TextDecoder().decode(disk.get(path));
    const put = (t: string) => disk.set(path, new TextEncoder().encode(t));
    put(text.slice(0, 200));
    await expect(readVersion(files, at, 1)).rejects.toThrow("damaged:");
    put(text.replace('"Anna"', '"Eve"'));
    await expect(readVersion(files, at, 1)).rejects.toThrow("damaged:");
    put(text.replace('"formatVersion": 1', '"formatVersion": 2'));
    await expect(readVersion(files, at, 1)).rejects.toThrow("newer:");
  });
  it("folder names are valid on every system", () => {
    expect(folderNameOf('Cuisine: "A/B" ', "abcdef123")).toBe("Cuisine A B-abcdef");
    expect(folderNameOf("...", "abcdef123")).toBe("profile-abcdef");
    expect(folderNameOf("CON", "abcdef123")).toBe("CON-abcdef");
  });
});

describe("settings of a profile", () => {
  it("every settings name is one the shell takes", () => {
    for (const name of [SHARING_SETTINGS, TEXTURE_FOLDERS_SETTINGS, TEXTURE_BROWSER_SETTINGS]) expect(name).toMatch(/^[a-z0-9_-]+$/);
  });
  const ai = (over: object) => parseSettings({ ...emptySettings(), ...over });
  const local = { id: "b1", kind: "builtin", name: "Here", baseUrl: "" };
  const cloud = { id: "p1", kind: "openai", name: "AI", baseUrl: "https://a.example/" };
  it("models downloaded on a computer stay on it", () => {
    const here = ai({ providers: [local, cloud], routes: { extraction: { providerId: "b1", model: "m" } } });
    expect(parseProfileSettings({ ai: here }).ai?.providers.map((p) => p.id)).toEqual(["p1"]);
    const merged = mergeAi(here, ai({ providers: [{ ...cloud, id: "p2" }] }));
    expect(merged.providers.map((p) => p.id)).toEqual(["b1", "p2"]);
  });
  it("what is not in a profile is no change, nor is where a local folder is", () => {
    const folder = (path: string) => ({ id: "f", name: "Decors", tile: { width: 1, height: 1 }, location: { kind: "local" as const, path } });
    expect(settingChanges({ theme: "dark" }, {})).toEqual([]);
    expect(settingChanges({ textureFolders: [folder("/a")] }, { textureFolders: [folder("C:\\a")] })).toEqual([]);
    expect(settingChanges({ theme: "dark", locale: "fr" }, { theme: "light", locale: "fr" })).toEqual(["theme"]);
    expect(mergeTextureFolders([folder("/here")], [{ ...folder("/there"), name: "New" }])).toEqual([{ ...folder("/here"), name: "New" }]);
  });
  it("keeps a key only for the same address", () => {
    const at = (baseUrl: string): ProfileSettings => ({ ai: ai({ providers: [{ ...cloud, baseUrl }] }) });
    expect(foreignKeys(at("https://a.example"), [at("https://a.example/")])).toEqual([]);
    expect(foreignKeys(at("https://b.example"), [at("https://a.example/")])).toEqual(["p1"]);
    expect(foreignKeys(at("https://b.example"), [])).toEqual(["p1"]);
  });
});
