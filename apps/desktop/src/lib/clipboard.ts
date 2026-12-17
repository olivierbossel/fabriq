import { invoke, isTauri } from "@tauri-apps/api/core";

/**
 * The system clipboard's text. In the app it is read by the shell: WebKit puts a "Paste" bubble of its own in front of
 * the user when a page reads it.
 */
export async function readClipboardText(): Promise<string> {
  try {
    return isTauri() ? await invoke<string>("clipboard_text") : await navigator.clipboard.readText();
  } catch {
    return "";
  }
}

/** Puts text on the clipboard (from a click or a key, as browsers ask). */
export const writeClipboardText = (text: string) => navigator.clipboard.writeText(text);
