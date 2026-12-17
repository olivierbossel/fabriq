import type { SaveBlock } from "../pending-saves";
import type { UpdatesApi } from "./api";

export type UpdateErrorCode = "network" | "platform" | "signature" | "busy" | "failed";

export type UpdateState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "current" }
  | { kind: "available"; version: string }
  /** `percent` is null while the size is unknown. */
  | { kind: "downloading"; version: string; percent: number | null }
  /** Downloaded, but installing now would lose work. */
  | { kind: "blocked"; version: string; block: SaveBlock }
  | { kind: "installing"; version: string }
  /** `version` is set when a found update could not be installed, absent when the check failed. */
  | { kind: "error"; code: UpdateErrorCode; version?: string };

const CODES: readonly string[] = ["network", "platform", "signature", "busy", "failed"];

export function updateErrorCode(e: unknown): UpdateErrorCode {
  const code = (e instanceof Error ? e.message : String(e)).split(":")[0]!.trim();
  return CODES.includes(code) ? (code as UpdateErrorCode) : "failed";
}

/** The update to offer, if any: also after a failed or put-off install. */
export function offeredVersion(s: UpdateState): string | null {
  return s.kind === "available" || s.kind === "blocked" || (s.kind === "error" && s.version) ? s.version! : null;
}

const working = (s: UpdateState) => s.kind === "checking" || s.kind === "downloading" || s.kind === "installing";

/**
 * Checks for an update and installs it when asked. One step runs at a time: a call made while another runs does nothing.
 * `leave` asks about unsaved changes: false, and the update stays offered.
 * `save` writes what is waiting to be saved and says why the app cannot restart now.
 */
export function createUpdater(api: UpdatesApi, save: () => Promise<SaveBlock | null>, leave: () => Promise<boolean> = async () => true) {
  let state: UpdateState = { kind: "idle" };
  const listeners = new Set<() => void>();
  const set = (s: UpdateState) => {
    state = s;
    for (const l of listeners) l();
  };
  return {
    state: () => state,
    subscribe(l: () => void) {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    /** `quiet`: the check at launch, which says nothing unless there is an update. */
    async check({ quiet = false } = {}) {
      if (!api.available || working(state)) return;
      const before = state;
      set({ kind: "checking" });
      try {
        const found = await api.check();
        set(found ? { kind: "available", version: found.version } : quiet ? { kind: "idle" } : { kind: "current" });
      } catch (e) {
        set(quiet ? before : { kind: "error", code: updateErrorCode(e) });
      }
    },
    async install() {
      const version = offeredVersion(state);
      if (!version) return;
      set({ kind: "downloading", version, percent: null });
      try {
        await api.download(({ downloaded, total }) => {
          if (state.kind === "downloading" && total) set({ kind: "downloading", version, percent: Math.min(100, Math.floor((downloaded / total) * 100)) });
        });
        if (!(await leave())) return set({ kind: "available", version });
        // From here the window takes no more edits (UpdatesProvider), so nothing changes between the save and the restart.
        set({ kind: "installing", version });
        const block = await save();
        if (block) return set({ kind: "blocked", version, block });
        await api.install();
      } catch (e) {
        set({ kind: "error", code: updateErrorCode(e), version });
      }
    },
  };
}

export type Updater = ReturnType<typeof createUpdater>;
