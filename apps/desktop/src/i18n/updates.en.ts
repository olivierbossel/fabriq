import type { SaveBlock } from "../lib/pending-saves";
import type { UpdateErrorCode } from "../lib/updates/updater";

/** App updates: the notice and Settings › About (English, the reference). */
export const updatesEn = {
  title: "Updates",
  version: (v: string) => `Fabriq ${v} is installed.`,
  check: "Check for updates",
  checking: "Checking for updates…",
  current: (v: string) => `Fabriq ${v} is the latest version.`,
  available: (v: string) => `Fabriq ${v} is available`,
  install: "Install and restart",
  later: "Later",
  retry: "Try again",
  downloading: (v: string, percent: number | null) => `Downloading Fabriq ${v}…${percent === null ? "" : ` ${percent}%`}`,
  installing: (v: string) => `Installing Fabriq ${v}…`,
  restarts: "Your work is saved. Fabriq restarts by itself.",
  notNow: "Not installed yet",
  installFailed: (v: string) => `Fabriq ${v} was not installed`,
  downloadPage: "Download page",
  block: {
    failed: "Your last change could not be saved. Save it, then try again.",
    invalid: "The design has a problem, so its last change is not saved. Fix it, then try again.",
    conversion: "A drawing conversion is open. Validate or discard it, then try again.",
    render: "A render is running. Try again when it is done.",
  } satisfies Record<SaveBlock, string>,
  error: {
    network: "The update server did not answer. Check the connection and try again.",
    platform: "The new version is not available for this computer yet.",
    signature: "The downloaded file is not a genuine Fabriq release, so it was not installed.",
    busy: "An update is already being prepared.",
    failed: "Something went wrong. Download the new version and install it by hand.",
  } satisfies Record<UpdateErrorCode, string>,
};
