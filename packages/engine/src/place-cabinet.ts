import type { Cabinet, Compartment, Design } from "./design.ts";
import { nextCabinetId, updateCabinet, type EditResult } from "./edit.ts";
import type { ResolvedCabinet } from "./normalize.ts";
import type { CompanyProfile } from "./profile.ts";
import { dimensionStandard } from "./standards.ts";
import { templateCabinet, TEMPLATE_IDS, type TemplateId, type TemplateOptions } from "./templates.ts";
import { fillersOf, frontEdges } from "./trims.ts";
import { round1 } from "./units.ts";
import { wallUnitsFollow } from "./wall-units-follow.ts";

/**
 * Putting a cabinet beside or above another one. On the floor it takes its place in the row and the ones after it move
 * along, with the wall units over them. Off the floor (above a cabinet, or beside a wall unit) it has a place of its own,
 * which must be free.
 */

/** What can hang on the wall or stand on another cabinet: with doors, with a lift-up door, or open with a shelf. */
export const WALL_TEMPLATE_IDS = ["doors", "lift_up", "open"] as const;
export type WallTemplateId = (typeof WALL_TEMPLATE_IDS)[number];
export type CabinetSide = "left" | "right" | "above";

/** Why a cabinet cannot go there: something is in that place, or the cabinet is turned in the room. */
export type PlaceRefusal = "taken" | "turned";

/** Above a cabinet lower than this, a unit hangs on the wall; above a taller one, it stands on it. */
const TALL = 1400;
/** Wall units of a workshop without a size grid, mm. */
const WALL_UNIT = { height: 720, depth: 330, gap: 450 };
/** A cabinet standing on a tall one. */
const TOP_BOX = 400;
/** One door up to this width, two beyond. */
const ONE_DOOR = 600;

const raised = (c: Cabinet) => (c.placement?.z ?? 0) > 0;
type Size = Pick<Cabinet, "width" | "height" | "depth">;

/** Where a cabinet can go on a side of `cabinetId`: in the floor row, at a place of its own, or not at all. */
export type CabinetPlace =
  | { floor: true }
  | { floor: false; at: { x: number; y: number; z: number }; size: Size }
  | { refused: PlaceRefusal };

/** The left edge of every cabinet's carcass where the layout puts it. */
function carcassX(design: Design): number[] {
  return frontEdges(design).map((e, i) => e.left + fillersOf(design, design.cabinets[i]!.id).left);
}

export function placeBeside(design: Design, cabinets: readonly ResolvedCabinet[], profile: CompanyProfile, cabinetId: string, side: CabinetSide): CabinetPlace {
  const i = design.cabinets.findIndex((c) => c.id === cabinetId);
  const cab = design.cabinets[i];
  if (!cab) return { refused: "taken" };
  if (cab.placement?.rotation) return { refused: "turned" };
  if (side !== "above" && !raised(cab)) return { floor: true };
  const x = carcassX(design);
  const y = cab.placement?.y ?? 0;
  const z = cab.placement?.z ?? 0;
  let size: Size = { width: cab.width, height: cab.height, depth: cab.depth };
  let at = { x: side === "left" ? x[i]! - fillersOf(design, cab.id).left - cab.width : x[i]! + cab.width + fillersOf(design, cab.id).right, y, z };
  if (side === "above") {
    const over = cabinets.find((c) => c.id === cabinetId)?.worktopOver;
    const top = z + (over ? over.z + over.thickness : cab.height);
    if (!raised(cab) && top < TALL) {
      const wall = profile.dimensionSystem ? dimensionStandard(profile.dimensionSystem).wallUnit : WALL_UNIT;
      const depth = Math.min(cab.depth, wall.depth);
      size = { width: cab.width, height: "heights" in wall ? wall.heights[0]! : wall.height, depth };
      // Its back on the wall, like the cabinet's.
      at = { x: x[i]!, y: y + cab.depth - depth, z: top + wall.gap };
    } else {
      size = { width: cab.width, height: raised(cab) ? Math.min(cab.height, TOP_BOX) : TOP_BOX, depth: cab.depth };
      at = { x: x[i]!, y, z: top };
    }
    if (top === at.z && cabinets.find((c) => c.id === cabinetId)?.fasciaOver) return { refused: "taken" };
  }
  at = { x: round1(at.x), y: round1(at.y), z: round1(at.z) };
  const hit = design.cabinets.some((c, k) => !c.placement?.rotation
    && overlap(at.x, size.width, x[k]!, c.width) && overlap(at.z, size.height, c.placement?.z ?? 0, c.height));
  return hit ? { refused: "taken" } : { floor: false, at, size };
}

const overlap = (a: number, la: number, b: number, lb: number) => Math.min(a + la, b + lb) - Math.max(a, b) > 1;

const leaf = (more: Partial<Compartment> = {}): Cabinet["columns"] => [{ id: "col0", root: { id: "root", ...more } }];

function wallCabinet(kind: WallTemplateId, id: string, name: string | undefined, size: Size): Cabinet {
  const shelf = { elements: [{ id: "shelf0", type: "shelf" as const }] };
  const door = kind === "lift_up" ? "lift_up" as const : size.width > ONE_DOOR ? "double" as const : "hinged_left" as const;
  return { id, ...(name ? { name } : {}), ...size, columns: leaf({ ...shelf, ...(kind === "open" ? {} : { front: { kind: door } }) }) };
}

/** The kinds of cabinet that make sense at a place. */
export const templatesAt = (place: CabinetPlace): readonly (TemplateId | WallTemplateId)[] => ("floor" in place ? (place.floor ? TEMPLATE_IDS : WALL_TEMPLATE_IDS) : []);

/**
 * Adds a cabinet on a side of `cabinetId`. On the floor an empty one takes the size of the cabinet it stands beside.
 * The design itself when there is no place (`placeBeside` says why).
 */
export function addCabinetBeside(design: Design, cabinets: readonly ResolvedCabinet[], profile: CompanyProfile, cabinetId: string, side: CabinetSide,
  kind: TemplateId | WallTemplateId, name?: string, options: TemplateOptions = {}): EditResult {
  const place = placeBeside(design, cabinets, profile, cabinetId, side);
  if ("refused" in place) return { design };
  const id = nextCabinetId(design);
  if (!place.floor) {
    if (!(WALL_TEMPLATE_IDS as readonly string[]).includes(kind)) return { design };
    return insertRaised(design, cabinetId, { ...wallCabinet(kind as WallTemplateId, id, name, place.size), placement: place.at });
  }
  if (!(TEMPLATE_IDS as readonly string[]).includes(kind)) return { design };
  const like = design.cabinets.find((c) => c.id === cabinetId)!;
  let cabinet = templateCabinet(kind as TemplateId, id, name, options);
  if (kind === "free_form") cabinet = { ...cabinet, width: like.width, height: like.height, depth: like.depth, ...(like.base ? { base: baseOf(like) } : {}) };
  return insertOnFloor(design, cabinetId, side as "left" | "right", cabinet);
}

/** A cabinet's base without what it says about its plinth front board, which is a piece of the unit. */
export function baseOf(c: Cabinet): NonNullable<Cabinet["base"]> {
  const { front: _front, split: _split, ...base } = c.base!;
  return base;
}

export function insertRaised(design: Design, after: string, cabinet: Cabinet): EditResult {
  const k = design.cabinets.findIndex((c) => c.id === after);
  return { design: { ...design, cabinets: [...design.cabinets.slice(0, k + 1), cabinet, ...design.cabinets.slice(k + 1)] }, ref: { cabinetId: cabinet.id } };
}

/** Puts a cabinet in the floor row beside `beside`; the ones after it move along, with the wall units over them. */
export function insertOnFloor(design: Design, beside: string, side: "left" | "right", cabinet: Cabinet): EditResult {
  const k = design.cabinets.findIndex((c) => c.id === beside);
  const like = design.cabinets[k]!;
  const { placement: _placement, ...rest } = cabinet;
  let cabinets = [...design.cabinets];
  let added: Cabinet = rest;
  // Cabinets with a place of their own on the floor are not pushed by the row: move those from here on.
  const edges = frontEdges(design);
  const from = side === "left" ? edges[k]!.left : edges[k]!.right;
  if (like.placement || cabinets.some((c, j) => c.placement && !raised(c) && !c.placement.rotation && edges[j]!.left >= from - 1)) {
    cabinets = cabinets.map((c, j) => (c.placement && !raised(c) && !c.placement.rotation && edges[j]!.left >= from - 1
      ? { ...c, placement: { ...c.placement, x: round1(c.placement.x + cabinet.width) } } : c));
    if (like.placement) added = { ...rest, placement: { x: round1(from), y: like.placement.y } };
  }
  cabinets.splice(side === "left" ? k : k + 1, 0, added);
  return { design: wallUnitsFollow(design, { ...design, cabinets }), ref: { cabinetId: cabinet.id } };
}

/**
 * Swaps a floor cabinet with the one on its left (-1) or right (+1); the wall units over each go along. The design itself
 * for the last one on that side, and for wall units and turned cabinets.
 */
export function moveCabinet(design: Design, cabinetId: string, step: -1 | 1): Design {
  const edges = frontEdges(design);
  const row = design.cabinets.map((c, i) => ({ c, i })).filter(({ c }) => !raised(c) && !c.placement?.rotation).sort((a, b) => edges[a.i]!.left - edges[b.i]!.left);
  const at = row.findIndex(({ c }) => c.id === cabinetId);
  const me = row[at];
  const other = row[at + step];
  if (!me || !other) return design;
  const [a, b] = step === 1 ? [me, other] : [other, me];
  const swapped: Design = { ...design, cabinets: design.cabinets.map((c, i) => (i === a.i ? b.c : i === b.i ? a.c : c)) };
  if (!a.c.placement && !b.c.placement) return wallUnitsFollow(design, swapped);
  const left = edges[a.i]!.left;
  const bx = left + fillersOf(design, b.c.id).left;
  const ax = edges[b.i]!.right - (edges[a.i]!.right - left) + fillersOf(design, a.c.id).left;
  const put = (d: Design, c: Cabinet, x: number) => updateCabinet(d, c.id, { placement: { y: 0, ...c.placement, x: round1(x) } });
  return wallUnitsFollow(design, put(put(swapped, b.c, bx), a.c, ax));
}
