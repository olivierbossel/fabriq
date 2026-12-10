import { useEffect, useRef, useState, type RefObject } from "react";
import { toast } from "sonner";
import { dropTarget, toFile, type DropZone } from "../lib/dropped-files";
import { platform } from "../lib/platform";

/** Takes the drops no area under the pointer takes, when it accepts the dragged files (paths without `.timbr`). */
export interface DropFallback {
  accept: (paths: readonly string[]) => boolean;
}

interface Zone {
  ref: RefObject<HTMLElement | null>;
  fallback?: DropFallback;
}

/** The drop areas on screen (each hook registers its element), to send a native drop to the one under it. */
const zones = new Map<number, Zone>();
let nextZone = 1;
/** The paths being dragged (from the enter event; Tauri's over events carry none). */
let dragged: string[] = [];

const withoutProjects = (paths: readonly string[]) => paths.filter((p) => !/\.timbr$/i.test(p));

function zoneUnder(x: number, y: number): number | null {
  const list: DropZone[] = [];
  let fallback: number | null = null;
  for (const [id, zone] of zones) {
    if (zone.fallback) {
      if (fallback === null && zone.fallback.accept(withoutProjects(dragged))) fallback = id;
      continue;
    }
    const r = zone.ref.current?.getBoundingClientRect();
    list.push({ id, rect: r ? { left: r.left, top: r.top, width: r.width, height: r.height } : { left: 0, top: 0, width: 0, height: 0 } });
  }
  return dropTarget(list, x, y, window.devicePixelRatio || 1, fallback);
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
export function useNativeFileDrop(ref: RefObject<HTMLElement | null>, { disabled = false, onFiles, fallback }: {
  disabled?: boolean;
  onFiles: (files: File[]) => void;
  /** Makes this the window-wide fallback: it has no area of its own and takes accepted drops outside every area. */
  fallback?: DropFallback;
}): boolean {
  const [over, setOver] = useState(false);
  const id = useRef(0);
  const latest = useRef({ disabled, onFiles, fallback });
  latest.current = { disabled, onFiles, fallback };
  const isFallback = fallback !== undefined;
  useEffect(() => {
    if (!platform.drops.native) return;
    id.current = nextZone++;
    zones.set(id.current, isFallback ? { ref, fallback: { accept: (p) => latest.current.fallback?.accept(p) ?? false } } : { ref });
    const stop = platform.drops.listen((e) => {
      if (e.type === "leave") {
        dragged = [];
        return setOver(false);
      }
      if (e.type === "enter" || e.type === "drop") dragged = e.paths;
      const mine = !latest.current.disabled && zoneUnder(e.x, e.y) === id.current;
      if (e.type !== "drop") return setOver(mine);
      setOver(false);
      const paths = withoutProjects(e.paths);
      if (!mine || paths.length === 0) return;
      void Promise.all(paths.map(async (p) => toFile(p, await readDropped(p))))
        .then((files) => latest.current.onFiles(files))
        .catch((err: unknown) => toast.error(err instanceof Error ? err.message : String(err)));
    });
    return () => {
      stop();
      zones.delete(id.current);
    };
  }, [ref, isFallback]);
  useEffect(() => {
    if (disabled) setOver(false);
  }, [disabled]);
  return over;
}
