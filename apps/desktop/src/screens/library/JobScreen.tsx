import type { IntakeProblem, IntakeProgress } from "@timbr/ai";
import { pathExists } from "@timbr/ai";
import type { CompanyProfile, DesignInput } from "@timbr/engine";
import { Box, FilePlus2, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { DesignEditor, GuessTag } from "../../components/DesignEditor";
import { Elevation } from "../../components/Elevation";
import { NumberField, SelectField, TextField, type Guess } from "../../components/Field";
import { ScanViewer } from "../../components/ScanViewer";
import { SimilarList } from "../../components/SimilarJobs";
import { useSimilarJobs } from "../../lib/library/use-similar-jobs";
import { IconButton, Screen, TopBar } from "../../components/shell/TopBar";
import { useI18n } from "../../i18n";
import { sampleProject } from "../../sample-project";
import { useAiSettings } from "../../lib/ai-settings";
import { selectionOfPath, type Selection } from "../../lib/design-edit";
import { openDrawing, type OpenedDrawing, type PreparedDrawing } from "../../lib/drawing-file";
import { defaultChannel, evaluate } from "../../lib/evaluate";
import { useNesting, useSettledQuote } from "../../lib/nesting";
import { costMoney, marketOf, money, pct } from "../../lib/format";
import { canRedo, canUndo, initHistory, record, redo, undo, type History } from "../../lib/history";
import { problemText } from "../../lib/labels";
import { documentFormat, LIBRARY_ACCEPT } from "../../lib/library/documents";
import { jobText } from "../../lib/library/job-text";
import { addDocuments, extractJob, libraryChanged, markReviewed } from "../../lib/library/service";
import { cleanTags, jobInput, type Job, type JobInput, type LibraryFile } from "../../lib/library/store";
import type { LibraryView } from "../../lib/nav";
import { platform } from "../../lib/platform";
import { FileDrop } from "../../components/FileDrop";
import { useFilePicker } from "../../hooks/use-file-picker";
import { addMessages } from "../../lib/library/add-messages";

const heading = "text-xs font-semibold text-muted-foreground";
/** The side panel (DESIGN.md: Inspector), as on the intake review. */
const side = "panel flex min-h-0 w-[clamp(340px,32vw,460px)] shrink-0 flex-col overflow-hidden";
const FIELDS = ["title", "customer", "date", "currency", "actualPrice", "actualCost"] as const;
type JobField = (typeof FIELDS)[number];

type Reading =
  | { kind: "idle" }
  | { kind: "reading"; progress: IntakeProgress }
  | { kind: "done"; model: string; attempts: number }
  | { kind: "failed"; status: "invalid" | "provider_error" | "cancelled"; attempts: number; error?: string; problems?: IntakeProblem[] }
  | { kind: "noRoute"; task: "drawing_intake" | "extraction" }
  | { kind: "nothing" };

export function JobScreen({ id, profile, onView, onOpenModels }: {
  id: string;
  profile: CompanyProfile;
  onView: (v: LibraryView) => void;
  onOpenModels: () => void;
}) {
  const { t } = useI18n();
  const [job, setJob] = useState<Job | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void platform.library.get(id).then((j) => live && setJob(j));
    return () => {
      live = false;
    };
  }, [id]);
  const crumbs = [{ label: t.library.title, onClick: () => onView({ kind: "list" }) }];
  if (job === undefined) return <Screen top={<TopBar crumbs={crumbs} />}>{null}</Screen>;
  if (job === null) {
    return (
      <Screen top={<TopBar crumbs={crumbs} />}>
        <p className="panel px-5 py-4 text-muted-foreground">{t.library.noMatch}</p>
      </Screen>
    );
  }
  return <JobEditor initial={job} profile={profile} onView={onView} onOpenModels={onOpenModels} />;
}

function JobEditor({ initial, profile, onView, onOpenModels }: {
  initial: Job;
  profile: CompanyProfile;
  onView: (v: LibraryView) => void;
  onOpenModels: () => void;
}) {
  const { t } = useI18n();
  const ai = useAiSettings();
  const [job, setJob] = useState(initial);
  const [input, setInput] = useState<JobInput>(() => jobInput(initial));
  const [save, setSave] = useState<{ kind: "idle" | "saving" | "saved" } | { kind: "error"; message: string }>({ kind: "idle" });
  const latest = useRef(input);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!dirty.current) return;
    dirty.current = false;
    setSave({ kind: "saving" });
    try {
      const saved = await platform.library.update(initial.id, latest.current);
      setJob(saved);
      setSave({ kind: "saved" });
      libraryChanged();
    } catch (e) {
      setSave({ kind: "error", message: e instanceof Error ? e.message : String(e) });
    }
  }, [initial.id]);
  useEffect(() => () => void flush(), [flush]);

  const edit = useCallback((change: (i: JobInput) => JobInput) => {
    const next = change(latest.current);
    latest.current = next;
    setInput(next);
    dirty.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 500);
  }, [flush]);

  /** Replaces the state with a stored job (after reading, review or adding files). */
  const [designKey, setDesignKey] = useState(0);
  const adopt = (j: Job, designChanged: boolean) => {
    setJob(j);
    const next = jobInput(j);
    latest.current = next;
    setInput(next);
    if (designChanged) setDesignKey((k) => k + 1);
  };

  /* guesses */
  const guesses = input.extraction?.guesses ?? { fields: [], design: [] };
  const setGuesses = (g: { fields: string[]; design: string[] }) =>
    edit((i) => (i.extraction ? { ...i, extraction: { ...i.extraction, guesses: g } } : i));
  const confirmField = (f: string) => setGuesses({ ...guesses, fields: guesses.fields.filter((x) => x !== f) });
  const fieldGuess = (f: JobField, what: string): Guess | undefined =>
    guesses.fields.includes(f) ? { tag: <GuessTag what={what} onConfirm={() => confirmField(f)} /> } : undefined;
  const setField = <K extends keyof JobInput>(k: K, v: JobInput[K]) =>
    edit((i) => {
      const next = { ...i, [k]: v };
      if (i.extraction && i.extraction.guesses.fields.includes(k as string)) {
        next.extraction = { ...i.extraction, guesses: { ...i.extraction.guesses, fields: i.extraction.guesses.fields.filter((x) => x !== k) } };
      }
      return next;
    });
  const left = guesses.fields.length + guesses.design.length;

  /* reading */
  const [reading, setReading] = useState<Reading>({ kind: "idle" });
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const read = async () => {
    await flush();
    const controller = new AbortController();
    abort.current = controller;
    setReading({ kind: "reading", progress: { attempt: 1, maxAttempts: 3, correcting: [] } });
    try {
      const r = await extractJob({
        job: (await platform.library.get(job.id)) ?? job, settings: ai.settings, hasKey: (pid) => !!ai.keys[pid], profile, signal: controller.signal,
        onProgress: (progress) => !controller.signal.aborted && setReading({ kind: "reading", progress }),
      });
      if (abort.current !== controller) return;
      abort.current = null;
      if ("nothing" in r) return setReading({ kind: "nothing" });
      if ("noRoute" in r) return setReading({ kind: "noRoute", task: r.noRoute.task });
      const res = r.result;
      if (res.status === "cancelled") return setReading({ kind: "failed", status: "cancelled", attempts: 0 });
      adopt(r.job, true);
      if (res.status === "ok") setReading({ kind: "done", model: r.job.extraction?.model ?? "", attempts: res.attempts.length });
      else setReading({
        kind: "failed", status: res.status, attempts: res.attempts.length,
        ...(res.status === "provider_error" ? { error: res.error } : { problems: res.problems }),
      });
    } catch (e) {
      abort.current = null;
      setReading({ kind: "failed", status: "provider_error", attempts: 0, error: e instanceof Error ? e.message : String(e) });
    }
  };
  const cancel = () => {
    abort.current?.abort();
    abort.current = null;
    setReading({ kind: "failed", status: "cancelled", attempts: 0 });
  };

  /* documents */
  const [notes, setNotes] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const add = async (files: File[]) => {
    await flush();
    setAdding(true);
    setNotes([]);
    try {
      const r = await addDocuments(job.id, files);
      setNotes(addMessages(t, r));
      setJob(r.job);
    } catch (e) {
      const refused = (e as { refused?: string[] }).refused;
      setNotes([refused ? t.library.refused(refused.join(", ")) : e instanceof Error ? e.message : String(e)]);
    } finally {
      setAdding(false);
    }
  };
  const picker = useFilePicker(LIBRARY_ACCEPT, true, (f) => void add(f));
  const [shown, setShown] = useState<string | "elevation" | null>(initial.files.find((f) => f.kind !== "model")?.id ?? initial.files[0]?.id ?? (initial.design ? "elevation" : null));
  const shownFile = job.files.find((f) => f.id === shown) ?? null;
  useEffect(() => {
    if (shown !== "elevation" && !shownFile && job.files.length) setShown(job.files[0]!.id);
  }, [shown, shownFile, job.files]);
  const [removing, setRemoving] = useState<LibraryFile | null>(null);

  /* review */
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [blocked, setBlocked] = useState<string | null>(null);
  const review = async () => {
    if (!input.title.trim()) return setBlocked(t.library.job.reviewNoTitle);
    if (left) return setBlocked(t.library.job.reviewBlocked(left));
    setBlocked(null);
    setBusy(true);
    try {
      if (timer.current) clearTimeout(timer.current);
      dirty.current = false;
      adopt(await markReviewed(job, { ...latest.current, tags: cleanTags(latest.current.tags) }, profile), false);
    } catch (e) {
      setSave({ kind: "error", message: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  };
  const toDraft = () => edit((i) => ({ ...i, status: "draft" }));
  const remove = async () => {
    setBusy(true);
    if (timer.current) clearTimeout(timer.current);
    dirty.current = false;
    await platform.library.remove(job.id);
    libraryChanged();
    onView({ kind: "list" });
  };

  /* design */
  const [history, setHistory] = useState<History<DesignInput> | null>(() => (input.design ? initHistory(input.design) : null));
  useEffect(() => {
    setHistory(latest.current.design ? initHistory(latest.current.design) : null);
    // Only a new design from outside (reading, start) resets the history.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [designKey]);
  const setDesign = (design: DesignInput, key: string | null) => {
    setHistory((h) => (h ? record(h, design, key, Date.now()) : initHistory(design)));
    edit((i) => {
      const next = { ...i, design };
      if (key === null && i.extraction) {
        next.extraction = { ...i.extraction, guesses: { ...i.extraction.guesses, design: i.extraction.guesses.design.filter((p) => pathExists(design, p)) } };
      }
      return next;
    });
  };
  const moveHistory = (h: History<DesignInput>) => {
    setHistory(h);
    edit((i) => ({ ...i, design: h.present }));
  };
  const startDesign = () => {
    edit((i) => ({ ...i, design: sampleProject.design }));
    setDesignKey((k) => k + 1);
  };
  const confirmDesign = (path: string) => setGuesses({ ...guesses, design: guesses.design.filter((p) => p !== path) });

  const market = profile.pricing.markets.find((m) => m.currency === input.currency) ?? profile.pricing.markets[0]!;
  const channel = defaultChannel(profile);
  const nesting = useNesting();
  const result = useMemo(() => (input.design ? evaluate(input.design, profile, market.code, channel, nesting.resolve) : null),
    [input.design, profile, market.code, channel, nesting.resolve, nesting.version]);
  const quote = result?.quote ?? null;
  const settled = useSettledQuote(quote, profile.nesting.mode === "optimised");
  const [selection, setSelection] = useState<Selection>({ cabinet: 0, column: 0, section: null });
  const [tab, setTab] = useState<"details" | "design" | "similar">("details");

  const similarText = useMemo(() => jobText(input), [input]);
  const similar = useSimilarJobs({ design: quote ? input.design : null, text: similarText, profile, exclude: job.id });

  const [tagsText, setTagsText] = useState(input.tags.join(", "));
  const currencies = [...new Set([...profile.pricing.markets.map((m) => m.currency), profile.pricing.costCurrency, ...(input.currency ? [input.currency] : [])])];
  const reviewed = input.status === "reviewed";
  const isReading = reading.kind === "reading";
  const readable = job.files.some((f) => f.kind !== "model");

  const statusBadge = reviewed ? (
    <Badge variant="outline" className="shrink-0 text-foreground">{t.library.job.status.reviewed}</Badge>
  ) : (
    <Badge variant="outline" title={t.library.job.toCheckHint} className={cn("shrink-0", left ? "border-dashed border-faint text-foreground" : "text-muted-foreground")}>
      {t.library.job.toCheck(left)}
    </Badge>
  );

  const saveText = save.kind === "saving" ? t.library.job.saving : save.kind === "saved" ? t.library.job.saved : save.kind === "error" ? t.library.job.saveError(save.message) : "";

  const elevation = quote?.cabinets[Math.min(selection.cabinet, quote.cabinets.length - 1)];
  return (
    <Screen top={
      <TopBar crumbs={[{ label: t.library.title, onClick: () => onView({ kind: "list" }) }, { label: input.title || "—" }]} status={statusBadge}>
        <span className={cn("hidden min-w-0 truncate text-xs min-[1100px]:inline", save.kind === "error" ? "font-medium text-foreground" : "text-muted-foreground")} role="status">{saveText}</span>
        <IconButton label={t.library.job.delete} onClick={() => setDeleting(true)} disabled={busy || isReading}><Trash2 /></IconButton>
        {readable && !reviewed && (
          <Button variant="outline" className="shrink-0" disabled={isReading || busy || !ai.loaded} title={t.library.job.readHint} onClick={() => void read()}>
            {input.extraction?.model ? t.library.job.readAgain : t.library.job.read}
          </Button>
        )}
        {reviewed ? (
          <Button variant="outline" className="shrink-0" disabled={busy} title={t.library.job.backToDraftHint} onClick={toDraft}>{t.library.job.backToDraft}</Button>
        ) : (
          <Button className="shrink-0" disabled={busy || isReading} title={t.library.job.markReviewedHint} onClick={() => void review()}>{t.library.job.markReviewed}</Button>
        )}
        {picker.input}
      </TopBar>
    }>
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.library.job.delete}</AlertDialogTitle>
            <AlertDialogDescription>{t.library.job.deleteConfirm(input.title || job.title)}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{t.library.job.cancel}</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={() => void remove()}>{t.library.job.delete}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={removing !== null} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{removing ? t.library.job.removeDocument(removing.name) : ""}</AlertDialogTitle>
            <AlertDialogDescription>{removing ? t.library.job.removeDocumentConfirm(removing.name) : ""}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.library.job.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={async () => {
              const f = removing!;
              setRemoving(null);
              await platform.library.removeFile(f.id);
              const fresh = await platform.library.get(job.id);
              if (fresh) setJob(fresh);
              libraryChanged();
            }}>{t.library.job.remove}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <FileDrop onFiles={(f) => void add(f)} disabled={adding || isReading} label={t.library.dropJob} className="flex min-h-0 min-w-0 flex-1 gap-3">
        <section aria-label={t.library.job.preview} className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
          {(job.files.length > 0 || quote) && (
            <div className="flex min-w-0 flex-wrap items-center gap-1" role="tablist" aria-label={t.library.job.documents}>
              {job.files.map((f) => (
                <Button key={f.id} role="tab" aria-selected={shown === f.id} size="sm" variant={shown === f.id ? "secondary" : "ghost"}
                  className={cn("max-w-56 min-w-0", shown !== f.id && "text-muted-foreground")} onClick={() => setShown(f.id)} title={f.name}>
                  <span className="truncate">{f.name}</span>
                </Button>
              ))}
              {quote && (
                <Button role="tab" aria-selected={shown === "elevation"} size="sm" variant={shown === "elevation" ? "secondary" : "ghost"}
                  className={cn(shown !== "elevation" && "text-muted-foreground")} onClick={() => setShown("elevation")}>
                  {t.library.job.tabs.design}
                </Button>
              )}
            </div>
          )}
          <div className="canvas-grid relative min-h-0 flex-1 overflow-hidden rounded-xl border">
            {shown === "elevation" && elevation ? (
              <>
                <div className="absolute inset-x-3 top-6 bottom-7">
                  <Elevation cabinet={elevation} doorGap={profile.construction.doorGap} boards={profile.boards} highlight={new Set()} onHoverSource={() => {}}
                    onSelectSource={(src) => {
                      const hit = input.design && selectionOfPath(input.design, src);
                      if (hit) { setSelection({ cabinet: hit.cabinet, column: hit.column ?? 0, section: hit.column === null ? null : hit.section }); setTab("design"); }
                    }}
                    selected={{ column: selection.column, section: selection.section }} />
                </div>
                <p className="pointer-events-none absolute bottom-2.5 left-4 max-w-[calc(100%-2rem)] truncate text-2xs text-muted-foreground">{t.library.job.elevationCaption}</p>
              </>
            ) : shownFile ? (
              <DocumentPreview key={shownFile.id} file={shownFile} />
            ) : (
              <button type="button" onClick={picker.open}
                className="absolute inset-3 grid place-items-center rounded-lg border-2 border-dashed border-input text-center transition-colors hover:border-faint hover:bg-card/50">
                <span className="grid max-w-md justify-items-center gap-1.5 px-6">
                  <FilePlus2 aria-hidden="true" className="mb-1 size-6 text-muted-foreground" />
                  <span className="text-[15px] font-semibold text-foreground">{t.library.job.addDocuments}</span>
                  <span className="text-muted-foreground">{t.library.job.noDocuments}</span>
                  <span className="text-xs text-faint">{t.library.accepted}</span>
                </span>
              </button>
            )}
          </div>
        </section>

        <aside className={cn(side, "@container")} aria-label={input.title}>
          <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="min-h-0 flex-1 gap-0">
            <TabsList variant="line" className="h-10! w-full shrink-0 justify-start gap-1 border-b px-3 py-0">
              {(["details", "design", "similar"] as const).map((k) => (
                <TabsTrigger key={k} value={k} className="h-full flex-none px-2 text-xs after:bottom-[-1px]!">
                  {t.library.job.tabs[k]}
                  {k === "design" && guesses.design.length > 0 && <Badge variant="count">{guesses.design.length}</Badge>}
                  {k === "similar" && similar.ranked && similar.ranked.length > 0 && <Badge variant="count">{similar.ranked.length}</Badge>}
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value="details" className="grid min-h-0 content-start gap-4 overflow-auto px-5 py-4">
              <ReadStatus reading={reading} job={input} onCancel={cancel} onOpenModels={onOpenModels} />
              {blocked && <p className="font-medium text-foreground" role="alert">{blocked}</p>}
              <div className="grid gap-3 @[380px]:grid-cols-2">
                <TextField className="@[380px]:col-span-2" label={t.library.job.fields.title} value={input.title} onChange={(v) => setField("title", v)}
                  guess={fieldGuess("title", t.library.job.fields.title)} />
                <TextField label={t.library.job.fields.customer} value={input.customer} onChange={(v) => setField("customer", v)}
                  guess={fieldGuess("customer", t.library.job.fields.customer)} />
                <DateField label={t.library.job.fields.date} value={input.date} onChange={(v) => setField("date", v)} guess={fieldGuess("date", t.library.job.fields.date)} />
                <NumberField label={t.library.job.fields.actualPrice} value={input.actualPrice ?? undefined} decimals={2} unit={input.currency || undefined}
                  onChange={(v) => setField("actualPrice", v === undefined || Number.isNaN(v) ? null : v)} guess={fieldGuess("actualPrice", t.library.job.fields.actualPrice)} />
                <SelectField label={t.library.job.fields.currency} value={input.currency} onChange={(v) => setField("currency", v)}
                  choices={currencies.map((c) => ({ value: c, label: c }))} guess={fieldGuess("currency", t.library.job.fields.currency)} />
                <NumberField label={t.library.job.fields.actualCost} value={input.actualCost ?? undefined} decimals={2} unit={profile.pricing.costCurrency}
                  onChange={(v) => setField("actualCost", v === undefined || Number.isNaN(v) ? null : v)} guess={fieldGuess("actualCost", t.library.job.fields.actualCost)} />
                <TextField label={t.library.job.fields.tags} value={tagsText} placeholder={t.library.job.fields.tagsHint}
                  onChange={(v) => {
                    setTagsText(v);
                    setField("tags", cleanTags(v.split(",")));
                  }} />
                <div className="grid gap-1 @[380px]:col-span-2">
                  <Label htmlFor="job-notes">{t.library.job.fields.notes}</Label>
                  <Textarea id="job-notes" rows={3} value={input.notes} onChange={(e) => setField("notes", e.target.value)} />
                </div>
              </div>

              <section aria-labelledby="job-docs-h" className="grid gap-2">
                <div className="flex items-center gap-2">
                  <h2 id="job-docs-h" className={cn(heading, "mr-auto")}>{t.library.job.documents}</h2>
                  <Button variant="ghost" size="xs" className="text-muted-foreground hover:text-foreground" disabled={adding} onClick={picker.open}>
                    <FilePlus2 />{t.library.job.addDocuments}
                  </Button>
                </div>
                {adding && <p className="text-xs" role="status">{t.library.adding(1)}</p>}
                {notes.map((n, i) => <p key={i} className="text-xs text-foreground" role="status">{n}</p>)}
                {job.files.length === 0 ? (
                  <p className="text-xs text-muted-foreground">{t.library.job.noDocuments}</p>
                ) : (
                  <ul className="grid gap-1">
                    {job.files.map((f) => (
                      <li key={f.id} className="flex min-w-0 items-center gap-2">
                        <button type="button" className={cn("min-w-0 flex-1 truncate text-left text-xs", shown === f.id ? "font-semibold" : "text-foreground hover:underline")}
                          title={f.name} onClick={() => setShown(f.id)}>{f.name}</button>
                        <span className="shrink-0 text-2xs text-faint tabular-nums">{fileSize(f.size)}</span>
                        <span className="w-20 shrink-0 truncate text-2xs text-muted-foreground" title={t.library.job.kindLabel(f.name)}>{t.library.job.kind[f.kind]}</span>
                        <IconButton label={t.library.job.removeDocument(f.name)} className="size-7" onClick={() => setRemoving(f)}><X /></IconButton>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </TabsContent>

            <TabsContent value="design" className="flex min-h-0 flex-col">
              {input.design && history ? (
                <DesignEditor design={history.present} resolved={quote ? quote.cabinets : null} messages={quote ? quote.messages : []} issues={result?.issues ?? []}
                  boards={profile.boards} defaults={profile.construction} selection={{ ...selection, cabinet: Math.min(selection.cabinet, history.present.cabinets.length - 1) }}
                  onSelect={setSelection} onChange={setDesign} status={save.kind === "saving" ? "saving" : "saved"}
                  undo={{ canUndo: canUndo(history), canRedo: canRedo(history), onUndo: () => moveHistory(undo(history)), onRedo: () => moveHistory(redo(history)) }}
                  guesses={{ paths: new Set(guesses.design), onConfirm: confirmDesign }} />
              ) : (
                <div className="grid content-start gap-2 px-5 py-4">
                  <p className="font-semibold">{t.library.job.noDesign}</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">{t.library.job.noDesignHint}</p>
                  <div><Button variant="outline" onClick={startDesign}>{t.library.job.startDesign}</Button></div>
                </div>
              )}
            </TabsContent>

            <TabsContent value="similar" className="min-h-0 overflow-auto px-5 py-4">
              <SimilarList ranked={similar.ranked} loading={similar.loading} model={similar.model} design={quote ? input.design : null} />
            </TabsContent>
          </Tabs>

          <EngineFooter input={input} quote={settled.shown} pending={settled.pending && profile.nesting.mode === "optimised"} hasDesign={!!input.design} />
        </aside>
      </FileDrop>
    </Screen>
  );
}

const fileSize = (bytes: number) => (bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} kB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

function DateField({ label, value, onChange, guess }: { label: string; value: string; onChange: (v: string) => void; guess?: Guess | undefined }) {
  return (
    <div className="grid min-w-0 content-start gap-1">
      <span className="flex min-w-0 items-center gap-1">
        <Label htmlFor="job-date" className="min-w-0 truncate">{label}</Label>
        {guess?.tag}
      </span>
      <Input id="job-date" type="date" value={value} onChange={(e) => onChange(e.target.value)} className={cn(guess && "border-dashed border-faint")} />
    </div>
  );
}

function ReadStatus({ reading, job, onCancel, onOpenModels }: { reading: Reading; job: JobInput; onCancel: () => void; onOpenModels: () => void }) {
  const { t } = useI18n();
  const ex = job.extraction;
  if (reading.kind === "reading") {
    const { attempt, maxAttempts } = reading.progress;
    return (
      <div className="grid gap-2" role="status" aria-live="polite">
        <p className="font-semibold">{attempt === 1 ? t.library.job.reading(attempt, maxAttempts) : t.library.job.correcting(attempt, maxAttempts)}</p>
        <div className="h-1 overflow-hidden rounded-full bg-border-soft" aria-hidden="true">
          <div className="h-full rounded-full bg-scale transition-[width]" style={{ width: `${(attempt / maxAttempts) * 100}%` }} />
        </div>
        <div><Button variant="outline" size="sm" onClick={onCancel}>{t.library.job.cancel}</Button></div>
      </div>
    );
  }
  if (reading.kind === "noRoute") {
    return (
      <div className="grid gap-1.5 rounded-lg border border-border-soft px-3 py-2.5" role="alert">
        <p className="font-semibold">{t.library.job.noRoute}</p>
        <p className="text-xs text-muted-foreground">{t.library.job.noRouteHint(t.ai.task[reading.task].name)}</p>
        <div><Button size="sm" variant="outline" onClick={onOpenModels}>{t.library.job.openModels}</Button></div>
      </div>
    );
  }
  if (reading.kind === "nothing") return <p className="text-xs text-muted-foreground" role="status">{t.library.job.readNothing}</p>;
  if (reading.kind === "failed") {
    return (
      <div className="grid gap-1" role="alert">
        <p className="font-semibold">
          {reading.status === "invalid" ? t.library.job.failed.invalid(reading.attempts) : reading.status === "provider_error" ? t.library.job.failed.provider_error : t.library.job.failed.cancelled}
        </p>
        {reading.error && <p className="text-xs break-words text-foreground">{reading.error}</p>}
      </div>
    );
  }
  if (!ex || ex.status !== "ok" || !ex.model) return null;
  return (
    <section aria-labelledby="job-notes-h" className="-mx-5 -mt-4 grid gap-1 border-b border-border-soft bg-muted/50 px-5 py-3">
      <h2 id="job-notes-h" className={heading}>{t.library.job.notes}</h2>
      {ex.notes.length > 0 && <ul className="grid list-disc gap-0.5 pl-4 text-xs text-foreground">{ex.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
      {ex.designProblems.length > 0 && (
        <div className="grid gap-0.5 text-xs">
          <p className="text-foreground">{t.library.job.designDropped}</p>
          <ul className="grid list-disc gap-0.5 pl-4 text-muted-foreground">
            {ex.designProblems.slice(0, 5).map((p, i) => <li key={i}>{problemText(t, { ...p, path: p.path.replace(/^design\.?/, "") } as IntakeProblem)}</li>)}
          </ul>
        </div>
      )}
      <p className="text-2xs text-muted-foreground">{t.library.job.readBy(ex.model, ex.attempts ?? 1)}</p>
    </section>
  );
}

function EngineFooter({ input, quote, hasDesign, pending }: { input: JobInput; quote: ReturnType<typeof evaluate>["quote"] | null; hasDesign: boolean; pending: boolean }) {
  const { t, intl } = useI18n();
  const parts = quote ? quote.parts.reduce((n, p) => n + p.quantity, 0) : 0;
  const net = quote?.price?.net ?? null;
  const cur = quote?.market.currency;
  const diff = net !== null && input.actualPrice !== null && cur === input.currency ? input.actualPrice / net - 1 : null;
  const stored = input.status === "reviewed" ? input.engine : null;
  return (
    <section aria-label={t.library.job.engine} className="grid gap-1.5 border-t px-5 pt-3 pb-4">
      <div className="flex items-center gap-2">
        <span className="mr-auto text-xs font-semibold text-muted-foreground" title={t.library.job.engineHint}>{t.library.job.engine}</span>
        {quote && <span className="text-2xs text-muted-foreground">{t.library.job.parts(parts)}</span>}
      </div>
      {!hasDesign || !quote ? (
        <p className="text-xs text-muted-foreground">{hasDesign ? t.library.job.designInvalid : t.library.job.noEngine}</p>
      ) : (
        <dl className={cn("grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-0.5 text-sm transition-opacity", pending && "opacity-50")} title={pending ? t.sheets.optimising : undefined}>
          <dt className="truncate text-muted-foreground">{t.library.job.productionCost}</dt>
          <dd className="text-right tabular-nums">{costMoney(quote.totalCost, quote.costCurrency)}</dd>
          <dt className="truncate text-muted-foreground">{t.library.job.engineNet(quote.market.code)}</dt>
          <dd className="text-right tabular-nums">{net !== null ? money(net, quote.market) : "—"}</dd>
          <dt className="truncate font-medium">{t.library.job.actual}</dt>
          <dd className="text-right font-semibold tabular-nums">
            {input.actualPrice !== null && input.currency ? money(input.actualPrice, { code: marketOf(input.currency), currency: input.currency }) : "—"}
          </dd>
          {diff !== null && (
            <>
              <dt className="truncate text-muted-foreground">{t.library.job.difference}</dt>
              <dd className="text-right text-muted-foreground tabular-nums">
                {pct(diff, intl, { sign: true })}
              </dd>
            </>
          )}
        </dl>
      )}
      {stored && (
        <p className="text-2xs text-faint">{t.library.job.engineStored(stored.profileVersion, new Date(stored.computedAt).toLocaleDateString(intl, { dateStyle: "medium" }))}</p>
      )}
      <p className="text-2xs text-faint">{t.library.job.informs}</p>
    </section>
  );
}

/** One stored document: PDF pages and images as a zoomable picture, spreadsheets as their text, 3D models as a note. */
function DocumentPreview({ file }: { file: LibraryFile }) {
  const { t } = useI18n();
  const format = documentFormat(file.name)?.format ?? "text";
  const [opened, setOpened] = useState<OpenedDrawing | null>(null);
  const [drawing, setDrawing] = useState<PreparedDrawing | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        if (format === "pdf" || format === "image") {
          const bytes = await platform.library.readFile(file.id);
          const o = await openDrawing(new File([bytes as BlobPart], file.name, { type: file.mediaType }));
          if (!live) return;
          setOpened(o);
          setDrawing(o.kind === "image" ? o.prepared : await o.render(1));
        } else if (format !== "model") {
          const s = await platform.library.fileText(file.id);
          if (live) setText(s ?? "");
        }
      } catch {
        if (live) setError(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [file.id, file.name, file.mediaType, format]);

  const caption = t.library.job.previewCaption(file.name, fileSize(file.size));
  if (format === "model") {
    return (
      <div className="absolute inset-0 grid place-items-center p-6 text-center">
        <div className="grid max-w-sm justify-items-center gap-1.5">
          <Box aria-hidden="true" className="mb-1 size-6 text-muted-foreground" />
          <p className="font-semibold">{t.library.job.modelFile}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">{t.library.job.modelHint}</p>
          <p className="text-2xs text-faint">{caption}</p>
        </div>
      </div>
    );
  }
  if (error) return <p className="absolute inset-0 grid place-items-center text-muted-foreground">{t.library.job.previewError}</p>;
  if (text !== null) {
    return (
      <div className="absolute inset-0 flex flex-col bg-card">
        <p className="shrink-0 border-b px-4 py-2 text-2xs text-muted-foreground">{t.library.job.textPreview} · {caption}</p>
        <pre className="min-h-0 flex-1 overflow-auto px-4 py-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground">{text || t.library.job.noPreview}</pre>
      </div>
    );
  }
  if (!drawing) return null;
  const pages = opened?.kind === "pdf" ? opened.pages : 1;
  return (
    <>
      <div className="absolute inset-0"><ScanViewer src={drawing.url} width={drawing.width} height={drawing.height} alt={caption} /></div>
      <div className="pointer-events-none absolute bottom-2.5 left-4 flex max-w-[calc(100%-2rem)] items-center gap-2 text-2xs text-muted-foreground">
        <span className="truncate">{caption}</span>
        {pages > 1 && (
          <span className="pointer-events-auto flex items-center gap-1">
            <Select value={String(drawing.page ?? 1)} onValueChange={async (v) => opened?.kind === "pdf" && setDrawing(await opened.render(Number(v)))}>
              <SelectTrigger size="sm" aria-label={t.library.job.pageOf(drawing.page ?? 1, pages)} className="h-6 min-w-14 bg-card text-2xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Array.from({ length: pages }, (_, i) => <SelectItem key={i} value={String(i + 1)}>{t.library.job.pageOf(i + 1, pages)}</SelectItem>)}
              </SelectContent>
            </Select>
          </span>
        )}
      </div>
    </>
  );
}
