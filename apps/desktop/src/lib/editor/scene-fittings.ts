import { baseFeet, cabinetNodes, depthRadius, footInsets, hasDepthCorners, pinRows, postSource,  hingeCentres, hingeClear, machiningOf, turnedBox, type Build, type CompanyProfile, type PlacedPart } from "@timbr/engine";
import { elevationGeometry, FOOT_DIAMETER } from "../elevation-geometry";
import { sceneBox, turnedPoint, type Vec3 } from "../preview3d";
import { railOpening, railParts } from "./rail";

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
  /** Belongs to a piece that opens (a rail) but stays in the cabinet: its runner, the cases of its arms. */
  fixed?: true;
  /** Hangs from this point of a piece that turns, and stays upright as it does: the pull rod of a wardrobe lift. */
  hangs?: Vec3;
}

type Solid = Omit<SceneFitting, "cabinetId">;

/** How far from a front's edge the board its fittings are screwed to can be, mm. */
const REACH = 80;
const HINGE_ROLES = new Set(["hinge", "wideHinge", "glassHinge"]);
/** Shelf pins sit this far from the shelf's front and back edges. */
const PIN_INSET = 37;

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
    // A side bent at the front or the back is as wide as its curve: its flat face is a board's thickness in.
    const flat = (p: PlacedPart): PlacedPart => (p.role !== "side" || p.outline?.along !== "z" ? p : p.x < place.x + cab.width / 2 ? { ...p, dx: cab.thickness } : { ...p, x: p.x + p.dx - cab.thickness, dx: cab.thickness });
    const uprights = parts.filter((p) => p.role === "side" || p.role === "upright").map((p) => sceneBox(flat(p)));
    const curved = hasDepthCorners(cab);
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
      // Clear of the cabinet's rounded corners, as the engine drills them (corners.ts hingeClear).
      const rf = cabinetNodes(cab).find((n) => n.path === node)?.front;
      const leaf = rf?.leaves.find((l) => f.source === `${node}/${f.hinge === "left" || f.hinge === "right" ? `door${l.suffix}` : "flap"}`);
      const clear = rf && leaf ? hingeClear(cab, rf, leaf) : undefined;
      if (f.hinge === "left" || f.hinge === "right") {
        const dir = f.hinge === "left" ? 1 : -1;
        const edge = c[0] - (dir * s[0]) / 2;
        const cupX = edge + dir * m.cupEdgeDistance;
        // At the end of a curve, the hinges are on the post behind it (engine depth-corners.ts).
        const post = parts.find((p) => p.source === postSource(node, f.hinge!));
        const face = post ? (dir > 0 ? post.x + post.dx : post.x) : innerFace(edge, c[0]);
        for (const at of hingeCentres(s[1], count, m.endDistance, clear)) {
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
        for (const at of hingeCentres(s[0], count, m.endDistance, clear)) {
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
        let rows = [c[2] + s[2] / 2 - PIN_INSET, c[2] - s[2] / 2 + PIN_INSET];
        const node = curved ? cabinetNodes(cab).find((n) => n.elements.some((e) => e.path === p.source)) : undefined;
        // Beside a curve in the depth, on the flat part of the side, where the engine drills them.
        if (node) rows = pinRows(cab, node, side < 0 ? "left" : "right", machiningOf(profile).shelfPins).map((y) => -(place.y + y)).filter((z) => Math.abs(z - c[2]) < s[2] / 2);
        for (const z of rows) {
          out.push(cylinder("x", [c[0] + side * (s[0] / 2 + 1), y, z], 5, 12));
        }
      }
    }

    // Feet: in a front and a back row, spread over the width.
    if (cab.base.kind === "feet" && cab.base.height > 0) {
      // Clear of rounded bottom corners (engine feet.ts).
      const n = qty.get(`foot|${cab.id}`) ?? 4;
      for (const f of baseFeet(cab.width, cab.depth, n, footInsets(cab))) {
        out.push(cylinder("y", [place.x + f.x, place.z + cab.base.height / 2, -(place.y + f.y)], FOOT_DIAMETER, cab.base.height, "black"));
      }
    }

    // Feet behind the plinth front: where the engine puts them (feet.ts).
    if (cab.base.kind === "plinth" && cab.baseHeight > 0) {
      for (const f of cab.plinthFeet?.at ?? []) {
        out.push(cylinder("y", [place.x + f.x, place.z + cab.baseHeight / 2, -(place.y + f.y)], FOOT_DIAMETER, cab.baseHeight, "black"));
      }
    }

    // Wall hangers: in the back top corners, inside.
    if (cab.hung) {
      const n = qty.get(`wallHanger|${cab.id}`) ?? 2;
      // On the straight part of the back: it stops where the curves at the back start.
      const top = place.z + cab.height - depthRadius(cab, "topBack");
      const backZ = -(place.y + cab.depth);
      const left = Math.max(innerFace(place.x, place.x + cab.width / 2) ?? place.x, place.x + Math.max(depthRadius(cab, "backLeft"), cab.corners?.topLeft?.radius ?? 0));
      const right = Math.min(innerFace(place.x + cab.width, place.x + cab.width / 2) ?? place.x + cab.width, place.x + cab.width - Math.max(depthRadius(cab, "backRight"), cab.corners?.topRight?.radius ?? 0));
      for (let i = 0; i < n; i++) {
        const x = n === 1 ? (left + right) / 2 : i % 2 === 0 ? left + 22 : right - 22;
        out.push(box([x, top - 60 - Math.floor(i / 2) * 120, backZ + 30], [44, 70, 30]));
      }
    }

    for (const node of cabinetNodes(cab)) {
      // The space behind the front: past the curves in the depth, it starts where the front does.
      const seen = curved ? node.front : undefined;
      const x0 = place.x + Math.max(node.x, seen?.x ?? node.x);
      const x1 = place.x + Math.min(node.x + node.width, seen ? seen.x + seen.width : Infinity);
      const xm = (x0 + x1) / 2;
      const bottom = place.z + Math.max(node.z, seen?.z ?? node.z);
      const ceiling = place.z + Math.min(node.z + node.height, seen ? seen.z + seen.height : Infinity);
      const front = -(place.y + node.y);
      const rear = front - node.depth;

      for (const e of node.elements) {
        if (e.type === "rail") out.push(...railParts(e, railOpening(node, e, place), place.z + e.z).solids);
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
  const t: Solid = { ...f, center: turnedPoint(f.center, place), ...(f.hangs ? { hangs: turnedPoint(f.hangs, place) } : {}) };
  if (place.rotation === 180) return t;
  if (f.shape === "box") t.size = [f.size[2], f.size[1], f.size[0]];
  else if (f.axis !== "y") {
    t.axis = f.axis === "x" ? "z" : "x";
    // The cylinder's own frame lies the other way along the other axis: its height stays its height.
    t.size = [f.size[2], f.size[1], f.size[0]];
  }
  return t;
}
