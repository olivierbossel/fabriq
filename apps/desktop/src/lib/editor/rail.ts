import type { ResolvedNode, ResolvedRail } from "@timbr/engine";
import type { Vec3 } from "../preview3d";
import type { FrontMotion } from "./motion";
import type { SceneFitting } from "./scene-fittings";

/**
 * Clothes rails in the 3D scene (scene coordinates, mm): what each kind is made of and how it moves. A rail has no board,
 * so its motion carries the boxes that meet other things on its way.
 */

export type RailSolid = Omit<SceneFitting, "cabinetId">;

/** A compartment's opening in the scene. */
export interface RailOpening { x0: number; x1: number; bottom: number; top: number; front: number; rear: number }

/** A wardrobe lift comes down to just under its pivots, a little past level. */
export const FOLD_DOWN_ANGLE = 100;
/** Room a wardrobe lift's arms need under the rail, at least and at most. */
const ARM = { min: 60, max: 420 } as const;
const DEG = Math.PI / 180;

/** The opening of a compartment for its rail: from the top of what is under the rail. `place`: its cabinet. */
export function railOpening(node: ResolvedNode, e: ResolvedRail, place: { x: number; y: number; z: number }): RailOpening {
  const under = node.elements.flatMap((o) => (
    o.type === "shelf" || o.type === "pullout_shelf" ? [o.z + o.thickness / 2]
      : o.type === "drawers" ? o.fronts.map((f) => f.z + f.height) : []
  )).filter((z) => z < e.z);
  const front = -(place.y + node.y);
  const x0 = place.x + node.x;
  return { x0, x1: x0 + node.width, bottom: place.z + Math.max(node.z, ...under), top: place.z + node.z + node.height, front, rear: front - node.depth };
}

/**
 * A clothes rail at height `y`: an oval tube between two supports; a fold-down one (wardrobe lift) on two arms that turn
 * on their cases on the sides, its pull rod hanging from it; a pull-out one from front to back, sliding on a runner under
 * the board above. What stays in the cabinet when the rail opens is marked `fixed`.
 */
export function railParts(e: ResolvedRail, o: RailOpening, y: number): { solids: RailSolid[]; motion: FrontMotion | null } {
  const source = e.path;
  const xm = (o.x0 + o.x1) / 2;
  const zm = (o.front + o.rear) / 2;
  const width = o.x1 - o.x0;
  const depth = o.front - o.rear;
  const box = (center: Vec3, size: Vec3, finish: SceneFitting["finish"] = "steel", more: Partial<RailSolid> = {}): RailSolid => ({ source, shape: "box", center, size, finish, ...more });
  const tubeOf = (axis: "x" | "y" | "z", center: Vec3, size: Vec3, more: Partial<RailSolid> = {}): RailSolid => ({ source, finish: "steel", shape: "cylinder", axis, center, size, ...more });
  if (e.kind === "pull_out") {
    const length = Math.max(40, depth - 60);
    const under = Math.max(y + 20, o.top - 9);
    const posts = [zm + length / 2 - 15, zm - length / 2 + 15];
    return {
      solids: [
        tubeOf("z", [xm, y, zm], [16, length, 16]),
        box([xm, under, zm], [26, 18, length], "steel", { fixed: true }),
        box([xm, under - 6, zm], [14, 12, length]),
        ...posts.map((z) => tubeOf("y", [xm, (y + under) / 2, z], [10, under - y, 10])),
      ],
      motion: { kind: "slide", distance: Math.round(length * 0.9), boxes: [{ center: [xm, y, zm], size: [16, 16, length] }] },
    };
  }
  // In the cylinder's frame x is up once it lies across the cabinet: 30 mm high, 15 mm deep.
  const tube = (inset: number) => tubeOf("x", [xm, y, zm], [30, width - 2 * inset, 15]);
  if (e.kind === "fold_down") {
    const low = Math.min(y - ARM.min, Math.max(o.bottom + 80, y - ARM.max));
    const arms = [o.x0 + 27, o.x1 - 27].map((x) => ({ center: [x, (low + y) / 2, zm] as Vec3, size: [8, y - low + 20, 22] as Vec3 }));
    const rod = Math.min(260, Math.max(40, y - o.bottom - 40));
    return {
      solids: [
        tube(26),
        ...[o.x0 + 11, o.x1 - 11].map((x) => box([x, low, zm], [22, Math.min(150, 2 * Math.max(20, low - o.bottom)), 70], "black", { fixed: true })),
        ...arms.map((a) => box(a.center, a.size)),
        tubeOf("y", [xm, y - rod / 2, zm], [9, rod, 9], { hangs: [xm, y, zm] }),
      ],
      motion: {
        kind: "turn", axis: "x", pivot: [xm, low, zm], angle: FOLD_DOWN_ANGLE * DEG,
        boxes: [{ center: [xm, y, zm], size: [width - 54, 30, 15] }, ...arms.map((a) => ({ center: a.center, size: [a.size[0], y - low, a.size[2]] as Vec3 }))],
      },
    };
  }
  return { solids: [tube(4), ...[o.x0 + 4, o.x1 - 4].map((x) => box([x, y, zm], [8, 48, 26]))], motion: null };
}
