import type { DrawingBoxes } from "@timbr/ai";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n";
import { openDrawing, type PreparedDrawing } from "../lib/drawing-file";
import type { ProjectAsset } from "../lib/projects";
import { ScanViewer } from "./ScanViewer";

/**
 * The project's source drawing (kept by intake), in the scan viewer: an image as it is, a PDF by the page that was read
 * (its first by default). With `boxes`, each cabinet's place in the drawing answers the pointer: the one pointed at, or
 * `lit` from elsewhere, is outlined.
 */
export function SourceView({ asset, read, page = 1, boxes, lit, onHoverBox }: {
  asset: ProjectAsset;
  read: (sha256: string) => Promise<Uint8Array>;
  page?: number;
  /** Where each cabinet is drawn, by id (thousandths of the image). */
  boxes?: DrawingBoxes | undefined;
  lit?: string | null;
  onHoverBox?: (id: string | null) => void;
}) {
  const { t } = useI18n();
  const [drawing, setDrawing] = useState<PreparedDrawing | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    setDrawing(null);
    setFailed(false);
    (async () => {
      const bytes = await read(asset.sha256);
      const opened = await openDrawing(new File([bytes as BlobPart], asset.name, { type: asset.mediaType }));
      const prepared = opened.kind === "image" ? opened.prepared : await opened.render(Math.min(page, opened.pages));
      if (live) setDrawing(prepared);
    })().catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [asset.sha256, asset.name, asset.mediaType, read, page]);

  if (failed) return <p className="px-6 py-4 text-xs font-medium text-foreground" role="alert">{t.files.source.unreadable(asset.name)}</p>;
  return (
    <div className="canvas-grid relative min-h-0 flex-1 overflow-hidden border-t border-border-soft">
      {drawing && <ScanViewer src={drawing.url} width={drawing.width} height={drawing.height} alt={t.files.source.alt(asset.name)}
        overlay={boxes ? (scale) => Object.entries(boxes).map(([id, [l, top, r, b]]) => (
          <div key={id} onPointerEnter={() => onHoverBox?.(id)} onPointerLeave={() => onHoverBox?.(null)}
            className={cn("pointer-events-auto absolute rounded-[2px] border-solid transition-colors", lit === id ? "border-highlight bg-primary-soft/50" : "border-transparent")}
            style={{ left: `${l / 10}%`, top: `${top / 10}%`, width: `${(r - l) / 10}%`, height: `${(b - top) / 10}%`, borderWidth: 2 / scale }} />
        )) : undefined} />}
      <p className="pointer-events-none absolute bottom-2.5 left-4 max-w-[calc(100%-2rem)] truncate text-2xs text-muted-foreground">{t.files.source.caption(asset.name)}</p>
    </div>
  );
}
