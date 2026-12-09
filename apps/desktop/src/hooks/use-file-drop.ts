import { useEffect, useRef, useState, type RefObject } from "react";
import { toast } from "sonner";
import { dropTarget, toFile, type DropZone } from "../lib/dropped-files";
import { platform } from "../lib/platform";

/** The drop areas on screen (each hook registers its element), to send a native drop to the one under it. */
const zones = new Map<number, RefObject<HTMLElement | null>>();
let nextZone = 1;

function zoneUnder(x: number, y: number): number | null {
  const list: DropZone[] = [...zones].map(([id, ref]) => {
    const r = ref.current?.getBoundingClientRect();
    return { id, rect: r ? { left: r.left, top: r.top, width: r.width, height: r.height } : { left: 0, top: 0, width: 0, height: 0 } };
  });
  return dropTarget(list, x, y, window.devicePixelRatio || 1);
}

/** Reads a dropped file; the shell may get the drop a moment after the web view does, so one retry. */
async function readDropped(path: string): Promise<Uint8Array> {
  try {
    return await platform.drops.read(path);
  } catch (e) {
    if (!String(e).startsWith("not_allowed:")) throw e;
    await new Promise((r) => setTimeout(r, 120));
    return platform.drops.read(path);
  }
}

/**
 * Files dropped from the system on `ref` in the desktop app, through Tauri's drag-drop event (the native handler takes
 * the drop before the web view, so HTML5 drops never fire there). Returns whether files are over the area, for its
 * outline. Project files (`.timbr`) are left to the window, which opens them. In the browser preview it does nothing:
 * the area's HTML5 handlers work there.
 */
export function useNativeFileDrop(ref: RefObject<HTMLElement | null>, { disabled = false, onFiles }: { disabled?: boolean; onFiles: (files: File[]) => void }): boolean {
  const [over, setOver] = useState(false);
  const id = useRef(0);
  const latest = useRef({ disabled, onFiles });
  latest.current = { disabled, onFiles };
  useEffect(() => {
    if (!platform.drops.native) return;
    id.current = nextZone++;
    zones.set(id.current, ref);
    const stop = platform.drops.listen((e) => {
      if (e.type === "leave") return setOver(false);
      const mine = !latest.current.disabled && zoneUnder(e.x, e.y) === id.current;
      if (e.type !== "drop") return setOver(mine);
      setOver(false);
      const paths = e.paths.filter((p) => !/\.timbr$/i.test(p));
      if (!mine || paths.length === 0) return;
      void Promise.all(paths.map(async (p) => toFile(p, await readDropped(p))))
        .then((files) => latest.current.onFiles(files))
        .catch((err: unknown) => toast.error(err instanceof Error ? err.message : String(err)));
    });
    return () => {
      stop();
      zones.delete(id.current);
    };
  }, [ref]);
  useEffect(() => {
    if (disabled) setOver(false);
  }, [disabled]);
  return over;
}
