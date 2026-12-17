import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import type { IndexedFile } from "../textures/group";

/** Where a connected folder is: on this computer, or on an SMB share (Samba, a NAS, Windows). */
export type FolderLocation =
  | { kind: "local"; path: string }
  | { kind: "smb"; server: string; share: string; path: string; username: string };

/** `connection`: the SMB share of this computer it is on (its server and login come from there). */
export type ConnectedFolder = { id: string; connection?: string } & FolderLocation;

/** An SMB share set up on this computer (Settings › SMB shares). Its password stays in the shell. */
export interface SmbShare {
  id: string;
  server: string;
  share: string;
  /** Empty: a guest. */
  username: string;
}

/** An SMB login; an empty user name is a guest. */
export interface SmbLogin {
  server: string;
  username: string;
  password: string;
}

export interface FolderEntry {
  name: string;
  dir: boolean;
  size: number;
  modified: number;
}

export interface FolderIndex {
  /** ms since the epoch. */
  scannedAt: number;
  files: IndexedFile[];
  /** The folder holds more than is listed. */
  truncated: boolean;
}

/**
 * The shell's side of connected folders (`folders/`, `texture_folders.rs`). Every call may reject with "code: message"
 * (see `folderErrorCode`). The end-to-end tests replace this module with a folder of their own.
 */
export interface FoldersApi {
  /** False in the browser preview, which has no folders. */
  available: boolean;
  locations(): Promise<ConnectedFolder[]>;
  /** The system's folder dialog; null when cancelled. With an id, that folder is found again elsewhere. */
  pickLocal(id?: string): Promise<ConnectedFolder | null>;
  shares: SmbSharesApi;
  /** Connects a folder of a share set up here. */
  addSmb(share: string, path: string, id?: string): Promise<ConnectedFolder>;
  /** Disconnects a folder; its files stay. */
  remove(id: string): Promise<void>;
  /** Connects an SMB folder named by the workspace. It opens with this computer's login for that server and share. */
  adopt(folder: ConnectedFolder): Promise<void>;
  list(id: string, path: string): Promise<FolderEntry[]>;
  /** Creates a file and the folders it is in; rejects with `exists:` when there is one (nothing is ever replaced). */
  create(id: string, path: string, bytes: Uint8Array): Promise<void>;
  /** Writes a file in one step, over the one that is there. */
  replace(id: string, path: string, bytes: Uint8Array): Promise<void>;
  /** Deletes a file; one already gone is fine. */
  delete(id: string, path: string): Promise<void>;
  /** Makes a folder, with those it is in; rejects with `exists:` when there is one, whatever its capitals. */
  makeDir(id: string, path: string): Promise<void>;
  /** Renames a file or a folder; rejects with `exists:` when the name is taken, `denied:` while a file of it is open. */
  rename(id: string, from: string, to: string): Promise<void>;
  /** Deletes an empty folder; one already gone is fine, one that holds something is refused (`exists:`). */
  removeDir(id: string, path: string): Promise<void>;
  read(id: string, path: string): Promise<Uint8Array>;
  /** The last scan, also while the folder is offline. */
  index(id: string): Promise<FolderIndex | null>;
  scan(id: string, onFound: (files: number) => void): Promise<FolderIndex>;
  thumbs(id: string, keys: string[]): Promise<Record<string, string>>;
  putThumb(id: string, key: string, image: string): Promise<void>;
  /** Drops the scan and thumbnails kept of a folder. */
  forget(id: string): Promise<void>;
  /** Goes into a folder of a connected folder, made when it is missing. */
  enter(id: string, name: string): Promise<ConnectedFolder>;
  keys: WorkspaceKeysApi;
  /** The name of the computer's user, to sign changes with. */
  userName(): Promise<string>;
}

export interface SmbSharesApi {
  list(): Promise<SmbShare[]>;
  /** The names of a server's shares for a login. */
  onServer(login: SmbLogin): Promise<string[]>;
  /** Keeps shares of a server, once each opens. */
  add(login: SmbLogin, names: string[]): Promise<SmbShare[]>;
  /** Another server or login for a share, once it opens; the folders on it follow. */
  update(id: string, login: SmbLogin): Promise<SmbShare>;
  /** Forgets a share, its password and the folders connected on it; files stay. */
  remove(id: string): Promise<void>;
  /** The folders at a path of a share. */
  browse(id: string, path: string): Promise<string[]>;
  /** Makes a folder at a path of a share; one that is there already is fine. `invalid:` for a name Windows refuses. */
  createDir(id: string, path: string, name: string): Promise<void>;
  /** The workspace's shares, to send. `known`: those it had when it was last in step. */
  shared(known: SmbShare[]): Promise<SmbShare[]>;
  /** Puts the shares that came with the workspace in place of those it had here. */
  apply(shares: SmbShare[]): Promise<void>;
}

/** An AI service and the address its key is for: a key is only ever written back for the same one. */
export interface KeyedService {
  id: string;
  endpoint: string;
}

/** The keys of the open workspace, encrypted with its password. They and the stored password never reach the interface. */
export interface WorkspaceKeysApi {
  /** Whether this computer has the workspace's password. */
  hasPassword(): Promise<boolean>;
  /**
   * This computer's keys over those already `sealed`, encrypted; null when there are none. `password`: a new one for the
   * workspace, kept here. `no_password:`, `wrong_password:`.
   */
  seal(sealed: string | null, services: KeyedService[], shares: SmbShare[], password?: string): Promise<string | null>;
  /** Puts the keys in this computer's credential store. `password`: just typed, kept when right. */
  open(sealed: string, services: KeyedService[], shares: SmbShare[], password?: string): Promise<void>;
}

const tauri: FoldersApi = {
  available: true,
  locations: () => invoke("folder_locations"),
  pickLocal: (id) => invoke("folder_pick_local", { id: id ?? null }),
  shares: {
    list: () => invoke("smb_shares"),
    onServer: (login) => invoke("smb_server_shares", { login }),
    add: (login, names) => invoke("smb_share_add", { login, names }),
    update: (id, login) => invoke("smb_share_update", { id, login }),
    remove: (id) => invoke("smb_share_remove", { id }),
    browse: (id, path) => invoke("smb_share_browse", { id, path }),
    createDir: (id, path, name) => invoke("smb_share_create_dir", { id, path, name }),
    shared: (known) => invoke("smb_shares_shared", { known }),
    apply: (shares) => invoke("smb_shares_apply", { shares }),
  },
  addSmb: (share, path, id) => invoke("folder_add_smb", { share, path, id: id ?? null }),
  remove: (id) => invoke("folder_remove", { id }),
  adopt: (folder) => invoke("folder_adopt", { folder }),
  list: (id, path) => invoke("folder_list", { id, path }),
  create: (id, path, bytes) => invoke("folder_create", bytes, { headers: { "x-id": id, "x-path": encodeURIComponent(path) } }),
  replace: (id, path, bytes) => invoke("folder_create", bytes, { headers: { "x-id": id, "x-path": encodeURIComponent(path), "x-replace": "1" } }),
  delete: (id, path) => invoke("folder_delete", { id, path }),
  makeDir: (id, path) => invoke("folder_make", { id, path }),
  rename: (id, from, to) => invoke("folder_rename", { id, from, to }),
  removeDir: (id, path) => invoke("folder_remove_empty", { id, path }),
  read: async (id, path) => new Uint8Array(await invoke<ArrayBuffer>("folder_read", { id, path })),
  index: (id) => invoke("texture_folder_index", { id }),
  scan: (id, onFound) => {
    const channel = new Channel<number>();
    channel.onmessage = onFound;
    return invoke("texture_folder_scan", { id, channel });
  },
  thumbs: (id, keys) => invoke("texture_folder_thumbs", { id, keys }),
  putThumb: (id, key, image) => invoke("texture_folder_thumb_put", { id, key, image }),
  forget: (id) => invoke("texture_folder_forget", { id }),
  enter: (id, name) => invoke("folder_enter", { id, name }),
  keys: {
    hasPassword: () => invoke("workspace_password_status"),
    seal: (sealed, services, shares, password) => invoke("workspace_secrets_seal", { sealed, services, shares, password: password ?? null }),
    open: (sealed, services, shares, password) => invoke("workspace_secrets_open", { sealed, services, shares, password: password ?? null }),
  },
  userName: () => invoke("folder_user_name"),
};

const refuse = () => Promise.reject(new Error("failed: desktop only"));
const none: FoldersApi = {
  available: false,
  locations: async () => [],
  pickLocal: refuse, addSmb: refuse, remove: refuse, read: refuse, scan: refuse, putThumb: refuse, forget: refuse, adopt: refuse, list: refuse, create: refuse, replace: refuse, delete: refuse,
  makeDir: refuse, rename: refuse, removeDir: refuse,
  enter: refuse,
  keys: { hasPassword: async () => false, seal: async () => null, open: refuse },
  shares: { list: async () => [], onServer: refuse, add: refuse, update: refuse, remove: refuse, browse: refuse, createDir: refuse, shared: async () => [], apply: refuse },
  userName: async () => "",
  index: async () => null,
  thumbs: async () => ({}),
};

export const foldersApi: FoldersApi = isTauri() ? tauri : none;
