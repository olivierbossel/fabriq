import type { CompanyProfile } from "@timbr/engine";
import { FileUp } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useFilePicker } from "@/hooks/use-file-picker";
import { useGlobalDrawingDrop } from "@/hooks/use-global-drawing-drop";
import { useI18n } from "../../i18n";
import { ConversionContext, type ConversionApi, type ConversionOrigin, type ConversionStart, type RoomDrop } from "../../lib/conversion/context";
import { ACCEPT, drawingKind } from "../../lib/drawing-file";
import { platform } from "../../lib/platform";
import { usePendingSave } from "../../lib/pending-saves";
import { KEYMAP, useShortcuts } from "../../lib/shortcuts";

// The workspace loads on first use (with the AI request code).
const ConversionWorkspace = lazy(() => import("./ConversionWorkspace"));

/**
 * Drawing conversion for the whole window (DESIGN.md: Drop anywhere, Conversion workspace): a drawing dropped outside
 * the drop areas, Convert a drawing… (⇧⌘O, the File menu, the palette) or a meuble's Rework with AI opens the workspace
 * over everything. A new drawing while a conversion has versions asks before starting over.
 */
export function ConversionProvider({ profile, onOpenModels, children }: {
  profile: CompanyProfile | null;
  onOpenModels: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const [current, setCurrent] = useState<{ start: ConversionStart; key: number } | null>(null);
  const [asking, setAsking] = useState<ConversionStart | null>(null);
  const keyRef = useRef(0);
  /** Versions of the open conversion (a new drawing asks before replacing them). */
  const versions = useRef(0);
  const flush = useRef<(() => Promise<void>) | null>(null);
  const openRef = useRef(false);
  openRef.current = current !== null;
  // Its versions are only kept once validated.
  usePendingSave(async () => (openRef.current ? "conversion" : null));

  const begin = useCallback((s: ConversionStart) => {
    versions.current = s.restored?.versions.length ?? 0;
    setCurrent({ start: s, key: ++keyRef.current });
  }, []);
  const start = useCallback((s: ConversionStart) => {
    if (openRef.current && versions.current > 0) setAsking(s);
    else begin(s);
  }, [begin]);

  // Convert a drawing… and Replace drawing…: the system's file chooser (the key and the File menu may both fire).
  const origin = useRef<ConversionOrigin | undefined>(undefined);
  const picker = useFilePicker(ACCEPT, false, (files) => {
    const f = files[0];
    if (!f) return;
    if (!drawingKind(f.name, f.type)) return void toast.error(t.conversion.unsupported(f.name));
    start({ file: f, origin: origin.current });
  });
  const lastChoose = useRef(0);
  const pickerOpen = picker.open;
  const choose = useCallback((o?: ConversionOrigin) => {
    const now = Date.now();
    if (now - lastChoose.current < 400) return;
    lastChoose.current = now;
    origin.current = o;
    pickerOpen();
  }, [pickerOpen]);

  useEffect(() => platform.textureBrowser.onOverlayCommand((c) => {
    if (c.action === "convert") choose();
  }), [choose]);

  useShortcuts("global", [
    { id: "convert", keys: KEYMAP.global.convert, label: t.conversion.keys.convert, group: "file", inDialog: true, run: () => choose() },
  ], t.keys.scopes.global);

  // A drawing dropped outside every drop area: the room's sketch on the Scene step, else a piece of furniture.
  const [roomDrop, setRoom] = useState<{ drop: RoomDrop } | null>(null);
  const setRoomDrop = useCallback((drop: RoomDrop | null) => setRoom(drop && { drop }), []);
  const room = current === null ? roomDrop?.drop ?? null : null;
  const over = useGlobalDrawingDrop({ disabled: !profile, onDrawing: (file) => {
    if (typeof room === "function") room(file);
    else if (room === null) start({ file });
  } });

  const setFlush = useCallback((f: (() => Promise<void>) | null) => {
    flush.current = f;
  }, []);
  const api = useMemo<ConversionApi>(() => ({ start, choose, open: current !== null, setFlush, setRoomDrop }), [start, choose, current, setFlush, setRoomDrop]);

  return (
    <ConversionContext.Provider value={api}>
      {children}
      {picker.input}
      {over && room !== "busy" && <DropVeil room={room !== null} />}
      {current && profile && (
        <Suspense fallback={null}>
          <ConversionWorkspace key={current.key} start={current.start} profile={profile} onOpenModels={onOpenModels}
            onVersions={(n) => { versions.current = n; }}
            flushOpenProject={() => flush.current?.() ?? Promise.resolve()}
            onClose={() => { setCurrent(null); versions.current = 0; }} />
        </Suspense>
      )}
      <AlertDialog open={asking !== null} onOpenChange={(v) => !v && setAsking(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{asking ? t.conversion.startOver(asking.file.name) : ""}</AlertDialogTitle>
            <AlertDialogDescription>{t.conversion.startOverText}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.conversion.keepWorking}</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (asking) begin(asking); setAsking(null); }}>{t.conversion.startOverConfirm}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConversionContext.Provider>
  );
}

/** While a drawing is dragged over the window outside any drop area that takes it. */
function DropVeil({ room }: { room: boolean }) {
  const { t } = useI18n();
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[70] grid place-items-center bg-background/60 p-3 duration-100 animate-in fade-in-0 motion-reduce:animate-none dark:bg-background/70">
      <div className="grid size-full place-items-center rounded-xl border-2 border-dashed border-highlight bg-primary-soft/70">
        <div className="grid justify-items-center gap-2 text-center">
          <FileUp className="size-7 text-primary" />
          <p className="text-lg font-semibold text-primary">{room ? t.roomPlan.drop : t.conversion.veil}</p>
          <p className="text-sm text-muted-foreground">{room ? t.roomPlan.dropHint : t.conversion.veilHint}</p>
        </div>
      </div>
    </div>
  );
}
