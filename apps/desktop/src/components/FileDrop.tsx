import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Accepts dropped files over its whole area and shows a drop outline (DESIGN.md: drawing intake drop area). */
export function FileDrop({ disabled, onFiles, label, children, className }: {
  disabled?: boolean;
  onFiles: (files: File[]) => void;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const [over, setOver] = useState(false);
  return (
    <div className={cn("relative min-h-0 rounded-xl transition-colors", over && "bg-primary-soft ring-2 ring-highlight ring-offset-4 ring-offset-background", className)}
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
