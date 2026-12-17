import { z } from "zod";
import type { Design, Finish, MaterialRef } from "./design.ts";
import type { PlacedPart } from "./layout.ts";
import { resolveMaterial } from "./materials.ts";
import { pieceCarrier, pieceFinish, slotOfRole } from "./pieces.ts";
import type { Board, CompanyProfile } from "./profile.ts";
import { lookup, type DesignRef } from "./tree.ts";
import { trimIdOfSource } from "./trims.ts";

/**
 * Textures of the user's library: the image maps of a real decor (a manufacturer's board, a scanned veneer), with the
 * real size of one image so that the 3D view, the renders and the exports show it at scale. A finish names a texture
 * by id: the app's built-in sets (`oak`, `walnut`) or a library texture (`tex_` and the first 12 hex digits of the
 * albedo map's SHA-256, so the same images give the same id on every machine). Map bytes live outside the record, by
 * SHA-256. Pure data: no I/O.
 */

/** Built-in texture sets bundled with the app. */
export const BUILTIN_TEXTURES = ["oak", "walnut"] as const;
export type BuiltinTexture = (typeof BUILTIN_TEXTURES)[number];

export const TEXTURE_ID = /^tex_[0-9a-f]{12}$/;
export const isLibraryTextureId = (id: string): boolean => TEXTURE_ID.test(id);
export const isBuiltinTexture = (id: string): id is BuiltinTexture => (BUILTIN_TEXTURES as readonly string[]).includes(id);

/** The id of a library texture from its albedo map's SHA-256. */
export function textureIdOf(albedoSha256: string): string {
  if (!/^[0-9a-f]{64}$/.test(albedoSha256)) throw new Error("not a sha256");
  return `tex_${albedoSha256.slice(0, 12)}`;
}

export const MAP_ROLES = ["albedo", "normal", "roughness", "ao", "height", "metalness"] as const;
export type MapRole = (typeof MAP_ROLES)[number];

export const MapRefSchema = z.object({
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  /** File extension of the stored image (jpg, png, webp, tif). */
  ext: z.string().regex(/^[a-z0-9]{1,5}$/),
});
export type MapRef = z.infer<typeof MapRefSchema>;

export const TextureSchema = z.object({
  id: z.string().regex(TEXTURE_ID),
  name: z.string().trim().min(1).max(200),
  maps: z.object({
    albedo: MapRefSchema,
    normal: MapRefSchema.optional(),
    roughness: MapRefSchema.optional(),
    ao: MapRefSchema.optional(),
    height: MapRefSchema.optional(),
    metalness: MapRefSchema.optional(),
  }),
  /** Normal map convention: OpenGL (green up, glTF and three.js) or DirectX (green down). */
  normalConvention: z.enum(["gl", "dx"]).default("gl"),
  /** The roughness slot holds a roughness map, or a gloss map (inverted when used). */
  roughnessFrom: z.enum(["roughness", "gloss"]).default("roughness"),
  /** Real size of one image, mm. */
  tile: z.object({ width: z.number().positive().max(100_000), height: z.number().positive().max(100_000) }),
  /** Direction of the decor's grain in the image: along its width (horizontal), its height (vertical) or none. */
  grain: z.enum(["horizontal", "vertical", "none"]).default("horizontal"),
  defaults: z.object({
    /** Quarter turn on the parts when the finish sets none. */
    rotation: z.union([z.literal(0), z.literal(90)]).optional(),
    roughness: z.number().min(0).max(1).optional(),
    tint: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  }).default({}),
  source: z.object({
    kind: z.enum(["file", "mtextur"]),
    url: z.string().max(2000).optional(),
    manufacturer: z.string().max(200).optional(),
    productRef: z.string().max(200).optional(),
    licenceNote: z.string().max(2000).optional(),
    /** Where it was picked in a connected texture folder: the folder's id, its name then, and the path in it. */
    folder: z.object({ id: z.string().max(64), name: z.string().max(200), path: z.string().max(2000) }).optional(),
  }),
  /** Added to the library from a project file (not imported by the user). */
  fromProject: z.boolean().optional(),
  importedAt: z.string(),
});
export type Texture = z.infer<typeof TextureSchema>;
export type TextureInput = z.input<typeof TextureSchema>;

export function parseTexture(raw: unknown): Texture {
  return TextureSchema.parse(raw);
}

/** Every map of a texture with its role. */
export function textureMaps(t: Pick<Texture, "maps">): Array<{ role: MapRole } & MapRef> {
  return MAP_ROLES.flatMap((role) => (t.maps[role] ? [{ role, ...t.maps[role] }] : []));
}

/* Mapping ---------------------------------------------------------------------------------------------------------- */

/**
 * How a texture lies on a part's face, in mm: one image covers `tileU` × `tileV` mm, and `swap` says that the image's
 * u axis runs across the part's length (the grain axis) instead of along it.
 */
export interface TextureMapping {
  tileU: number;
  tileV: number;
  swap: boolean;
}

/**
 * The mapping of a texture on parts whose grain runs along their length: a horizontal grain lies along the length as
 * it is, a vertical one is turned a quarter; the finish's `rotation` turns it a quarter more and its `scale` resizes the
 * tile. A texture without grain lies like a horizontal one.
 */
export function textureMapping(tile: { width: number; height: number }, grain: Texture["grain"], finish?: Pick<Finish, "rotation" | "scale">): TextureMapping {
  const k = finish?.scale ?? 1;
  const swap = (grain === "vertical") !== ((finish?.rotation ?? 0) === 90);
  return { tileU: tile.width * k, tileV: tile.height * k, swap };
}

/**
 * Texture coordinates of a point of a face: `along` mm along the part's grain axis, `across` mm along the face's other
 * axis. One unit of u or v is one image.
 */
export function faceUv(along: number, across: number, m: TextureMapping): [number, number] {
  return m.swap ? [across / m.tileU, along / m.tileV] : [along / m.tileU, across / m.tileV];
}

/* Finishes of parts ------------------------------------------------------------------------------------------------ */

/** Merges a design finish over the board's own: what the design sets wins, the rest comes from the board. */
export function mergeFinish(board: Finish | undefined, own: Finish | undefined): Finish | undefined {
  if (!board) return own;
  if (!own) return board;
  // A design texture replaces the board's: its rotation and scale do not carry over.
  const base: Finish = own.textureId && own.textureId !== board.textureId ? { ...(board.roughness !== undefined ? { roughness: board.roughness } : {}), ...(board.tint ? { tint: board.tint } : {}) } : board;
  return { ...base, ...own };
}

/**
 * The finish a piece is shown with: its own (pieces.ts), else the one set in the design along its material chain
 * (element, compartment, column, cabinet, design defaults) when that level also chose the piece's board, over the board's
 * own finish from the profile. A piece of the unit (fascia, filler, plinth front) follows the cabinet that carries it.
 */
export function partFinish(design: Design, profile: Pick<CompanyProfile, "construction" | "boards">, part: Pick<PlacedPart, "source" | "role" | "boardId">): Finish | undefined {
  const board = profile.boards.find((b) => b.id === part.boardId)?.finish;
  const own = pieceFinish(design, part);
  if (own) return mergeFinish(board, own);
  const ref = pieceCarrier(design, part.source);
  if (!ref) return board;
  const set = ownMaterial(design, ref, part);
  const r = set ?? resolveMaterial(design, ref, profile, slotOfRole(part.role));
  return r && r.boardId === part.boardId ? mergeFinish(board, r.finish) : board;
}

/** Materials kept outside the slots: a worktop's, and a drawer's boxes. */
function ownMaterial(design: Design, ref: DesignRef, { role, source }: Pick<PlacedPart, "source" | "role">): MaterialRef | undefined {
  if (role === "worktop") {
    const t = design.trims?.find((x) => x.id === trimIdOfSource(source));
    return t?.kind === "worktop" ? t.material : undefined;
  }
  const { element } = lookup(design, ref);
  return element?.type === "drawers" && slotOfRole(role) === "drawerBox" ? element.boxMaterial : undefined;
}

/** The texture of a finish has a grain: stated when it was chosen; the built-in woods have one. */
export const finishGrain = (f: Finish | undefined): boolean => f?.grain ?? (!!f?.textureId && isBuiltinTexture(f.textureId));

/**
 * The decor a piece is cut from: its texture, when the design gives it another one than its board's. Two decors of one
 * board are two materials (`materialKey`). Glass has none.
 */
export function partDecor(design: Design, profile: Pick<CompanyProfile, "construction" | "boards">, part: Pick<PlacedPart, "source" | "role" | "boardId">): { decor?: string; grain: boolean } {
  const board = profile.boards.find((b) => b.id === part.boardId);
  if (!board || board.kind === "glass") return { grain: false };
  const f = partFinish(design, profile, part);
  if (!f?.textureId) return { grain: false };
  return f.textureId === board.finish?.textureId ? { grain: finishGrain(f) } : { decor: f.textureId, grain: finishGrain(f) };
}

/** What a piece is cut from: its board, and its decor when the design gives it one. Pieces with the same key share sheets. */
export const materialKey = (m: { boardId: string; decor?: string | undefined }): string => (m.decor ? `${m.boardId}#${m.decor}` : m.boardId);

/** The materials `parts` are cut from, in profile order; a board without decor before its decors. Parts of unknown boards are left out. */
export function materialsOf<P extends { boardId: string; decor?: string | undefined }>(parts: readonly P[], boards: readonly Board[]): Array<{ board: Board; decor?: string; parts: P[] }> {
  const groups = new Map<string, P[]>();
  for (const p of parts) {
    const k = materialKey(p);
    const g = groups.get(k);
    if (g) g.push(p);
    else groups.set(k, [p]);
  }
  return boards.flatMap((board) => [...groups.values()]
    .filter((g) => g[0]!.boardId === board.id)
    .sort((a, b) => ((a[0]!.decor ?? "") < (b[0]!.decor ?? "") ? -1 : 1))
    .map((g) => ({ board, ...(g[0]!.decor ? { decor: g[0]!.decor } : {}), parts: g })));
}

/** Library textures named by a design (any level) and by the profile boards it uses: what a project file carries. */
export function texturesUsed(design: Pick<Design, "cabinets" | "defaults" | "trims">, profile?: Pick<CompanyProfile, "boards">, boardIds?: Iterable<string>): string[] {
  const out = new Set<string>();
  const visit = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(visit);
    else if (v && typeof v === "object") {
      for (const [k, x] of Object.entries(v)) {
        if (k === "finish" && x && typeof x === "object" && typeof (x as Finish).textureId === "string") {
          const id = (x as Finish).textureId!;
          if (isLibraryTextureId(id)) out.add(id);
        } else visit(x);
      }
    }
  };
  visit(design.cabinets);
  visit(design.defaults);
  visit(design.trims);
  if (profile) {
    const used = boardIds ? new Set(boardIds) : null;
    for (const b of profile.boards) {
      const id = b.finish?.textureId;
      if (id && isLibraryTextureId(id) && (!used || used.has(b.id))) out.add(id);
    }
  }
  return [...out].sort();
}
