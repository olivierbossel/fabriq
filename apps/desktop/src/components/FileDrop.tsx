import { useRef, useState, type ReactNode } from "react";
import { useNativeFileDrop } from "@/hooks/use-file-drop";
import { cn } from "@/lib/utils";

/**
 * Accepts dropped files over its whole area and shows a drop outline (DESIGN.md: drawing intake drop area): HTML5 drops
 * in the browser preview, Tauri's native drops in the desktop app.
 */
export function FileDrop({ disabled, onFiles, label, children, className }: {
  disabled?: boolean;
  onFiles: (files: File[]) => void;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const [htmlOver, setOver] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const nativeOver = useNativeFileDrop(box, { disabled, onFiles });
  const over = htmlOver || nativeOver;
  return (
    <div ref={box} className={cn("relative min-h-0 rounded-xl transition-colors", over && "bg-primary-soft ring-2 ring-highlight ring-offset-4 ring-offset-background", className)}
      onDragOver={(e) => { if (disabled || !e.dataTransfer.types.includes("Files")) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; setOver(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const files = [...e.dataTransfer.files];
        if (files.length && !disabled) onFiles(files);
      }}>
      {children}
      {over && (
        <p className="pointer-events-none absolute inset-x-0 bottom-4 mx-auto w-fit rounded-lg bg-card px-3 py-1.5 text-xs font-medium shadow-sm" role="status">{label}</p>
      )}
    </div>
  );
}
