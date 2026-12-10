import { unzipSync } from "fflate";
import { extensionOf, IMAGE_EXTENSIONS, METADATA_EXTENSIONS, MODEL_EXTENSIONS } from "./detect";

/**
 * Texture archives the interface holds as bytes (file picker, browser drops), read with the same limits as the shell
 * (`src-tauri/src/textures.rs`): sizes are checked before anything is inflated, entries outside the archive (absolute
 * paths, `..`), folders, macOS metadata and hidden files are skipped, and only images, glTF files and metadata are
 * kept.
 */
export const ARCHIVE_LIMITS = {
  fileBytes: 512 * 1024 * 1024,
  entries: 2000,
  totalBytes: 1024 * 1024 * 1024,
  entryBytes: 256 * 1024 * 1024,
} as const;

export type ArchiveLimits = { [K in keyof typeof ARCHIVE_LIMITS]: number };

const KEPT = new Set<string>([...IMAGE_EXTENSIONS, ...MODEL_EXTENSIONS, "bin", ...METADATA_EXTENSIONS]);

/** Whether an entry name is safe and worth reading. */
export function importableEntry(name: string): boolean {
  if (!name || name.endsWith("/") || name.startsWith("/") || /^[a-z]:/i.test(name) || name.includes("\\")) return false;
  const parts = name.split("/");
  if (parts.some((p) => p === ".." || p === "." || p === "")) return false;
  if (parts[0] === "__MACOSX" || parts[parts.length - 1]!.startsWith(".")) return false;
  return KEPT.has(extensionOf(name));
}

export class ArchiveError extends Error {
  constructor(readonly code: "invalid" | "too_large", message: string) {
    super(`${code}: ${message}`);
  }
}

export interface FileEntry {
  name: string;
  bytes: Uint8Array;
}

/** The importable entries of a zip archive. */
export function readTextureArchive(bytes: Uint8Array, limits: ArchiveLimits = ARCHIVE_LIMITS): FileEntry[] {
  if (bytes.length > limits.fileBytes) throw new ArchiveError("too_large", "the archive is too large");
  let count = 0;
  let total = 0;
  let tooLarge: string | null = null;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (f) => {
        count += 1;
        if (count > limits.entries) {
          tooLarge ??= "too many entries";
          return false;
        }
        if (!importableEntry(f.name)) return false;
        total += f.originalSize;
        if (f.originalSize > limits.entryBytes || total > limits.totalBytes) {
          tooLarge ??= f.name;
          return false;
        }
        return true;
      },
    });
  } catch {
    throw new ArchiveError("invalid", "not a zip archive or damaged");
  }
  if (tooLarge) throw new ArchiveError("too_large", tooLarge);
  return Object.entries(files)
    .filter(([name, b]) => b.length <= limits.entryBytes && importableEntry(name))
    .map(([name, b]) => ({ name, bytes: b }));
}

/** A zip archive by its first bytes (PK\x03\x04, or an empty archive's PK\x05\x06). */
export const isZip = (bytes: Uint8Array): boolean => bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 3 || bytes[2] === 5);
