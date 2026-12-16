/** What the app's own places and the workspace tell each other, without importing one another. */
function channel<T = void>() {
  const listeners = new Set<(v: T) => void>();
  return {
    emit: (v: T) => listeners.forEach((f) => f(v)),
    on: (f: (v: T) => void) => {
      listeners.add(f);
      return () => void listeners.delete(f);
    },
  };
}

/** The workspace's settings were put in place: read yours again. */
export const settingsApplied = channel();
/** A setting of the workspace was changed. */
export const settingsTouched = channel();
/** A key or a share's password was changed on this computer. */
export const keysTouched = channel();
/** An SMB share was changed or removed in the settings: the folders on it may be somewhere else, or gone. */
export const sharesTouched = channel();
/** Items came from the workspace's folder ("project.<id>", "profile.main"…): show them. */
export const itemsPulled = channel<ReadonlySet<string>>();

/** A project changed here and elsewhere was kept twice: the name of this computer's version. */
export const copyKept = channel<string>();

let generation = 0;
/** Grows each time the profile is replaced: edits made to an older one must not be saved over the new one. */
export const profileGeneration = (): number => generation;
export const replaceProfile = (): number => ++generation;

/**
 * Brings a file that is named here but has not arrived from the workspace's folder yet. Set while a workspace with a
 * folder is open; true when it is here now.
 */
export const files: { fetch: ((sha256: string) => Promise<boolean>) | null } = { fetch: null };

/** The window is about to load another workspace: nothing more is written, it would go into that one. */
export const leaving = { now: false };
