import { cadModel, rgb, type CadSource } from "./model";

/**
 * glTF 2.0 binary (.glb) of the furniture, written directly (no three.js scene, so it is the same file in the app, in
 * tests and in Node). glTF conventions: metres, Y up, the viewer looks along -Z; the engine's x, y (depth), z (height)
 * become X = x, Y = z, Z = -y, as in the 3D preview.
 *
 * Scene: a root node (the project) → a node per cabinet (at its origin) → a node per piece named like the part line
 * ("P07 Shelf, adjustable (2/6)"), with the part's data in `extras`. Each part line has one box mesh shared by its
 * pieces, and each board one material with its decor colour (converted to linear, as glTF requires).
 */

const MM = 0.001;

interface Json {
  [k: string]: unknown;
}

/** Writes the .glb of a build's furniture. */
export function toGlb(src: CadSource): Uint8Array {
  const model = cadModel(src);
  const bin = new BinWriter();
  const nodes: Json[] = [];
  const meshes: Json[] = [];
  const materials: Json[] = [];
  const accessors: Json[] = [];
  const bufferViews: Json[] = [];
  const materialOf = new Map<string, number>();

  const material = (key: string, name: string, hex: string) => {
    let i = materialOf.get(key);
    if (i === undefined) {
      const [r, g, b] = rgb(hex).map(linear) as [number, number, number];
      i = materials.length;
      materials.push({ name, pbrMetallicRoughness: { baseColorFactor: [r, g, b, 1], metallicFactor: 0, roughnessFactor: 0.8 } });
      materialOf.set(key, i);
    }
    return i;
  };
  const view = (bytes: ArrayBufferView, target: number) => {
    const offset = bin.add(bytes);
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.byteLength, target });
    return bufferViews.length - 1;
  };
  const boxMesh = (name: string, exact: [number, number, number], mat: number) => {
    const size = exact.map(round) as [number, number, number];
    const { positions, normals, indices } = boxGeometry(size);
    const pos = accessors.push({ bufferView: view(positions, 34962), componentType: 5126, count: 24, type: "VEC3", min: [0, 0, 0], max: size }) - 1;
    const nor = accessors.push({ bufferView: view(normals, 34962), componentType: 5126, count: 24, type: "VEC3" }) - 1;
    const idx = accessors.push({ bufferView: view(indices, 34963), componentType: 5123, count: 36, type: "SCALAR" }) - 1;
    meshes.push({ name, primitives: [{ attributes: { POSITION: pos, NORMAL: nor }, indices: idx, material: mat, mode: 4 }] });
    return meshes.length - 1;
  };

  const root: Json = { name: model.name, children: [] as number[] };
  nodes.push(root);
  for (const cab of model.cabinets) {
    const o = cab.placement;
    const cabNode: Json = { name: cab.name, translation: [round(o.x * MM), round(o.z * MM), round(-o.y * MM)], children: [] as number[] };
    (root.children as number[]).push(nodes.push(cabNode) - 1);
    for (const part of cab.parts) {
      const { line } = part;
      const mat = material(line.boardId, part.board ? `${part.board.id} ${part.board.name}` : line.boardId, part.color);
      const meshBySize = new Map<string, number>();
      part.pieces.forEach((p, i) => {
        // Scene size of the piece: X = dx, Y = dz (height), Z = dy (depth); pieces of a line share the mesh.
        const size: [number, number, number] = [p.dx * MM, p.dz * MM, p.dy * MM];
        const key = size.join("|");
        let mesh = meshBySize.get(key);
        if (mesh === undefined) {
          mesh = boxMesh(part.name, size, mat);
          meshBySize.set(key, mesh);
        }
        const name = part.pieces.length > 1 ? `${part.name} (${i + 1}/${part.pieces.length})` : part.name;
        const node: Json = {
          name,
          mesh,
          // Lower corner in scene coordinates, relative to the cabinet: the box spans Z from -(y + dy) to -y.
          translation: [round((p.x - o.x) * MM), round((p.z - o.z) * MM), round(-(p.y - o.y + p.dy) * MM)],
          extras: { partId: line.id, role: line.role, cabinetId: line.cabinetId, boardId: line.boardId, length: line.length, width: line.width, thickness: line.thickness },
        };
        (cabNode.children as number[]).push(nodes.push(node) - 1);
      });
    }
  }

  const body = bin.bytes();
  const gltf: Json = {
    asset: { version: "2.0", generator: "timbr" },
    scene: 0,
    scenes: [{ name: model.name, nodes: [0] }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: body.byteLength }],
  };
  return glb(gltf, body);
}

/** Box [0, sx] × [0, sy] × [0, sz]: 4 vertices per face (flat normals), two counter-clockwise triangles per face. */
function boxGeometry([sx, sy, sz]: [number, number, number]) {
  type C = [number, number, number];
  const faces: Array<{ loop: C[]; normal: C }> = [
    { loop: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], normal: [0, 0, -1] },
    { loop: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], normal: [0, 0, 1] },
    { loop: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], normal: [0, -1, 0] },
    { loop: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], normal: [0, 1, 0] },
    { loop: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], normal: [-1, 0, 0] },
    { loop: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], normal: [1, 0, 0] },
  ];
  const positions = new Float32Array(72);
  const normals = new Float32Array(72);
  const indices = new Uint16Array(36);
  faces.forEach((f, fi) => {
    f.loop.forEach((c, vi) => {
      const k = (fi * 4 + vi) * 3;
      positions.set([c[0] * sx, c[1] * sy, c[2] * sz], k);
      normals.set(f.normal, k);
    });
    const b = fi * 4;
    indices.set([b, b + 1, b + 2, b, b + 2, b + 3], fi * 6);
  });
  return { positions, normals, indices };
}

/** sRGB channel (0–1) to linear, as glTF's baseColorFactor expects. */
function linear(c: number): number {
  return round(c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
}

/** Float32 accessors: min/max must match the stored floats, and the JSON stays stable. */
const round = (n: number) => {
  const v = Math.fround(Math.round(n * 1e6) / 1e6);
  return Object.is(v, -0) ? 0 : v;
};

class BinWriter {
  private parts: Uint8Array[] = [];
  private length = 0;
  /** Appends `data` at a 4-byte boundary and returns its offset. */
  add(data: ArrayBufferView): number {
    const offset = this.length;
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    this.parts.push(bytes);
    this.length += bytes.byteLength;
    const pad = (4 - (this.length % 4)) % 4;
    if (pad) {
      this.parts.push(new Uint8Array(pad));
      this.length += pad;
    }
    return offset;
  }
  bytes(): Uint8Array {
    const out = new Uint8Array(this.length);
    let o = 0;
    for (const p of this.parts) {
      out.set(p, o);
      o += p.byteLength;
    }
    return out;
  }
}

/** GLB container: 12-byte header, JSON chunk padded with spaces, BIN chunk padded with zeros. */
function glb(json: Json, body: Uint8Array): Uint8Array {
  const enc = new TextEncoder().encode(JSON.stringify(json));
  const jsonLen = Math.ceil(enc.byteLength / 4) * 4;
  const binLen = Math.ceil(body.byteLength / 4) * 4;
  const total = 12 + 8 + jsonLen + 8 + binLen;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, total, true);
  dv.setUint32(12, jsonLen, true);
  dv.setUint32(16, 0x4e4f534a, true);
  out.set(enc, 20);
  out.fill(0x20, 20 + enc.byteLength, 20 + jsonLen);
  dv.setUint32(20 + jsonLen, binLen, true);
  dv.setUint32(24 + jsonLen, 0x004e4942, true);
  out.set(body, 28 + jsonLen);
  return out;
}
