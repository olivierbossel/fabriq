import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import type { IndexedFile } from "../textures/group";

/** Where a connected folder is: on this computer, or on an SMB share (Samba, a NAS, Windows). */
export type FolderLocation =
  | { kind: "local"; path: string }
  | { kind: "smb"; server: string; share: string; path: string; username: string };

export type ConnectedFolder = { id: string } & FolderLocation;

/** An SMB login; an empty user name is a guest. */
export interface SmbLogin {
  server: string;
  username: string;
  password: string;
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
  smbShares(login: SmbLogin): Promise<string[]>;
  /** The folders at a path of a share. */
  smbBrowse(login: SmbLogin, share: string, path: string): Promise<string[]>;
  addSmb(login: SmbLogin, share: string, path: string, id?: string): Promise<ConnectedFolder>;
  /** Disconnects a folder; its files stay. */
  remove(id: string): Promise<void>;
  read(id: string, path: string): Promise<Uint8Array>;
  /** The last scan, also while the folder is offline. */
  index(id: string): Promise<FolderIndex | null>;
  scan(id: string, onFound: (files: number) => void): Promise<FolderIndex>;
  thumbs(id: string, keys: string[]): Promise<Record<string, string>>;
  putThumb(id: string, key: string, image: string): Promise<void>;
  /** Drops the scan and thumbnails kept of a folder. */
  forget(id: string): Promise<void>;
}

const tauri: FoldersApi = {
  available: true,
  locations: () => invoke("folder_locations"),
  pickLocal: (id) => invoke("folder_pick_local", { id: id ?? null }),
  smbShares: (login) => invoke("folder_smb_shares", { login }),
  smbBrowse: (login, share, path) => invoke("folder_smb_browse", { login, share, path }),
  addSmb: (login, share, path, id) => invoke("folder_add_smb", { login, share, path, id: id ?? null }),
  remove: (id) => invoke("folder_remove", { id }),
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
};

const refuse = () => Promise.reject(new Error("failed: desktop only"));
const none: FoldersApi = {
  available: false,
  locations: async () => [],
  pickLocal: refuse, smbShares: refuse, smbBrowse: refuse, addSmb: refuse, remove: refuse, read: refuse, scan: refuse, putThumb: refuse, forget: refuse,
  index: async () => null,
  thumbs: async () => ({}),
};

export const foldersApi: FoldersApi = isTauri() ? tauri : none;
