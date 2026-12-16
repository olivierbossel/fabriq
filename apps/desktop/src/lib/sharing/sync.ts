import { diffProfiles, textureMaps, type CompanyProfileInput, type ProfileChange, type Texture } from "@timbr/engine";
import { z } from "zod";
import type { ConnectedFolder, FoldersApi } from "../folders/api";
import { folderErrorCode } from "../folders/errors";
import { profileProblems } from "../profile-edit";
import { applyProfile, type ProfileSlot, type ProfileStore } from "../profiles";
import type { StoredTexture, TextureStore } from "../textures/store";
import { profileGeneration, replaceProfile } from "./events";
import { folderNameOf, latestVersion, listShared, readTexture, readVersion, versionNumbers, writeTextures, writeVersion, type SharedFiles, type SharedProfile, type SharedVersion } from "./files";
import { foreignKeys, parseProfileSettings, servicesOf, settingChanges, sharesOf, type ProfileSettings, type SettingKey } from "./settings";

/**
 * The profiles of this computer and their versions in the shared folder. The app always works on its local copy: the
 * folder is only needed to publish and to look for versions. One operation runs at a time, and each first brings
 * everything it needs (images, keys), then changes the profile.
 */

/** A profile's link to the shared folder, kept with it on this computer. */
export interface SharedLink {
  /** The shared version in use. */
  number: number;
  dir: string;
  publishedAt: string;
  author: string;
  /** The profile as it was then: what the unpublished changes are counted from. */
  base: { name: string; profile: CompanyProfileInput; settings: ProfileSettings };
  /** Its encrypted keys, published again as they are while this computer cannot read them. */
  secrets: string | null;
  /** This computer has not been given the right password for `secrets`. */
  locked: boolean;
  /** A key or the password was changed here since. */
  keysChanged: boolean;
  /** Own edits put aside when another version was taken, newest first. */
  kept: KeptEdits[];
}
export interface KeptEdits { at: string; from: number; profile: CompanyProfileInput; settings: ProfileSettings }
const KEPT_MAX = 5;

/** What this computer knows of the shared folder; never part of a profile. */
const ComputerSchema = z.object({
  folderId: z.string().nullable().catch(null),
  author: z.string().max(200).nullable().catch(null),
  /** Profiles of the folder this computer was told about. */
  known: z.array(z.string()).catch([]),
  /** Versions put off: profile id → number. */
  later: z.record(z.string(), z.number()).catch({}),
  /** The profile whose settings are in place; "" while they are being replaced, null before the first start. */
  settingsOf: z.string().nullable().catch(null),
});
type Computer = z.infer<typeof ComputerSchema>;
export const SHARING_SETTINGS = "sharing";

export interface Changes {
  profile: ProfileChange[];
  settings: SettingKey[];
  name: boolean;
  keys: boolean;
  /** Edits with problems, not yet in use. */
  draft: boolean;
}
export const changeCount = (c: Changes | null): number => (c ? c.profile.length + c.settings.length + Number(c.name) + Number(c.keys) + Number(c.draft) : 0);

export interface Slot extends Omit<ProfileSlot, "settings" | "shared"> {
  settings: ProfileSettings;
  shared: SharedLink | null;
}

export interface SyncState {
  loaded: boolean;
  slots: Slot[];
  active: Slot | null;
  folder: ConnectedFolder | null;
  /** What the folder holds; null until it was read. */
  found: SharedProfile[] | null;
  /** Why the folder could not be read last time. */
  offline: string | null;
  checking: boolean;
  /** A newer version of the profile in use. */
  update: SharedVersion | null;
  /** The newer version was put off: no notice. */
  quiet: boolean;
  /** A newer version that this Timbr cannot read. */
  needsTimbr: boolean;
  /** A profile not seen on this computer before. */
  fresh: SharedProfile | null;
  /** Unpublished changes; null for a profile that is not shared. */
  changes: Changes | null;
  /** The name versions are signed with. */
  author: string;
  /** Grows when the profile in use was replaced. */
  generation: number;
}

export interface SyncDeps {
  profiles: ProfileStore;
  folders: FoldersApi;
  textures: Pick<TextureStore, "get" | "addMap" | "put" | "readMap">;
  readSettings(name: string): Promise<unknown>;
  writeSettings(name: string, value: unknown): Promise<void>;
  deleteSecret(providerId: string): Promise<void>;
  capture(): Promise<ProfileSettings>;
  apply(s: ProfileSettings): Promise<void>;
  /** Writes what is being edited. */
  settle(): Promise<void>;
  /** The profile in use was replaced. */
  reload(): Promise<void>;
  thumbnail(bytes: Uint8Array, name: string): Promise<string | null>;
  app: string;
  now?: () => Date;
}

/** `exists:` with the number taken, when someone published in between. */
export class ConflictError extends Error {
  constructor(readonly latest: SharedVersion | null, readonly number: number) {
    super(`conflict: version ${number} was published`);
  }
}

const texturesOf = (p: CompanyProfileInput): string[] => [...new Set((p.boards ?? []).flatMap((b) => (b.finish?.textureId ? [b.finish.textureId] : [])))];

export type Sync = ReturnType<typeof createSync>;

export function createSync(d: SyncDeps) {
  const now = d.now ?? (() => new Date());
  let state: SyncState = {
    loaded: false, slots: [], active: null, folder: null, found: null, offline: null, checking: false, update: null, quiet: false, needsTimbr: false, fresh: null, changes: null, author: "", generation: 0,
  };
  let computer: Computer = ComputerSchema.parse({});
  const listeners = new Set<() => void>();
  const set = (p: Partial<SyncState>) => {
    state = { ...state, ...p };
    for (const l of listeners) l();
  };
  const saveComputer = (p: Partial<Computer>) => {
    computer = { ...computer, ...p };
    return d.writeSettings(SHARING_SETTINGS, computer);
  };

  let queue: Promise<unknown> = Promise.resolve();
  const one = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.catch(() => {}).then(work).finally(() => {
      // Screens that edit the profile start again, also when a replacement stopped halfway.
      if (profileGeneration() !== state.generation) set({ generation: profileGeneration() });
    });
    queue = next;
    return next;
  };

  const files = (): SharedFiles => {
    const id = state.folder?.id;
    if (!id) throw new Error("not_found: no profiles folder");
    return { list: (p) => d.folders.list(id, p), read: (p) => d.folders.read(id, p), create: (p, b) => d.folders.create(id, p, b) };
  };

  const readSlots = async () => {
    const slots = (await d.profiles.slots()).map((s): Slot => ({ ...s, name: s.name.replace(/\s*\(sample[^)]*\)$/, ""), settings: parseProfileSettings(s.settings), shared: s.shared as SharedLink | null }));
    set({ slots, active: slots.find((s) => s.active) ?? null });
  };
  const active = (): Slot => {
    if (!state.active) throw new Error("not_found: no profile in use");
    return state.active;
  };
  const countChanges = async () => {
    const a = state.active;
    if (!a?.shared) return set({ changes: null });
    const [current, draft, settings] = await Promise.all([d.profiles.current(), d.profiles.getDraft(), d.capture()]);
    const { base, keysChanged } = a.shared;
    set({
      changes: {
        profile: current ? diffProfiles(base.profile, current.profile) : [],
        settings: settingChanges(base.settings, settings), name: base.name !== a.name, keys: keysChanged,
        draft: !!draft && !!current && diffProfiles(current.profile, draft.profile).length > 0,
      },
    });
  };

  /** Puts everything edited in use, so that nothing is left behind. */
  const settle = async () => {
    await d.settle();
    const draft = await d.profiles.getDraft();
    if (draft && profileProblems(draft.profile).length === 0) await applyProfile(d.profiles, draft.profile);
    await countChanges();
  };

  /** Copies the images a version brings that this computer does not have. */
  const fetchTextures = async (dir: string, textures: readonly Texture[]) => {
    for (const t of textures) {
      if (await d.textures.get(t.id)) continue;
      const maps = await readTexture(files(), dir, t);
      for (const m of maps) await d.textures.addMap(m);
      const albedo = textureMaps(t).findIndex((m) => m.role === "albedo");
      await d.textures.put(t, await d.thumbnail(maps[albedo]!, `a.${t.maps.albedo.ext}`).catch(() => null));
    }
  };

  /** Connects what the settings of a shared version name, and forgets keys that were for other addresses. */
  const prepareSettings = async (s: ProfileSettings) => {
    const known = [...state.slots.filter((x) => !x.active).map((x) => x.settings), await d.capture()];
    for (const id of foreignKeys(s, known)) await d.deleteSecret(id);
    for (const f of sharesOf(s)) await d.folders.adopt(f);
  };
  /** Opens the keys; true when this computer cannot (no password yet, or another one). */
  const openKeys = async (id: string, secrets: string | null, s: ProfileSettings, password?: string): Promise<boolean> => {
    if (!secrets) return false;
    try {
      await d.folders.keys.open(id, secrets, servicesOf(s), sharesOf(s), password);
      return false;
    } catch (e) {
      const code = String(e instanceof Error ? e.message : e).split(":")[0];
      if (password === undefined && (code === "no_password" || code === "wrong_password")) return true;
      throw e;
    }
  };

  const putSettings = async (id: string, s: ProfileSettings) => {
    await saveComputer({ settingsOf: "" });
    await d.apply(s);
    await saveComputer({ settingsOf: id });
  };
  const replaced = async () => {
    await readSlots();
    await d.reload();
    await countChanges();
  };
  const linkOf = (v: SharedVersion, dir: string, settings: ProfileSettings, locked: boolean, kept: KeptEdits[] = []): SharedLink => ({
    number: v.number, dir, publishedAt: v.publishedAt, author: v.author, base: { name: v.name, profile: v.profile, settings }, secrets: v.secrets, locked, keysChanged: false, kept,
  });
  const usable = (v: SharedVersion) => {
    if (profileProblems(v.profile).length) throw new Error(`damaged: version ${v.number} is not valid`);
  };

  const check = async () => {
    if (!state.folder) return;
    set({ checking: true });
    try {
      const found = await listShared(files());
      let update: SharedVersion | null = null;
      let needsTimbr = false;
      const a = state.active;
      const mine = a?.shared && found.find((p) => p.id === a.id);
      if (a?.shared && mine && mine.numbers[0]! > a.shared.number) {
        try {
          const v = await latestVersion(files(), { ...mine, numbers: mine.numbers.filter((n) => n > a.shared!.number) });
          if (v) update = v;
        } catch (e) {
          if (!(e instanceof Error && e.message.startsWith("newer:"))) throw e;
          needsTimbr = true;
        }
      }
      const fresh = found.find((p) => !computer.known.includes(p.id) && !state.slots.some((s) => s.id === p.id)) ?? null;
      set({ found, offline: null, update, needsTimbr, quiet: !!update && a !== null && (computer.later[a.id] ?? 0) >= update.number, fresh });
    } catch (e) {
      set({ offline: folderErrorCode(e) });
      throw e;
    } finally {
      set({ checking: false });
    }
  };
  const tryCheck = () => check().catch(() => {});

  const switchTo = async (id: string) => {
    const from = active();
    if (from.id === id) return;
    await settle();
    const to = state.slots.find((s) => s.id === id);
    if (!to) throw new Error("not_found: the profile is not on this computer");
    await d.profiles.updateSlot(from.id, { settings: await d.capture() });
    replaceProfile();
    await saveComputer({ settingsOf: "" });
    await d.profiles.activateSlot(id);
    await putSettings(id, to.settings);
    set({ update: null, needsTimbr: false, quiet: false });
    await replaced();
  };

  /** Takes a profile of the folder on this computer, not yet in use. */
  const bring = async (p: SharedProfile) => {
    // The list may be older than the last version.
    const v = await latestVersion(files(), { ...p, numbers: await versionNumbers(files(), p.dir) });
    if (!v) throw new Error("damaged: no version can be read");
    usable(v);
    await fetchTextures(p.dir, v.textures);
    await prepareSettings(v.settings);
    const locked = await openKeys(p.id, v.secrets, v.settings);
    await d.profiles.createSlot({ id: p.id, name: v.name, profile: v.profile, note: v.note, settings: v.settings, shared: linkOf(v, p.dir, v.settings, locked) });
    await saveComputer({ known: [...new Set([...computer.known, p.id])] });
    await readSlots();
  };

  return {
    state: () => state,
    subscribe: (f: () => void) => {
      listeners.add(f);
      return () => void listeners.delete(f);
    },

    /** Reads what is on this computer, and repairs a replacement that was cut short. */
    start: () => one(async () => {
      if (state.loaded) return;
      computer = ComputerSchema.catch(computer).parse((await d.readSettings(SHARING_SETTINGS).catch(() => null)) ?? {});
      await readSlots();
      const a = state.active;
      if (a && computer.settingsOf !== a.id) {
        // When it fails, it is tried again at the next start; the rest still works.
        await (computer.settingsOf !== null ? d.apply(a.settings) : Promise.resolve()).then(() => saveComputer({ settingsOf: a.id })).catch(() => {});
      }
      const folder = computer.folderId ? (await d.folders.locations().catch(() => [])).find((f) => f.id === computer.folderId) ?? null : null;
      set({ loaded: true, folder, author: computer.author ?? (await d.folders.userName().catch(() => "")) });
      await countChanges();
    }),
    /** Looks for new versions and profiles; a folder that does not answer is told in `offline`. */
    check: () => one(tryCheck),
    /** The profile or a setting changed. */
    changed: () => one(async () => {
      if (!state.loaded) return;
      await countChanges();
    }),
    keysChanged: () => one(async () => {
      const a = state.active;
      if (!a?.shared || a.shared.keysChanged) return;
      await d.profiles.updateSlot(a.id, { shared: { ...a.shared, keysChanged: true } });
      await readSlots();
      await countChanges();
    }),
    settle: () => one(settle),

    /** Connects the folder the profiles are in; what it holds is then known. */
    connect: (folder: ConnectedFolder) => one(async () => {
      const old = state.folder;
      set({ folder, found: null, update: null, fresh: null, offline: null });
      await saveComputer({ folderId: folder.id, later: {} });
      if (old && old.id !== folder.id) await d.folders.remove(old.id).catch(() => {});
      await check();
      await saveComputer({ known: [...new Set([...computer.known, ...(state.found ?? []).map((p) => p.id)])] });
      set({ fresh: null });
    }),
    /** The share the folder is on was changed or removed: finds the folder again, or goes on without it. */
    folderMoved: () => one(async () => {
      if (!state.folder) return;
      const id = state.folder.id;
      const folder = (await d.folders.locations()).find((f) => f.id === id) ?? null;
      if (folder) {
        set({ folder });
        await tryCheck();
      } else {
        set({ folder: null, found: null, update: null, fresh: null, offline: null, needsTimbr: false });
        await saveComputer({ folderId: null });
      }
    }),
    /** Leaves the folder; the profiles stay on this computer as they are. */
    disconnect: () => one(async () => {
      const old = state.folder;
      set({ folder: null, found: null, update: null, fresh: null, offline: null, needsTimbr: false });
      await saveComputer({ folderId: null });
      if (old) await d.folders.remove(old.id).catch(() => {});
    }),

    /** Uses another profile, of this computer or of the folder. */
    use: (id: string) => one(async () => {
      if (!state.slots.some((s) => s.id === id)) {
        const p = state.found?.find((x) => x.id === id);
        if (!p) throw new Error("not_found: the profile is not in the folder");
        await bring(p);
      }
      await switchTo(id);
      await tryCheck();
    }),
    /** Adds a profile and uses it, with the settings in use now. */
    create: (name: string, profile: CompanyProfileInput | null) => one(async () => {
      await settle();
      const from = profile ?? (await d.profiles.current())!.profile;
      const slot = await d.profiles.createSlot({ name, profile: from, settings: await d.capture(), shared: null });
      await readSlots();
      await switchTo(slot.id);
    }),
    rename: (id: string, name: string) => one(async () => {
      await d.profiles.updateSlot(id, { name: name.trim() });
      await readSlots();
      await countChanges();
    }),
    /** Takes a profile off this computer; the folder keeps it. */
    remove: (id: string) => one(async () => {
      await d.profiles.removeSlot(id);
      await saveComputer({ known: [...new Set([...computer.known, id])] });
      await readSlots();
    }),
    ignore: (id: string) => one(async () => {
      await saveComputer({ known: [...new Set([...computer.known, id])] });
      const fresh = state.found?.find((p) => !computer.known.includes(p.id) && !state.slots.some((s) => s.id === p.id)) ?? null;
      set({ fresh });
    }),
    later: () => one(async () => {
      const a = state.active;
      if (!a || !state.update) return;
      await saveComputer({ later: { ...computer.later, [a.id]: state.update.number } });
      set({ quiet: true });
    }),

    /** Uses a newer version of the profile in use. Own unpublished changes are put aside in its history. */
    useVersion: (v: SharedVersion) => one(async () => {
      usable(v);
      await settle();
      const a = active();
      const link = a.shared;
      if (!link || v.id !== a.id) throw new Error("not_found: another profile is in use");
      const dir = state.found?.find((p) => p.id === a.id)?.dir ?? link.dir;
      await fetchTextures(dir, v.textures);
      let kept = link.kept;
      if (changeCount(state.changes)) {
        const edited = (await d.profiles.getDraft())?.profile ?? (await d.profiles.current())!.profile;
        kept = [{ at: now().toISOString(), from: link.number, profile: edited, settings: await d.capture() }, ...kept].slice(0, KEPT_MAX);
      }
      await prepareSettings(v.settings);
      const locked = await openKeys(a.id, v.secrets, v.settings);
      replaceProfile();
      // Settings the version does not have stay as they are here.
      const settings = { ...(await d.capture()), ...v.settings };
      await d.profiles.publish(v.profile, v.note);
      await d.profiles.updateSlot(a.id, { name: v.name, settings, shared: linkOf(v, dir, v.settings, locked, kept) });
      await putSettings(a.id, settings);
      set({ update: null, quiet: false });
      await replaced();
    }),

    /**
     * Publishes the profile in use as the next version. Rejects with `ConflictError` when there is a version this
     * computer does not have, unless it is the one given as `over`.
     */
    publish: ({ note, author, password, over = 0 }: { note: string; author: string; password?: string | undefined; over?: number }) => one(async () => {
      await settle();
      const a = active();
      const draft = await d.profiles.getDraft();
      if (draft) throw new Error("draft: the edits have problems");
      const f = files();
      const signed = author.trim();
      await saveComputer({ author: signed });
      set({ author: signed });
      const there = (await listShared(f)).find((p) => p.id === a.id) ?? null;
      const dir = there?.dir ?? a.shared?.dir ?? folderNameOf(a.name, a.id);
      const last = there?.numbers[0] ?? 0;
      const conflict = async (n: number) => new ConflictError(await latestVersion(f, { id: a.id, name: a.name, dir, numbers: (await versionNumbers(f, dir)) }).catch(() => null), n);
      if (last > Math.max(there ? a.shared?.number ?? 0 : 0, over)) throw await conflict(last);

      const settings = await d.capture();
      if (password) {
        await d.folders.keys.setPassword(a.id, password);
      }
      const canSeal = !!password || (!a.shared?.locked && (await d.folders.keys.hasPassword(a.id)));
      // Without the password, the keys published before are kept as they are.
      const secrets = canSeal ? await d.folders.keys.seal(a.id, servicesOf(settings), (settings.textureFolders ?? []).map((x) => x.id)) : a.shared?.secrets ?? null;
      const profile = (await d.profiles.current())!.profile;
      const textures = (await Promise.all(texturesOf(profile).map((id) => d.textures.get(id)))).filter((t): t is StoredTexture => !!t).map((t) => t.texture);
      const v: SharedVersion = {
        app: d.app, id: a.id, name: a.name, number: last + 1, parent: a.shared && there ? a.shared.number : null, publishedAt: now().toISOString(),
        author: signed, note: note.trim(), profile, settings, secrets, textures,
      };
      await writeTextures(f, dir, textures, (sha) => d.textures.readMap(sha));
      await writeVersion(f, dir, v).catch(async (e) => {
        if (folderErrorCode(e) === "exists") throw await conflict(v.number);
        throw e;
      });
      await d.profiles.updateSlot(a.id, { settings, shared: linkOf(v, dir, settings, canSeal ? false : !!a.shared?.locked, a.shared?.kept ?? []) });
      await saveComputer({ known: [...new Set([...computer.known, a.id])] });
      await readSlots();
      await countChanges();
      set({ update: null, quiet: false });
      await tryCheck();
      return v;
    }),

    /** The versions of the profile in use in the folder, newest first; those that cannot be read are null. */
    history: async (numbers: readonly number[], onRead: (n: number, v: SharedVersion | null) => void): Promise<void> => {
      const a = active();
      const dir = state.found?.find((p) => p.id === a.id)?.dir ?? a.shared!.dir;
      for (const n of numbers) onRead(n, await readVersion(files(), { id: a.id, dir }, n).catch((e) => {
        if (folderErrorCode(e) === "offline") throw e;
        return null;
      }));
    },
    /** Brings back an older version, or edits put aside, as changes to publish. */
    restore: (from: Pick<SharedVersion, "profile" | "settings"> & { textures?: Texture[] }) => one(async () => {
      if (profileProblems(from.profile).length) throw new Error("damaged: the version is not valid");
      await settle();
      const a = active();
      if (from.textures?.length) await fetchTextures(state.found?.find((p) => p.id === a.id)?.dir ?? a.shared!.dir, from.textures);
      await prepareSettings(from.settings);
      replaceProfile();
      const settings = { ...(await d.capture()), ...from.settings };
      await applyProfile(d.profiles, from.profile);
      await d.profiles.updateSlot(a.id, { settings });
      await putSettings(a.id, settings);
      await replaced();
    }),

    /** Opens the profile's keys with the password just typed. Rejects with `wrong_password:`. */
    unlock: (password: string) => one(async () => {
      const a = active();
      if (!a.shared?.secrets) return;
      await openKeys(a.id, a.shared.secrets, a.shared.base.settings, password);
      await d.profiles.updateSlot(a.id, { shared: { ...a.shared, locked: false } });
      await readSlots();
      // The services read again which keys there are.
      await d.apply({});
    }),
  };
}
