import { z } from "zod";
import type { ConnectedFolder, FolderLocation } from "../folders/api";

/** The texture folders the workshop connected, as they are stored: name, default size and place. Pure. */

export const TEXTURE_FOLDERS_SETTINGS = "texture-folders";
export const DEFAULT_TILE = { width: 1000, height: 1000 };

const LocationSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("local"), path: z.string().min(1) }),
  z.object({ kind: z.literal("smb"), server: z.string().min(1), share: z.string().min(1), path: z.string(), username: z.string() }),
]);
const size = z.number().positive().max(100_000);
const TextureFolderSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9]{1,64}$/),
  name: z.string().min(1).max(200),
  /** Real size of an image whose files do not say it, mm. */
  tile: z.object({ width: size, height: size }).catch(DEFAULT_TILE),
  location: LocationSchema,
});
export type TextureFolder = z.infer<typeof TextureFolderSchema>;

/** The stored list; entries that cannot be read are left out. */
export function parseTextureFolders(raw: unknown): TextureFolder[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.flatMap((r) => {
    const p = TextureFolderSchema.safeParse(r);
    if (!p.success || seen.has(p.data.id)) return [];
    seen.add(p.data.id);
    return [p.data];
  });
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/**
 * A folder where its share now is, or as it was. Only another server, share or path counts: a login of this computer is
 * not a change of the profile the folder belongs to.
 */
export function movedTo(f: TextureFolder, now: ConnectedFolder | undefined): TextureFolder {
  if (now?.kind !== "smb" || f.location.kind !== "smb") return f;
  const { server, share, path, username } = now;
  if (same(f.location.server, server) && same(f.location.share, share) && f.location.path === path) return f;
  return { ...f, location: { kind: "smb", server, share, path, username } };
}

/** A first name for a folder: its own, or the share's. */
export const folderLabel = (l: FolderLocation): string => (l.kind === "local" ? l.path.split(/[\\/]/).filter(Boolean).pop() : l.path.split("/").filter(Boolean).pop() ?? l.share) || "Textures";
/** Where a folder is, in the way its system writes it. */
export const folderPlace = (l: FolderLocation): string => (l.kind === "local" ? l.path : `\\\\${l.server}\\${[l.share, ...l.path.split("/").filter(Boolean)].join("\\")}`);
