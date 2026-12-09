import { isTauri } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";
import { isMacPlatform } from "../lib/shortcuts/store";

/**
 * Whether the top bar must leave room for the macOS window buttons: the desktop app on macOS draws its title bar over
 * the page (`titleBarStyle: Overlay`), except in full screen, where the buttons are hidden.
 */
export function useTitleBarInset(): boolean {
  const overlay = isTauri() && isMacPlatform();
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    if (!overlay) return;
    let live = true;
    let stop: (() => void) | undefined;
    void import("@tauri-apps/api/window").then(async ({ getCurrentWindow }) => {
      const w = getCurrentWindow();
      const check = () => void w.isFullscreen().then((f) => live && setFullscreen(f)).catch(() => {});
      check();
      const un = await w.onResized(check);
      if (live) stop = un;
      else un();
    }).catch(() => {});
    return () => {
      live = false;
      stop?.();
    };
  }, [overlay]);
  return overlay && !fullscreen;
}
