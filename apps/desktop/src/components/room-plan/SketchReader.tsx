import { resolveRoute, runRoomIntake, type IntakeProgress, type RoomReading } from "@timbr/ai";
import { ROOM_PRESETS, type RoomPreset } from "@timbr/project-file";
import { PencilRuler, ScanText, Send } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";
import { useAiSettings } from "../../lib/ai-settings";
import { DrawingFileError, openDrawing, type OpenedDrawing, type PreparedDrawing } from "../../lib/drawing-file";
import { useNav } from "../../lib/nav";
import { platform } from "../../lib/platform";
import type { PlanUnit } from "../../lib/scene/plan-scene";
import { matchSpots } from "../../lib/scene/room-plan";
import { solvePlan } from "../../lib/scene/solve-plan";
import { ariaKeys, KEYMAP, useShortcuts } from "../../lib/shortcuts";
import { NoModel, PageSelect, Reading } from "../conversion/parts";
import { InfoTip } from "../InfoTip";
import { ScanViewer } from "../ScanViewer";
import { TipWithKeys } from "../shell/Keys";
import { RoomPlanDialog, type PlanDraft } from "./RoomPlanDialog";

/** The sketch beside the plan, with the page of a PDF. */
export function SketchPane({ drawing, label, error, children }: { drawing: PreparedDrawing | null; label: string; error?: string | null; children?: ReactNode }) {
  const { t } = useI18n();
  return (
    <section aria-label={label} className="canvas-grid relative min-h-0 min-w-0 flex-1 overflow-hidden">
      {drawing
        ? <div className="absolute inset-0"><ScanViewer src={drawing.url} width={drawing.width} height={drawing.height} alt={t.intake.scanAlt(drawing.fileName)} /></div>
        : <p className="absolute inset-x-4 top-1/2 text-center text-muted-foreground" role="status">{error ?? t.intake.opening}</p>}
      {children}
    </section>
  );
}

/** The sketch a plan was read from, kept with the project. */
export function KeptSketch({ projectId, sha }: { projectId: string; sha: string }) {
  const { t } = useI18n();
  const [drawing, setDrawing] = useState<PreparedDrawing | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void (async () => {
      const asset = (await platform.projects.listAssets(projectId)).find((a) => a.sha256 === sha);
      const opened = await openDrawing(new File([(await platform.projects.readAsset(projectId, sha)) as BlobPart], asset?.name ?? "sketch.png", { type: asset?.mediaType ?? "image/png" }));
      if (live && opened.kind === "image") setDrawing(opened.prepared);
    })().catch(() => live && setError(t.intake.unreadable(t.roomPlan.sketch)));
    return () => {
      live = false;
    };
  }, [projectId, sha]); // eslint-disable-line react-hooks/exhaustive-deps
  return <SketchPane drawing={drawing} label={t.roomPlan.sketch} error={error} />;
}

/**
 * Reading the sketch of a room (DESIGN.md: Scene, Room plan): the sketch first, with an instruction, then the plan window
 * beside it, where a correction reads it again. Nothing is sent before Read, and nothing changes in the scene before
 * "Use this room".
 */
export function SketchReader({ file, units, preset, checks, onUse, onByHand, onClose }: {
  file: File;
  units: readonly PlanUnit[];
  /** The type of room when the sketch does not say. */
  preset: RoomPreset;
  checks: NonNullable<Parameters<typeof RoomPlanDialog>[0]["checks"]>;
  onUse: (draft: PlanDraft, sketch: PreparedDrawing) => void;
  onByHand: () => void;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const r = t.roomPlan;
  const nav = useNav();
  const ai = useAiSettings();
  const route = resolveRoute(ai.settings, "drawing_intake", (id) => !!ai.keys[id]);
  const [opened, setOpened] = useState<OpenedDrawing | null>(null);
  const [drawing, setDrawing] = useState<PreparedDrawing | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [turning, setTurning] = useState(false);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const o = await openDrawing(file);
        const d = o.kind === "image" ? o.prepared : await o.render(1);
        if (!live) return;
        setOpened(o);
        setDrawing(d);
      } catch (e) {
        if (live) setFileError(e instanceof DrawingFileError && e.code === "unsupported" ? t.intake.unsupported(file.name) : t.intake.unreadable(file.name));
      }
    })();
    return () => {
      live = false;
      abort.current?.abort();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const turnTo = async (page: number) => {
    if (opened?.kind !== "pdf") return;
    setTurning(true);
    try {
      setDrawing(await opened.render(page));
    } catch {
      setFileError(t.intake.unreadable(file.name));
    } finally {
      setTurning(false);
    }
  };

  const [instruction, setInstruction] = useState("");
  const [correction, setCorrection] = useState("");
  const [reading, setReading] = useState<{ started: number; progress: IntakeProgress | null } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [result, setResult] = useState<{ key: number; reading: RoomReading; draft: PlanDraft } | null>(null);
  const canRead = ai.loaded && route.ok && !!drawing && !reading && !turning;
  const read = async () => {
    if (!canRead || !route.ok || !drawing) return;
    const controller = new AbortController();
    abort.current = controller;
    setFailure(null);
    setReading({ started: Date.now(), progress: null });
    const said = result ? correction.trim() : "";
    const a = await runRoomIntake({
      transport: platform.transport, provider: route.provider, model: route.route.model, image: drawing.image, width: drawing.width, height: drawing.height,
      roomTypes: ROOM_PRESETS.filter((p) => p !== "studio"), instructions: instruction, locale, signal: controller.signal,
      ...(result && said ? { previous: result.reading, correction: said } : {}),
      onProgress: (progress) => !controller.signal.aborted && setReading((s) => s && { ...s, progress }),
    });
    if (abort.current !== controller) return;
    abort.current = null;
    setReading(null);
    if (a.status === "ok") {
      const solved = solvePlan(a.value, drawing, preset);
      setResult((was) => ({ key: (was?.key ?? 0) + 1, reading: a.value, draft: { ...solved, plan: matchSpots(solved.plan, units) } }));
      setCorrection("");
    } else if (a.status !== "cancelled") setFailure(r.failed(a.status === "provider_error" ? a.error : r.noWall));
  };
  const stop = () => {
    abort.current?.abort();
    abort.current = null;
    setReading(null);
  };
  useShortcuts("tool", [
    { id: "plan.read", keys: KEYMAP.roomPlan.use, label: r.readStart, group: "tools", inDialog: true, noPalette: true, when: () => !result && canRead, run: () => void read() },
  ], r.scope);

  const status = (
    <>
      {reading && <Reading progress={reading.progress} started={reading.started} onCancel={stop} compact={false} />}
      {failure && !reading && <p role="alert" className="text-xs break-words text-foreground">{failure}</p>}
    </>
  );

  if (result && drawing) {
    return (
      <RoomPlanDialog key={result.key} start={result.draft} units={units} checks={checks} dirty onClose={onClose} onUse={(d) => onUse(d, drawing)} sketch={<SketchPane drawing={drawing} label={r.sketch} />}
        aside={(
          <section aria-label={r.correction} className="grid gap-2 border-b border-border-soft pb-4">
            <div className="flex items-center gap-1.5 text-xs font-medium">
              <label htmlFor="room-correction">{r.correction}</label>
              <InfoTip label={r.correction}>{r.correctionHint}</InfoTip>
            </div>
            <Textarea id="room-correction" rows={2} value={correction} disabled={!!reading} className="max-h-40 min-h-16 resize-none text-sm" onChange={(e) => setCorrection(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.shiftKey || e.metaKey || e.ctrlKey || e.nativeEvent.isComposing) return;
                e.preventDefault();
                if (correction.trim()) void read();
              }} />
            {!reading && <div><Button type="button" variant="outline" size="sm" disabled={!correction.trim() || !canRead} onClick={() => void read()}><Send />{r.readAgain}</Button></div>}
            {status}
          </section>
        )} />
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent closeLabel={r.cancel} className="flex h-[92vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(96vw,1600px)]" onInteractOutside={(e) => e.preventDefault()}
        // Without the instruction's field, the window itself: not the info tip, whose text would take the first Esc.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}>
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border-soft pr-12 pl-5">
          <DialogTitle className="min-w-0 truncate text-base">{r.sketch} · {file.name}</DialogTitle>
          <DialogDescription className="sr-only">{r.readHint}</DialogDescription>
          <InfoTip label={r.sketch}>{r.readHint}</InfoTip>
        </header>
        <div className="flex min-h-0 flex-1">
          <SketchPane drawing={drawing} label={r.sketch} error={fileError}>
            {opened?.kind === "pdf" && opened.pages > 1 && (
              <div className="floating absolute top-3 left-3 px-2.5 py-1.5"><PageSelect id="sketch-page" pages={opened.pages} page={drawing?.page ?? 1} disabled={turning || !!reading} onPage={(p) => void turnTo(p)} /></div>
            )}
          </SketchPane>
          <aside className="flex w-80 shrink-0 flex-col gap-4 overflow-auto border-l border-border-soft px-5 py-4">
            {ai.loaded && !route.ok ? (
              <NoModel reason={route} provider={ai.settings.providers.find((p) => p.id === route.route?.providerId)} onOpenModels={() => { onClose(); nav.openSettings("models"); }} />
            ) : (
              <>
                <div className="grid gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium">
                    <label htmlFor="room-instruction">{r.instruction}</label>
                    <InfoTip label={r.instruction}>{r.instructionHint}</InfoTip>
                  </div>
                  <Textarea id="room-instruction" autoFocus rows={5} value={instruction} disabled={!!reading} className="max-h-[40vh] min-h-28 resize-none text-sm" onChange={(e) => setInstruction(e.target.value)} />
                </div>
                {!reading && (
                  <div className="grid gap-1.5">
                    <Tooltip>
                      <TooltipTrigger asChild><Button type="button" disabled={!canRead} aria-keyshortcuts={ariaKeys(KEYMAP.roomPlan.use)} onClick={() => void read()}><ScanText />{failure ? r.readAgain : r.readStart}</Button></TooltipTrigger>
                      <TooltipContent><TipWithKeys label={failure ? r.readAgain : r.readStart} keys={KEYMAP.roomPlan.use} /></TooltipContent>
                    </Tooltip>
                    {route.ok && <p className="truncate text-2xs text-muted-foreground">{r.model(route.route.model)}</p>}
                  </div>
                )}
                {status}
              </>
            )}
            {!reading && <Button type="button" variant="ghost" className="mt-auto" onClick={onByHand}><PencilRuler />{r.byHand}</Button>}
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}
