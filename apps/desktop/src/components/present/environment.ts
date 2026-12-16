import type { EnvironmentId } from "@timbr/project-file";
import { DataTexture, DataUtils, EquirectangularReflectionMapping, FloatType, HalfFloatType, LinearFilter, LinearSRGBColorSpace, RGBAFormat } from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { ENVIRONMENT_SPECS, hdriUrl } from "../../lib/scene/presets";
import { environmentTurn, extractSun, rotateEquirect, skyPortal, turnAzimuth, type Sun } from "../../lib/scene/sun";

/**
 * The HDRI environments of the presentation scene. An HDRI is read once (the bundled 1k image, or the 4k one when it was
 * downloaded), its sun is taken out and kept as a light (see lib/scene/sun.ts), and the image is turned on its pixels
 * so that the sun comes through the window: the path tracer, the preview and the sun light agree by construction.
 */

export interface LoadedEnvironment {
  id: EnvironmentId;
  /** Linear RGBA float pixels, the sun removed, not turned. */
  data: Float32Array;
  width: number;
  height: number;
  sun: Sun | null;
  hd: boolean;
}

export interface PlacedEnvironment {
  /** The turned image as a half float equirectangular texture (lighting, reflections and background). */
  texture: DataTexture;
  /** Unit vector towards the sun once turned, and its light. */
  sun: { direction: [number, number, number]; color: [number, number, number]; intensity: number } | null;
  /** The sky's light through a window facing each way asked for (the main one first), for the path tracer's sky portals. */
  portals: Array<{ color: [number, number, number]; radiance: number }>;
}

const lum = (c: readonly [number, number, number]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Reads HDR bytes into float pixels and takes their sun out. */
export function parseEnvironment(id: EnvironmentId, buffer: ArrayBuffer, hd: boolean): LoadedEnvironment {
  const loader = new HDRLoader().setDataType(FloatType);
  const parsed = loader.parse(buffer) as { data: Float32Array; width: number; height: number };
  const data = parsed.data;
  const sun = extractSun(data, parsed.width, parsed.height, 4);
  return { id, data, width: parsed.width, height: parsed.height, sun, hd };
}

/**
 * The environment turned by `rotationDeg` past the turn that brings the sun through the main window. `windows`: the way
 * each window looks out, the main one first (the right wall's when there is none).
 */
export function placeEnvironment(env: LoadedEnvironment, rotationDeg: number, windows: ReadonlyArray<[number, number, number]> = []): PlacedEnvironment {
  const ways = windows.length ? windows : [[1, 0, 0] as [number, number, number]];
  const turn = environmentTurn(env.sun, rotationDeg, ways[0]);
  const turned = rotateEquirect(env.data, env.width, env.height, 4, turn);
  const half = new Uint16Array(turned.length);
  for (let i = 0; i < turned.length; i++) half[i] = DataUtils.toHalfFloat(Math.min(turned[i]!, 65000));
  const texture = new DataTexture(half, env.width, env.height, RGBAFormat, HalfFloatType);
  texture.mapping = EquirectangularReflectionMapping;
  texture.colorSpace = LinearSRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.flipY = true;
  texture.needsUpdate = true;
  const sun = env.sun
    ? { direction: turnAzimuth(env.sun.direction, turn), color: env.sun.color, intensity: env.sun.irradiance / Math.max(1e-6, lum(env.sun.color)) }
    : null;
  return { texture, sun, portals: ways.map((n) => skyPortal(turned, env.width, env.height, n)) };
}

/** Environments read so far, kept while Present mode is open. */
export class EnvironmentStore {
  private loaded = new Map<string, Promise<LoadedEnvironment>>();

  /** The environment's image: the 4k bytes when given (downloaded), else the bundled 1k image. */
  load(id: EnvironmentId, hdBytes?: Uint8Array | null): Promise<LoadedEnvironment> {
    const key = `${id}|${hdBytes ? "hd" : "1k"}`;
    let p = this.loaded.get(key);
    if (!p) {
      p = (hdBytes
        ? Promise.resolve(hdBytes.buffer.slice(hdBytes.byteOffset, hdBytes.byteOffset + hdBytes.byteLength) as ArrayBuffer)
        : fetch(hdriUrl(ENVIRONMENT_SPECS[id].hdri)).then((r) => {
          if (!r.ok) throw new Error(`${r.status} ${r.url}`);
          return r.arrayBuffer();
        })
      ).then((buffer) => parseEnvironment(id, buffer, !!hdBytes));
      p.catch(() => this.loaded.delete(key));
      this.loaded.set(key, p);
    }
    return p;
  }

  clear() {
    this.loaded.clear();
  }
}
