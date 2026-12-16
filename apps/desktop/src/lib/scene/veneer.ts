import { textureMapping, type TextureMapping } from "@timbr/engine";

/** Real size of a built-in wood texture's tile, mm (from the sources' dimensions). */
export const VENEER_TILE = 1830;
/** The mapping of the built-in sets: a square tile. Both scans (oak, walnut) have their grain along the image's height. */
export const VENEER_MAPPING: TextureMapping = textureMapping({ width: VENEER_TILE, height: VENEER_TILE }, "vertical");
