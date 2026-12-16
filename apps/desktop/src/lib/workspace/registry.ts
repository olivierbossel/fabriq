import { invoke, isTauri } from "@tauri-apps/api/core";

/** The workspaces of this computer, and which one is open (`src-tauri/src/workspaces.rs`). */
export interface Workspace {
  id: string;
  name: string;
  /** Its data is where it was before workspaces. */
  first: boolean;
  /** The connected folder it is kept in; null: on this computer only. */
  folder: string | null;
  /** What its folder holds was read once. */
  ready: boolean;
  openedAt: number;
}
export interface Workspaces {
  active: string | null;
  list: Workspace[];
}

export interface WorkspacesApi {
  state(): Promise<Workspaces>;
  /** Adds one, not yet open. With an `id` already here, only its name and folder change. */
  add(w: { id?: string; name: string; folder: string | null }): Promise<Workspace>;
  update(id: string, patch: Partial<Pick<Workspace, "name" | "folder" | "ready">>): Promise<Workspace>;
  /** Opens one, or none. The window must load again after this. */
  activate(id: string | null): Promise<void>;
  /** Takes one off this computer; its folder is not touched. */
  remove(id: string): Promise<void>;
}

const tauri: WorkspacesApi = {
  state: () => invoke("workspace_state"),
  add: ({ id, name, folder }) => invoke("workspace_add", { id: id ?? null, name, folder }),
  update: (id, patch) => invoke("workspace_update", { id, patch }),
  activate: (id) => invoke("workspace_activate", { id }),
  remove: (id) => invoke("workspace_remove", { id }),
};

/* Browser preview ------------------------------------------------------------------------------ */

const KEY = "timbr.workspaces";
const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);

/** The preview has one workspace from the start; the end-to-end tests of the start screen store an empty list first. */
function read(): Workspaces {
  const raw = localStorage.getItem(KEY);
  if (raw !== null) return JSON.parse(raw) as Workspaces;
  const id = newId();
  const all: Workspaces = { active: id, list: [{ id, name: "Fabriq", first: true, folder: null, ready: true, openedAt: Date.now() }] };
  localStorage.setItem(KEY, JSON.stringify(all));
  return all;
}

function change<T>(f: (all: Workspaces) => T): T {
  const all = read();
  const r = f(all);
  localStorage.setItem(KEY, JSON.stringify(all));
  return r;
}
const find = (all: Workspaces, id: string) => {
  const w = all.list.find((x) => x.id === id);
  if (!w) throw new Error("not_found: this workspace is not on this computer");
  return w;
};

const preview: WorkspacesApi = {
  state: async () => read(),
  add: async ({ id = newId(), name, folder }) => change((all) => {
    const known = all.list.find((w) => w.id === id);
    if (known) return Object.assign(known, { name, folder });
    const w: Workspace = { id, name, first: false, folder, ready: folder === null, openedAt: Date.now() };
    all.list.push(w);
    return w;
  }),
  update: async (id, patch) => change((all) => Object.assign(find(all, id), patch)),
  activate: async (id) => change((all) => {
    if (id) find(all, id).openedAt = Date.now();
    all.active = id;
  }),
  remove: async (id) => {
    change((all) => void (all.list = all.list.filter((w) => w.id !== id)));
    for (const k of Object.keys(localStorage)) if (k.startsWith(`${id}/`)) localStorage.removeItem(k);
  },
};

export const registry: WorkspacesApi = isTauri() ? tauri : preview;

/** In front of the preview's storage names, for the workspace open when the window loaded; the first has none. */
const prefix = (() => {
  if (isTauri() || typeof localStorage === "undefined") return "";
  const all = read();
  const w = all.list.find((x) => x.id === all.active);
  return !w || w.first ? "" : `${w.id}/`;
})();
export const previewName = (name: string): string => prefix + name;
/** The preview's storage of the open workspace. */
export const previewStorage: Pick<Storage, "getItem" | "setItem"> = {
  getItem: (k) => localStorage.getItem(prefix + k),
  setItem: (k, v) => localStorage.setItem(prefix + k, v),
};
