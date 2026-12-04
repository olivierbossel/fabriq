/** Zoom and pan of an image in a box: screen = image × scale + offset. */
export interface View {
  scale: number;
  x: number;
  y: number;
}

export const MAX_SCALE = 8;

/** The image centred and as large as fits in the box, with a margin. */
export function fitView(boxW: number, boxH: number, imgW: number, imgH: number, margin = 12): View {
  const scale = Math.max(0.01, Math.min((boxW - 2 * margin) / imgW, (boxH - 2 * margin) / imgH));
  return { scale, x: (boxW - imgW * scale) / 2, y: (boxH - imgH * scale) / 2 };
}

/** Zooms by `factor` keeping the image point under (px, py) in place; scale stays between `min` and MAX_SCALE. */
export function zoomAt(v: View, factor: number, px: number, py: number, min: number): View {
  const scale = Math.min(MAX_SCALE, Math.max(min, v.scale * factor));
  const k = scale / v.scale;
  return { scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
}
