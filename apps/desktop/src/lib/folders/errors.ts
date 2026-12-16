export const FOLDER_ERRORS = ["offline", "auth", "denied", "not_found", "exists", "too_large", "invalid", "full", "no_image", "undecodable"] as const;
export type FolderErrorCode = (typeof FOLDER_ERRORS)[number] | "failed";

/** The code of an error of a connected folder ("offline: …"); `failed` for anything else. */
export function folderErrorCode(e: unknown): FolderErrorCode {
  const code = (e instanceof Error ? e.message : String(e)).split(":")[0]!.trim();
  return (FOLDER_ERRORS as readonly string[]).includes(code) ? (code as FolderErrorCode) : "failed";
}
