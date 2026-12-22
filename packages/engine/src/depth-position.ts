import type { Cabinet, Design } from "./design.ts";

/**
 * Where a cabinet stands front to back in its furniture: its front on the furniture's front line (`front`, the
 * default), its back on the furniture's back line (`back`: against the wall, in line with the deepest cabinet), or set
 * back from the front line by `setBack` mm. The choice is kept, not its distance: a back-flush cabinet stays against the
 * wall when a depth changes.
 *
 * `y` is a cabinet's distance from the front line to its front (towards the wall). A cabinet without a choice keeps the
 * `placement.y` it has (a wall unit placed over a deeper one, files before this choice); a turned cabinet keeps its
 * placement and does not count for the back line.
 */
export type DepthPosition = "front" | "back" | { setBack: number };

type Placed = Pick<Cabinet, "id" | "depth" | "placement" | "depthPosition">;

const turned = (c: Placed) => !!c.placement?.rotation;

/** A cabinet's own distance from the front line, without the back line (0 for a back-flush one). */
function ownY(c: Placed): number {
  if (c.depthPosition === "back") return 0;
  if (typeof c.depthPosition === "object") return c.depthPosition.setBack;
  return c.placement?.y ?? 0;
}

/** The furniture's back line: the back of its deepest cabinet, from the front line (mm). */
export function backLine(cabinets: readonly Placed[]): number {
  return Math.max(0, ...cabinets.filter((c) => !turned(c)).map((c) => ownY(c) + c.depth));
}

/** A cabinet's distance from the front line to its front (mm). */
export function cabinetY(design: Pick<Design, "cabinets">, c: Placed): number {
  if (turned(c)) return c.placement?.y ?? 0;
  if (c.depthPosition === "back") return Math.round((backLine(design.cabinets) - c.depth) * 10) / 10;
  return ownY(c);
}

/** Every cabinet's distance from the front line, by id. */
export function cabinetYs(design: Pick<Design, "cabinets">): Map<string, number> {
  const back = backLine(design.cabinets);
  return new Map(design.cabinets.map((c) => [c.id, turned(c) ? c.placement?.y ?? 0 : c.depthPosition === "back" ? Math.round((back - c.depth) * 10) / 10 : ownY(c)]));
}

/** The position a cabinet has, as the editor shows it: a stored distance shows as set back by it. */
export function depthPositionOf(c: Placed): DepthPosition {
  if (c.depthPosition) return c.depthPosition;
  const y = c.placement?.y ?? 0;
  return y ? { setBack: y } : "front";
}

/** A resolved cabinet's distance from the front line (`y`, else its placement's). */
export const resolvedY = (c: { y?: number | undefined; placement?: { y: number } | undefined }): number => c.y ?? c.placement?.y ?? 0;
