import { isBuiltinTexture, textureMapping, type Board, type Finish, type PartLayout, type PartRole, type PlacedPart, type Texture } from "@timbr/engine";
import { VENEER_TILE } from "../scene/veneer";
import type { FinishOf } from "./service";

/**
 * Textures and grain on flat drawings: the front views, the cutting plan and their PDFs. It says what a piece is filled
 * with and which way its grain runs on the drawing, with the same mapping as the 3D views (`textureMapping`), so that
 * both show the same thing. Pure: the images themselves come from `flat-tile.ts`.
 */

export type GrainDirection = "vertical" | "horizontal";
/** Which way the grain of a piece runs in the furniture, seen from the front of its cabinet. */
export type GrainAxis = "upright" | "across" | "depth";

/** One image of a texture on the drawing. */
export interface FlatTexture {
  id: string;
  tint?: string | undefined;
  /** Size of one image as it is (not turned), mm. */
  width: number;
  height: number;
  /** The image lies turned a quarter, clockwise. */
  turned: boolean;
}

export interface FlatFill {
  /** The board's colour (or the finish's tint): what shows while the image loads, or without one. */
  color: string;
  /** The way the grain is seen; null without a grain. */
  grain: GrainDirection | null;
  /** The grain runs along the drawing: an arrow can show it. False when it is seen on end. */
  arrow: boolean;
  texture?: FlatTexture | undefined;
}

export interface FlatPiece {
  role: PartRole;
  boardId: string;
  axis: GrainAxis;
}

/** The texture of an id: null when it is not in the library, undefined while not loaded yet. */
export type TextureOf = (id: string) => Pick<Texture, "tile" | "grain" | "defaults"> | null | undefined;

export const FALLBACK_COLOR = "#d6d2c9";

export const pieceKeyOf = (p: { source: string; role: PartRole }) => `${p.role}|${p.source}`;

/**
 * The pieces of a layout as drawn from the front of their cabinet: by source (the first piece placed, which is the one
 * seen: a drawer's front, not its box) and by role and source. A cabinet turned in the room is drawn from its own front.
 */
export function flatPieces(layout: Pick<PartLayout, "parts" | "cabinets">): { bySource: Map<string, FlatPiece>; byKey: Map<string, FlatPiece> } {
  const sideways = new Set(layout.cabinets.filter((c) => c.rotation === 90 || c.rotation === 270).map((c) => c.cabinetId));
  const bySource = new Map<string, FlatPiece>();
  const byKey = new Map<string, FlatPiece>();
  for (const p of layout.parts) {
    const piece = { role: p.role, boardId: p.boardId, axis: axisOf(p, sideways.has(p.cabinetId)) };
    if (!bySource.has(p.source)) bySource.set(p.source, piece);
    if (!byKey.has(pieceKeyOf(p))) byKey.set(pieceKeyOf(p), piece);
  }
  return { bySource, byKey };
}

function axisOf(p: Pick<PlacedPart, "axes">, sideways: boolean): GrainAxis {
  if (p.axes.length === "z") return "upright";
  return (p.axes.length === "x") !== sideways ? "across" : "depth";
}

/**
 * What a piece is filled with. `along` is the way its length runs on the drawing; null when its length runs away from
 * the viewer: the texture then follows the longer side of its `w` × `h`, as on the edges in 3D.
 */
export function flatFill({ along, w, h, board, finish, textureOf }: {
  along: GrainDirection | null;
  w: number;
  h: number;
  board: Pick<Board, "color" | "grain" | "kind"> | undefined;
  finish: Finish | undefined;
  textureOf: TextureOf;
}): FlatFill {
  const color = finish?.tint ?? board?.color ?? FALLBACK_COLOR;
  if (board?.kind === "glass") return { color, grain: null, arrow: false };
  const way = along ?? (h > w ? "vertical" : "horizontal");
  const id = finish?.textureId;
  const found = id === undefined ? null
    : isBuiltinTexture(id) ? { tile: { width: VENEER_TILE, height: VENEER_TILE }, grain: "vertical" as const, defaults: {} as Texture["defaults"] }
    : textureOf(id);
  if (!id || !found) {
    const grain = board?.grain || finish?.grain ? way : null;
    return { color, grain, arrow: !!grain && along !== null };
  }
  const m = textureMapping(found.tile, found.grain, finish);
  const tint = finish?.tint ?? found.defaults.tint;
  // A decor turned on its pieces shows its grain across their length; a board's own grain stays along it.
  const seen = found.grain === "none" ? (board?.grain ? way : null) : finish?.rotation === 90 ? (way === "vertical" ? "horizontal" : "vertical") : way;
  return {
    color, grain: seen, arrow: !!seen && along !== null,
    texture: { id, ...(tint ? { tint } : {}), width: m.tileU, height: m.tileV, turned: (way === "vertical") !== m.swap },
  };
}

/** The fill of a piece of the front view, by its source and drawn size (mm); null for what is not a piece. */
export type FlatFillOf = (source: string, w: number, h: number) => FlatFill | null;

/** The way each direction of the furniture runs on a drawing; null: away from the viewer. */
const ALONG: Record<"front" | "side" | "top", Record<GrainAxis, GrainDirection | null>> = {
  front: { upright: "vertical", across: "horizontal", depth: null },
  side: { upright: "vertical", across: null, depth: "horizontal" },
  top: { upright: null, across: "horizontal", depth: "vertical" },
};

export function flatFills(layout: Pick<PartLayout, "parts" | "cabinets">, boards: readonly Board[], finishOf: FinishOf, textureOf: TextureOf, view: keyof typeof ALONG = "front"): FlatFillOf {
  const { bySource } = flatPieces(layout);
  return (source, w, h) => {
    const p = bySource.get(source);
    return p ? flatFill({ along: ALONG[view][p.axis], w, h, board: boards.find((b) => b.id === p.boardId), finish: finishOf({ ...p, source }), textureOf }) : null;
  };
}

/** The fill of the sheets of a board, in the texture its pieces are cut in (the board's own without one): their grain runs along the sheet's length. */
export function sheetFill(board: Board | undefined, decor: string | undefined, textureOf: TextureOf): FlatFill {
  const own = board?.finish;
  const finish = !decor || decor === own?.textureId ? own : { textureId: decor, ...(own?.tint ? { tint: own.tint } : {}) };
  return flatFill({ along: "horizontal", w: 1, h: 1, board, finish, textureOf });
}

/** Which way the grain of a parts-list line runs in the furniture, or null when its pieces have none. */
export function lineGrain(pieces: ReadonlyMap<string, FlatPiece>, line: { role: PartRole; sources: readonly string[] }, boards: readonly Board[], finishOf: FinishOf, textureOf: TextureOf): GrainAxis | null {
  const source = line.sources[0];
  const p = source === undefined ? undefined : pieces.get(pieceKeyOf({ source, role: line.role }));
  if (!p) return null;
  const fill = flatFill({ along: "horizontal", w: 1, h: 1, board: boards.find((b) => b.id === p.boardId), finish: finishOf({ ...p, source: source! }), textureOf });
  return fill.grain ? p.axis : null;
}

/** Size of the arrow, in screen pixels or PDF points: it is left out of pieces that have no room for it. */
export const ARROW = { length: 20, across: 14, inset: 8, tip: 4 } as const;
/** How far the arrow moves to leave room for the number of a cut. */
export const PAST_CUT = 14;

/** The arrow's ends (from, to) in a rectangle given in pixels (y down), in its lower left corner, `shift` further right (beside a cut's number); null when it has no room. */
export function arrowIn(r: { x: number; y: number; w: number; h: number }, grain: GrainDirection, shift = 0): { x1: number; y1: number; x2: number; y2: number } | null {
  const room = ARROW.length + 2 * ARROW.inset - 2;
  const [along, across] = grain === "vertical" ? [r.h, r.w] : [r.w, r.h];
  if (along < room + (grain === "horizontal" ? shift : 0) || across < ARROW.across + (grain === "vertical" ? shift : 0)) return null;
  const x = r.x + ARROW.inset + shift;
  const y = r.y + r.h - ARROW.inset;
  return grain === "vertical" ? { x1: x, y1: y, x2: x, y2: y - ARROW.length } : { x1: x, y1: y, x2: x + ARROW.length, y2: y };
}

/**
 * How far the name in the middle of a piece moves so that the arrow stays clear of it: up, else to the right, only as
 * far as needed. Sizes in pixels, the arrow from the piece's top left corner; null when the piece has no room for both.
 */
export function besideArrow(piece: { w: number; h: number }, name: { w: number; h: number }, at: { x1: number; y1: number; x2: number; y2: number }): { dx: number; dy: number } | null {
  const around = ARROW.tip + 1;
  const [left, top] = [(piece.w - name.w) / 2, (piece.h - name.h) / 2];
  const right = Math.max(at.x1, at.x2) + around;
  const above = Math.min(at.y1, at.y2) - around;
  if (left >= right || top + name.h <= above) return { dx: 0, dy: 0 };
  if (above - name.h >= 1) return { dx: 0, dy: above - name.h - top };
  if (right + name.w <= piece.w - 1) return { dx: right - left, dy: 0 };
  return null;
}

/** The strokes of a two-way arrow between two points. */
export function arrowStrokes({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }, tip: number = ARROW.tip): Array<[number, number, number, number]> {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
  const head = (x: number, y: number, d: 1 | -1): Array<[number, number, number, number]> => [1, -1].map((side) => [x, y, x + d * ux * tip - side * uy * tip * 0.8, y + d * uy * tip + side * ux * tip * 0.8]);
  return [[x1, y1, x2, y2], ...head(x1, y1, 1), ...head(x2, y2, -1)];
}

/** Dark or light ink on a colour. */
export function inkOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const l = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return l > 0.28 ? "#1f2322" : "#ffffff";
}
