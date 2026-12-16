import type { Vec3 } from "../preview3d";

/**
 * The sun of an HDRI environment. A photographed sun is a few very bright pixels: sampled from the image it makes slow,
 * noisy and blurred shadows. It is taken out of the image (clamped to the sky around it) and given back as a
 * directional light of the same direction, colour and power, which the path tracer samples exactly: crisp, soft-edged
 * shadows through the window in a few samples. Pure.
 *
 * Equirectangular convention of three.js: column u ∈ [0, 1) is the angle atan2(z, x) / 2π + 0.5, the first row is the
 * top (y = 1).
 */

export interface Sun {
  /** Unit vector towards the sun. */
  direction: Vec3;
  /** Colour of the sun, its brightest channel 1. */
  color: [number, number, number];
  /** Irradiance of the sun's disk on a surface facing it, in the image's units (luminance × solid angle). */
  irradiance: number;
}

const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Direction of the centre of a pixel. */
export function pixelDirection(col: number, row: number, w: number, h: number): Vec3 {
  const u = (col + 0.5) / w;
  const v = 1 - (row + 0.5) / h;
  const lat = (v - 0.5) * Math.PI;
  const lon = (u - 0.5) * 2 * Math.PI;
  return [Math.cos(lon) * Math.cos(lat), Math.sin(lat), Math.sin(lon) * Math.cos(lat)];
}

/**
 * Finds the sun (pixels far brighter than the sky) in RGBA float data, removes it from the data in place (its pixels
 * take the brightness of the sky around it) and returns it; null when the sky has no sun (overcast).
 */
export function extractSun(data: Float32Array, w: number, h: number, channels = 4): Sun | null {
  let max = 0;
  let maxAt = 0;
  let sum = 0;
  let count = 0;
  for (let row = 0; row < h / 2; row++) {
    for (let col = 0; col < w; col++) {
      const i = (row * w + col) * channels;
      const l = lum(data[i]!, data[i + 1]!, data[i + 2]!);
      sum += l;
      count += 1;
      if (l > max) {
        max = l;
        maxAt = row * w + col;
      }
    }
  }
  // The sky's brightness without the sun: the mean of the pixels not far above the plain mean.
  const mean = count ? sum / count : 0;
  let skySum = 0;
  let skyCount = 0;
  for (let row = 0; row < h / 2; row++) {
    for (let col = 0; col < w; col++) {
      const i = (row * w + col) * channels;
      const l = lum(data[i]!, data[i + 1]!, data[i + 2]!);
      if (l <= 20 * mean) {
        skySum += l;
        skyCount += 1;
      }
    }
  }
  const sky = skyCount ? skySum / skyCount : mean;
  // A sun is at least 40 times brighter than the mean sky.
  if (!(max > 40 * sky) || max <= 0) return null;
  const threshold = Math.max(max * 0.02, 8 * sky);
  const cap = 3 * sky;
  const r0 = Math.floor(maxAt / w);
  const c0 = maxAt % w;
  const reach = Math.ceil(w / 24);
  const dir: Vec3 = [0, 0, 0];
  const col3: [number, number, number] = [0, 0, 0];
  let power = 0;
  for (let dr = -reach; dr <= reach; dr++) {
    const row = r0 + dr;
    if (row < 0 || row >= h) continue;
    const cosLat = Math.cos((0.5 - (row + 0.5) / h) * Math.PI);
    const solid = ((2 * Math.PI) / w) * (Math.PI / h) * cosLat;
    for (let dc = -reach; dc <= reach; dc++) {
      const col = (c0 + dc + w) % w;
      const i = (row * w + col) * channels;
      const r = data[i]!;
      const g = data[i + 1]!;
      const b = data[i + 2]!;
      const l = lum(r, g, b);
      if (l < threshold) continue;
      const excess = l - cap;
      if (excess <= 0) continue;
      const k = excess / l;
      const e = excess * solid;
      const d = pixelDirection(col, row, w, h);
      dir[0] += d[0] * e;
      dir[1] += d[1] * e;
      dir[2] += d[2] * e;
      col3[0] += r * k * solid;
      col3[1] += g * k * solid;
      col3[2] += b * k * solid;
      power += e;
      data[i] = r - r * k;
      data[i + 1] = g - g * k;
      data[i + 2] = b - b * k;
    }
  }
  if (power <= 0) return null;
  const n = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const peak = Math.max(col3[0], col3[1], col3[2]) || 1;
  return { direction: [dir[0] / n, dir[1] / n, dir[2] / n], color: [col3[0] / peak, col3[1] / peak, col3[2] / peak], irradiance: power };
}

/** Azimuth of a direction about Y, radians (atan2(z, x), the equirectangular longitude). */
export const azimuth = (d: Vec3) => Math.atan2(d[2], d[0]);

/** Turns a direction about Y so its azimuth grows by `a` radians (the same turn as `rotateEquirect`). */
export function turnAzimuth(d: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c];
}

/** Azimuth the sun is brought to: towards +X (the window in the right wall), a little towards the camera (+Z). */
export const SUN_AZIMUTH = Math.atan2(0.75, 1);

/**
 * Azimuth the sun is brought to for a window facing `out` (out of the room): as far off its axis as for the right wall,
 * on the side nearer the camera (+Z), so that it falls in front of the furniture.
 */
export function sunAzimuth(out: Vec3): number {
  const a = azimuth(out);
  const [left, right] = [a - SUN_AZIMUTH, a + SUN_AZIMUTH];
  return Math.sin(left) > Math.sin(right) + 1e-6 ? left : right;
}

/**
 * The turn of the environment (radians of azimuth added) that brings its sun through the main window (facing `out`;
 * the right wall's by default) onto the floor; `extraDeg` is the user's turn, in degrees.
 */
export function environmentTurn(sun: Sun | null, extraDeg: number, out: Vec3 = [1, 0, 0]): number {
  const base = sun ? sunAzimuth(out) - azimuth(sun.direction) : 0;
  return base + (extraDeg * Math.PI) / 180;
}

/**
 * Turns an equirectangular image about the vertical axis by moving its columns, so every direction's azimuth grows by
 * `a` radians. Done on the pixels rather than with a renderer's environment rotation: the path tracer, the preview and
 * the sun light then agree by construction. Returns a new array.
 */
export function rotateEquirect<T extends Float32Array | Uint16Array>(data: T, w: number, h: number, channels: number, a: number): T {
  const shift = ((Math.round((a / (2 * Math.PI)) * w) % w) + w) % w;
  const out = new (data.constructor as new (n: number) => T)(data.length);
  if (shift === 0) {
    out.set(data);
    return out;
  }
  const row = w * channels;
  for (let r = 0; r < h; r++) {
    const base = r * row;
    // Column c moves to c + shift.
    out.set(data.subarray(base, base + row - shift * channels), base + shift * channels);
    out.set(data.subarray(base + row - shift * channels, base + row), base);
  }
  return out;
}

/**
 * The light of the sky through an opening facing `normal` (unit vector out of the room), as a uniform radiance: the
 * irradiance the opening receives from the outside half of the image (sun removed) divided by π. A window lit this way
 * (a "sky portal") lights the room as the sky would, but the path tracer samples it directly instead of finding the
 * sky through a small opening by chance: the same light in a fraction of the samples.
 */
export function skyPortal(data: Float32Array, w: number, h: number, normal: Vec3, channels = 4): { color: [number, number, number]; radiance: number } {
  const e: [number, number, number] = [0, 0, 0];
  for (let row = 0; row < h; row++) {
    const lat = (0.5 - (row + 0.5) / h) * Math.PI;
    const solid = ((2 * Math.PI) / w) * (Math.PI / h) * Math.cos(lat);
    for (let col = 0; col < w; col++) {
      const d = pixelDirection(col, row, w, h);
      const c = d[0] * normal[0] + d[1] * normal[1] + d[2] * normal[2];
      if (c <= 0) continue;
      const i = (row * w + col) * channels;
      const k = c * solid;
      e[0] += data[i]! * k;
      e[1] += data[i + 1]! * k;
      e[2] += data[i + 2]! * k;
    }
  }
  const l: [number, number, number] = [e[0] / Math.PI, e[1] / Math.PI, e[2] / Math.PI];
  const radiance = lum(...l);
  const peak = Math.max(...l) || 1;
  return { color: [l[0] / peak, l[1] / peak, l[2] / peak], radiance };
}
