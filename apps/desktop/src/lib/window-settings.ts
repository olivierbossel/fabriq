import { z } from "zod";

/**
 * Window behaviour read by the Rust shell at launch (`window.json` in the app config directory):
 * `sameDesktop` reopens the window on the macOS desktop (Space) it was on. Missing or invalid means on.
 */
export const WINDOW_SETTINGS = "window";

const schema = z.object({ sameDesktop: z.boolean().catch(true) });
export type WindowSettings = z.infer<typeof schema>;

export function parseWindowSettings(raw: unknown): WindowSettings {
  const r = schema.safeParse(typeof raw === "object" && raw !== null ? { sameDesktop: true, ...raw } : {});
  return r.success ? r.data : { sameDesktop: true };
}

/** Spaces are a macOS feature: the setting is only offered there. */
export const isMac = () => typeof navigator !== "undefined" && /Mac/.test(navigator.platform || navigator.userAgent);
