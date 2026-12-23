import type { PlacedPart, TextureMapping } from "@timbr/engine";
import { BufferAttribute, BufferGeometry, EdgesGeometry } from "three";
import { shapedMesh, SMOOTH_ANGLE } from "../../lib/shaped-piece";

/**
 * A shaped piece (under a sloped top, or with holes through it) as a three.js geometry centred on its box, like the unit boxes the other pieces
 * use: its outline extruded over the box (lib/shaped-piece.ts). Groups: 0 the two large faces, 1 the narrow faces (as
 * a box's face and edge materials). Null for a plain
 * rectangular piece.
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
  if (m.edges) g.userData.edges = m.edges.map((v, i) => v - half[i % 3]!);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** The lines along the edges of a shaped piece's geometry: not between the segments of an arc, drawn smooth. */
export function shapedEdges(g: BufferGeometry): BufferGeometry {
  const lines = g.userData.edges as Float32Array | undefined;
  return lines ? new BufferGeometry().setAttribute("position", new BufferAttribute(lines, 3)) : new EdgesGeometry(g, SMOOTH_ANGLE);
}
