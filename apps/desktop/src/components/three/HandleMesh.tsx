import { BoxGeometry, CylinderGeometry, SphereGeometry, Vector3, type Material } from "three";
import type { SceneHandle } from "../../lib/editor/motion";
import type { Vec3 } from "../../lib/preview3d";

/** Unit shapes shared by every handle (scaled per handle). */
export const unitBox = new BoxGeometry(1, 1, 1);
const barGeometry = new CylinderGeometry(0.5, 0.5, 1, 24);
const knobGeometry = new SphereGeometry(0.5, 28, 18);

/**
 * A handle on a front's face, in mm: a bar on two posts, a knob or a low edge pull. Shared by the editor's 3D preview
 * and the presentation scene (each gives its own material).
 */
export function HandleMesh({ h, pivot, material, castShadow = true }: { h: SceneHandle; pivot: Vec3; material: Material; castShadow?: boolean }) {
  const a = new Vector3(h.a[0] - pivot[0], h.a[1] - pivot[1], h.a[2] - pivot[2]);
  const b = new Vector3(h.b[0] - pivot[0], h.b[1] - pivot[1], h.b[2] - pivot[2]);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const len = a.distanceTo(b);
  const vertical = Math.abs(a.y - b.y) > Math.hypot(a.x - b.x, a.z - b.z);
  // Drawn facing the front (+Z), then turned with its cabinet.
  const place = { position: [mid.x, mid.y, mid.z] as Vec3, rotation: [0, ((h.turn ?? 0) * Math.PI) / 180, 0] as Vec3 };
  const standoff = 28;
  if (h.flat) {
    return (
      <group {...place}>
        <mesh geometry={unitBox} material={material} position={[0, 0, 1]} scale={len < 1 ? [30, 30, 2] : vertical ? [14, len, 2] : [len, 14, 2]} castShadow={castShadow} />
      </group>
    );
  }
  if (h.style === "knob" || len < 1) {
    return (
      <group {...place}>
        <mesh geometry={barGeometry} material={material} scale={[8, standoff, 8]} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, standoff / 2]} castShadow={castShadow} />
        <mesh geometry={knobGeometry} material={material} scale={[30, 30, 22]} position={[0, 0, standoff + 4]} castShadow={castShadow} />
      </group>
    );
  }
  if (h.style === "edge") {
    return (
      <group {...place}>
        <mesh geometry={unitBox} material={material} position={[0, 0, 6]} scale={vertical ? [6, len, 12] : [len, 6, 12]} castShadow={castShadow} />
      </group>
    );
  }
  const rot: Vec3 = vertical ? [0, 0, 0] : [0, 0, Math.PI / 2];
  return (
    <group {...place}>
      <mesh geometry={barGeometry} material={material} scale={[12, len + 24, 12]} rotation={rot} position={[0, 0, standoff]} castShadow={castShadow} />
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={barGeometry} material={material} scale={[7, standoff, 7]} rotation={[Math.PI / 2, 0, 0]}
          position={[vertical ? 0 : (s * len) / 2, vertical ? (s * len) / 2 : 0, standoff / 2]} castShadow={castShadow} />
      ))}
    </group>
  );
}
