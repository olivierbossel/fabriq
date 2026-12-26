import { packRules, resolveRoute, resolveTokens, runIntake, runRework, type IntakeExample, type TokenValue } from "@timbr/ai";
import { diffDesigns, MAX_RULE_LENGTH, type AnyDesignInput, type Build, type CompanyProfile, type DesignChange, type DesignInput } from "@timbr/engine";
import { ChevronLeft, ChevronRight, Crosshair, FileImage, GitCompareArrows, PencilLine, ScanText, ScrollText, Send, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { lazy, Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ContextMenuHost } from "../context-menu/ContextMenu";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { useAiSettings } from "../../lib/ai-settings";
import { commitConversion, type ConversionTarget } from "../../lib/conversion/commit";
import type { ConversionStart } from "../../lib/conversion/context";
import { isChanged, isPointed, pointOfSource, rowContent, rowOf, type PointTarget } from "../../lib/conversion/pointing";
import {
  canSend, compareBase, conversionReducer, currentVersion, earlierFeedback, firstInstructions, initialConversion, pendingSuggestions, versionOf, type RuleCard, type Version,
} from "../../lib/conversion/session";
import { CHECKS_UI } from "../../lib/features";
import { countUse, loadUsage, publishRuleChange, saveUsage, type RuleChange } from "../../lib/intake-rules";
import { packTexts } from "../../lib/rule-packs";
import { useProfile } from "../../lib/profile-context";
import type { Selection } from "../../lib/design-edit";
import { apart, tellApart } from "../../lib/editor/apart";
import { baseName, DrawingFileError, openDrawing, type OpenedDrawing, type PreparedDrawing } from "../../lib/drawing-file";
import { evaluate } from "../../lib/evaluate";
import { projectHistory } from "../../lib/history-store";
import { initHistory, canRedo, canUndo, record, redo, undo, type History } from "../../lib/history";
import { messageText, pathText } from "../../lib/labels";
import { exampleOf } from "../../lib/library/job-text";
import { pickExamples, workshopDesigns } from "../../lib/library/service";
import { useNav } from "../../lib/nav";
import { platform } from "../../lib/platform";
import { askToLeave } from "../../lib/leave";
import { saveDesign } from "../../lib/project-files";
import { requireFree } from "../../lib/project-names";
import { freshProjects } from "../../lib/workspace/service";
import { useProjects } from "../../lib/projects-context";
import type { FlatView } from "../../lib/session";
import { ariaKeys, KEYMAP, useShortcuts, type ShortcutDef } from "../../lib/shortcuts";
import { DesignEditor } from "../DesignEditor";
import { Elevation } from "../Elevation";
import { CabinetSelect } from "../CabinetSelect";
import { flatCaption, FlatSection } from "../FlatSection";
import { FurnitureElevation } from "../FurnitureElevation";
import { ErrorBoundary } from "../ErrorBoundary";
import { Segmented } from "../Field";
import { InfoTip } from "../InfoTip";
import { ScanViewer } from "../ScanViewer";
import { FLAT_VIEWS, nextView } from "../ViewSwitch";
import { Keys, TipWithKeys } from "../shell/Keys";
import { Failed, NoModel, PageSelect, Reading, type FailedReading } from "./parts";
import { ValidateDialog } from "./ValidateDialog";
import { TokenMarks, type TokenGroupView, TokenTextarea, useTokens } from "../profile/TokenTextarea";

const Preview3D = lazy(() => import("../Preview3D"));

/** Open dialogs and alert dialogs, in the order they were opened (portals append to the body). */
const OPEN_DIALOGS = "[role=dialog][data-state=open],[role=alertdialog][data-state=open]";
/** The workspace is the topmost layer: its keys work (not under its own dialogs, the palette or a menu). */
const onTop = () => {
  const open = document.querySelectorAll(OPEN_DIALOGS);
  return !!open[open.length - 1]?.hasAttribute("data-conversion") && !document.querySelector("[role=listbox][data-state=open],[role=menu][data-state=open]");
};

const mediaTypeOf = (f: File) => f.type || (f.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "application/octet-stream");

/**
 * The conversion workspace (DESIGN.md: Conversion workspace): a full-window layer with the drawing, the shown version as
 * a 3D model or a front view, and a rail to rework it with feedback (Rework) or by hand (Values). Every reading, round
 * and hand edit is a numbered version; Validate… stores the shown one into a project. Nothing is stored before.
 */
export default function ConversionWorkspace({ start, profile, onOpenModels, onVersions, flushOpenProject, onClose }: {
  start: ConversionStart;
  profile: CompanyProfile;
  onOpenModels: () => void;
  /** The number of versions, for "Start over?" when another drawing comes. */
  onVersions: (n: number) => void;
  /** Writes the open project's last change (before validating into it). */
  flushOpenProject: () => Promise<void>;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const tc = t.conversion;
  const ai = useAiSettings();
  const route = resolveRoute(ai.settings, "drawing_intake", (id) => !!ai.keys[id]);
  const nav = useNav();
  const projects = useProjects();

  const [s, dispatch] = useReducer(conversionReducer, start.restored ?? initialConversion);
  useEffect(() => onVersions(s.versions.length), [s.versions.length, onVersions]);
  const cur = currentVersion(s);
  const base = compareBase(s);

  /* The drawing ----------------------------------------------------------------------------------- */
  const [opened, setOpened] = useState<OpenedDrawing | null>(null);
  const [drawing, setDrawing] = useState<PreparedDrawing | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const o = await openDrawing(start.file);
        if (!live) return;
        setOpened(o);
        const d = o.kind === "image" ? o.prepared : await o.render(Math.min(start.page ?? 1, o.pages));
        if (live) setDrawing(d);
      } catch (e) {
        if (live) setFileError(e instanceof DrawingFileError && e.code === "unsupported" ? t.intake.unsupported(start.file.name) : t.intake.unreadable(start.file.name));
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
      abort.current?.abort();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const choosePage = async (page: number) => {
    if (opened?.kind !== "pdf") return;
    setLoading(true);
    try {
      setDrawing(await opened.render(page));
    } catch {
      setFileError(t.intake.unreadable(opened.fileName));
    } finally {
      setLoading(false);
    }
  };

  /* Reading and rework rounds --------------------------------------------------------------------- */
  const [failure, setFailure] = useState<FailedReading | null>(null);
  const examples = useRef<{ list: IntakeExample[]; titles: string[] | null; habits: AnyDesignInput[] } | null>(null);
  const loadExamples = async () => {
    if (examples.current) return examples.current;
    // Habits are learned from every reviewed past job, whether or not examples are shown.
    const habits = await workshopDesigns().catch(() => []);
    let out: { list: IntakeExample[]; titles: string[] | null; habits: AnyDesignInput[] } = { list: [], titles: null, habits };
    if (ai.settings.intakeExamples) {
      try {
        const jobs = await pickExamples(ai.settings, (id) => !!ai.keys[id], [start.origin?.projectName ?? "", baseName(start.file.name)].join(" "));
        const picked = jobs.flatMap((j) => { const e = exampleOf(j); return e ? [{ e, title: j.title }] : []; });
        out = { list: picked.map((x) => x.e), titles: picked.map((x) => x.title), habits };
      } catch {
        out = { list: [], titles: [], habits };
      }
    }
    examples.current = out;
    return out;
  };
  // The workshop's rules and those of its packs.
  const allRules = useMemo(() => [...profile.intakeRules, ...packRules(profile, packTexts(t))], [profile, t]);
  const reading = s.stage.kind === "reading";
  const ready = ai.loaded && route.ok && !!drawing && !loading;

  const read = async () => {
    if (!route.ok || !drawing || reading) return;
    const controller = new AbortController();
    abort.current = controller;
    const started = Date.now();
    setFailure(null);
    dispatch({ type: "reading", started, rework: false });
    const ex = await loadExamples();
    const r = await runIntake({
      ...(ex.list.length ? { examples: ex.list } : {}),
      habits: ex.habits,
      instructions: s.draft.feedback,
      transport: platform.transport, provider: route.provider, model: route.route.model, image: drawing.image, profile, signal: controller.signal, locale, packTexts: packTexts(t),
      onProgress: (progress) => !controller.signal.aborted && dispatch({ type: "progress", progress }),
    });
    if (abort.current !== controller) return;
    abort.current = null;
    if (r.status === "ok") {
      dispatch({ type: "read", design: r.design, notes: r.notes, uncertain: r.uncertain, ...(r.boxes ? { boxes: r.boxes } : {}), ...(r.rulesApplied ? { rulesApplied: r.rulesApplied } : {}), model: route.route.model, ms: Date.now() - started, at: Date.now() });
    } else {
      setFailure({ status: r.status, attempts: r.attempts.length, error: r.status === "provider_error" ? r.error : undefined, problems: r.status === "invalid" ? r.problems : undefined });
      dispatch(r.status === "cancelled" ? { type: "cancelled" } : { type: "failed", ...(r.status === "provider_error" ? { error: r.error } : { problems: r.problems }) });
    }
  };

  const send = async () => {
    const v = currentVersion(s);
    if (!route.ok || !drawing || !v || !canSend(s)) return;
    const controller = new AbortController();
    abort.current = controller;
    const started = Date.now();
    setFailure(null);
    dispatch({ type: "reading", started, rework: true });
    const ex = await loadExamples();
    const r = await runRework({
      ...(ex.list.length ? { examples: ex.list } : {}),
      habits: ex.habits,
      transport: platform.transport, provider: route.provider, model: route.route.model, image: drawing.image, profile, signal: controller.signal,
      onProgress: (progress) => !controller.signal.aborted && dispatch({ type: "progress", progress }),
      current: v.design, feedback: s.draft.feedback, pointed: s.draft.pointed, keep: v.locked, earlier: earlierFeedback(s), instructions: firstInstructions(s), locale, packTexts: packTexts(t),
    });
    if (abort.current !== controller) return;
    abort.current = null;
    if (r.status === "ok") {
      dispatch({
        type: "read", design: r.design, notes: r.notes, uncertain: r.uncertain, conflicts: r.conflicts, ...(r.boxes ? { boxes: r.boxes } : {}),
        ...(r.rulesApplied ? { rulesApplied: r.rulesApplied } : {}), ...(r.rule ? { rule: r.rule } : {}), ...(r.ruleConflict ? { ruleConflict: r.ruleConflict } : {}),
        model: route.route.model, ms: Date.now() - started, at: Date.now(),
      });
    } else {
      setFailure({ status: r.status, attempts: r.attempts.length, error: r.status === "provider_error" ? r.error : undefined, problems: r.status === "invalid" ? r.problems : undefined });
      dispatch(r.status === "cancelled" ? { type: "cancelled" } : { type: "failed", ...(r.status === "provider_error" ? { error: r.error } : { problems: r.problems }) });
    }
  };

  const cancel = () => {
    abort.current?.abort();
    abort.current = null;
    setFailure({ status: "cancelled", attempts: 0 });
    dispatch({ type: "cancelled" });
  };

  // The first reading waits for the person: instructions first, when there are any (and the page of a PDF).
  const multiPage = opened?.kind === "pdf" && opened.pages > 1;
  const canRead = ready && !cur && !reading;

  /* The shown version: hand edits, with undo inside the edit version -------------------------------- */
  const [hist, setHist] = useState<History<DesignInput> | null>(null);
  const history = hist && cur && hist.present === cur.design ? hist : cur ? initHistory(cur.design) : null;
  const edit = useCallback((next: DesignInput, h: History<DesignInput>) => {
    setHist(h);
    dispatch({ type: "edit", design: next, at: Date.now() });
  }, []);
  const undoEdit = () => { typedFrom.current = null; const h = history && undo(history); if (h && h !== history) edit(h.present, h); };
  const undoRef = useRef(undoEdit);
  undoRef.current = undoEdit;
  // As in Design: the wall units follow, and no cabinet ends up inside another one. A value being typed changes the
  // design at each key, so that waits until its field is left, from the design before the typing.
  const typedFrom = useRef<DesignInput | null>(null);
  const change = (next: DesignInput, key: string | null) => {
    if (!cur || !history) return;
    if (key !== null) {
      typedFrom.current ??= cur.design;
      return edit(next, record(history, next, key, Date.now()));
    }
    const r = apart(cur.design, next, profile);
    edit(r.design, record(history, r.design, null, Date.now()));
    tellApart(r, t, () => undoRef.current());
  };
  const settleTyped = () => {
    const from = typedFrom.current;
    typedFrom.current = null;
    if (!from || !cur || !history) return;
    const r = apart(from, cur.design, profile);
    if (r.design === cur.design) return;
    // Part of the typing's own step.
    edit(r.design, { ...history, present: r.design, lastKey: null });
    tellApart(r, t, () => undoRef.current());
  };
  const result = useMemo(() => (cur ? evaluate(cur.design, profile, false) : null), [cur, profile]);
  const lastValid = useRef<Build | null>(null);
  if (result?.build) lastValid.current = result.build;
  const build = result?.build ?? lastValid.current;
  const valid = !!result?.build;

  /* Model pane: view, pointing, compare ----------------------------------------------------------- */
  const [view, setView] = useState<"3d" | FlatView>("3d");
  const [selection, setSelection] = useState<Selection>({ cabinet: 0, column: 0, section: null });
  /** The face view shows the whole unit (default) or the selected cabinet. */
  const [whole, setWhole] = useState(true);
  // The cabinet pointed at in the open cabinet list.
  const [menuCabinet, setMenuCabinet] = useState<string | null>(null);
  const [rail, setRail] = useState<"rework" | "values">("rework");
  const alt = useRef(false);
  useEffect(() => {
    const on = (e: KeyboardEvent) => { alt.current = e.altKey; };
    window.addEventListener("keydown", on);
    window.addEventListener("keyup", on);
    window.addEventListener("pointerdown", on as unknown as EventListener);
    return () => {
      window.removeEventListener("keydown", on);
      window.removeEventListener("keyup", on);
      window.removeEventListener("pointerdown", on as unknown as EventListener);
    };
  }, []);
  const changes: DesignChange[] = useMemo(() => (cur && base ? diffDesigns(base.design, cur.design) : []), [cur, base]);
  const changed = useMemo(() => (s.compare ? changes.map((c) => c.path) : []), [s.compare, changes]);
  const pointedPaths = useMemo(() => s.draft.pointed.map((p) => p.path), [s.draft.pointed]);

  const pointLabel = (target: PointTarget): string => {
    const d = cur!.design;
    const cab = d.cabinets[target.cabinet]!;
    const name = cab.name || `${tc.cabinet} ${target.cabinet + 1}`;
    const rcab = build?.cabinets[target.cabinet];
    if (target.column === null) return tc.pointLabel.cabinet(name, cab.width, cab.height, cab.depth);
    const width = Math.round(rcab?.columns[target.column]?.width ?? 0);
    if (target.section === null) return tc.pointLabel.column(target.column + 1, name, width);
    const row = rowOf(d, target);
    const c = row ? rowContent(row) : null;
    const what = !c ? "" : [
      c.front ? tc.pointLabel.door : "",
      c.drawers ? tc.pointLabel.drawers(c.drawers) : "",
      c.shelves ? tc.pointLabel.shelves(c.shelves) : "",
      c.split ? tc.pointLabel.divided : "",
    ].filter(Boolean).join(", ") || tc.pointLabel.open;
    return tc.pointLabel.section(target.section + 1, target.column + 1, name, what);
  };
  const onSource = (src: string) => {
    if (!cur || !valid) return;
    const target = pointOfSource(cur.design, src);
    if (!target) return;
    if (s.pointMode || alt.current) {
      dispatch({ type: "point", part: { path: target.path, label: pointLabel(target) } });
      setRail("rework");
    } else {
      setSelection({ cabinet: target.cabinet, column: target.column ?? 0, section: target.column === null ? null : target.section });
    }
  };
  const isLit = (src: string) => !!cur && (isPointed(cur.design, src, pointedPaths) || isChanged(cur.design, src, changed));

  /* Discard and validate ------------------------------------------------------------------------- */
  const [discarding, setDiscarding] = useState(false);
  const [validating, setValidating] = useState(false);
  const discard = () => {
    if (s.versions.length === 0) return onClose();
    setDiscarding(true);
  };
  const canValidate = !!cur && valid && !reading;
  const askValidate = () => {
    if (!canValidate) return;
    setValidating(true);
  };
  const openId = nav.project?.id ?? null;
  const openSummary = openId ? projects.projects?.find((p) => p.id === openId) ?? null : null;
  const commit = async (target: ConversionTarget, unitName: string, keepRules: readonly number[] = []) => {
    const into = target.kind === "new" ? null : target.projectId;
    if (!cur || (openId && into !== openId && !(await askToLeave()))) return;
    for (const n of keepRules) await keepRule(n);
    // Use counts: every active rule was offered to this conversion; the kept version says which it followed.
    const active = allRules.filter((r) => r.enabled).map((r) => r.id);
    if (active.length) saveUsage(profile.id, countUse(loadUsage(profile.id), active, cur.rulesApplied ?? []));
    if (into && into === openId) await flushOpenProject();
    if (target.kind === "new") requireFree(await freshProjects(), target.name);
    const r = await commitConversion(
      { store: platform.projects, save: (id, design) => saveDesign(id, design, profile) },
      {
        target: target.kind === "new" ? { ...target, notes: tc.newNotes(start.file.name, cur.model ?? route.route?.model ?? "") } : target,
        session: s, kept: cur.n, page: drawing?.page,
        drawing: { name: start.file.name, mediaType: mediaTypeOf(start.file), bytes: new Uint8Array(await start.file.arrayBuffer()) },
        meubleName: unitName || baseName(start.file.name), profile,
      },
    );
    // The project opens again on its new design: one more change of its history.
    if (into) projectHistory(into).expected = "drawing";
    await projects.reload();
    toast.success(target.kind === "update" ? tc.toast.updated(r.meubleName) : target.kind === "new" ? tc.toast.created(r.projectName) : tc.toast.added(r.meubleName, r.projectName));
    if (r.apart.moved.length || r.apart.ended.length) tellApart(r.apart, t);
    nav.openProject({ id: r.projectId, step: "design", meuble: r.meubleId, opened: Date.now() });
    onClose();
  };

  /* Rule suggestions (DESIGN.md: Drawing rules) ---------------------------------------------------- */
  const { reload: reloadProfile } = useProfile();
  const [editingRule, setEditingRule] = useState<number | null>(null);
  const ruleText = (id: string | undefined) => allRules.find((r) => r.id === id)?.text;
  const tokens = useTokens(profile);
  const keepRule = async (n: number, text?: string) => {
    const card = versionOf(s, n)?.suggestion;
    if (!card || card.state !== "pending") return;
    const t2 = (text ?? card.text).trim();
    const change: RuleChange = t2
      ? { text: t2, ...(card.replaces ? { replaces: card.replaces } : {}), source: { fileName: start.file.name, version: n } }
      : card.conflict ? { disable: card.conflict } : {};
    try {
      await publishRuleChange(platform.profiles, change, t2 ? tc.rule.note(start.file.name, n) : tc.rule.offNote(card.conflict ?? "", start.file.name));
      await reloadProfile();
      dispatch({ type: "suggestion", n, state: "kept", ...(text !== undefined ? { text } : {}) });
      setEditingRule(null);
      toast.success(t2 ? tc.rule.added(t2) : tc.rule.turnedOff(card.conflict ?? ""));
    } catch (e) {
      toast.error(tc.rule.failed(e instanceof Error ? e.message : String(e)));
    }
  };
  const dismissRule = (n: number) => {
    dispatch({ type: "suggestion", n, state: "dismissed" });
    setEditingRule(null);
  };
  const pendingRules = pendingSuggestions(s);
  const lastPending = pendingRules[pendingRules.length - 1]?.n ?? null;

  /* Keys ------------------------------------------------------------------------------------------- */
  const km = KEYMAP.conversion;
  const stepBack = (move: typeof undo) => () => {
    const h = history && move(history);
    if (!h || h === history) return false;
    typedFrom.current = null;
    edit(h.present, h);
  };
  const keys: ShortcutDef[] = [
    { id: "conversion.undo", keys: KEYMAP.history.undo, label: t.history.undo, group: "edit", inFields: "applied", when: () => onTop() && !!cur && !reading, run: stepBack(undo) },
    { id: "conversion.redo", keys: KEYMAP.history.redo, label: t.history.redo, group: "edit", inFields: "applied", when: () => onTop() && !!cur && !reading, run: stepBack(redo) },
    { id: "conversion.read", keys: km.validate, label: tc.readDrawing, group: "tools", when: () => onTop() && canRead, run: () => void read() },
    { id: "conversion.validate", keys: km.validate, label: tc.keys.validate, group: "file", when: () => onTop() && canValidate, run: askValidate },
    { id: "conversion.compare", keys: km.compare, label: tc.keys.compare, group: "view", when: () => onTop() && !!cur, run: () => dispatch({ type: "compare" }) },
    { id: "conversion.point", keys: km.point, label: tc.keys.point, group: "tools", when: () => onTop() && !!cur, run: () => dispatch({ type: "pointMode" }) },
    { id: "conversion.view", keys: km.view, label: tc.keys.view, group: "view", when: onTop, run: () => setView((v) => (v === "3d" ? "front" : v === "top" ? "3d" : nextView(v))) },
    { id: "conversion.previous", keys: km.previous, label: tc.keys.previous, group: "view", onControls: true, when: () => onTop() && !reading, run: () => dispatch({ type: "step", by: -1 }) },
    { id: "conversion.next", keys: km.next, label: tc.keys.next, group: "view", onControls: true, when: () => onTop() && !reading, run: () => dispatch({ type: "step", by: 1 }) },
    { id: "conversion.rework", keys: km.reworkTab, label: tc.rework, group: "view", when: onTop, run: () => setRail("rework") },
    { id: "conversion.values", keys: km.valuesTab, label: tc.values, group: "view", when: onTop, run: () => setRail("values") },
    { id: "conversion.discard", keys: km.discard, label: tc.keys.discard, group: "file", when: onTop, run: discard },
    { id: "conversion.keepRule", keys: km.keepRule, label: tc.keys.keepRule, group: "tools", when: () => onTop() && lastPending !== null && editingRule === null, run: () => lastPending !== null && void keepRule(lastPending) },
    { id: "conversion.editRule", keys: km.editRule, label: tc.keys.editRule, group: "tools", when: () => onTop() && lastPending !== null && editingRule === null, run: () => { setRail("rework"); setEditingRule(lastPending); } },
    { id: "conversion.dismissRule", keys: km.dismissRule, label: tc.keys.dismissRule, group: "tools", when: () => onTop() && lastPending !== null && editingRule === null, run: () => lastPending !== null && dismissRule(lastPending) },
  ];
  useShortcuts("tool", keys, tc.keys.scope);

  const fileBase = baseName(start.file.name);
  const unitName = cur?.design.cabinets[0]?.name?.trim() || fileBase;

  /* Layout ----------------------------------------------------------------------------------------- */
  const versionChips = (
    <div className="flex min-w-0 items-center gap-1">
      <IconTip label={tc.previousVersion} keys={km.previous}>
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={tc.previousVersion} aria-keyshortcuts={ariaKeys(km.previous)}
          disabled={reading || !cur || s.versions[0]?.n === cur.n} onClick={() => dispatch({ type: "step", by: -1 })}><ChevronLeft /></Button>
      </IconTip>
      <div role="group" aria-label={tc.versions} className="flex h-9 min-w-0 items-center gap-0.5 overflow-x-auto rounded-lg bg-muted p-0.5 short:h-8">
        {s.versions.length === 0 && <span className="px-3 text-xs text-muted-foreground">{tc.noVersion}</span>}
        {s.versions.map((v) => (
          <Tooltip key={v.n}>
            <TooltipTrigger asChild>
              <button type="button" aria-pressed={v.n === s.current} disabled={reading} onClick={() => dispatch({ type: "open", n: v.n })}
                className={cn("flex h-8 shrink-0 items-center gap-1 rounded-md px-2.5 text-sm tabular-nums outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring short:h-7",
                  v.n === s.current ? "bg-card font-semibold text-foreground shadow-xs dark:bg-input" : "text-muted-foreground hover:text-foreground disabled:opacity-60")}>
                {v.by === "edit" && <PencilLine aria-hidden="true" className="size-3.5" />}v{v.n}
              </button>
            </TooltipTrigger>
            <TooltipContent>{tc.versionTip(v.n, versionBy(v, tc))}</TooltipContent>
          </Tooltip>
        ))}
      </div>
      <IconTip label={tc.nextVersion} keys={km.next}>
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={tc.nextVersion} aria-keyshortcuts={ariaKeys(km.next)}
          disabled={reading || !cur || s.versions[s.versions.length - 1]?.n === cur.n} onClick={() => dispatch({ type: "step", by: 1 })}><ChevronRight /></Button>
      </IconTip>
    </div>
  );

  const top = (
    <header data-tauri-drag-region="deep"
      className={cn("grid h-(--top-bar) shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(max-content,1fr)] items-center gap-4 border-b bg-card px-(--top-bar-space) select-none",
        "[&_[data-slot=button][data-size=default]]:h-9 [&_[data-slot=button][data-size=default]]:px-3.5 short:[&_[data-slot=button][data-size=default]]:h-8")}>
      <div className="flex min-w-0 items-center gap-2.5">
        <FileImage aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
        <DialogPrimitive.Title className="min-w-0 truncate text-lg font-semibold" data-tip-cut={start.file.name}>{start.file.name}</DialogPrimitive.Title>
        {start.origin && <Badge variant="outline" className="shrink-0 text-muted-foreground max-[1180px]:hidden">{tc.updating(start.origin.meubleName)}</Badge>}
      </div>
      {versionChips}
      <div className="flex items-center justify-end gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <Toggle variant="outline" size="sm" pressed={s.compare} disabled={!cur} onPressedChange={(on) => dispatch({ type: "compare", on })}
              aria-keyshortcuts={ariaKeys(km.compare)} className="h-9 shrink-0 px-3 data-[state=on]:border-highlight data-[state=on]:bg-primary-soft data-[state=on]:text-primary short:h-8">
              <GitCompareArrows />{tc.compare}
            </Toggle>
          </TooltipTrigger>
          <TooltipContent><TipWithKeys label={tc.compareHint} keys={km.compare} /></TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" className="shrink-0 text-muted-foreground" onClick={discard}>{tc.discard}</Button>
          </TooltipTrigger>
          <TooltipContent><TipWithKeys label={tc.discardHint} keys={km.discard} /></TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button className="shrink-0" aria-disabled={!canValidate || undefined} aria-keyshortcuts={ariaKeys(km.validate)} onClick={askValidate}
              data-disabled={!canValidate || undefined} >
              {tc.validate}
            </Button>
          </TooltipTrigger>
          <TooltipContent className="max-w-72">
            <TipWithKeys label={canValidate ? tc.validateHint : reading ? tc.validateWait : cur ? tc.validateBlocked : tc.noVersion} keys={km.validate} />
          </TooltipContent>
        </Tooltip>
      </div>
    </header>
  );

  const drawingPane = (
    <section aria-label={t.intake.scan} className="canvas-grid relative min-h-0 min-w-0 flex-1 overflow-hidden">
      {drawing ? (
        <>
          <div className="absolute inset-0"><ScanViewer src={drawing.url} width={drawing.width} height={drawing.height} alt={t.intake.scanAlt(drawing.fileName)} /></div>
          <p className="pointer-events-none absolute bottom-2.5 left-4 max-w-[calc(100%-2rem)] truncate text-2xs text-muted-foreground">{t.intake.pixels(drawing.width, drawing.height)}</p>
        </>
      ) : (
        <p className="absolute inset-x-4 top-1/2 text-center text-muted-foreground" role="status">{fileError ?? t.intake.opening}</p>
      )}
      {multiPage && opened?.kind === "pdf" && (
        <div className="floating absolute top-3 left-3 px-2.5 py-1.5">
          <PageSelect pages={opened.pages} page={drawing?.page ?? 1} disabled={loading || reading} onPage={(p) => void choosePage(p)} />
        </div>
      )}
    </section>
  );

  const pointToggle = (
    <Tooltip>
      <TooltipTrigger asChild>
        <Toggle size="sm" pressed={s.pointMode} disabled={!cur || !valid} onPressedChange={(on) => dispatch({ type: "pointMode", on })}
          aria-keyshortcuts={ariaKeys(km.point)} className="shrink-0 text-muted-foreground data-[state=on]:bg-primary-soft data-[state=on]:text-primary">
          <Crosshair />{tc.point}
        </Toggle>
      </TooltipTrigger>
      <TooltipContent className="max-w-72"><TipWithKeys label={tc.pointHint} keys={km.point} /></TooltipContent>
    </Tooltip>
  );
  const cabIndex = Math.min(selection.cabinet, Math.max(0, (build?.cabinets.length ?? 1) - 1));
  /** The cabinet drawn alone from the side or above; null: the whole furniture. */
  const flatCabinet = whole || (build?.cabinets.length ?? 0) < 2 ? null : build?.cabinets[cabIndex]?.id ?? null;
  const frontSources = useMemo(() => new Set(build ? build.parts.flatMap((p) => p.sources) : []), [build]);
  const lit = useMemo(() => new Set([...frontSources].filter((src) => isLit(src))), [frontSources, pointedPaths, changed, cur]); // eslint-disable-line react-hooks/exhaustive-deps

  const modelPane = (
    <section aria-label={tc.model} className={cn("@container/model canvas-grid relative min-h-0 min-w-0 flex-1 overflow-hidden border-l", s.pointMode && "cursor-crosshair [&_canvas]:cursor-crosshair")}>
      {build && cur ? (
        <div className={cn("absolute inset-0", !valid && "opacity-50")}>
          {view === "3d" ? (
            <ErrorBoundary fallback={<p className="absolute inset-x-4 top-16 text-xs text-foreground" role="status">{t.preview3d.unavailable}</p>}>
              <Suspense fallback={<p className="absolute inset-x-4 top-16 text-xs text-muted-foreground" role="status">{t.preview3d.loading}</p>}>
                <Preview3D layout={build.layout} cabinets={build.cabinets} boards={profile.boards} activePart={null} onHoverPart={() => {}}
                  onSelectSource={valid ? onSource : undefined} isSelected={isLit} />
              </Suspense>
            </ErrorBoundary>
          ) : view !== "front" ? (
            <div className="absolute inset-x-3 top-14 bottom-8">
              <FlatSection build={build} view={view} cabinetId={flatCabinet} cutId={build.cabinets[cabIndex]?.id} place={{ columnId: build.cabinets[cabIndex]?.columns[selection.column]?.id }}
                boards={profile.boards} highlight={isLit} litCabinet={menuCabinet} onHoverSource={() => {}} onPick={valid ? onSource : undefined} />
            </div>
          ) : whole || build.cabinets.length < 2 ? (
            <div className="absolute inset-x-3 top-14 bottom-8">
              <FurnitureElevation cabinets={build.cabinets} doorGap={profile.construction.doorGap} boards={profile.boards} highlight={isLit} litCabinet={menuCabinet} onHoverSource={() => {}}
                onPick={valid ? onSource : undefined} />
            </div>
          ) : build.cabinets[cabIndex] ? (
            <div className="absolute inset-x-3 top-14 bottom-8">
              <Elevation cabinet={build.cabinets[cabIndex]!} doorGap={profile.construction.doorGap} boards={profile.boards} highlight={lit} onHoverSource={() => {}}
                onSelectSource={valid ? onSource : undefined}
                selected={s.pointMode || rail !== "values" ? null : { column: selection.column, section: selection.section }} />
            </div>
          ) : null}
        </div>
      ) : (
        <p className="absolute inset-x-4 top-1/2 text-center text-muted-foreground" role="status">
          {reading ? t.intake.reading(s.stage.kind === "reading" ? s.stage.progress?.attempt ?? 1 : 1, 3) : tc.noVersion}
        </p>
      )}
      <div className="floating absolute top-3 left-3 flex max-w-[calc(100%-1.5rem)] items-center gap-1 p-1">
        <Segmented label={tc.view} value={view} onChange={setView} className="border-0"
          options={[{ value: "3d", label: tc.threeD, keys: km.view }, ...FLAT_VIEWS.map((v) => ({ value: v, label: t.views2d[v], keys: km.view }))]} />
        {pointToggle}
        {view !== "3d" && build && build.cabinets.length > 1 && (
          <CabinetSelect cabinets={build.cabinets} value={whole ? null : build.cabinets[cabIndex]?.id ?? null} onPoint={setMenuCabinet} className="border-0 dark:bg-transparent"
            onChange={(id) => { setWhole(id === null); if (id !== null) setSelection({ cabinet: build.cabinets.findIndex((c) => c.id === id), column: 0, section: null }); }} />
        )}
      </div>
      {s.pointMode && <p role="status" className="floating pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-primary">{tc.pointing}</p>}
      {s.compare && cur && <ChangeList base={base} changes={changes} />}
      {cur && !valid && <p className="absolute bottom-2.5 left-4 max-w-[calc(100%-2rem)] truncate text-2xs font-medium text-foreground">{tc.lastValid}</p>}
      {cur && valid && build && view !== "3d" && !s.compare && !s.pointMode && <p className="absolute bottom-2.5 left-4 text-2xs text-muted-foreground">{flatCaption(t, view, build, build.cabinets[cabIndex]?.id ?? null, tc.frontCaption)}</p>}
    </section>
  );

  const attention = valid && result?.build ? result.build.messages.filter((m) => m.level !== "info") : [];
  const blocking = attention.filter((m) => m.level === "blocking").length;
  const partCount = build ? build.parts.reduce((n, p) => n + p.quantity, 0) : 0;
  const footer = cur && (
    <section aria-label={t.project.build} className="flex items-center gap-2 border-t px-6 py-3">
      {!valid ? <p className="text-xs font-medium text-foreground">{tc.invalid}</p> : (
        <>
          <span className="mr-auto text-xs font-semibold text-muted-foreground">{tc.parts(partCount)}</span>
          {CHECKS_UI && <Badge variant={blocking ? "block" : attention.length ? "warn" : "outline"} className={cn(!attention.length && "text-muted-foreground")}
            data-tip={attention.map((m) => messageText(t, m)).join("\n")}>
            {blocking ? t.project.blocking(blocking) : attention.length ? t.project.warnings(attention.length) : t.project.noWarnings}
          </Badge>}
        </>
      )}
    </section>
  );

  const railPane = (
    <aside aria-label={tc.rework} className="@container flex min-h-0 w-[clamp(320px,30vw,460px)] shrink-0 flex-col overflow-hidden border-l bg-card">
      <Tabs value={rail} onValueChange={(v) => setRail(v as typeof rail)} className="min-h-0 flex-1 gap-0">
        <TabsList variant="line" className="h-11! w-full shrink-0 justify-start gap-1 border-b px-4 py-0 short:h-10!">
          <RailTab value="rework" label={tc.rework} keys={km.reworkTab} />
          <RailTab value="values" label={tc.values} keys={km.valuesTab} count={cur?.uncertain.length || undefined} />
        </TabsList>
        <TabsContent value="rework" className="flex min-h-0 flex-col">
          <Thread s={s} examples={examples.current?.titles ?? null} onOpen={(n) => !reading && dispatch({ type: "open", n })}
            rules={{ text: ruleText, values: tokens.values, label: tokens.label, groups: tokens.groups, editing: editingRule, last: lastPending, onKeep: (n, text) => void keepRule(n, text), onEdit: setEditingRule, onDismiss: dismissRule }} />
          <div className="grid shrink-0 gap-3 border-t bg-card px-5 py-4">
            {!ai.loaded ? null : !route.ok ? (
              <NoModel reason={route} provider={ai.settings.providers.find((p) => p.id === route.route?.providerId)} onOpenModels={onOpenModels} />
            ) : reading && s.stage.kind === "reading" ? (
              <Reading progress={s.stage.progress} started={s.stage.started} onCancel={cancel} compact={s.stage.rework} />
            ) : (
              <>
                {failure && <Failed result={failure} title={failure.status === "cancelled" ? undefined : cur ? tc.roundFailed : tc.firstFailed} />}
                {!cur ? (
                  <Instructions value={s.draft.feedback} disabled={!canRead} label={failure ? tc.readAgain : multiPage ? tc.readPage : tc.readDrawing}
                    hint={multiPage ? tc.readPageHint : tc.readDrawingHint} onText={(text) => dispatch({ type: "feedback", text })} onRead={() => void read()} />
                ) : (
                  <Composer s={s} disabled={!ready} onText={(text) => dispatch({ type: "feedback", text })}
                    onUnpoint={(path) => dispatch({ type: "unpoint", path })} onSend={() => void send()} pointToggle={pointToggle} />
                )}
              </>
            )}
          </div>
        </TabsContent>
        <TabsContent value="values" className="flex min-h-0 flex-col" onBlur={settleTyped}>
          {cur && history ? (
            <DesignEditor design={cur.design} resolved={valid && result?.build ? result.build.cabinets : null} messages={valid && result?.build ? result.build.messages : []}
              issues={result?.issues ?? []} boards={profile.boards} defaults={profile.construction} selection={{ ...selection, cabinet: cabIndex }} onSelect={setSelection}
              onChange={(next, key) => change(next, key)} status="draft" onPointCabinet={setMenuCabinet}
              undo={{
                canUndo: canUndo(history), canRedo: canRedo(history),
                onUndo: undoEdit,
                onRedo: () => { const h = redo(history); if (h !== history) edit(h.present, h); },
              }}
              guesses={{ paths: new Set(cur.uncertain), onConfirm: (path) => dispatch({ type: "confirm", path }) }} />
          ) : (
            <p className="px-6 py-4 text-xs text-muted-foreground">{tc.noVersion}</p>
          )}
        </TabsContent>
      </Tabs>
      {footer}
    </aside>
  );

  return (
    <DialogPrimitive.Root open modal>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content data-conversion aria-describedby={undefined} onOpenAutoFocus={(e) => e.preventDefault()}
          // Esc is the workspace's own key (Discard), so typing and inner layers keep it.
          onEscapeKeyDown={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}
          className="fixed inset-0 z-50 flex flex-col bg-background outline-none duration-150 ease-out data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none">
          {top}
          <div className="flex min-h-0 flex-1">
            {drawingPane}
            {modelPane}
            {railPane}
          </div>
          <AlertDialog open={discarding} onOpenChange={setDiscarding}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{tc.discardTitle}</AlertDialogTitle>
                <AlertDialogDescription>{tc.discardText(s.versions.length)}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{tc.keepWorking}</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => { abort.current?.abort(); onClose(); }}>{tc.discard}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <ValidateDialog open={validating} onOpenChange={setValidating} unitName={unitName} fileBase={fileBase} origin={start.origin}
            openProject={openSummary ? { id: openSummary.id, name: openSummary.name, customer: openSummary.customer } : null}
            projects={projects.projects ?? []} onConfirm={commit} rules={pendingRules.map(({ n, card }) => ({ n, text: card.text || tc.rule.offLabel(card.conflict ?? "", ruleText(card.conflict) ?? "") }))} />
          <ContextMenuHost />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function versionBy(v: Version, tc: ReturnType<typeof useI18n>["t"]["conversion"]): string {
  return v.by === "edit" ? tc.by.edit : v.basedOn === null ? tc.by.read : tc.by.rework;
}

function IconTip({ label, keys, children }: { label: string; keys: Parameters<typeof Keys>[0]["keys"]; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent><TipWithKeys label={label} keys={keys} /></TooltipContent>
    </Tooltip>
  );
}

function RailTab({ value, label, keys, count }: { value: string; label: string; keys: Parameters<typeof Keys>[0]["keys"]; count?: number | undefined }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <TabsTrigger value={value} aria-keyshortcuts={ariaKeys(keys)} className="h-full flex-none gap-1.5 px-2 text-sm after:bottom-[-1px]!">
          {label}
          {count ? <span className="rounded-full bg-muted px-1.5 text-2xs leading-5 font-medium text-muted-foreground tabular-nums">{count}</span> : null}
        </TabsTrigger>
      </TooltipTrigger>
      <TooltipContent><TipWithKeys label={label} keys={keys} /></TooltipContent>
    </Tooltip>
  );
}

/** A value of the design for a list of changes. */
function useValueText() {
  const { t, intl } = useI18n();
  return (v: unknown): string => {
    if (v === undefined || v === null) return "–";
    if (typeof v === "number") return new Intl.NumberFormat(intl, { maximumFractionDigits: 1 }).format(v);
    if (typeof v === "boolean") return v ? "✓" : "–";
    if (typeof v === "string") return v;
    if (Array.isArray(v)) return `[${v.length}]`;
    return t.conversion.added;
  };
}

/** Compare: the changes from the version the shown one was made from. */
function ChangeList({ base, changes }: { base: Version | null; changes: DesignChange[] }) {
  const { t } = useI18n();
  const tc = t.conversion;
  const text = useValueText();
  return (
    <section aria-label={base ? tc.changesFrom(base.n) : tc.compare}
      className="floating absolute bottom-3 left-3 grid max-h-[45%] w-[min(380px,calc(100%-1.5rem))] grid-rows-[auto_minmax(0,1fr)] overflow-hidden">
      <header className="flex items-center gap-2 border-b border-border-soft px-4 py-2.5">
        <GitCompareArrows aria-hidden="true" className="size-4 text-primary" />
        <h3 className="text-sm font-semibold">{base ? tc.changesFrom(base.n) : tc.firstVersion}</h3>
        {base && <span className="ml-auto text-xs text-muted-foreground tabular-nums">{tc.changes(changes.length)}</span>}
      </header>
      {base && (
        <ul className="overflow-auto px-4 py-2 text-xs">
          {changes.length === 0 && <li className="py-1 text-muted-foreground">{tc.noChange}</li>}
          {changes.map((c) => (
            <li key={c.path + c.kind} className="grid gap-0.5 border-b border-border-soft py-1.5 last:border-b-0">
              <span className="truncate text-muted-foreground" data-tip={c.path}>{pathText(t, c.path) || c.path}</span>
              <span className="font-medium tabular-nums">
                {c.kind === "added" ? tc.added : c.kind === "removed" ? tc.removed : <>{text(c.before)} <span className="text-faint">→</span> {text(c.after)}</>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The Rework tab's thread: every version, its feedback and pointed parts, the model's notes and what it changed. */
interface ThreadRules {
  text: (id: string | undefined) => string | undefined;
  /** The workshop's values, for the `{key}` references in a suggested rule. */
  values: ReadonlyMap<string, TokenValue>;
  label: (key: string) => string;
  groups: readonly TokenGroupView[];
  editing: number | null;
  /** The newest pending suggestion: the keys act on it. */
  last: number | null;
  onKeep: (n: number, text?: string) => void;
  onEdit: (n: number | null) => void;
  onDismiss: (n: number) => void;
}

function Thread({ s, examples, onOpen, rules }: { s: ReturnType<typeof conversionReducer>; examples: string[] | null; onOpen: (n: number) => void; rules: ThreadRules }) {
  const { t, intl } = useI18n();
  const tc = t.conversion;
  const text = useValueText();
  const end = useRef<HTMLLIElement>(null);
  const count = s.versions.length;
  // While a round runs, the feedback sent shows as the next version, pending.
  const pending = s.stage.kind === "reading" && (s.stage.rework || s.draft.feedback.trim()) ? s.draft : null;
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [count, !!pending]);
  const time = new Intl.DateTimeFormat(intl, { hour: "2-digit", minute: "2-digit" });
  if (count === 0 && !pending) return <div className="min-h-0 flex-1" />;
  return (
    <ol aria-label={tc.versions} className="grid min-h-0 flex-1 grid-cols-1 content-start gap-2 overflow-auto px-4 py-4">
      {s.versions.map((v) => {
        const from = versionOf(s, v.basedOn);
        const n = from ? diffDesigns(from.design, v.design).length : null;
        const shown = v.n === s.current;
        return (
          <li key={v.n} className="min-w-0">
            <button type="button" onClick={() => onOpen(v.n)} aria-current={shown || undefined}
              className={cn("grid w-full min-w-0 gap-2 rounded-lg border px-3.5 py-3 text-left outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                shown ? "border-highlight bg-primary-soft/60 ring-1 ring-highlight" : "border-transparent hover:bg-accent")}>
              <span className="flex items-center gap-2">
                <span className={cn("text-sm font-semibold tabular-nums", shown && "text-primary-ink")}>v{v.n}</span>
                <span className="text-xs text-muted-foreground">{versionBy(v, tc)}{from ? ` · v${from.n}` : ""}</span>
                <span className="ml-auto text-2xs text-muted-foreground tabular-nums">{time.format(v.at)}</span>
              </span>
              {v.feedback && <span className="text-sm whitespace-pre-wrap text-foreground">{v.feedback}</span>}
              {v.pointed && v.pointed.length > 0 && (
                <span className="flex min-w-0 flex-wrap gap-1">
                  {v.pointed.map((p) => <Badge key={p.path} variant="outline" className="max-w-full truncate font-normal"><Crosshair className="shrink-0" /><span className="truncate">{p.label}</span></Badge>)}
                </span>
              )}
              {v.notes.length > 0 && (
                <ul className="grid list-disc gap-0.5 pl-4 text-xs text-muted-foreground">{v.notes.map((x, i) => <li key={i}>{x}</li>)}</ul>
              )}
              {v.conflicts && v.conflicts.length > 0 && (
                <ul className="grid gap-0.5 text-xs text-foreground">
                  {v.conflicts.map((c) => (
                    <li key={c.path}>{c.kept ? tc.kept(pathText(t, c.path), text(c.value), text(c.proposed)) : tc.notKept(pathText(t, c.path), text(c.value))}</li>
                  ))}
                </ul>
              )}
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                {n !== null && <span className="tabular-nums">{tc.changes(n)}</span>}
                {v.uncertain.length > 0 && <span className="rounded-sm border border-dashed border-faint px-1.5 text-foreground">{tc.toCheck(v.uncertain.length)}</span>}
                {v.model && v.ms !== undefined && <span className="truncate">{tc.modelBy(v.model, Math.round(v.ms / 1000))}</span>}
              </span>
              {v.n === 1 && v.by === "ai" && examples && (
                <span className="text-2xs text-muted-foreground">{examples.length ? tc.examples(examples.join(", ")) : tc.noExamples}</span>
              )}
              {v.rulesApplied && v.rulesApplied.length > 0 && (
                <span className="text-2xs text-muted-foreground" data-tip={v.rulesApplied.map((id) => `${id} · ${rules.text(id) ?? ""}`).join("\n")}>{tc.rule.used(v.rulesApplied.length)}</span>
              )}
            </button>
            {v.suggestion && <RuleSuggestionCard n={v.n} card={v.suggestion} rules={rules} />}
          </li>
        );
      })}
      {pending && (
        <li aria-busy="true" className="grid min-w-0 gap-2 rounded-lg border border-dashed border-faint px-3.5 py-3">
          <span className="flex items-center gap-2">
            <span className="text-sm font-semibold text-muted-foreground tabular-nums">v{Math.max(0, ...s.versions.map((v) => v.n)) + 1}</span>
            <span className="text-xs text-muted-foreground">{count === 0 ? tc.by.read : tc.by.rework}{s.current ? ` · v${s.current}` : ""}</span>
          </span>
          {pending.feedback.trim() && <span className="text-sm whitespace-pre-wrap text-foreground">{pending.feedback.trim()}</span>}
          {pending.pointed.length > 0 && (
            <span className="flex min-w-0 flex-wrap gap-1">
              {pending.pointed.map((p) => <Badge key={p.path} variant="outline" className="max-w-full truncate font-normal"><Crosshair className="shrink-0" /><span className="truncate">{p.label}</span></Badge>)}
            </span>
          )}
        </li>
      )}
      <li ref={end} aria-hidden="true" />
    </ol>
  );
}

/** Feedback for the next round: the pointed parts as chips, the text (↵ sends, ⇧↵ a new line), Send. */
/** Before the first reading: what the person wants the model to know, then Read. Both are kept while a reading fails. */
function Instructions({ value, disabled, label, hint, onText, onRead }: {
  value: string;
  disabled: boolean;
  label: string;
  hint: string;
  onText: (text: string) => void;
  onRead: () => void;
}) {
  const tc = useI18n().t.conversion;
  return (
    <div className="grid gap-2">
      <div className="flex items-center gap-1 text-sm font-medium">
        <label htmlFor="conversion-instructions">{tc.instructions}</label>
        <InfoTip label={tc.instructions}>{tc.instructionsHint}</InfoTip>
      </div>
      {/* Enter is a new line here: these are often several sentences. */}
      <Textarea id="conversion-instructions" autoFocus rows={6} value={value} placeholder={tc.instructionsPlaceholder} className="max-h-[40vh] min-h-32 resize-none text-sm"
        onChange={(e) => onText(e.target.value)} />
      <div className="flex justify-end">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button disabled={disabled} onClick={onRead} aria-keyshortcuts={ariaKeys(KEYMAP.conversion.validate)}><ScanText />{label}</Button>
          </TooltipTrigger>
          <TooltipContent><TipWithKeys label={hint} keys={KEYMAP.conversion.validate} /></TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}

function Composer({ s, disabled, onText, onUnpoint, onSend, pointToggle }: {
  s: ReturnType<typeof conversionReducer>;
  disabled: boolean;
  onText: (text: string) => void;
  onUnpoint: (path: string) => void;
  onSend: () => void;
  pointToggle: ReactNode;
}) {
  const { t } = useI18n();
  const tc = t.conversion;
  const ok = canSend(s) && !disabled;
  return (
    <div className="grid gap-2">
      <label htmlFor="conversion-feedback" className="sr-only">{tc.feedback}</label>
      {s.draft.pointed.length > 0 && (
        <ul className="flex flex-wrap gap-1" aria-label={tc.point}>
          {s.draft.pointed.map((p) => (
            <li key={p.path}>
              <Badge variant="outline" className="max-w-full gap-1 border-highlight bg-primary-soft pr-0.5 font-normal text-primary-ink">
                <Crosshair /><span className="truncate">{p.label}</span>
                <button type="button" aria-label={tc.unpoint(p.label)} onClick={() => onUnpoint(p.path)}
                  className="grid size-5 place-items-center rounded-full hover:bg-primary/15"><X className="size-3" /></button>
              </Badge>
            </li>
          ))}
        </ul>
      )}
      <Textarea id="conversion-feedback" rows={3} value={s.draft.feedback} placeholder={tc.feedbackPlaceholder} className="min-h-20 resize-none text-sm"
        onChange={(e) => onText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (ok) onSend();
          }
        }} />
      <div className="flex items-center gap-2">
        {pointToggle}
        <span className="ml-auto truncate text-2xs text-muted-foreground max-[1180px]:hidden">{tc.feedbackKeys}</span>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="sm" disabled={!ok} onClick={onSend} className="shrink-0"><Send />{tc.send}</Button>
          </TooltipTrigger>
          <TooltipContent><TipWithKeys label={tc.sendHint} keys="enter" /></TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}

/**
 * A rule the model proposed from a correction (DESIGN.md: Drawing rules): Keep adds it to the workshop's rules (a new
 * profile version), Edit changes its words first, Dismiss drops it. Only the conflict, with no new rule: Keep turns the
 * rule that went against the correction off.
 */
function RuleSuggestionCard({ n, card, rules }: { n: number; card: RuleCard; rules: ThreadRules }) {
  const { t } = useI18n();
  const tc = t.conversion;
  const km = KEYMAP.conversion;
  const editing = rules.editing === n;
  const [draft, setDraft] = useState(card.text);
  useEffect(() => { if (editing) setDraft(card.text); }, [editing, card.text]);
  const keys = rules.last === n;
  const replaced = card.replaces ? rules.text(card.replaces) : undefined;
  const against = card.conflict ? rules.text(card.conflict) : undefined;
  if (card.state !== "pending") {
    return (
      <p className="mt-1 flex items-center gap-1.5 px-3.5 text-2xs text-muted-foreground">
        <ScrollText className="size-3 shrink-0" />
        <span className="truncate">{card.state === "kept" ? tc.rule.keptState(card.text || card.conflict || "") : tc.rule.dismissedState}</span>
      </p>
    );
  }
  return (
    <div role="group" aria-label={tc.rule.title} className="mt-1.5 grid gap-2 rounded-lg border border-highlight/60 bg-primary-soft/40 px-3.5 py-3">
      <span className="flex items-center gap-1.5 text-xs font-medium text-primary-ink">
        <ScrollText className="size-3.5 shrink-0" />
        {card.text ? tc.rule.title : tc.rule.conflictTitle}
        <InfoTip label={tc.rule.title}>{tc.rule.hint}</InfoTip>
      </span>
      {editing ? (
        <TokenTextarea ariaLabel={tc.rule.title} value={draft} autoFocus className="[&_textarea]:bg-card" maxLength={MAX_RULE_LENGTH}
          values={rules.values} label={rules.label} groups={rules.groups} onChange={setDraft}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && draft.trim()) { e.preventDefault(); rules.onKeep(n, draft); }
            if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); rules.onEdit(null); }
          }} />
      ) : card.text ? (
        <span className="grid gap-0.5">
          <span className="text-sm text-foreground"><TokenMarks text={card.text} values={rules.values} label={rules.label} /></span>
          {/\{[a-z]/.test(card.text) && <span className="text-xs text-muted-foreground">→ {resolveTokens(card.text, rules.values)}</span>}
        </span>
      ) : null}
      {card.replaces && replaced && <span className="text-xs text-muted-foreground">{tc.rule.replaces(card.replaces, replaced)}</span>}
      {card.conflict && against && <span className="text-xs text-foreground">{tc.rule.conflict(card.conflict, against)}</span>}
      <span className="flex flex-wrap items-center gap-1.5">
        {editing ? (
          <>
            <Button size="sm" disabled={!draft.trim()} onClick={() => rules.onKeep(n, draft)}>{tc.rule.save}</Button>
            <Button size="sm" variant="ghost" onClick={() => rules.onEdit(null)}>{tc.rule.cancel}</Button>
          </>
        ) : (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="sm" onClick={() => rules.onKeep(n)}>{card.text ? tc.rule.keep : tc.rule.turnOff}</Button>
              </TooltipTrigger>
              <TooltipContent>{keys ? <TipWithKeys label={card.text ? tc.rule.keepHint : tc.rule.turnOffHint} keys={km.keepRule} /> : card.text ? tc.rule.keepHint : tc.rule.turnOffHint}</TooltipContent>
            </Tooltip>
            {card.text && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button size="sm" variant="outline" onClick={() => rules.onEdit(n)}>{tc.rule.edit}</Button>
                </TooltipTrigger>
                <TooltipContent>{keys ? <TipWithKeys label={tc.rule.editHint} keys={km.editRule} /> : tc.rule.editHint}</TooltipContent>
              </Tooltip>
            )}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="sm" variant="ghost" onClick={() => rules.onDismiss(n)}>{tc.rule.dismiss}</Button>
              </TooltipTrigger>
              <TooltipContent>{keys ? <TipWithKeys label={tc.rule.dismissHint} keys={km.dismissRule} /> : tc.rule.dismissHint}</TooltipContent>
            </Tooltip>
          </>
        )}
      </span>
    </div>
  );
}
