import { useEffect, useMemo } from "react";
import type { Material } from "three";
import type { Vec3 } from "../../lib/preview3d";
import { partGeometry } from "./FurnitureModel";

/**
 * A box with rounded edges and UVs in mm (one texture tile per `tile` mm, u along X unless `grain` says otherwise):
 * the building block of the room and of the props. Disposes its geometry when it goes.
 */
export function RBox({ size, position, rotation, material, tile = 1000, radius = 2, grain = 0, seed = 0, castShadow = true, receiveShadow = true, shadowRays = true }: {
  size: Vec3;
  position?: Vec3;
  rotation?: Vec3;
  material: Material | Material[];
  tile?: number;
  radius?: number;
  grain?: number;
  seed?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** False: the path tracer's light rays pass through it (window glass lets the sun in). */
  shadowRays?: boolean;
}) {
  const geometry = useMemo(() => partGeometry(size, grain, tile, seed, radius, 0, radius > 4 ? 4 : 2), [size[0], size[1], size[2], grain, tile, seed, radius]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} material={material} position={position} rotation={rotation} castShadow={castShadow} receiveShadow={receiveShadow}
      ref={(m) => { if (m) (m as unknown as { visibleToShadowRays: boolean }).visibleToShadowRays = shadowRays; }} />
  );
}
