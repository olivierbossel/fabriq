import type { MapRole } from "@timbr/engine";
import { baseName, extensionOf } from "./detect";
import type { FileEntry } from "./archive";

/**
 * The maps of a glTF model's first PBR material (`.glb`, or `.gltf` with its buffers and images beside it in the same
 * archive or embedded as data URIs): base colour → albedo, normal, metallic-roughness → roughness and metalness (glTF
 * packs roughness in G and metalness in B, as three.js reads them), occlusion → AO. Pure.
 */

interface Gltf {
  buffers?: Array<{ uri?: string; byteLength: number }>;
  bufferViews?: Array<{ buffer: number; byteOffset?: number; byteLength: number }>;
  images?: Array<{ uri?: string; bufferView?: number; mimeType?: string; name?: string }>;
  textures?: Array<{ source?: number }>;
  materials?: Array<{
    name?: string;
    pbrMetallicRoughness?: { baseColorTexture?: { index: number }; metallicRoughnessTexture?: { index: number } };
    normalTexture?: { index: number };
    occlusionTexture?: { index: number };
  }>;
}

export interface GltfMaps {
  name: string | null;
  maps: Partial<Record<MapRole, FileEntry>>;
}

const MIME_EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/ktx2": "ktx2" };

function dataUri(uri: string): { bytes: Uint8Array; mime: string } | null {
  const m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(uri);
  if (!m) return null;
  const raw = m[2] ? atob(m[3]!) : decodeURIComponent(m[3]!);
  return { bytes: Uint8Array.from(raw, (c) => c.charCodeAt(0)), mime: m[1] ?? "application/octet-stream" };
}

/** Splits a GLB into its JSON and binary chunk. */
function readGlb(bytes: Uint8Array): { json: Gltf; bin: Uint8Array | null } {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 20 || dv.getUint32(0, true) !== 0x46546c67) throw new Error("invalid: not a glb file");
  let at = 12;
  let json: Gltf | null = null;
  let bin: Uint8Array | null = null;
  while (at + 8 <= bytes.length) {
    const len = dv.getUint32(at, true);
    const type = dv.getUint32(at + 4, true);
    const chunk = bytes.subarray(at + 8, at + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(chunk)) as Gltf;
    else if (type === 0x004e4942) bin = chunk;
    at += 8 + len;
  }
  if (!json) throw new Error("invalid: the glb has no JSON");
  return { json, bin };
}

export function mapsFromGltf(file: FileEntry, others: readonly FileEntry[] = []): GltfMaps {
  const glb = extensionOf(file.name) === "glb";
  const { json, bin } = glb ? readGlb(file.bytes) : { json: JSON.parse(new TextDecoder().decode(file.bytes)) as Gltf, bin: null };
  const dir = file.name.includes("/") ? file.name.slice(0, file.name.lastIndexOf("/") + 1) : "";
  const sibling = (uri: string) => {
    const path = dir + decodeURIComponent(uri);
    return others.find((o) => o.name === path) ?? others.find((o) => baseName(o.name) === baseName(path));
  };
  const buffer = (i: number): Uint8Array | null => {
    const b = json.buffers?.[i];
    if (!b) return null;
    if (b.uri === undefined) return glb && i === 0 ? bin : null;
    return dataUri(b.uri)?.bytes ?? sibling(b.uri)?.bytes ?? null;
  };
  const image = (textureIndex: number | undefined, role: MapRole): FileEntry | null => {
    if (textureIndex === undefined) return null;
    const src = json.textures?.[textureIndex]?.source;
    const img = src === undefined ? undefined : json.images?.[src];
    if (!img) return null;
    const stem = baseName(file.name).replace(/\.[a-z0-9]+$/i, "");
    if (img.uri !== undefined) {
      const d = dataUri(img.uri);
      if (d) return { name: `${stem}_${role}.${MIME_EXT[d.mime] ?? "png"}`, bytes: d.bytes };
      const s = sibling(img.uri);
      return s ? { name: s.name, bytes: s.bytes } : null;
    }
    if (img.bufferView === undefined) return null;
    const v = json.bufferViews?.[img.bufferView];
    const data = v ? buffer(v.buffer) : null;
    if (!v || !data) return null;
    const off = v.byteOffset ?? 0;
    return { name: `${stem}_${role}.${MIME_EXT[img.mimeType ?? ""] ?? "png"}`, bytes: data.slice(off, off + v.byteLength) };
  };
  const material = json.materials?.find((m) => m.pbrMetallicRoughness?.baseColorTexture) ?? json.materials?.[0];
  if (!material) return { name: null, maps: {} };
  const maps: GltfMaps["maps"] = {};
  const set = (role: MapRole, f: FileEntry | null) => {
    if (f) maps[role] = f;
  };
  set("albedo", image(material.pbrMetallicRoughness?.baseColorTexture?.index, "albedo"));
  set("normal", image(material.normalTexture?.index, "normal"));
  const mr = image(material.pbrMetallicRoughness?.metallicRoughnessTexture?.index, "roughness");
  set("roughness", mr);
  set("metalness", mr);
  set("ao", image(material.occlusionTexture?.index, "ao"));
  return { name: material.name ?? null, maps };
}
