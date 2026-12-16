import { isBuiltinTexture, isLibraryTextureId, type Finish } from "@timbr/engine";
import type { Messages } from "../../i18n";
import { loadTexture, peekTexture } from "./service";

/** A decor (the texture pieces are cut in) as the documents name it: "Halifax Oak (Egger H1180)". */
export type DecorName = (textureId: string) => string;

/** The names of decors: a texture's name with its manufacturer's reference; one that is not in the library says so. */
export const decorNames = (t: Messages): DecorName => (id) => {
  if (isBuiltinTexture(id)) return t.textures.finish[id];
  const r = peekTexture(id);
  if (r === undefined) void loadTexture(id);
  if (!r) return t.textures.finish.missing;
  const { manufacturer, productRef } = r.texture.source;
  const ref = [manufacturer, productRef].filter(Boolean).join(" ");
  return ref && ref !== r.texture.name ? `${r.texture.name} (${ref})` : r.texture.name;
};

/** What pieces are cut from, in words: the board, and its decor when the design gives it another one than its own. */
export const materialName = (board: string, decor: string | undefined, name: DecorName): string => (decor ? `${board} · ${name(decor)}` : board);

/** Loads the records of the decors in use: a document is written once, with their names. */
export async function loadDecors(parts: ReadonlyArray<{ decor?: string | undefined }>): Promise<void> {
  await Promise.all([...new Set(parts.flatMap((p) => (p.decor && isLibraryTextureId(p.decor) ? [p.decor] : [])))].map(loadTexture));
}

/**
 * A finish with another texture (undefined: none). Whether the texture has a grain is kept with it: the engine, which
 * never reads the library, keeps its pieces along the sheet.
 */
export function withTexture(f: Finish | undefined, textureId: string | undefined): Finish | undefined {
  const { textureId: _, grain: __, ...rest } = f ?? {};
  const record = textureId ? peekTexture(textureId) : undefined;
  const out: Finish = { ...rest, ...(textureId ? { textureId } : {}), ...(record ? { grain: record.texture.grain !== "none" } : {}) };
  return Object.keys(out).length ? out : undefined;
}
