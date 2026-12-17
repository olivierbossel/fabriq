import { cabinetNodes, hingeCentres, machiningOf, turnedBox, type Build, type CompanyProfile, type PlacedPart, type ResolvedRail } from "@timbr/engine";
import { elevationGeometry } from "../elevation-geometry";
import { sceneBox, turnedPoint, type Vec3 } from "../preview3d";

/**
 * A piece of hardware in the 3D scene (scene coordinates, mm, see `lib/preview3d.ts`): a box, or a cylinder along an
 * axis (`size` then holds diameter, length, diameter in the cylinder's own frame). With `source` it belongs to that
 * piece: it moves with a moving front (a hinge cup on its door, a runner on its drawer), and lights up with a piece that
 * is hardware only (a clothes rail, which has no board).
 */
export interface SceneFitting {
  /** The cabinet it is in. */
  cabinetId: string;
  source?: string;
  shape: "box" | "cylinder";
  axis?: "x" | "y" | "z";
  center: Vec3;
  size: Vec3;
  finish: "steel" | "black";
}

type Solid = Omit<SceneFitting, "cabinetId">;

/** How far from a front's edge the board its fittings are screwed to can be, mm. */
const REACH = 80;
const HINGE_ROLES = new Set(["hinge", "wideHinge", "glassHinge"]);
/** Shelf pins sit this far from the shelf's front and back edges. */
const PIN_INSET = 37;
/** Feet stand this far in from the cabinet's sides, front and back. */
const FOOT_INSET = 50;

/**
 * Where the build's hardware goes in the 3D scene, as simple solids: hinge cups on doors and flaps (their count and
 * spacing as drilled) with their arms on the cabinet, runners beside drawers and pull-out shelves, shelf pins under
 * adjustable shelves, feet, wall hangers, lift systems, clothes rails, push latches and panel clips. The hardware of a
 * cabinet turned in the room turns with it. Connectors and screws are not drawn: they are inside the boards.
 */
export function sceneFittings(build: Pick<Build, "cabinets" | "layout" | "hardware">, profile: Pick<CompanyProfile, "machining">): SceneFitting[] {
  const all: SceneFitting[] = [];
  const m = machiningOf(profile).hinges;
  const layout = build.layout;
  // Quantity per piece and role, from the merged hardware lines.
  const qty = new Map<string, number>();
  for (const l of build.hardware) {
    for (const p of l.pieces ?? []) {
      const role = l.role && HINGE_ROLES.has(l.role) ? "hinge" : l.role ?? l.kind;
      qty.set(`${role}|${p.source}`, (qty.get(`${role}|${p.source}`) ?? 0) + p.quantity);
    }
  }
  const box = (center: Vec3, size: Vec3, finish: SceneFitting["finish"] = "steel", source?: string): Solid =>
    ({ shape: "box", center, size, finish, ...(source ? { source } : {}) });
  const cylinder = (axis: "x" | "y" | "z", center: Vec3, diameter: number, length: number, finish: SceneFitting["finish"] = "steel", source?: string): Solid =>
    ({ shape: "cylinder", axis, center, size: [diameter, length, diameter], finish, ...(source ? { source } : {}) });

  for (const cab of build.cabinets) {
    const place = layout.cabinets.find((c) => c.cabinetId === cab.id);
    if (!place) continue;
    const { rotation } = place;
    // Worked out for the cabinet standing square, then turned with it.
    const back = ((360 - rotation) % 360) as typeof rotation;
    const parts = layout.parts.filter((p) => p.cabinetId === cab.id).map((p) => (rotation ? { ...p, ...turnedBox(p, place.x, place.y, back) } : p));
    const out: Solid[] = [];
    const uprights = parts.filter((p) => p.role === "side" || p.role === "upright").map(sceneBox);
    /** The inner face of the side or upright at `x`, seen from `towards`. Null when that board was taken out. */
    const innerFace = (x: number, towards: number): number | null => {
      let best: number | null = null;
      for (const u of uprights) {
        const face = towards > x ? u.center[0] + u.size[0] / 2 : u.center[0] - u.size[0] / 2;
        if (best === null || Math.abs(face - x) < Math.abs(best - x)) best = face;
      }
      return best !== null && Math.abs(best - x) < REACH ? best : null;
    };

    // Hinges and lift systems on the fronts.
    const fronts = elevationGeometry(cab).fronts;
    for (const f of fronts) {
      if (!f.hinge) continue;
      const part = parts.find((p) => p.source === f.source && (p.role === "door" || p.role === "flap"));
      if (!part) continue;
      const { center: c, size: s } = sceneBox(part);
      const node = f.source.slice(0, f.source.lastIndexOf("/"));
      const leaves = fronts.filter((g) => g.source.startsWith(`${node}/`) && g.hinge).length || 1;
      const count = Math.round((qty.get(`hinge|${node}`) ?? 0) / leaves);
      const back = c[2] - s[2] / 2;
      const r = m.cupDiameter;
      if (f.hinge === "left" || f.hinge === "right") {
        const dir = f.hinge === "left" ? 1 : -1;
        const edge = c[0] - (dir * s[0]) / 2;
        const cupX = edge + dir * m.cupEdgeDistance;
        const face = innerFace(edge, c[0]);
        for (const at of hingeCentres(s[1], count, m.endDistance)) {
          const y = c[1] - s[1] / 2 + at;
          out.push(cylinder("z", [cupX, y, back - 1.5], r, 3, "steel", f.source));
          if (face === null) continue;
          // The arm on the side's inner face, from the mounting plate to the door.
          const from = face;
          const to = cupX + dir * 10;
          out.push(box([(from + to) / 2, y, back - 26], [Math.max(8, Math.abs(to - from)), 34, 48]));
          out.push(box([face + dir * 1.5, y, back - 37], [3, 56, 40]));
        }
      } else {
        const dir = f.hinge === "top" ? -1 : 1;
        const edge = c[1] - (dir * s[1]) / 2;
        for (const at of hingeCentres(s[0], count, m.endDistance)) {
          out.push(cylinder("z", [c[0] - s[0] / 2 + at, edge + dir * m.cupEdgeDistance, back - 1.5], r, 3, "steel", f.source));
        }
        // The lift system or stay: a case on each side's inner face, near the hinge edge.
        if (qty.has(`liftUp|${node}`) || qty.has(`dropDown|${node}`) || qty.has(`other|${node}`)) {
          const tall = f.hinge === "top" ? 170 : 120;
          for (const side of [-1, 1]) {
            const face = innerFace(c[0] + (side * s[0]) / 2, c[0]);
            if (face === null) continue;
            out.push(box([face - side * 11, edge + dir * (tall / 2 + 20), back - 140], [22, tall, 230]));
          }
        }
      }
    }

    // Runners: one rail on each drawer side (it moves with the drawer) and one on the cabinet beside it.
    const bySource = new Map<string, PlacedPart[]>();
    for (const p of parts) if (p.role === "drawer_side" || p.role === "pullout_shelf") bySource.set(p.source, [...(bySource.get(p.source) ?? []), p]);
    for (const [source, list] of bySource) {
      const sides = list.filter((p) => p.role === "drawer_side").map(sceneBox);
      const shelf = list.find((p) => p.role === "pullout_shelf");
      const ends: Array<{ x: number; out: number; y: number; z: number; depth: number }> = [];
      if (sides.length > 0) {
        const mid = sides.reduce((a, b) => a + b.center[0], 0) / sides.length;
        for (const sb of sides) {
          const outward = sb.center[0] < mid ? -1 : 1;
          ends.push({ x: sb.center[0] + (outward * sb.size[0]) / 2, out: outward, y: sb.center[1] - sb.size[1] / 2 + 22, z: sb.center[2], depth: sb.size[2] });
        }
      } else if (shelf) {
        const sb = sceneBox(shelf);
        for (const outward of [-1, 1]) ends.push({ x: sb.center[0] + (outward * sb.size[0]) / 2, out: outward, y: sb.center[1], z: sb.center[2], depth: sb.size[2] });
      }
      for (const e of ends) {
        out.push(box([e.x + e.out * 2.5, e.y, e.z], [5, 28, e.depth - 10], "steel", source));
        out.push(box([e.x + e.out * 7.5, e.y, e.z - 5], [5, 34, e.depth]));
      }
    }

    // Shelf pins: four under each adjustable shelf, half in the side's holes.
    for (const p of parts) {
      if (p.role !== "adjustable_shelf" && p.role !== "glass_shelf") continue;
      const { center: c, size: s } = sceneBox(p);
      const y = c[1] - s[1] / 2 - 2.5;
      for (const side of [-1, 1]) {
        for (const z of [c[2] + s[2] / 2 - PIN_INSET, c[2] - s[2] / 2 + PIN_INSET]) {
          out.push(cylinder("x", [c[0] + side * (s[0] / 2 + 1), y, z], 5, 12));
        }
      }
    }

    // Feet: in a front and a back row, spread over the width.
    if (cab.base.kind === "feet" && cab.base.height > 0) {
      const n = qty.get(`foot|${cab.id}`) ?? 4;
      const perRow = Math.max(2, Math.ceil(n / 2));
      const z0 = -(place.y + FOOT_INSET);
      const z1 = -(place.y + cab.depth - FOOT_INSET);
      for (const [row, z] of [[0, z0], [1, z1]] as const) {
        const inRow = row === 0 ? perRow : n - perRow;
        for (let i = 0; i < inRow; i++) {
          const x = place.x + FOOT_INSET + (inRow === 1 ? (cab.width - 2 * FOOT_INSET) / 2 : (i * (cab.width - 2 * FOOT_INSET)) / (inRow - 1));
          out.push(cylinder("y", [x, place.z + cab.base.height / 2, z], 36, cab.base.height, "black"));
        }
      }
    }

    // Wall hangers: in the back top corners, inside.
    if (cab.hung) {
      const n = qty.get(`wallHanger|${cab.id}`) ?? 2;
      const top = place.z + cab.height;
      const backZ = -(place.y + cab.depth);
      const left = innerFace(place.x, place.x + cab.width / 2) ?? place.x;
      const right = innerFace(place.x + cab.width, place.x + cab.width / 2) ?? place.x + cab.width;
      for (let i = 0; i < n; i++) {
        const x = n === 1 ? (left + right) / 2 : i % 2 === 0 ? left + 22 : right - 22;
        out.push(box([x, top - 60 - Math.floor(i / 2) * 120, backZ + 30], [44, 70, 30]));
      }
    }

    for (const node of cabinetNodes(cab)) {
      const x0 = place.x + node.x;
      const x1 = x0 + node.width;
      const xm = (x0 + x1) / 2;
      const bottom = place.z + node.z;
      const ceiling = bottom + node.height;
      const front = -(place.y + node.y);
      const rear = front - node.depth;

      for (const e of node.elements) {
        if (e.type === "rail") out.push(...rail(e, { x0, x1, bottom, top: ceiling, front, rear }, place.z + e.z));
        // A push latch pushes a drawer from behind its box.
        if (e.type === "drawers" && e.handle.kind === "push") {
          e.fronts.forEach((_, k) => {
            const ends = parts.filter((p) => p.source === `${e.path}/drawer${k}` && p.role === "drawer_box_end").map(sceneBox);
            const end = ends.sort((a, b) => a.center[2] - b.center[2])[0];
            if (!end) return;
            const behind = end.center[2] - end.size[2] / 2;
            const length = Math.min(30, behind - rear);
            if (length > 2) out.push(box([end.center[0], end.center[1], behind - length / 2], [16, 16, length], "black"));
          });
        }
      }

      const f = node.front;
      if (!f) continue;
      // Behind the front: its inner face, or the compartment's front edge.
      const inner = Math.min(front, -(place.y + f.y) - f.thickness);
      const within = (x: number) => Math.min(x1 - 12, Math.max(x0 + 12, x));
      if (f.kind === "panel") {
        for (const x of [x0 + 8, x1 - 8]) for (const y of [bottom + 60, ceiling - 60]) {
          out.push(box([x, Math.min(ceiling - 15, Math.max(bottom + 15, y)), inner - 12], [16, 30, 24], "black"));
        }
      } else if (f.handle.kind === "push") {
        // At the free edge of each leaf: under the board above a door, at the middle of a flap's free edge.
        for (const leaf of f.leaves) {
          const sideways = leaf.hinge === "left" || leaf.hinge === "right";
          const x = sideways ? within(place.x + (leaf.hinge === "left" ? leaf.x + leaf.width - 40 : leaf.x + 40)) : xm;
          const y = leaf.hinge === "top" ? bottom + 8 : ceiling - 8;
          out.push(box([x, y, inner - 25], [16, 16, 50], "black"));
        }
      }
    }
    all.push(...out.map((f) => ({ cabinetId: cab.id, ...(rotation ? turnFitting(f, place) : f) })));
  }
  return all;
}

/** A fitting of a cabinet standing square, turned with its cabinet. */
function turnFitting(f: Solid, place: Parameters<typeof turnedPoint>[1]): Solid {
  const t: Solid = { ...f, center: turnedPoint(f.center, place) };
  if (place.rotation === 180) return t;
  if (f.shape === "box") t.size = [f.size[2], f.size[1], f.size[0]];
  else if (f.axis !== "y") {
    t.axis = f.axis === "x" ? "z" : "x";
    // The cylinder's own frame lies the other way along the other axis: its height stays its height.
    t.size = [f.size[2], f.size[1], f.size[0]];
  }
  return t;
}

/** A compartment's opening in the scene. */
interface Opening { x0: number; x1: number; bottom: number; top: number; front: number; rear: number }

/**
 * A clothes rail at height `y`: an oval tube between two supports; a fold-down one (wardrobe lift) on two arms from
 * their cases on the sides, with its pull rod; a pull-out one from front to back, hung under the board above.
 */
function rail(e: ResolvedRail, o: Opening, y: number): Solid[] {
  const source = e.path;
  const steel = { source, finish: "steel" } as const;
  const xm = (o.x0 + o.x1) / 2;
  const zm = (o.front + o.rear) / 2;
  const width = o.x1 - o.x0;
  const depth = o.front - o.rear;
  const box = (center: Vec3, size: Vec3, finish: SceneFitting["finish"] = "steel"): Solid => ({ source, shape: "box", center, size, finish });
  if (e.kind === "pull_out") {
    const length = Math.max(40, depth - 60);
    const under = Math.max(y + 20, o.top - 9);
    const posts = [zm + length / 2 - 15, zm - length / 2 + 15];
    return [
      { ...steel, shape: "cylinder", axis: "z", center: [xm, y, zm], size: [16, length, 16] },
      box([xm, under, zm], [26, 18, length]),
      ...posts.map((z): Solid => ({ ...steel, shape: "cylinder", axis: "y", center: [xm, (y + under) / 2, z], size: [10, under - y, 10] })),
    ];
  }
  // In the cylinder's frame x is up once it lies across the cabinet: 30 mm high, 15 mm deep.
  const tube = (inset: number): Solid => ({ ...steel, shape: "cylinder", axis: "x", center: [xm, y, zm], size: [30, width - 2 * inset, 15] });
  if (e.kind === "fold_down") {
    const low = Math.max(o.bottom + 80, y - 420);
    return [
      tube(26),
      ...[o.x0 + 11, o.x1 - 11].map((x) => box([x, low, zm], [22, 150, 70], "black")),
      ...[o.x0 + 27, o.x1 - 27].map((x) => box([x, (low + y) / 2, zm], [8, Math.max(20, y - low + 20), 22])),
      { ...steel, shape: "cylinder", axis: "y", center: [xm, y - Math.min(260, Math.max(40, y - o.bottom - 40)) / 2, zm], size: [9, Math.min(260, Math.max(40, y - o.bottom - 40)), 9] },
    ];
  }
  return [tube(4), ...[o.x0 + 4, o.x1 - 4].map((x) => box([x, y, zm], [8, 48, 26]))];
}
