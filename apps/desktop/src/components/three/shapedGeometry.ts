import type { PlacedPart, TextureMapping } from "@timbr/engine";
import { BufferAttribute, BufferGeometry } from "three";
import { shapedMesh } from "../../lib/shaped-piece";

/**
 * A shaped piece (under a sloped top) as a three.js geometry centred on its box, like the unit boxes the other pieces
 * use: its outline extruded over the box (lib/shaped-piece.ts). Groups: 0 the two large faces, 1 the narrow faces (as
 * a box's face and edge materials). Null for a rectangular piece.
 */
export function shapedGeometry(p: PlacedPart, opts: { shrink?: number; mapping?: TextureMapping | undefined; seed?: number } = {}): BufferGeometry | null {
  const m = shapedMesh(p, opts);
  if (!m) return null;
  const half = [p.dx / 2, p.dz / 2, p.dy / 2];
  const positions = m.positions.map((v, i) => v - half[i % 3]!);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(positions, 3));
  g.setAttribute("normal", new BufferAttribute(m.normals, 3));
  if (m.uvs) g.setAttribute("uv", new BufferAttribute(m.uvs, 2));
  m.groups.forEach((x) => g.addGroup(x.start, x.count, x.face ? 0 : 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
