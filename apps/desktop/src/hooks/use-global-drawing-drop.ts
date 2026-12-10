import { useEffect, useRef, useState } from "react";
import { firstDrawing, hasDrawing } from "../lib/dropped-files";
import { platform } from "../lib/platform";
import { useNativeFileDrop } from "./use-file-drop";

/** MIME types of HTML5 drag items that may be drawings (an empty type is decided at the drop, by the file name). */
const DRAWING_TYPES = new Set(["", "image/png", "image/jpeg", "image/webp", "application/pdf"]);

function mayHoldDrawing(dt: DataTransfer | null): boolean {
  if (!dt || !dt.types.includes("Files")) return false;
  const items = [...dt.items].filter((i) => i.kind === "file");
  return items.length === 0 || items.some((i) => DRAWING_TYPES.has(i.type));
}

/**
 * A drawing dropped anywhere on the window outside a drop area that takes it (DESIGN.md: Drop anywhere). In the
 * desktop app it is the fallback of the native drop areas; in the browser preview it listens on the window and leaves
 * the events a drop area already handled. Returns whether a drawing is dragged over the window, for the veil.
 */
export function useGlobalDrawingDrop({ disabled = false, onDrawing }: { disabled?: boolean; onDrawing: (file: File) => void }): boolean {
  const body = useRef<HTMLElement | null>(typeof document === "undefined" ? null : document.body);
  const latest = useRef(onDrawing);
  latest.current = onDrawing;
  const nativeOver = useNativeFileDrop(body, {
    disabled,
    fallback: { accept: hasDrawing },
    onFiles: (files) => {
      const f = firstDrawing(files);
      if (f) latest.current(f);
    },
  });

  const [htmlOver, setHtmlOver] = useState(false);
  useEffect(() => {
    if (platform.drops.native || disabled) return;
    let depth = 0;
    const over = (e: DragEvent) => {
      if (e.defaultPrevented || !mayHoldDrawing(e.dataTransfer)) return setHtmlOver(false);
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
      setHtmlOver(true);
    };
    const enter = () => { depth++; };
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) setHtmlOver(false);
    };
    const drop = (e: DragEvent) => {
      depth = 0;
      setHtmlOver(false);
      if (e.defaultPrevented) return;
      e.preventDefault();
      const f = firstDrawing([...(e.dataTransfer?.files ?? [])]);
      if (f) latest.current(f);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
      setHtmlOver(false);
    };
  }, [disabled]);

  return nativeOver || htmlOver;
}
