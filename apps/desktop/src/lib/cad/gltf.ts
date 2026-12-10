import { faceUv, textureMapping, type PlacedPart, type TextureMapping } from "@timbr/engine";
import { cadModel, rgb, type CadSource, type GlbImage, type GlbTexture } from "./model";
import { shapedMesh } from "../shaped-piece";

/**
 * glTF 2.0 binary (.glb) of the furniture, written directly (no three.js scene, so it is the same file in the app, in
 * tests and in Node). glTF conventions: metres, Y up, the viewer looks along -Z; the engine's x, y (depth), z (height)
 * become X = x, Y = z, Z = -y, as in the 3D preview.
 *
 * Scene: a root node (the project) → a node per cabinet (at its origin) → a node per piece named like the part line
 * ("P07 Shelf, adjustable (2/6)"), with the part's data in `extras`. Each part line has one box mesh shared by its
 * pieces, and each board one material with its decor colour (converted to linear, as glTF requires).
 *
 * Pieces in a library texture get texture coordinates in mm (the texture's tile along the part's grain, as in the 3D
 * view) and a material with its base colour, normal and metallic-roughness images embedded in the binary chunk; their
 * mesh is shared by pieces of the same size. Without textures the file is the same as before.
 *
 * A piece under a sloped top (shaped-units) gets its own mesh: its outline extruded, flat-shaded, without indices or
 * tangents (viewers compute them).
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
  const images: Json[] = [];
  const textures: Json[] = [];
  const imageOf = new Map<GlbImage, number>();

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
  const boxMesh = (name: string, exact: [number, number, number], mat: number, uv?: { grainAxis: number; mapping: TextureMapping }) => {
    const size = exact.map(round) as [number, number, number];
    const { positions, normals, indices } = boxGeometry(size);
    const pos = accessors.push({ bufferView: view(positions, 34962), componentType: 5126, count: 24, type: "VEC3", min: [0, 0, 0], max: size }) - 1;
    const nor = accessors.push({ bufferView: view(normals, 34962), componentType: 5126, count: 24, type: "VEC3" }) - 1;
    const idx = accessors.push({ bufferView: view(indices, 34963), componentType: 5123, count: 36, type: "SCALAR" }) - 1;
    const attributes: Json = { POSITION: pos, NORMAL: nor };
    if (uv) {
      const { uvs, tangents } = boxUvs(positions, normals, uv.grainAxis, uv.mapping, size);
      attributes.TEXCOORD_0 = accessors.push({ bufferView: view(uvs, 34962), componentType: 5126, count: 24, type: "VEC2" }) - 1;
      attributes.TANGENT = accessors.push({ bufferView: view(tangents, 34962), componentType: 5126, count: 24, type: "VEC4" }) - 1;
    }
    meshes.push({ name, primitives: [{ attributes, indices: idx, material: mat, mode: 4 }] });
    return meshes.length - 1;
  };
  /** The mesh of a shaped piece (its outline extruded), relative to its box's lower corner like the boxes. */
  const shapedPieceMesh = (name: string, p: PlacedPart, mat: number, mapping: TextureMapping | null) => {
    const m = shapedMesh(p, mapping ? { mapping } : {})!;
    const positions = m.positions.map((v) => round(v * MM));
    const count = positions.length / 3;
    const min = [0, 1, 2].map((k) => Math.min(...positions.filter((_, i) => i % 3 === k)));
    const max = [0, 1, 2].map((k) => Math.max(...positions.filter((_, i) => i % 3 === k)));
    const attributes: Json = {
      POSITION: accessors.push({ bufferView: view(positions, 34962), componentType: 5126, count, type: "VEC3", min, max }) - 1,
      NORMAL: accessors.push({ bufferView: view(m.normals.map(round), 34962), componentType: 5126, count, type: "VEC3" }) - 1,
    };
    if (m.uvs) attributes.TEXCOORD_0 = accessors.push({ bufferView: view(m.uvs.map(round), 34962), componentType: 5126, count, type: "VEC2" }) - 1;
    meshes.push({ name, primitives: [{ attributes, material: mat, mode: 4 }] });
    return meshes.length - 1;
  };
  const image = (img: GlbImage) => {
    let i = imageOf.get(img);
    if (i === undefined) {
      i = images.push({ bufferView: bin.addView(img.bytes, bufferViews), mimeType: img.mimeType }) - 1;
      textures.push({ sampler: 0, source: i });
      imageOf.set(img, i);
    }
    return i;
  };
  const texturedMaterial = (key: string, name: string, tex: GlbTexture, roughness: number | undefined, tint: string | undefined) => {
    let i = materialOf.get(key);
    if (i === undefined) {
      const color = (tint ?? tex.tint) ? (rgb((tint ?? tex.tint)!).map(linear) as number[]) : [1, 1, 1];
      const pbr: Json = { baseColorTexture: { index: image(tex.baseColor) }, baseColorFactor: [...color, 1], metallicFactor: 0, roughnessFactor: roughness ?? tex.roughness ?? (tex.metallicRoughness ? 1 : 0.6) };
      if (tex.metallicRoughness) pbr.metallicRoughnessTexture = { index: image(tex.metallicRoughness) };
      const m: Json = { name, pbrMetallicRoughness: pbr };
      if (tex.normal) m.normalTexture = { index: image(tex.normal), scale: 0.8 };
      i = materials.length;
      materials.push(m);
      materialOf.set(key, i);
    }
    return i;
  };

  const root: Json = { name: model.name, children: [] as number[] };
  nodes.push(root);
  for (const cab of model.cabinets) {
    const o = cab.placement;
    const cabNode: Json = { name: cab.name, translation: [round(o.x * MM), round(o.z * MM), round(-o.y * MM)], children: [] as number[] };
    (root.children as number[]).push(nodes.push(cabNode) - 1);
    for (const part of cab.parts) {
      const { line } = part;
      const plain = material(line.boardId, part.board ? `${part.board.id} ${part.board.name}` : line.boardId, part.color);
      const meshBySize = new Map<string, number>();
      part.pieces.forEach((p, i) => {
        // Scene size of the piece: X = dx, Y = dz (height), Z = dy (depth); pieces of a line share the mesh.
        const size: [number, number, number] = [p.dx * MM, p.dz * MM, p.dy * MM];
        const finish = src.textures?.finishOf(p);
        const tex = finish?.textureId ? src.textures?.textures.get(finish.textureId) : undefined;
        const mapping = tex ? textureMapping(tex.tile, tex.grain, { ...finish, rotation: finish?.rotation ?? tex.rotation ?? 0 }) : null;
        const key = mapping ? `${size.join("|")}|${finish!.textureId}|${p.axes.length}|${mapping.tileU}|${mapping.tileV}|${mapping.swap}` : size.join("|");
        const mat = tex && finish?.textureId
          ? texturedMaterial(`${line.boardId}|${finish.textureId}|${finish.roughness ?? ""}|${finish.tint ?? ""}`, `${part.board ? `${part.board.id} ` : ""}${tex.name}`, tex, finish.roughness, finish.tint)
          : plain;
        let mesh = p.outline ? shapedPieceMesh(part.name, p, mat, mapping) : meshBySize.get(key);
        if (mesh === undefined) {
          mesh = boxMesh(part.name, size, mat, mapping ? { grainAxis: GRAIN_AXIS[p.axes.length], mapping } : undefined);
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
    ...(images.length ? { images, textures, samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }] } : {}),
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

/** Engine axis of a piece's length → scene axis (X = x, Y = z, Z = y). */
const GRAIN_AXIS: Record<PlacedPart["axes"]["length"], number> = { x: 0, z: 1, y: 2 };

/**
 * Texture coordinates of a box (see `boxGeometry`) in mm: on each face the grain axis (or, on an end face, the longer
 * side) and the other axis go through `faceUv`, as in the 3D view.
 */
function boxUvs(positions: Float32Array, normals: Float32Array, grainAxis: number, mapping: TextureMapping, size: [number, number, number]): { uvs: Float32Array; tangents: Float32Array } {
  const uvs = new Float32Array(48);
  const tangents = new Float32Array(96);
  for (let k = 0; k < 24; k++) {
    const n = [0, 1, 2].find((a) => normals[k * 3 + a] !== 0)!;
    const others = [0, 1, 2].filter((a) => a !== n);
    const u = others.includes(grainAxis) ? grainAxis : (size[others[0]!]! >= size[others[1]!]! ? others[0]! : others[1]!);
    const v = others.find((a) => a !== u)!;
    const [a, b] = faceUv(positions[k * 3 + u]! / MM, positions[k * 3 + v]! / MM, mapping);
    uvs[k * 2] = round(a);
    uvs[k * 2 + 1] = round(b);
    // Tangent: where the texture's u grows; the sign makes cross(normal, tangent) × w point where v grows.
    const tAxis = mapping.swap ? v : u;
    const bAxis = mapping.swap ? u : v;
    const N = [0, 1, 2].map((x) => normals[k * 3 + x]!);
    const T = [0, 1, 2].map((x) => (x === tAxis ? 1 : 0));
    const cross = [N[1]! * T[2]! - N[2]! * T[1]!, N[2]! * T[0]! - N[0]! * T[2]!, N[0]! * T[1]! - N[1]! * T[0]!];
    tangents.set([...T, cross[bAxis]! >= 0 ? 1 : -1], k * 4);
  }
  return { uvs, tangents };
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
  /** Appends `data` as a buffer view (no target: images) and returns the view's index. */
  addView(data: Uint8Array, views: Json[]): number {
    const offset = this.add(data);
    return views.push({ buffer: 0, byteOffset: offset, byteLength: data.byteLength }) - 1;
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
