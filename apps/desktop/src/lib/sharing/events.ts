/** What the settings' own places and the shared profiles tell each other, without importing one another. */
function channel() {
  const listeners = new Set<() => void>();
  return {
    emit: () => listeners.forEach((f) => f()),
    on: (f: () => void) => {
      listeners.add(f);
      return () => void listeners.delete(f);
    },
  };
}

/** Another profile's settings were put in place: read yours again. */
export const settingsApplied = channel();
/** A setting of the profile in use was changed. */
export const settingsTouched = channel();
/** A key or a share's password was changed on this computer. */
export const keysTouched = channel();
/** An SMB share was changed or removed in the settings: the folders on it may be somewhere else, or gone. */
export const sharesTouched = channel();

let generation = 0;
/** Grows each time the profile in use is replaced: edits made to an older one must not be saved over the new one. */
export const profileGeneration = (): number => generation;
export const replaceProfile = (): number => ++generation;
