import { useEffect, useMemo } from "react";
import { faceUv, type TextureMapping } from "@timbr/engine";
import { BufferAttribute, BufferGeometry, LatheGeometry, Shape, ShapeGeometry, Vector2, type Material } from "three";
import type { Vec3 } from "../../lib/preview3d";
import { partGeometry } from "./FurnitureModel";

/**
 * A box with rounded edges and UVs in mm (one texture tile per `tile` mm, u along X unless `grain` says otherwise):
 * the building block of the room and of the props. Disposes its geometry when it goes.
 */
export function RBox({ size, position, rotation, material, tile = 1000, radius = 2, grain = 0, seed = 0, castShadow = true, receiveShadow = true, shadowRays = true, continuous = false, only = null }: {
  size: Vec3;
  position?: Vec3;
  rotation?: Vec3;
  material: Material | Material[];
  /** mm per image (square), or a texture's real-size mapping. */
  tile?: number | TextureMapping;
  /** Texture coordinates from the box's place (boxes side by side continue one texture: a wall around a window). */
  continuous?: boolean;
  radius?: number;
  grain?: number;
  seed?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  /**
   * Only one of its faces (0–5: +X, −X, +Y, −Y, +Z, −Z). Faces are drawn from their front only, in the preview and by the
   * path tracer: a wall's inside face hides nothing from a camera behind it, and still stops the light.
   */
  only?: number | null;
  /** False: the path tracer's light rays pass through it (window glass lets the sun in). */
  shadowRays?: boolean;
}) {
  const tileKey = typeof tile === "number" ? tile : `${tile.tileU}|${tile.tileV}|${tile.swap}`;
  const origin = continuous ? position : undefined;
  const geometry = useMemo(() => {
    const g = partGeometry(size, grain, tile, seed, radius, 0, radius > 4 ? 4 : 2, origin);
    return only === null ? g : oneFace(g, only);
  }, [size[0], size[1], size[2], only, grain, tileKey, seed, radius, origin?.[0], origin?.[1], origin?.[2]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} material={material} position={position} rotation={rotation} castShadow={castShadow} receiveShadow={receiveShadow}
      ref={(m) => { if (m) (m as unknown as { visibleToShadowRays: boolean }).visibleToShadowRays = shadowRays; }} />
  );
}

/** One face of a box geometry (its other faces dropped). */
function oneFace(g: BufferGeometry, face: number): BufferGeometry {
  const group = g.groups.find((x) => x.materialIndex === face);
  const flat = g.index ? g.toNonIndexed() : g;
  const out = new BufferGeometry();
  if (group) {
    for (const name of ["position", "normal", "uv"] as const) {
      const a = flat.getAttribute(name);
      out.setAttribute(name, new BufferAttribute((a.array as Float32Array).slice(group.start * a.itemSize, (group.start + group.count) * a.itemSize), a.itemSize));
    }
  }
  if (flat !== g) flat.dispose();
  g.dispose();
  return out;
}

/** A flat surface of any shape ([X, Z] corners, mm), seen from above (a floor) or from below (a ceiling). */
export function FlatShape({ shape, y, facing, material, tile }: { shape: ReadonlyArray<readonly [number, number]>; y: number; facing: "up" | "down"; material: Material; tile: number | TextureMapping }) {
  const key = `${shape.flat().join()}|${facing}|${typeof tile === "number" ? tile : `${tile.tileU}|${tile.tileV}|${tile.swap}`}`;
  const geometry = useMemo(() => {
    const up = facing === "up";
    const g = new ShapeGeometry(new Shape(shape.map(([x, z]) => new Vector2(x, up ? -z : z))));
    g.rotateX(up ? -Math.PI / 2 : Math.PI / 2);
    const m: TextureMapping = typeof tile === "number" ? { tileU: tile, tileV: tile, swap: false } : tile;
    const pos = g.getAttribute("position");
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) uv.set(faceUv(pos.getX(i) + 50000, pos.getZ(i) + 50000, m), i * 2);
    g.setAttribute("uv", new BufferAttribute(uv, 2));
    return g;
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={material} position={[0, y, 0]} castShadow receiveShadow />;
}

/** A lathed (turned) solid from a profile of [radius, height] points, mm. */
export function Lathe({ profile, material, position, segments = 48, castShadow = true }: { profile: Array<[number, number]>; material: Material; position?: Vec3; segments?: number; castShadow?: boolean }) {
  const key = profile.flat().join(",");
  const geometry = useMemo(() => new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments), [key, segments]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={material} position={position} castShadow={castShadow} receiveShadow />;
}

/** A rod between two points (legs, stems, cords). */
export function Rod({ a, b, r, material }: { a: Vec3; b: Vec3; r: number; material: Material }) {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(...d);
  const mid: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  // Turn +Y onto d.
  const yaw = Math.atan2(d[0], d[2]);
  const pitch = Math.acos(Math.max(-1, Math.min(1, d[1] / (len || 1))));
  return (
    <group position={mid} rotation={[0, yaw, 0]}>
      <mesh rotation={[pitch, 0, 0]} material={material} castShadow receiveShadow>
        <cylinderGeometry args={[r, r, len, 16]} />
      </mesh>
    </group>
  );
}

export function Ball({ position, scale, material }: { position: Vec3; scale: Vec3 | number; material: Material }) {
  return (
    <mesh position={position} scale={scale} material={material} castShadow receiveShadow>
      <sphereGeometry args={[1, 32, 20]} />
    </mesh>
  );
}

/** Seeded random numbers, so a plant looks the same from one render to the next. */
export function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

