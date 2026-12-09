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

/** Turns a direction about Y by `a` radians, as three.js turns an environment by `environmentRotation.y`. */
export function turnY(d: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [d[0] * c + d[2] * s, d[1], -d[0] * s + d[2] * c];
}

/**
 * The turn of the environment (radians about Y) that brings its sun from the front right, through a window in the
 * right wall onto the floor in front of the furniture; `extra` is the user's turn, in degrees.
 */
export function environmentTurn(sun: Sun | null, extraDeg: number): number {
  const want = Math.atan2(0.75, 1); // towards +X, a little towards the camera (+Z)
  const base = sun ? solveTurn(azimuth(sun.direction), want) : 0;
  return base + (extraDeg * Math.PI) / 180;
}

/** The turn `a` such that turnY of a direction at azimuth `from` lands at azimuth `to`. */
export function solveTurn(from: number, to: number): number {
  // turnY by a moves azimuth atan2(z, x) to atan2(z', x') = from - a.
  return from - to;
}
