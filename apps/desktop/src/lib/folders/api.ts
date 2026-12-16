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
  /** Connects an SMB folder named by a shared profile. It opens with this computer's login for that server and share. */
  adopt(folder: ConnectedFolder): Promise<void>;
  list(id: string, path: string): Promise<FolderEntry[]>;
  /** Creates a file and the folders it is in; rejects with `exists:` when there is one (nothing is ever replaced). */
  create(id: string, path: string, bytes: Uint8Array): Promise<void>;
  /** Writes a file in one step, over the one that is there. */
  replace(id: string, path: string, bytes: Uint8Array): Promise<void>;
  /** Deletes a file; one already gone is fine. */
  delete(id: string, path: string): Promise<void>;
  read(id: string, path: string): Promise<Uint8Array>;
  /** The last scan, also while the folder is offline. */
  index(id: string): Promise<FolderIndex | null>;
  scan(id: string, onFound: (files: number) => void): Promise<FolderIndex>;
  thumbs(id: string, keys: string[]): Promise<Record<string, string>>;
  putThumb(id: string, key: string, image: string): Promise<void>;
  /** Drops the scan and thumbnails kept of a folder. */
  forget(id: string): Promise<void>;
  /** The keys of a shared profile, encrypted with its password. Keys and stored passwords never reach the interface. */
  keys: ProfileKeysApi;
  /** The name of the computer's user, to sign versions with. */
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
}

/** An AI service and the address its key is for: a key is only ever written back for the same one. */
export interface KeyedService {
  id: string;
  endpoint: string;
}

export interface ProfileKeysApi {
  hasPassword(profileId: string): Promise<boolean>;
  setPassword(profileId: string, password: string): Promise<void>;
  /** This computer's keys for those services and folders, encrypted; null when there are none. `no_password:` without one. */
  seal(profileId: string, services: KeyedService[], folders: string[]): Promise<string | null>;
  /** Puts the keys in this computer's credential store. `password`: just typed, kept when right. `no_password:`, `wrong_password:`. */
  open(profileId: string, sealed: string, services: KeyedService[], shares: ConnectedFolder[], password?: string): Promise<string[]>;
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
  },
  addSmb: (share, path, id) => invoke("folder_add_smb", { share, path, id: id ?? null }),
  remove: (id) => invoke("folder_remove", { id }),
  adopt: (folder) => invoke("folder_adopt", { folder }),
  list: (id, path) => invoke("folder_list", { id, path }),
  create: (id, path, bytes) => invoke("folder_create", bytes, { headers: { "x-id": id, "x-path": encodeURIComponent(path) } }),
  replace: (id, path, bytes) => invoke("folder_create", bytes, { headers: { "x-id": id, "x-path": encodeURIComponent(path), "x-replace": "1" } }),
  delete: (id, path) => invoke("folder_delete", { id, path }),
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
  keys: {
    hasPassword: (id) => invoke("profile_password_status", { id }),
    setPassword: (id, password) => invoke("profile_password_set", { id, password }),
    seal: (id, services, folders) => invoke("profile_secrets_seal", { id, services, folders }),
    open: (id, sealed, services, shares, password) => invoke("profile_secrets_open", { id, sealed, services, shares, password: password ?? null }),
  },
  userName: () => invoke("folder_user_name"),
};

const refuse = () => Promise.reject(new Error("failed: desktop only"));
const none: FoldersApi = {
  available: false,
  locations: async () => [],
  pickLocal: refuse, addSmb: refuse, remove: refuse, read: refuse, scan: refuse, putThumb: refuse, forget: refuse, adopt: refuse, list: refuse, create: refuse, replace: refuse, delete: refuse,
  keys: { hasPassword: async () => false, setPassword: refuse, seal: refuse, open: refuse },
  shares: { list: async () => [], onServer: refuse, add: refuse, update: refuse, remove: refuse, browse: refuse },
  userName: async () => "",
  index: async () => null,
  thumbs: async () => ({}),
};

export const foldersApi: FoldersApi = isTauri() ? tauri : none;
