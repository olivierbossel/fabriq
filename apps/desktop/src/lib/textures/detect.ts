import type { MapRole } from "@timbr/engine";

/**
 * What the files of a texture are, from their names: manufacturers, CC0 sites (Poly Haven, ambientCG) and texture
 * stores name each map with a token (`oak_diff_2k.jpg`, `Wood049_2K_NormalGL.png`, `H1180_ST37_gloss.png`). Pure.
 */

export const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "tif", "tiff"] as const;
export const MODEL_EXTENSIONS = ["glb", "gltf"] as const;
export const METADATA_EXTENSIONS = ["json", "txt", "xml", "mtl"] as const;

export const extensionOf = (name: string): string => /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? "";
export const isImageName = (name: string) => (IMAGE_EXTENSIONS as readonly string[]).includes(extensionOf(name));
export const isModelName = (name: string) => (MODEL_EXTENSIONS as readonly string[]).includes(extensionOf(name));
/** The file name of a path inside an archive. */
export const baseName = (path: string): string => path.split(/[\\/]/).pop() ?? path;

/** The words of a file name without its extension: split on separators and camelCase boundaries. */
function words(name: string): string[] {
  // Composed accents ("chêne" stays one word, also when macOS stored it decomposed).
  const stem = baseName(name).normalize("NFC").replace(/\.[a-z0-9]+$/i, "");
  return stem
    .replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2")
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** The same in lowercase. */
export const tokens = (name: string): string[] => words(name).map((w) => w.toLowerCase());

const ROLE_TOKENS: Record<string, MapRole | "gloss" | "arm" | "ignore"> = {
  diff: "albedo", diffuse: "albedo", albedo: "albedo", basecolor: "albedo", basecolour: "albedo", col: "albedo", color: "albedo", colour: "albedo",
  farbe: "albedo", couleur: "albedo", colore: "albedo", dif: "albedo",
  nor: "normal", normal: "normal", nrm: "normal", norm: "normal", normalgl: "normal", normaldx: "normal", nrml: "normal",
  rough: "roughness", roughness: "roughness", rgh: "roughness",
  gloss: "gloss", glossiness: "gloss", gls: "gloss",
  ao: "ao", occlusion: "ao", ambientocclusion: "ao", occ: "ao",
  disp: "height", displacement: "height", height: "height", bump: "height", heightmap: "height",
  metal: "metalness", metallic: "metalness", metalness: "metalness", met: "metalness",
  /** Packed AO (R), roughness (G), metalness (B): exactly three.js's and glTF's channels. */
  arm: "arm", orm: "arm",
  spec: "ignore", specular: "ignore", opacity: "ignore", alpha: "ignore", mask: "ignore", preview: "ignore", thumb: "ignore", thumbnail: "ignore",
  sphere: "ignore", cube: "ignore", emission: "ignore", emissive: "ignore", idmask: "ignore",
};

/** "2k", "4k", "1024", "2048", "3000px": resolution tokens left out of names. Other numbers are references (RAL 9010). */
const RESOLUTION = /^(\d{1,2}k|(256|512|1024|2048|4096|8192)(px)?|\d{3,5}px)$/;
const CONVENTION = new Set(["gl", "dx", "opengl", "directx"]);

/** What the files of one texture share: the name without its map, resolution and convention tokens. */
export const textureStem = (name: string): string => tokens(name).filter((t) => !ROLE_TOKENS[t] && !RESOLUTION.test(t) && !CONVENTION.has(t)).join(" ");

export interface DetectedMaps {
  /** File name of each detected map. */
  maps: Partial<Record<MapRole, string>>;
  normalConvention: "gl" | "dx";
  roughnessFrom: "roughness" | "gloss";
  /** Images that are no map (previews, specular…), shown greyed in the import dialog. */
  unused: string[];
}

function roleOf(name: string): { role: MapRole | "gloss" | "arm" | "ignore" | null; dx: boolean; gl: boolean } {
  const tk = tokens(name);
  let role: MapRole | "gloss" | "arm" | "ignore" | null = null;
  // The last role token wins ("wood_color_normal" is a normal map); "base color" counts as one.
  for (const t of tk) if (ROLE_TOKENS[t]) role = ROLE_TOKENS[t]!;
  const joined = tk.join("");
  if (!role && /basecolou?r/.test(joined)) role = "albedo";
  if (!role && joined.includes("ambientocclusion")) role = "ao";
  const dx = tk.includes("dx") || tk.includes("directx") || /normaldx$/.test(joined);
  const gl = tk.includes("gl") || tk.includes("opengl") || /normalgl$/.test(joined);
  return { role, dx, gl };
}

/** Prefers PNG over lossy files, then the larger resolution token. */
function better(a: string, b: string): string {
  const rank = (n: string) => {
    const ext = extensionOf(n);
    const k = Number(/(\d+)k/i.exec(baseName(n))?.[1] ?? 0);
    return (ext === "png" || ext === "tif" || ext === "tiff" ? 100 : 0) + k;
  };
  return rank(b) > rank(a) ? b : a;
}

/** Which image is which map. With no token, a lone image (or the only one left) is the albedo. */
export function detectMaps(fileNames: readonly string[]): DetectedMaps {
  const images = fileNames.filter(isImageName);
  const maps: Partial<Record<MapRole, string>> = {};
  let normalConvention: "gl" | "dx" = "gl";
  let roughnessFrom: "roughness" | "gloss" = "roughness";
  const normals: Array<{ name: string; dx: boolean }> = [];
  const unused: string[] = [];
  const unknown: string[] = [];
  const put = (role: MapRole, name: string) => {
    maps[role] = maps[role] ? better(maps[role]!, name) : name;
  };
  for (const name of images) {
    const { role, dx, gl } = roleOf(name);
    if (role === null) unknown.push(name);
    else if (role === "ignore") unused.push(name);
    else if (role === "normal") {
      normals.push({ name, dx: dx && !gl });
    } else if (role === "gloss") {
      if (!maps.roughness || roughnessFrom === "gloss") {
        put("roughness", name);
        roughnessFrom = "gloss";
      } else unused.push(name);
    } else if (role === "arm") {
      maps.ao ??= name;
      if (!maps.roughness) maps.roughness = name;
      maps.metalness ??= name;
    } else if (role === "roughness") {
      if (roughnessFrom === "gloss" && maps.roughness) unused.push(maps.roughness);
      maps.roughness = maps.roughness && roughnessFrom === "roughness" ? better(maps.roughness, name) : name;
      roughnessFrom = "roughness";
    } else put(role, name);
  }
  // Both conventions shipped (ambientCG): OpenGL is what three.js and glTF read.
  const gl = normals.filter((x) => !x.dx);
  const pool = gl.length ? gl : normals;
  if (pool.length) {
    maps.normal = pool.map((x) => x.name).reduce(better);
    normalConvention = gl.length ? "gl" : "dx";
    for (const x of normals) if (x.name !== maps.normal) unused.push(x.name);
  }
  if (!maps.albedo && unknown.length > 0) {
    const pick = unknown.reduce(better);
    maps.albedo = pick;
    unknown.splice(unknown.indexOf(pick), 1);
  }
  return { maps, normalConvention, roughnessFrom, unused: [...unused, ...unknown] };
}

/* Tile size ---------------------------------------------------------------------------------------------------------- */

const UNIT_MM: Record<string, number> = { mm: 1, cm: 10, m: 1000 };
const SIZE = /(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m)(?![a-z])/i;

/** The real size of one image from a name or a text: `_2800x2070mm`, `60x60cm`, `1.2 x 2.4 m`. Null when not given. */
export function parseTileSize(text: string): { width: number; height: number } | null {
  const m = SIZE.exec(text);
  if (!m) return null;
  const k = UNIT_MM[m[3]!.toLowerCase()]!;
  const width = Math.round(Number(m[1]!.replace(",", ".")) * k * 100) / 100;
  const height = Math.round(Number(m[2]!.replace(",", ".")) * k * 100) / 100;
  return width > 0 && height > 0 && width <= 100_000 && height <= 100_000 ? { width, height } : null;
}

/**
 * The size from a metadata file of an archive: JSON with `width`/`height` (mm, or with a `unit`), a `size` or
 * `dimensions` text, or any text with a size in it.
 */
export function tileFromMetadata(text: string): { width: number; height: number } | null {
  try {
    const visit = (v: unknown): { width: number; height: number } | null => {
      if (!v || typeof v !== "object") return typeof v === "string" ? parseTileSize(v) : null;
      const o = v as Record<string, unknown>;
      const w = Number(o.width ?? o.realWidth ?? o.physicalWidth);
      const h = Number(o.height ?? o.realHeight ?? o.physicalHeight);
      if (w > 0 && h > 0) {
        const k = UNIT_MM[String(o.unit ?? o.units ?? "mm").toLowerCase()] ?? 1;
        return { width: w * k, height: h * k };
      }
      for (const x of Object.values(o)) {
        const r = visit(x);
        if (r) return r;
      }
      return null;
    };
    const r = visit(JSON.parse(text));
    if (r) return r;
  } catch {
    // not JSON: read it as text
  }
  return parseTileSize(text);
}

/** Size presets of the import dialog, mm. */
export const TILE_PRESETS = [
  { id: "square", width: 1000, height: 1000 },
  { id: "board", width: 2800, height: 2070 },
  { id: "tile", width: 600, height: 600 },
] as const;

/* Name ------------------------------------------------------------------------------------------------------------------ */

/**
 * A readable name: the tokens the files share minus map, resolution and size tokens ("oak_veneer_01_diff_2k.jpg" →
 * "Oak veneer 01"), or the archive's name.
 */
export function textureName(fileName: string, fallback = "Texture"): string {
  const all = words(fileName.replace(SIZE, " "));
  // References keep their capitals (H1180 ST37, RAL 9010), unless the whole name is shouted.
  const shouted = all.filter((w) => /^\p{Lu}{5,}$/u.test(w)).length > 0;
  const name = all
    .filter((w) => {
      const t = w.toLowerCase();
      return !ROLE_TOKENS[t] && !RESOLUTION.test(t) && !["gl", "dx", "opengl", "directx", "map", "tex", "texture", "seamless", "mm", "cm", "jpg", "png"].includes(t);
    })
    .map((w) => ((/\p{N}/u.test(w) && /\p{Lu}/u.test(w)) || (!shouted && /^\p{Lu}{2,4}$/u.test(w)) ? w : w.toLowerCase()))
    .join(" ").trim();
  return name ? name[0]!.toUpperCase() + name.slice(1) : fallback;
}
