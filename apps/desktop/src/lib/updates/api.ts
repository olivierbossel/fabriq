import { Channel, invoke, isTauri } from "@tauri-apps/api/core";

export interface DownloadProgress {
  downloaded: number;
  /** Absent when the server does not say the size. */
  total: number | null;
}

/** The shell's side of updates (`updates.rs`). Every call may reject with "code: message" (see `UpdateErrorCode`). */
export interface UpdatesApi {
  /** False in the browser preview and in development, where there is nothing to update. */
  available: boolean;
  /** The newer release, or null when timbr is up to date. */
  check(): Promise<{ version: string } | null>;
  download(onProgress: (p: DownloadProgress) => void): Promise<void>;
  /** Installs the downloaded release; the app then restarts. */
  install(): Promise<void>;
}

const tauri: UpdatesApi = {
  available: true,
  check: () => invoke("update_check"),
  download: (onProgress) => {
    const channel = new Channel<DownloadProgress>();
    channel.onmessage = onProgress;
    return invoke("update_download", { channel });
  },
  install: () => invoke("update_install"),
};

const none: UpdatesApi = {
  available: false,
  check: async () => null,
  download: () => Promise.reject(new Error("failed: desktop only")),
  install: () => Promise.reject(new Error("failed: desktop only")),
};

export const updatesApi: UpdatesApi = isTauri() && !import.meta.env.DEV ? tauri : none;

/** Where the installers are, for an update that cannot install itself. */
export const DOWNLOAD_PAGE = "https://github.com/olivierbossel/timbr-releases/releases/latest";
