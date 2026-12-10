import type { FloorKind, SurfaceTexture } from "@timbr/project-file";
import { useTexturesVersion } from "../../lib/textures/service";
import { useMemo } from "react";
import type { Vec3 } from "../../lib/preview3d";
import type { RoomLayout } from "../../lib/scene/room";
import type { MaterialKit } from "./materials";
import { RBox } from "./shapes";

/**
 * The room around the furniture, in mm (room coordinates, see lib/scene/room.ts): floor, back and side walls in painted
 * plaster (or a texture at real size, continuous across the boxes of a wall), a ceiling, a closed wall behind the camera (so the light comes in through the window, as in a real room),
 * skirting, a window with its frame, sill and glass in the right wall, and a door opening in the left wall. The studio
 * is a floor and a wide backdrop only.
 */

const FRAME = 68;
const FRAME_DEPTH = 70;
const PLASTER_TILE = 1000;

export function RoomModel({ room, floor, wallColor, floorTexture = null, wallTexture = null, kit, onReady }: {
  room: RoomLayout;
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
  const skirting = kit.plain({ color: "#f3f1ec", roughness: 0.35, clearcoat: 0.3, clearcoatRoughness: 0.3 }, "skirting");
  const frame = kit.plain({ color: "#f2f1ee", roughness: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.2 }, "window-frame");
  const sill = kit.plain({ color: "#e3e0da", roughness: 0.22, clearcoat: 0.5, clearcoatRoughness: 0.1 }, "sill");
  const glass = kit.plain({ color: "#ffffff", metalness: 0, roughness: 0, transmission: 1, ior: 1.5, thickness: 4, specularIntensity: 1 }, "window-glass");

  if (room.studio) {
    const span = W + 6000;
    return (
      <group>
        <RBox size={[span, 40, D + 6000]} position={[0, -20, (D + 6000) / 2 - T]} material={flooring.material} tile={flooring.tile} radius={1} />
        <RBox size={[span, H + 1500, T]} position={[0, (H + 1500) / 2, -T / 2]} material={wall} tile={wallTile} radius={1} continuous={textured} />
      </group>
    );
  }

  const blocks: Array<{ size: Vec3; position: Vec3 }> = [];
  const add = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    if (x1 - x0 < 1 || y1 - y0 < 1 || z1 - z0 < 1) return;
    blocks.push({ size: [x1 - x0, y1 - y0, z1 - z0], position: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2] });
  };
  const xl = -W / 2;
  const xr = W / 2;
  // Back wall, and the wall behind the camera; both run past the side walls' corners.
  add(xl - T, xr + T, 0, H, -T, 0);
  add(xl - T, xr + T, 0, H, D, D + T);
  // Left wall, around the door opening.
  if (room.door) {
    add(xl - T, xl, 0, H, 0, room.door.z0);
    add(xl - T, xl, room.door.height, H, room.door.z0, room.door.z1);
    add(xl - T, xl, 0, H, room.door.z1, D);
  } else add(xl - T, xl, 0, H, 0, D);
  // Right wall, around the window.
  const win = room.window;
  if (win) {
    add(xr, xr + T, 0, H, 0, win.z0);
    add(xr, xr + T, 0, win.y0, win.z0, win.z1);
    add(xr, xr + T, win.y1, H, win.z0, win.z1);
    add(xr, xr + T, 0, H, win.z1, D);
  } else add(xr, xr + T, 0, H, 0, D);

  const skirt = room.skirting;
  const runs: Array<{ size: Vec3; position: Vec3 }> = [];
  if (skirt) {
    const h = skirt.height;
    const t = skirt.thickness;
    runs.push({ size: [W, h, t], position: [0, h / 2, t / 2] });
    const side = (x: number, z0: number, z1: number) => z1 - z0 > 1 && runs.push({ size: [t, h, z1 - z0], position: [x, h / 2, (z0 + z1) / 2] });
    if (room.door) {
      side(xl + t / 2, t, room.door.z0);
      side(xl + t / 2, room.door.z1, D);
    } else side(xl + t / 2, t, D);
    side(xr - t / 2, t, D);
  }

  return (
    <group>
      <RBox size={[W + 2 * T, 40, D + 2 * T]} position={[0, -20, D / 2]} material={flooring.material} tile={flooring.tile} radius={0.01} seed={floorSurface ? 0 : 0.37} continuous={!!floorSurface} />
      {/* A textured wall runs along its length (X for the back and front walls, Z for the sides) and continues around openings. */}
      {blocks.map((b, i) => (
        <RBox key={i} size={b.size} position={b.position} material={wall} tile={wallTile} radius={0.01} seed={textured ? 0 : i * 0.13}
          grain={textured && b.size[2] > b.size[0] ? 2 : 0} continuous={textured} />
      ))}
      {room.ceiling && <RBox size={[W + 2 * T, 60, D + 2 * T]} position={[0, H + 30, D / 2]} material={ceiling} tile={PLASTER_TILE} radius={0.01} />}
      {runs.map((r, i) => <RBox key={`k${i}`} size={r.size} position={r.position} material={skirting} radius={1.5} />)}
      {win && <Window x={xr} win={win} wallThickness={T} frame={frame} sill={sill} glass={glass} />}
      {room.door && <DoorLining x={xl} door={room.door} wallThickness={T} material={frame} />}
    </group>
  );
}

/** A two-light casement: outer frame, a mullion, sashes and 4 mm glass set in the reveal; an inside sill. */
function Window({ x, win, wallThickness: T, frame, sill, glass }: {
  x: number;
  win: NonNullable<RoomLayout["window"]>;
  wallThickness: number;
  frame: import("three").Material;
  sill: import("three").Material;
  glass: import("three").Material;
}) {
  const { z0, z1, y0, y1 } = win;
  const w = z1 - z0;
  const h = y1 - y0;
  // The frame sits in the middle of the reveal.
  const fx = x + T * 0.55;
  const parts: Array<{ size: Vec3; position: Vec3 }> = [
    { size: [FRAME_DEPTH, FRAME, w], position: [fx, y0 + FRAME / 2, (z0 + z1) / 2] },
    { size: [FRAME_DEPTH, FRAME, w], position: [fx, y1 - FRAME / 2, (z0 + z1) / 2] },
    { size: [FRAME_DEPTH, h - 2 * FRAME, FRAME], position: [fx, (y0 + y1) / 2, z0 + FRAME / 2] },
    { size: [FRAME_DEPTH, h - 2 * FRAME, FRAME], position: [fx, (y0 + y1) / 2, z1 - FRAME / 2] },
    { size: [FRAME_DEPTH + 10, h - 2 * FRAME, FRAME * 1.2], position: [fx - 5, (y0 + y1) / 2, (z0 + z1) / 2] },
  ];
  // Sash rails inside each light.
  const lights = [[z0 + FRAME, (z0 + z1) / 2 - FRAME * 0.6], [(z0 + z1) / 2 + FRAME * 0.6, z1 - FRAME]] as const;
  const sash = 52;
  for (const [a, b] of lights) {
    parts.push(
      { size: [56, sash, b - a], position: [fx - 12, y0 + FRAME + sash / 2, (a + b) / 2] },
      { size: [56, sash, b - a], position: [fx - 12, y1 - FRAME - sash / 2, (a + b) / 2] },
      { size: [56, h - 2 * FRAME - 2 * sash, sash], position: [fx - 12, (y0 + y1) / 2, a + sash / 2] },
      { size: [56, h - 2 * FRAME - 2 * sash, sash], position: [fx - 12, (y0 + y1) / 2, b - sash / 2] },
    );
  }
  return (
    <group>
      {parts.map((p, i) => <RBox key={i} size={p.size} position={p.position} material={frame} radius={2} />)}
      {lights.map(([a, b], i) => (
        <RBox key={`g${i}`} size={[4, h - 2 * FRAME - 2 * sash + 10, b - a - 2 * sash + 10]} position={[fx - 12, (y0 + y1) / 2, (a + b) / 2]}
          material={glass} radius={0.5} castShadow={false} shadowRays={false} />
      ))}
      <RBox size={[T * 0.55 + 30, 22, w + 60]} position={[x + (T * 0.55) / 2 - 15, y0 - 11, (z0 + z1) / 2]} material={sill} radius={2} />
    </group>
  );
}

/** The lining of the door opening (no leaf: the opening leads to the rest of the home). */
function DoorLining({ x, door, wallThickness: T, material }: { x: number; door: NonNullable<RoomLayout["door"]>; wallThickness: number; material: import("three").Material }) {
  const t = 18;
  const arch = 60;
  return (
    <group>
      <RBox size={[T + 20, door.height, t]} position={[x - T / 2, door.height / 2, door.z0 + t / 2]} material={material} radius={1.5} />
      <RBox size={[T + 20, door.height, t]} position={[x - T / 2, door.height / 2, door.z1 - t / 2]} material={material} radius={1.5} />
      <RBox size={[T + 20, t, door.z1 - door.z0]} position={[x - T / 2, door.height - t / 2, (door.z0 + door.z1) / 2]} material={material} radius={1.5} />
      {/* Architraves on the room side. */}
      <RBox size={[12, door.height + arch, arch]} position={[x + 6, (door.height + arch) / 2, door.z0 - arch / 2]} material={material} radius={2} />
      <RBox size={[12, door.height + arch, arch]} position={[x + 6, (door.height + arch) / 2, door.z1 + arch / 2]} material={material} radius={2} />
      <RBox size={[12, arch, door.z1 - door.z0 + 2 * arch]} position={[x + 6, door.height + arch / 2, (door.z0 + door.z1) / 2]} material={material} radius={2} />
    </group>
  );
}
