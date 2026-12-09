import type { Build, CompanyProfile, Design, HandleRef, MaterialRef, Redistribution } from "@timbr/engine";
import { setCabinetWidth } from "@timbr/engine";
import { Redo2, Undo2, X } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { deleteSelection, settle } from "../../lib/editor/actions";
import { pushRecent, sameHandle } from "../../lib/editor/finish";
import { parentSelection, selectionMatcher, selectionMemory, selectionOfPath, type Selection } from "../../lib/editor/selection";
import { evaluate } from "../../lib/evaluate";
import { mm } from "../../lib/format";
import { ErrorBoundary } from "../ErrorBoundary";
import { InfoTip } from "../InfoTip";
import { Segmented } from "../Field";
import { IconButton } from "../shell/TopBar";
import { EditorContext, type EditorApi, type EditorTab } from "./context";
import { ElevationEditor } from "./ElevationEditor";
import { OptionCards } from "./OptionCards";
import { SidePanel } from "./SidePanel";
import { WarningsPanel } from "./WarningsPanel";

const Preview3D = lazy(() => import("../Preview3D"));

/** Below this width of the workspace (side 260 + elevation 380 + 3D 300 + handles) the 2D and 3D views share one pane with a switch instead of standing side by side. */
const COMPACT_PX = 980;

/**
 * The editing mode of the project screen (docs/scope/editor-ux.md): the cabinet menu or the selection's inspector on the
 * left, the front elevation as the editing surface in the middle (Interior, Fronts and Back tabs), the live 3D preview
 * (or the parts list) on the right with the checks, all sharing one selection. Panes are resizable; when the workspace is under ~980 px the
 * 2D and 3D views take turns in the middle pane.
 */
export function EditorWorkspace({ design, profile, build, current, onChange, undo, onClose, parts }: {
  design: Design;
  profile: CompanyProfile;
  build: Build;
  /** False while the design is invalid and `build` is the last valid one. */
  current: boolean;
  onChange: (next: Design) => void;
  undo: { canUndo: boolean; canRedo: boolean; onUndo: () => void; onRedo: () => void };
  onClose: () => void;
  /** The parts list, shown in the right pane instead of the 3D view on demand. */
  parts: ReactNode;
}) {
  const { t, intl } = useI18n();
  const [selection, setSelection] = useState<Selection>(() => ({ kind: "cabinet", ref: { cabinetId: design.cabinets[0]!.id } }));
  const [tab, setTabState] = useState<EditorTab>("interior");
  // The editor opens on the Interior tab, so with the fronts open in 3D.
  const [open, setOpen] = useState(true);
  const [ruler, setRuler] = useState(false);
  const [draft, setDraft] = useState<Design | null>(null);
  const [recentBoards, setRecentBoards] = useState<string[]>([]);
  const [recentHandles, setRecentHandles] = useState<HandleRef[]>([]);
  const [askWidth, setAskWidth] = useState<{ cabinetId: string; width: number } | null>(null);
  const [right, setRight] = useState<"3d" | "parts">("3d");
  const [single, setSingle] = useState<"2d" | "3d">("2d");
  const [hovered, setHovered] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setCompact((e?.contentRect.width ?? 2000) < COMPACT_PX));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Undo and redo bring back the selection that was active at that step (the history keeps each step's design object).
  const memory = useMemo(selectionMemory, []);
  const shownDesign = useRef(design);
  useEffect(() => {
    if (shownDesign.current !== design) {
      shownDesign.current = design;
      const before = memory.recall(design);
      if (before && before !== selection) {
        setSelection(before);
        return;
      }
    }
    memory.remember(design, selection);
  }, [design, selection, memory]);

  // A drag under way is shown from its own build, without a cutting plan (computed again once it is recorded).
  const shown = draft ?? design;
  const draftBuild = useMemo(() => (draft ? evaluate(draft, profile, false).build : null), [draft, profile]);
  const shownBuild = draftBuild ?? build;
  // After undo, a removal or a change elsewhere the selection may be gone: its nearest remaining ancestor takes over.
  const sel = useMemo(() => settle(shown, selection), [shown, selection]);
  const cabinetId = sel.ref.cabinetId;
  const cabinet = shownBuild.cabinets.find((c) => c.id === cabinetId) ?? shownBuild.cabinets[0]!;

  const setTab = useCallback((next: EditorTab) => {
    setTabState(next);
    // Interior work wants the fronts out of the way; front work wants them closed.
    if (next === "interior") setOpen(true);
    else setOpen(false);
  }, []);

  const apply = useCallback((next: Design, select?: Selection) => {
    setDraft(null);
    if (next !== design) onChange(next);
    if (select) setSelection(select);
  }, [design, onChange]);

  // A pointer drag under way in the elevation: Escape then cancels the drag instead of going up a level.
  const dragging = useRef(false);
  const draftRef = useRef<Design | null>(null);
  draftRef.current = draft;
  const commit = useCallback(() => {
    const d = draftRef.current;
    setDraft(null);
    if (d && d !== design) onChange(d);
  }, [design, onChange]);

  const changeWidth = useCallback((id: string, width: number) => {
    const cab = design.cabinets.find((c) => c.id === id);
    if (!cab || cab.width === width) return;
    if (cab.columns.length < 2) onChange(setCabinetWidth(design, id, width, "proportional", profile));
    else setAskWidth({ cabinetId: id, width });
  }, [design, onChange, profile]);

  const api: EditorApi = useMemo(() => ({
    design: shown,
    profile,
    build: shownBuild,
    cabinetId,
    selection: sel,
    select: setSelection,
    apply,
    preview: setDraft,
    commit,
    tab,
    setTab,
    changeWidth,
    recentBoards,
    recentHandles,
    rememberBoard: (m: MaterialRef) => setRecentBoards((r) => pushRecent(r, m.boardId)),
    rememberHandle: (h: HandleRef) => setRecentHandles((r) => pushRecent(r, h, 6, sameHandle)),
    hasGlass: profile.boards.some((b) => b.kind === "glass"),
    dragging,
  }), [shown, profile, shownBuild, cabinetId, sel, apply, commit, tab, setTab, changeWidth, recentBoards, recentHandles]);

  // Delete removes the selection, Escape goes up one level; both outside text fields, open dialogs and drags. Listened
  // to in the capture phase, before a dialog or popover closes on the same Escape and leaves the DOM.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dragging.current || e.defaultPrevented) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if (document.querySelector("[role=dialog]")) return;
      if (e.key === "Escape") {
        const up = parentSelection(design, sel);
        if (up) { setSelection(up); e.preventDefault(); }
      } else if ((e.key === "Delete" || e.key === "Backspace") && !e.metaKey && !e.ctrlKey) {
        const r = deleteSelection(design, sel, profile);
        if (r) { onChange(r.design); setSelection(r.select); e.preventDefault(); }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [design, sel, profile, onChange]);

  const isSelected = useMemo(() => selectionMatcher(shown, sel), [shown, sel]);
  const selectSource = useCallback((src: string) => {
    const s = selectionOfPath(design, src);
    if (s) setSelection(s);
  }, [design]);

  const preview3d = (
    <ErrorBoundary fallback={<p className="absolute inset-x-4 top-16 text-xs text-foreground" role="status">{t.preview3d.unavailable}</p>}>
      <Suspense fallback={<p className="absolute inset-x-4 top-16 text-xs text-muted-foreground" role="status">{t.preview3d.loading}</p>}>
        <Preview3D layout={shownBuild.layout} cabinets={shownBuild.cabinets} boards={profile.boards} activePart={hovered} onHoverPart={setHovered}
          onSelectSource={selectSource} isSelected={isSelected} focus={cabinetId} open={open} onOpenChange={setOpen}>
          <WarningsPanel design={design} build={build} onSelect={setSelection} />
        </Preview3D>
      </Suspense>
    </ErrorBoundary>
  );

  const elevation = (
    <section aria-label={t.ed.panes.view2d} className="canvas-grid relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 items-center gap-2 px-3 pt-3">
        <Tabs value={tab} onValueChange={(v) => setTab(v as EditorTab)} className="min-w-0">
          <TabsList aria-label={t.ed.tabs.label} className="floating h-9">
            <TabsTrigger value="interior">{t.ed.tabs.interior}</TabsTrigger>
            <TabsTrigger value="fronts">{t.ed.tabs.fronts}</TabsTrigger>
            <TabsTrigger value="back">{t.ed.tabs.back}</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex-1" />
        {compact && (
          <Segmented label={t.ed.panes.label} value={single} onChange={setSingle} className="floating"
            options={[{ value: "2d", label: t.ed.panes.view2d }, { value: "3d", label: t.ed.panes.view3d }]} />
        )}
        <Toggle pressed={ruler} onPressedChange={setRuler} size="sm" className="floating h-9 px-2.5 text-muted-foreground data-[state=on]:text-foreground">
          {t.ed.view.ruler}
        </Toggle>
      </div>
      <div className={cn("relative min-h-0 flex-1", !current && !draft && "opacity-60")}>
        <ElevationEditor cabinet={cabinet} ruler={ruler} />
      </div>
      {!current && !draft ? (
        <p className="shrink-0 truncate px-4 pb-2.5 text-2xs text-muted-foreground">{t.editor.lastValid}</p>
      ) : (
        <p className="flex shrink-0 items-center gap-0.5 px-4 pb-1.5 text-2xs text-muted-foreground">
          <span className="min-w-0 truncate">{t.ed.hint}</span>
          <InfoTip label={t.ed.hint}>{t.ed.hintTip}</InfoTip>
        </p>
      )}
    </section>
  );

  return (
    <EditorContext.Provider value={api}>
      <div ref={root} className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1 overflow-hidden rounded-xl border bg-card">
          <ResizablePanel id="side" defaultSize={300} minSize={260} maxSize={420} className="flex min-h-0 flex-col">
            <aside aria-label={t.ed.label} className="flex min-h-0 flex-1 flex-col">
              <div className="flex shrink-0 items-center gap-1 border-b border-border-soft px-2 py-1.5">
                <IconButton label={t.ed.undo} hint={`${t.ed.undo} (⌘Z)`} size="icon-sm" disabled={!undo.canUndo} onClick={undo.onUndo}><Undo2 /></IconButton>
                <IconButton label={t.ed.redo} hint={`${t.ed.redo} (⇧⌘Z)`} size="icon-sm" disabled={!undo.canRedo} onClick={undo.onRedo}><Redo2 /></IconButton>
                <div className="flex-1" />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button type="button" variant="ghost" size="sm" onClick={onClose} className="gap-1.5"><X />{t.ed.closeShort}</Button>
                  </TooltipTrigger>
                  <TooltipContent>{t.ed.close}</TooltipContent>
                </Tooltip>
              </div>
              <SidePanel cabinet={cabinet} />
            </aside>
          </ResizablePanel>
          <ResizableHandle />
          {compact ? (
            <ResizablePanel id="main" minSize={380} className="relative flex min-h-0 flex-col">
              {single === "2d" ? elevation : (
                <div className="relative min-h-0 flex-1">
                  {preview3d}
                  <div className="absolute top-3 right-44">
                    <Segmented label={t.ed.panes.label} value={single} onChange={setSingle} className="floating"
                      options={[{ value: "2d", label: t.ed.panes.view2d }, { value: "3d", label: t.ed.panes.view3d }]} />
                  </div>
                </div>
              )}
            </ResizablePanel>
          ) : (
            <>
              <ResizablePanel id="main" minSize={380} className="relative flex min-h-0 flex-col">{elevation}</ResizablePanel>
              <ResizableHandle />
              <ResizablePanel id="preview" defaultSize="38" minSize={300} className="relative flex min-h-0 flex-col">
                <div className="flex shrink-0 items-center gap-2 border-b border-border-soft px-3 py-1.5">
                  <Segmented label={t.ed.panes.label} value={right} onChange={setRight}
                    options={[{ value: "3d", label: t.ed.panes.view3d }, { value: "parts", label: t.ed.panes.parts }]} />
                  <p className="min-w-0 flex-1 truncate text-right text-xs text-muted-foreground tabular-nums">
                    {mm(cabinet.width, intl)} × {mm(cabinet.height, intl)} × {mm(cabinet.depth, intl)}
                  </p>
                </div>
                <div className="relative min-h-0 flex-1">
                  {right === "3d" ? preview3d : <div className="absolute inset-0 flex min-h-0 flex-col">{parts}</div>}
                </div>
              </ResizablePanel>
            </>
          )}
        </ResizablePanelGroup>
      </div>
      {askWidth && (
        <WidthDialog from={design.cabinets.find((c) => c.id === askWidth.cabinetId)?.width ?? 0} to={askWidth.width} onClose={() => setAskWidth(null)}
          onApply={(policy) => {
            onChange(setCabinetWidth(design, askWidth.cabinetId, askWidth.width, policy, profile));
            setAskWidth(null);
          }} />
      )}
    </EditorContext.Provider>
  );
}

/** How a cabinet with several columns takes a new width: every column in proportion, or the right-hand one alone. */
function WidthDialog({ from, to, onClose, onApply }: { from: number; to: number; onClose: () => void; onApply: (p: Redistribution) => void }) {
  const { t, intl } = useI18n();
  const [policy, setPolicy] = useState<Redistribution>("proportional");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.ed.width.title}</DialogTitle>
          <DialogDescription>{t.ed.width.from(mm(from, intl), mm(to, intl))} · {t.ed.width.hint}</DialogDescription>
        </DialogHeader>
        <OptionCards label={t.ed.width.title} value={policy} onChange={setPolicy} columns={2}
          options={[
            { value: "proportional", label: t.ed.width.proportional, picture: "width_proportional" },
            { value: "last", label: t.ed.width.last, picture: "width_last" },
          ]} />
        <p className="text-xs text-muted-foreground">{policy === "proportional" ? t.ed.width.proportionalHint : t.ed.width.lastHint}</p>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>{t.ed.width.cancel}</Button>
          <Button type="button" onClick={() => onApply(policy)}>{t.ed.width.apply}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
