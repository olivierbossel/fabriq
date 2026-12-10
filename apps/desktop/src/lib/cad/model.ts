import { layoutParts, type Axis, type Board, type Build, type CabinetPlacement, type CompanyProfile, type PartLine, type PartRole, type PlacedPart, type ResolvedCabinet } from "@timbr/engine";
import { FALLBACK_BOARD_COLOR } from "../preview3d";

/**
 * The furniture as the CAD exports (STEP, DXF, glTF) see it: cabinets, their part lines and every placed piece, from
 * the engine's part layout. Pure and deterministic: cabinets in design order, lines in parts-list order, pieces in
 * layout order. Sizes and positions are the engine's, in millimetres; nothing is recomputed here.
 */

/** What the exports read from a build: the resolved cabinets, the parts list and, when given, their layout. */
export type CadBuild = Pick<Build, "cabinets" | "parts"> & Partial<Pick<Build, "layout">>;

export interface CadSource {
  /** Project name: the root of the assembly and the file names. */
  project: string;
  build: CadBuild;
  /** The profile the parts were derived with: construction standards for the layout, board names, colours and grain. */
  profile: Pick<CompanyProfile, "boards" | "edgeBands" | "construction">;
  /** Role in the document language ("Side", "Côté"). */
  roleName: (role: PartRole) => string;
  /** glTF only: the decor textures of the parts (prepared images and each piece's finish). */
  textures?: CadTextures | undefined;
}

/** An image embedded in a glTF file. */
export interface GlbImage {
  bytes: Uint8Array;
  mimeType: "image/png" | "image/jpeg";
}

/**
 * A library texture ready for glTF: its images (normal maps in OpenGL convention, roughness packed into the green
 * channel of a metallic-roughness image, as glTF wants), its tile size and grain.
 */
export interface GlbTexture {
  name: string;
  tile: { width: number; height: number };
  grain: "horizontal" | "vertical" | "none";
  /** Quarter turn when the finish sets none. */
  rotation?: 0 | 90 | undefined;
  baseColor: GlbImage;
  normal?: GlbImage | undefined;
  metallicRoughness?: GlbImage | undefined;
  roughness?: number | undefined;
  tint?: string | undefined;
}

export interface CadTextures {
  finishOf: (piece: PlacedPart) => import("@timbr/engine").Finish | undefined;
  /** By texture id. */
  textures: ReadonlyMap<string, GlbTexture>;
}

export interface CadPart {
  line: PartLine;
  /** "P01 Side". */
  name: string;
  board: Board | undefined;
  /** Decor colour #rrggbb from the board, or the neutral fallback that shows it is missing. */
  color: string;
  pieces: PlacedPart[];
}

export interface CadCabinet {
  cabinet: ResolvedCabinet;
  /** Origin (left outer face, carcass front face, floor) and envelope in the furniture, from the layout. */
  placement: CabinetPlacement;
  /** "c1 Wall unit", or the id alone. */
  name: string;
  parts: CadPart[];
}

export interface CadModel {
  name: string;
  cabinets: CadCabinet[];
}

export type Vec3 = [number, number, number];

/** Builds the export model of a build: the layout of its parts, grouped by cabinet and part line. */
export function cadModel(src: CadSource): CadModel {
  const layout = src.build.layout ?? layoutParts(src.build, src.profile as CompanyProfile);
  const pieces = new Map<string, PlacedPart[]>();
  for (const p of layout.parts) {
    const list = pieces.get(p.partId);
    if (list) list.push(p);
    else pieces.set(p.partId, [p]);
  }
  return {
    name: src.project,
    cabinets: src.build.cabinets.map((cabinet, i) => ({
      cabinet,
      placement: layout.cabinets.find((c) => c.cabinetId === cabinet.id) ?? layout.cabinets[i]!,
      name: cabinet.name ? `${cabinet.id} ${cabinet.name}` : cabinet.id,
      parts: src.build.parts
        .filter((line) => line.cabinetId === cabinet.id)
        .map((line) => {
          const board = src.profile.boards.find((b) => b.id === line.boardId);
          return { line, name: `${line.id} ${src.roleName(line.role)}`, board, color: board?.color ?? FALLBACK_BOARD_COLOR, pieces: pieces.get(line.id) ?? [] };
        }),
    })),
  };
}

const UNIT: Record<Axis, Vec3> = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

/**
 * Where a piece's own frame sits in the furniture (millimetres, engine axes): the part is the box [0, length] ×
 * [0, width] × [0, thickness] along its local X, Y, Z (X along the grain), and `origin`, `xDir`, `zDir` place it so it
 * covers the piece's box exactly. The frame is right-handed: when length × thickness would mirror the width, the
 * origin moves to the far side of the width instead.
 */
export function pieceFrame(p: PlacedPart): { origin: Vec3; xDir: Vec3; yDir: Vec3; zDir: Vec3 } {
  const xDir = UNIT[p.axes.length];
  const zDir = UNIT[p.axes.thickness];
  const w = UNIT[p.axes.width];
  const yDir = cross(zDir, xDir);
  const origin: Vec3 = [p.x, p.y, p.z];
  if (dot(yDir, w) < 0) {
    const extent = { x: p.dx, y: p.dy, z: p.dz }[p.axes.width];
    for (let i = 0; i < 3; i++) origin[i] = origin[i]! + w[i]! * extent;
  }
  return { origin, xDir, yDir, zDir };
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** #rrggbb as three 0–1 channels (sRGB, as written). */
export function rgb(hex: string): Vec3 {
  return [0, 1, 2].map((i) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255) as Vec3;
}
