import { CylinderGeometry, type Material } from "three";
import type { SceneFitting } from "../../lib/editor/scene-fittings";
import type { Vec3 } from "../../lib/preview3d";
import { unitBox } from "./HandleMesh";

const unitCylinder = new CylinderGeometry(0.5, 0.5, 1, 20);
const TURN = { x: [0, 0, Math.PI / 2], y: [0, 0, 0], z: [Math.PI / 2, 0, 0] } as const;

/**
 * A piece of hardware (a hinge cup or arm, a runner, a shelf pin, a foot, a hanger) as a simple solid, in mm. Shared by
 * the editor's 3D preview and the presentation scene. It takes no pointer events: the part behind it stays the one
 * picked.
 */
export function FittingMesh({ f, pivot, material, castShadow = true }: { f: SceneFitting; pivot: Vec3; material: Material; castShadow?: boolean }) {
  const position: Vec3 = [f.center[0] - pivot[0], f.center[1] - pivot[1], f.center[2] - pivot[2]];
  return f.shape === "box"
    ? <mesh geometry={unitBox} material={material} position={position} scale={f.size} castShadow={castShadow} receiveShadow raycast={() => null} />
    : <mesh geometry={unitCylinder} material={material} position={position} rotation={[...TURN[f.axis ?? "y"]]} scale={f.size} castShadow={castShadow} receiveShadow raycast={() => null} />;
}
