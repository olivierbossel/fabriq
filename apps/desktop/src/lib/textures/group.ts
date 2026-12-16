import { baseName, detectMaps, extensionOf, isImageName, parseTileSize, textureName, textureStem, tokens, METADATA_EXTENSIONS } from "./detect";

/**
 * The textures in a folder of files, from their names alone (nothing is read): the maps of one texture share a name in
 * the same directory (`oak_diff.jpg`, `oak_nor.jpg`), a lone image is a texture, and so is a zip or a glTF binary. Pure.
 */

export interface IndexedFile {
  path: string;
  size: number;
  modified: number;
}

export interface FolderTexture {
  /** Stable while the files keep their names: the path of its main file. */
  path: string;
  name: string;
  /** The directory it is in ("" at the top). */
  dir: string;
  /** Files to read for an import: the maps and metadata that may hold the size, or the archive. */
  files: string[];
  /** The colour map; null for an archive or a model (known once read). */
  albedo: string | null;
  /** The image to make a thumbnail from: a small one when there is one. */
  thumb: IndexedFile;
  /** Real size found in a name, mm. */
  tile: { width: number; height: number } | null;
}

const dirOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf("/")));
const isMetadata = (name: string) => (METADATA_EXTENSIONS as readonly string[]).includes(extensionOf(name));
const capital = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);
const PREVIEW = new Set(["preview", "thumb", "thumbnail"]);
/** Directories that only hold the maps of the texture named by their parent. */
const MAPS_DIR = /^(textures?|maps?|images?|\d+k)$/i;

/** A readable name from a directory, skipping `textures/`, `2K/`… */
function nameOfDir(dir: string): string {
  const parts = dir.split("/").filter(Boolean);
  while (parts.length > 1 && MAPS_DIR.test(parts[parts.length - 1]!)) parts.pop();
  return parts.length ? textureName(`${parts[parts.length - 1]}.x`, parts[parts.length - 1]!) : "Texture";
}

function imageTexture(dir: string, stem: string, images: IndexedFile[], metadata: string[]): FolderTexture | null {
  const names = images.map((f) => f.path);
  const maps = detectMaps(names).maps;
  let albedo = maps.albedo ?? null;
  let name = stem ? textureName(baseName(albedo ?? names[0]!), capital(stem)) : nameOfDir(dir);
  if (!albedo) {
    // "Metal brushed.jpg" is a decor, not the metal map of one.
    if (images.length !== 1 || !maps.metalness) return null;
    albedo = maps.metalness;
    name = capital(tokens(albedo).join(" "));
  }
  const preview = images.find((f) => tokens(f.path).some((t) => PREVIEW.has(t)));
  const used = [...new Set([albedo, ...Object.values(maps)])];
  const tile = parseTileSize(baseName(albedo)) ?? names.map((n) => parseTileSize(baseName(n))).find(Boolean) ?? parseTileSize(baseName(dir)) ?? null;
  return { path: albedo, name, dir, files: [...used, ...metadata], albedo, thumb: preview ?? images.find((f) => f.path === albedo)!, tile };
}

/** Every texture of an index, in the order of their names. */
export function groupTextures(files: readonly IndexedFile[]): FolderTexture[] {
  const dirs = new Map<string, IndexedFile[]>();
  for (const f of files) {
    const d = dirOf(f.path);
    const list = dirs.get(d);
    if (list) list.push(f);
    else dirs.set(d, [f]);
  }
  const out: FolderTexture[] = [];
  for (const [dir, list] of dirs) {
    const images = list.filter((f) => isImageName(f.path));
    const metadata = list.filter((f) => isMetadata(f.path) && f.size <= 1024 * 1024);
    const stems = new Map<string, IndexedFile[]>();
    for (const f of images) {
      const s = textureStem(f.path);
      const g = stems.get(s);
      if (g) g.push(f);
      else stems.set(s, [f]);
    }
    // Files named by their map only ("normal.png") belong to the one texture beside them.
    const bare = stems.get("");
    if (bare && stems.size === 2) {
      const [stem, group] = [...stems].find(([s]) => s !== "")!;
      stems.delete("");
      stems.set(stem, [...group, ...bare]);
    }
    for (const [stem, group] of stems) {
      const own = metadata.filter((m) => stems.size === 1 || textureStem(m.path) === stem).map((m) => m.path);
      const t = imageTexture(dir, stem, group, own);
      if (t) out.push(t);
    }
    for (const f of list) {
      const ext = extensionOf(f.path);
      if (ext !== "zip" && !(ext === "glb" && images.length === 0)) continue;
      out.push({ path: f.path, name: textureName(baseName(f.path)), dir, files: [f.path], albedo: null, thumb: f, tile: parseTileSize(baseName(f.path)) });
    }
  }
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  return out.sort((a, b) => collator.compare(a.name, b.name) || collator.compare(a.path, b.path));
}

/** Lowercase without accents: "Chêne" is found by "chene". */
export const searchable = (s: string): string => s.normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase();

/** Whether every word of the query is in the text (already `searchable`). */
export function matches(text: string, query: string): boolean {
  return searchable(query).split(/\s+/).filter(Boolean).every((w) => text.includes(w));
}

export interface FolderNode {
  /** Path in the folder. */
  path: string;
  name: string;
  /** Textures in it and below. */
  count: number;
  children: FolderNode[];
}

/**
 * The subfolders worth showing: those that sort textures. A directory that only holds the files of one texture
 * (ambientCG's "Wood049/") is that texture, not a place, and counts for its parent.
 */
export function folderTree(textures: readonly FolderTexture[]): FolderNode[] {
  const below = new Map<string, number>();
  for (const t of textures) {
    const parts = t.dir ? t.dir.split("/") : [];
    for (let i = 1; i <= parts.length; i++) {
      const p = parts.slice(0, i).join("/");
      below.set(p, (below.get(p) ?? 0) + 1);
    }
  }
  const root: FolderNode[] = [];
  const nodes = new Map<string, FolderNode>();
  // Parents sort before their children.
  for (const path of [...below.keys()].sort()) {
    const count = below.get(path)!;
    if (count < 2) continue;
    const parent = nodes.get(dirOf(path));
    const node: FolderNode = { path, name: baseName(path), count, children: [] };
    nodes.set(path, node);
    (parent?.children ?? root).push(node);
  }
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  const sort = (list: FolderNode[]) => {
    list.sort((a, b) => collator.compare(a.name, b.name));
    for (const n of list) sort(n.children);
  };
  sort(root);
  return root;
}

/** Whether a texture is in a directory or below it ("" is the whole folder). */
export const isInDir = (t: Pick<FolderTexture, "dir">, dir: string): boolean => !dir || t.dir === dir || t.dir.startsWith(`${dir}/`);
