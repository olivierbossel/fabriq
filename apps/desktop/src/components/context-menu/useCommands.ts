import { useCallback, useContext } from "react";
import type { MenuItem } from "../../lib/context-menu/types";
import { ShortcutsContext } from "../../lib/shortcuts/store";

/**
 * The commands of the keys active now as menu lines, by their id: same name, same key, same action. Returns a function to
 * call when a menu is built; it gives null for a command that is not there now.
 */
export function useCommands(): () => (id: string) => MenuItem | null {
  const store = useContext(ShortcutsContext);
  return useCallback(() => {
    const active = new Map(store?.active().map((d) => [d.id, d]));
    return (id) => {
      const d = active.get(id);
      return d ? { id, label: d.label, keys: d.keys, run: () => store!.run(id) } : null;
    };
  }, [store]);
}
