import type { FloorKind, SurfaceTexture } from "@timbr/project-file";
import { useTexturesVersion } from "../../lib/textures/service";
import { useMemo } from "react";
import { Matrix4, Quaternion, Vector3, type Material } from "three";
import type { Vec3 } from "../../lib/preview3d";
import type { RoomLayout, RoomObstacle, RoomWall, WallOpening } from "../../lib/scene/room";
import type { MaterialKit } from "./materials";
import { FlatShape, RBox, Rod } from "./shapes";

/**
 * The room around the furniture, in mm (room coordinates, see lib/scene/room.ts): the floor in the room's shape, walls in
 * painted plaster (or a texture at real size, continuous across the boxes of a wall) with their windows, doors and
 * openings, what is built in, a ceiling and the skirting. Closed all around, also behind the camera, so the light comes
 * in through the windows as in a real room. Each wall is drawn in its own frame: X along it, Z into the room. The studio
 * is a floor and a wide backdrop only.
 */

const FRAME = 68;
const FRAME_DEPTH = 70;
const PLASTER_TILE = 1000;
/** Widest light of a window before it gets one more. */
const LIGHT = 1000;
/** How far the walls of a plan run past its floor and ceiling, which are its exact shape: no light gets in between. */
const LAP = 30;

const NONE: ReadonlySet<string> = new Set();

type Block = { size: Vec3; position: Vec3 };

export function RoomModel({ room, hidden = NONE, floor, wallColor, floorTexture = null, wallTexture = null, kit, onReady }: {
  room: RoomLayout;
  /** Walls and slopes the camera sees from behind (`hiddenFrom`): they only show, and stop the light, from inside. */
  hidden?: ReadonlySet<string>;
  floor: FloorKind;
  wallColor: string;
  /** A texture over the floor (null: the built-in floor). */
  floorTexture?: SurfaceTexture | null;
  /** A texture on the walls (null: painted in `wallColor`). */
  wallTexture?: SurfaceTexture | null;
  kit: MaterialKit;
  onReady: () => void;
}) {
  // Library records arrive after the first draw: draw again with them.
  useTexturesVersion();
  const { width: W, depth: D, height: H, wall: T } = room;
  const wallSurface = wallTexture ? kit.surface(wallTexture.textureId, wallTexture, onReady) : null;
  const floorSurface = floorTexture ? kit.surface(floorTexture.textureId, floorTexture, onReady) : null;
  const wall = wallSurface?.material ?? kit.wall(wallColor, onReady);
  const wallTile = wallSurface?.mapping ?? PLASTER_TILE;
  const builtinFloor = kit.floor(floor, onReady);
  const flooring = floorSurface ? { material: floorSurface.material, tile: floorSurface.mapping } : builtinFloor;
  const textured = !!wallSurface;
  const ceiling = useMemo(() => kit.textured("ceiling", { color: "#f6f5f2", roughness: 0.95 }, "plaster", ["nor", "rough"], 0.2, onReady), [kit, onReady]);
  const m: Trim = {
    skirting: kit.plain({ color: "#f3f1ec", roughness: 0.35, clearcoat: 0.3, clearcoatRoughness: 0.3 }, "skirting"),
    frame: kit.plain({ color: "#f2f1ee", roughness: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.2 }, "window-frame"),
    sill: kit.plain({ color: "#e3e0da", roughness: 0.22, clearcoat: 0.5, clearcoatRoughness: 0.1 }, "sill"),
    glass: kit.plain({ color: "#ffffff", metalness: 0, roughness: 0, transmission: 1, ior: 1.5, thickness: 4, specularIntensity: 1 }, "window-glass"),
    metal: kit.plain({ color: "#b9bbbd", metalness: 1, roughness: 0.3 }, "door-handle"),
  };

  if (room.studio) {
    const span = W + 6000;
    return (
      <group>
        <RBox size={[span, 40, D + 6000]} position={[0, -20, (D + 6000) / 2 - T]} material={flooring.material} tile={flooring.tile} radius={1} />
        <RBox size={[span, H + 1500, T]} position={[0, (H + 1500) / 2, -T / 2]} material={wall} tile={wallTile} radius={1} continuous={textured} />
      </group>
    );
  }

  const around = room.walls.filter((w) => !w.inner);
  return (
    <group>
      {room.plan ? (
        <>
          <FlatShape shape={room.outline} y={0} facing="up" material={flooring.material} tile={flooring.tile} />
          <FlatShape shape={room.outline} y={H} facing="down" material={ceiling} tile={PLASTER_TILE} />
        </>
      ) : (
        <>
          <RBox size={[W + 2 * T, 40, D + 2 * T]} position={[0, -20, D / 2]} material={flooring.material} tile={flooring.tile} radius={0.01} seed={floorSurface ? 0 : 0.37} continuous={!!floorSurface} />
          {room.ceiling && <RBox size={[W + 2 * T, 60, D + 2 * T]} position={[0, H + 30, D / 2]} material={ceiling} tile={PLASTER_TILE} radius={0.01} />}
        </>
      )}
      {room.walls.map((w, i) => {
        const at = around.indexOf(w);
        const ends = at < 0 ? { start: 0, end: 0 } : cornerLaps(around[(at + around.length - 1) % around.length]!, w, around[(at + 1) % around.length]!);
        return (
          <Wall key={w.id} w={w} seed={i} ends={ends} lap={room.plan && !w.inner ? LAP : 0} hidden={hidden.has(w.id)} skirting={room.skirting} floor={room.plan ? flooring : null}
            material={wall} tile={wallTile} textured={textured} m={m} />
        );
      })}
      {room.obstacles.map((o) => <Obstacle key={o.id} o={o} hidden={hidden.has(o.id)} wall={wall} tile={wallTile} ceiling={ceiling} m={m} />)}
    </group>
  );
}

interface Trim { skirting: Material; frame: Material; sill: Material; glass: Material; metal: Material }

/** How far a wall runs past its two ends to close the corners from outside (shortened where the corner points inwards). */
function cornerLaps(prev: RoomWall, w: RoomWall, next: RoomWall): { start: number; end: number } {
  const lap = (p: RoomWall, q: RoomWall, t: number) => {
    const sin = p.dir[0] * q.dir[1] - p.dir[1] * q.dir[0];
    const cos = p.dir[0] * q.dir[0] + p.dir[1] * q.dir[1];
    if (Math.abs(sin) < 0.01) return 0;
    return sin > 0 ? Math.min(3, Math.tan(Math.atan2(sin, cos) / 2)) * t : 0;
  };
  // At an inward corner the next wall's end covers this one's: it stops just short, so no two faces share a plane.
  const inward = w.dir[0] * next.dir[1] - w.dir[1] * next.dir[0] < -0.01;
  return { start: lap(prev, w, prev.thickness), end: inward ? -1 : lap(w, next, next.thickness) };
}

/** A wall in its own frame: the solid parts around its openings, its skirting, its windows and doors. */
function Wall({ w, seed, ends, lap, hidden, skirting, floor, material, tile, textured, m }: {
  w: RoomWall;
  seed: number;
  ends: { start: number; end: number };
  lap: number;
  hidden: boolean;
  skirting: RoomLayout["skirting"];
  /** The flooring, continued under the doors (null: the floor is there already). */
  floor: { material: Material; tile: React.ComponentProps<typeof RBox>["tile"] } | null;
  material: Material;
  tile: React.ComponentProps<typeof RBox>["tile"];
  textured: boolean;
  m: Trim;
}) {
  const T = w.thickness;
  const z0 = w.inner ? -T / 2 : -T;
  const z1 = w.inner ? T / 2 : 0;
  const H = w.height;
  const blocks: Block[] = [];
  const add = (x0: number, x1: number, y0: number, y1: number) => {
    if (x1 - x0 < 1 || y1 - y0 < 1) return;
    blocks.push({ size: [x1 - x0, y1 - y0, z1 - z0], position: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2] });
  };
  const runs: Block[] = [];
  const run = (x0: number, x1: number, side: 1 | -1) => {
    if (!skirting || x1 - x0 < 5) return;
    const t = skirting.thickness;
    runs.push({ size: [x1 - x0, skirting.height, t], position: [(x0 + x1) / 2, skirting.height / 2, side > 0 ? z1 + t / 2 : z0 - t / 2] });
  };
  let from = -ends.start;
  let low = 0;
  for (const o of w.openings) {
    add(from, o.from, -lap, H + lap);
    add(o.from, o.to, -lap, o.y0);
    add(o.from, o.to, o.y1, H + lap);
    from = o.to;
    // The skirting stops at the openings that reach the floor.
    if (o.y0 > (skirting?.height ?? 0)) continue;
    run(low, o.from, 1);
    if (w.inner) run(low, o.from, -1);
    low = o.to;
  }
  add(from, w.length + ends.end, -lap, H + lap);
  run(low, w.length, 1);
  if (w.inner) run(low, w.length, -1);
  // An inner wall in the way is left out; a wall of the outline keeps its inside face.
  if (hidden && w.inner) return null;

  return (
    <group position={[w.a[0], 0, w.a[1]]} rotation-y={Math.atan2(-w.dir[1], w.dir[0])}>
      {blocks.map((b, i) => (
        <RBox key={i} size={b.size} position={b.position} material={material} tile={tile} radius={0.01} seed={textured ? 0 : (seed * 3 + i) * 0.13} continuous={textured} only={hidden ? 4 : null} />
      ))}
      {!hidden && runs.map((r, i) => <RBox key={`k${i}`} size={r.size} position={r.position} material={m.skirting} radius={1.5} />)}
      {!hidden && w.openings.map((o) => (o.kind === "window"
        ? <Window key={o.id} o={o} T={T} back={z1} m={m} />
        : <DoorLining key={o.id} o={o} T={T} back={z1} inner={w.inner} m={m} />))}
      {floor && w.openings.filter((o) => o.y0 < 1).map((o) => (
        <RBox key={`f${o.id}`} size={[o.to - o.from, 20, T]} position={[(o.from + o.to) / 2, -10, (z0 + z1) / 2]} material={floor.material} tile={floor.tile ?? 1000} radius={0.01} />
      ))}
    </group>
  );
}

/** A casement: outer frame, mullions, sashes and 4 mm glass set in the reveal; an inside sill. `back`: the room's face of the wall. */
function Window({ o, T, back, m }: { o: WallOpening; T: number; back: number; m: Trim }) {
  const { from: a, to: b, y0, y1 } = o;
  const w = b - a;
  const h = y1 - y0;
  const mid = (a + b) / 2;
  const cy = (y0 + y1) / 2;
  // The frame sits in the middle of the reveal.
  const fz = back - T * 0.55;
  const parts: Block[] = [
    { size: [w, FRAME, FRAME_DEPTH], position: [mid, y0 + FRAME / 2, fz] },
    { size: [w, FRAME, FRAME_DEPTH], position: [mid, y1 - FRAME / 2, fz] },
    { size: [FRAME, h - 2 * FRAME, FRAME_DEPTH], position: [a + FRAME / 2, cy, fz] },
    { size: [FRAME, h - 2 * FRAME, FRAME_DEPTH], position: [b - FRAME / 2, cy, fz] },
  ];
  // The lights, a mullion between each.
  const n = w < 800 ? 1 : Math.max(2, Math.ceil(w / LIGHT - 0.1));
  const mullion = FRAME * 1.2;
  const each = (w - 2 * FRAME - (n - 1) * mullion) / n;
  const lights = Array.from({ length: n }, (_, i) => {
    const x = a + FRAME + i * (each + mullion);
    return [x, x + each] as const;
  });
  lights.slice(1).forEach(([x]) => parts.push({ size: [mullion, h - 2 * FRAME, FRAME_DEPTH + 10], position: [x - mullion / 2, cy, fz + 5] }));
  const sash = Math.min(52, each / 5);
  for (const [p, q] of lights) {
    parts.push(
      { size: [q - p, sash, 56], position: [(p + q) / 2, y0 + FRAME + sash / 2, fz + 12] },
      { size: [q - p, sash, 56], position: [(p + q) / 2, y1 - FRAME - sash / 2, fz + 12] },
      { size: [sash, h - 2 * FRAME - 2 * sash, 56], position: [p + sash / 2, cy, fz + 12] },
      { size: [sash, h - 2 * FRAME - 2 * sash, 56], position: [q - sash / 2, cy, fz + 12] },
    );
  }
  return (
    <group>
      {parts.filter((p) => p.size.every((s) => s > 0.5)).map((p, i) => <RBox key={i} size={p.size} position={p.position} material={m.frame} radius={2} />)}
      {lights.map(([p, q], i) => (
        <RBox key={`g${i}`} size={[Math.max(1, q - p - 2 * sash + 10), Math.max(1, h - 2 * FRAME - 2 * sash + 10), 4]} position={[(p + q) / 2, cy, fz + 12]}
          material={m.glass} radius={0.5} castShadow={false} shadowRays={false} />
      ))}
      {y0 > 60 && <RBox size={[w + 60, 22, T * 0.55 + 30]} position={[mid, y0 - 11, back - (T * 0.55) / 2 + 15]} material={m.sill} radius={2} />}
    </group>
  );
}

/** The lining and architraves of a door or an opening, and the shut leaf of a door that has one. */
function DoorLining({ o, T, back, inner, m }: { o: WallOpening; T: number; back: number; inner: boolean; m: Trim }) {
  const t = 18;
  const arch = 60;
  const { from: a, to: b, y0, y1 } = o;
  const h = y1 - y0;
  const cz = back - T / 2;
  const leafT = 40;
  const leafZ = o.swing === "out" ? back - T + leafT / 2 + 4 : back - leafT / 2 - 4;
  const handleX = o.hinge === "end" ? a + t + 65 : b - t - 65;
  const faces = inner ? [back + 6, back - T - 6] : [back + 6];
  return (
    <group>
      <RBox size={[t, h, T + 20]} position={[a + t / 2, y0 + h / 2, cz]} material={m.frame} radius={1.5} />
      <RBox size={[t, h, T + 20]} position={[b - t / 2, y0 + h / 2, cz]} material={m.frame} radius={1.5} />
      <RBox size={[b - a, t, T + 20]} position={[(a + b) / 2, y1 - t / 2, cz]} material={m.frame} radius={1.5} />
      {faces.map((z) => (
        <group key={z}>
          <RBox size={[arch, h + arch, 12]} position={[a - arch / 2, y0 + (h + arch) / 2, z]} material={m.frame} radius={2} />
          <RBox size={[arch, h + arch, 12]} position={[b + arch / 2, y0 + (h + arch) / 2, z]} material={m.frame} radius={2} />
          <RBox size={[b - a + 2 * arch, arch, 12]} position={[(a + b) / 2, y1 + arch / 2, z]} material={m.frame} radius={2} />
        </group>
      ))}
      {o.leaf && (
        <group>
          <RBox size={[b - a - 2 * t - 4, h - t - 8, leafT]} position={[(a + b) / 2, y0 + (h - t) / 2 + 2, leafZ]} material={m.frame} radius={2} />
          {[1, -1].map((s) => {
            const z = leafZ + (s * leafT) / 2;
            const x = handleX;
            const end = o.hinge === "end" ? x + 120 : x - 120;
            return (
              <group key={s}>
                <RBox size={[34, 170, 6]} position={[x, y0 + 1030, z + s * 3]} material={m.metal} radius={2} />
                <Rod a={[x, y0 + 1050, z]} b={[x, y0 + 1050, z + s * 48]} r={8} material={m.metal} />
                <Rod a={[x, y0 + 1050, z + s * 48]} b={[end, y0 + 1050, z + s * 48]} r={8} material={m.metal} />
              </group>
            );
          })}
        </group>
      )}
    </group>
  );
}

/** What is built in: plastered pillars, beams and chimney breasts, a panel radiator, the slab of a sloped ceiling. */
function Obstacle({ o, hidden, wall, tile, ceiling, m }: { o: RoomObstacle; hidden: boolean; wall: Material; tile: React.ComponentProps<typeof RBox>["tile"]; ceiling: Material; m: Trim }) {
  const turn = useMemo(() => {
    const u = o.obb.u.map((v) => new Vector3(...v)) as [Vector3, Vector3, Vector3];
    return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(...u));
  }, [o.obb]);
  const [w, h, d] = o.size;
  return (
    <group position={o.obb.c} quaternion={turn}>
      {o.kind === "slope" ? (
        <RBox size={o.size} material={ceiling} tile={PLASTER_TILE} radius={0.01} only={hidden ? 5 : null} />
      ) : o.kind === "radiator" ? (
        <>
          <RBox size={[w, h, Math.max(10, d - 16)]} position={[0, 0, -4]} material={m.frame} radius={4} />
          {/* The profile of its front, and the grille on top. */}
          {Array.from({ length: Math.min(80, Math.max(1, Math.floor((w - 40) / 50))) }, (_, i, all = Math.min(80, Math.max(1, Math.floor((w - 40) / 50)))) => (
            <RBox key={i} size={[26, h - 60, 10]} position={[-w / 2 + (w * (i + 0.5)) / all, 0, d / 2 - 8]} material={m.frame} radius={4} />
          ))}
          <RBox size={[w - 20, 4, Math.max(6, d - 40)]} position={[0, h / 2 + 1, -4]} material={m.metal} radius={1} />
        </>
      ) : (
        <RBox size={o.size} material={wall} tile={tile} radius={2} />
      )}
    </group>
  );
}
