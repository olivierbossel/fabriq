import { platform } from "./platform";

/** Opens a web page in the system browser (desktop) or a new tab (preview). */
export async function openLink(url: string): Promise<void> {
  if (platform.kind === "desktop") {
    const { openUrl } = await import("@tauri-apps/plugin-opener");
    await openUrl(url);
  } else window.open(url, "_blank", "noopener");
}
