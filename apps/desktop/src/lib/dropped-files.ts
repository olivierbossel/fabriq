import { drawingKind } from "./drawing-file";
import { documentFormat } from "./library/documents";

/**
 * Files dropped on the desktop app's window. Tauri's native drag-drop takes the drop before the web view, so the drop
 * areas listen to its event (paths and a position) instead of HTML5 `drop`, and read the bytes through the shell. Pure
 * helpers; the hook is `hooks/use-file-drop.ts`.
 */

/** The file name of a path (either separator). */
export function fileNameOf(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}

/** A browser File for dropped bytes, typed from the extension (as dropped files often are). */
export function toFile(path: string, bytes: Uint8Array): File {
  const name = fileNameOf(path);
  return new File([bytes as BlobPart], name, { type: documentFormat(name)?.mediaType ?? "" });
}

export interface DropZone {
  id: number;
  rect: { left: number; top: number; width: number; height: number };
}

/**
 * The drop area under a native drop position. Tauri reports it in physical pixels on Windows and Linux but in points on
 * macOS, so both readings are tried. Areas with no size (hidden) never match. When none contains the point, the
 * `fallback` area takes the drop (the window-wide drawing drop, given only when it accepts the dragged files); else,
 * when only one area is shown, it takes the drop (each screen has one drop area that covers its work area).
 */
export function dropTarget(zones: readonly DropZone[], x: number, y: number, pixelRatio: number, fallback: number | null = null): number | null {
  const shown = zones.filter((z) => z.rect.width > 0 && z.rect.height > 0);
  const inside = (z: DropZone, px: number, py: number) => px >= z.rect.left && px <= z.rect.left + z.rect.width && py >= z.rect.top && py <= z.rect.top + z.rect.height;
  const r = pixelRatio > 0 ? pixelRatio : 1;
  const hit = shown.find((z) => inside(z, x, y)) ?? shown.find((z) => inside(z, x / r, y / r));
  if (hit) return hit.id;
  if (fallback !== null) return fallback;
  return shown.length === 1 ? shown[0]!.id : null;
}

/** Whether dropped paths hold a drawing (by extension: dropped files often have no type). */
export function hasDrawing(paths: readonly string[]): boolean {
  return paths.some((p) => drawingKind(fileNameOf(p), "") !== null);
}

/** The first drawing among dropped files, or null. */
export function firstDrawing(files: readonly File[]): File | null {
  return files.find((f) => drawingKind(f.name, f.type) !== null) ?? null;
}
