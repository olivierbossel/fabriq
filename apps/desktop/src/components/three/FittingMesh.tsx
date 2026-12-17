import type { ThreeElements } from "@react-three/fiber";
import { CylinderGeometry, type Material } from "three";
import type { SceneFitting } from "../../lib/editor/scene-fittings";
import type { Vec3 } from "../../lib/preview3d";
import { unitBox } from "./HandleMesh";

const unitCylinder = new CylinderGeometry(0.5, 0.5, 1, 20);
const HANGS = { hangs: true };
const TURN = { x: [0, 0, Math.PI / 2], y: [0, 0, 0], z: [Math.PI / 2, 0, 0] } as const;

/**
 * A piece of hardware (a hinge cup or arm, a runner, a shelf pin, a foot, a hanger) as a simple solid, in mm. Shared by
 * the editor's 3D preview and the presentation scene. It takes no pointer events, so that the part behind it stays
 * the one picked, unless it is given handlers (a clothes rail is picked itself).
 */
export function FittingMesh({ f, pivot, material, castShadow = true, handlers }: {
  f: SceneFitting;
  pivot: Vec3;
  material: Material;
  castShadow?: boolean;
  handlers?: Pick<ThreeElements["mesh"], "onClick" | "onPointerOver" | "onPointerOut" | "onPointerDown" | "onContextMenu"> | undefined;
}) {
  if (f.hangs) {
    // In a group at the point it hangs from, which `levelHanging` keeps upright.
    const { hangs, ...rest } = f;
    return (
      <group userData={HANGS} position={[hangs[0] - pivot[0], hangs[1] - pivot[1], hangs[2] - pivot[2]]}>
        <FittingMesh f={rest} pivot={hangs} material={material} castShadow={castShadow} handlers={handlers} />
      </group>
    );
  }
  const position: Vec3 = [f.center[0] - pivot[0], f.center[1] - pivot[1], f.center[2] - pivot[2]];
  const shared = { material, position, scale: f.size, castShadow, receiveShadow: true, ...(handlers ?? { raycast: () => null }) };
  return f.shape === "box"
    ? <mesh geometry={unitBox} {...shared} />
    : <mesh geometry={unitCylinder} rotation={[...TURN[f.axis ?? "y"]]} {...shared} />;
}
