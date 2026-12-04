import type { CompanyProfile } from "@timbr/engine";
import { FilePlus2, FileSpreadsheet, Search, Target } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Page, Screen, TopBar } from "../components/shell/TopBar";
import { useI18n } from "../i18n";
import { useAiSettings } from "../lib/ai-settings";
import { marketOf, money } from "../lib/format";
import { LIBRARY_ACCEPT } from "../lib/library/documents";
import { allTags, filterJobs, searchJobs, type JobFilter } from "../lib/library/rank";
import { addDocuments, embeddingRoute, indexJobs, useLibraryJobs, vectorSimilarities, type AddResult } from "../lib/library/service";
import type { Job } from "../lib/library/store";
import { useNav, type LibraryView } from "../lib/nav";
import { JobScreen } from "./library/JobScreen";
import { CalibrationScreen } from "./library/CalibrationScreen";
import { PriceListScreen } from "./library/PriceListScreen";

export function LibrarySection({ view, onView, profile, onOpenModels }: {
  view: LibraryView;
  onView: (v: LibraryView) => void;
  profile: CompanyProfile;
  onOpenModels: () => void;
}) {
  switch (view.kind) {
    case "list":
      return <LibraryList onView={onView} />;
    case "job":
      return <JobScreen key={view.id} id={view.id} profile={profile} onView={onView} onOpenModels={onOpenModels} />;
    case "priceList":
      return <PriceListScreen profile={profile} onView={onView} onOpenModels={onOpenModels} />;
    case "calibration":
      return <CalibrationScreen onView={onView} />;
  }
}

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

/** A hidden file input; `open` shows the chooser. */
export function useFilePicker(accept: string, multiple: boolean, onFiles: (files: File[]) => void) {
  const ref = useRef<HTMLInputElement>(null);
  const input = (
    <input ref={ref} type="file" accept={accept} multiple={multiple} className="sr-only" tabIndex={-1} aria-hidden="true"
      onChange={(e) => {
        const files = [...(e.target.files ?? [])];
        e.target.value = "";
        if (files.length) onFiles(files);
      }} />
  );
  return { input, open: () => ref.current?.click() };
}

/** Messages after adding files: duplicates and refused files. */
export function addMessages(t: ReturnType<typeof useI18n>["t"], r: Pick<AddResult, "duplicates" | "refused">): string[] {
  return [
    ...r.duplicates.map((d) => t.library.duplicate(d.name, d.jobTitle)),
    ...(r.refused.length ? [t.library.refused(r.refused.join(", "))] : []),
  ];
}

type Since = "any" | "year" | "three";
const sinceDate = (s: Since) => {
  if (s === "any") return null;
  const d = new Date();
  d.setFullYear(d.getFullYear() - (s === "year" ? 1 : 3));
  return d.toISOString().slice(0, 10);
};

/** Status of meaning search: off, indexing, ready with counts, or failed. */
type VectorState = { kind: "off" } | { kind: "indexing"; done: number; total: number } | { kind: "ready"; model: string; indexed: number } | { kind: "error"; message: string };

/** Indexes the jobs for the routed embedding model and gives vector similarities for a query. */
export function useVectorSearch(jobs: Job[] | undefined) {
  const ai = useAiSettings();
  const route = useMemo(() => (ai.loaded ? embeddingRoute(ai.settings, (id) => !!ai.keys[id]) : null), [ai.loaded, ai.settings, ai.keys]);
  const [state, setState] = useState<VectorState>({ kind: "off" });
  useEffect(() => {
    if (!route || !jobs) return setState({ kind: "off" });
    let live = true;
    (async () => {
      try {
        const indexed = await indexJobs(route, jobs, (done, total) => live && total > 0 && setState({ kind: "indexing", done, total }));
        if (live) setState({ kind: "ready", model: route.model, indexed });
      } catch (e) {
        if (live) setState({ kind: "error", message: e instanceof Error ? e.message : String(e) });
      }
    })();
    return () => {
      live = false;
    };
  }, [route, jobs]);
  return { route, state, loaded: ai.loaded };
}

function LibraryList({ onView }: { onView: (v: LibraryView) => void }) {
  const { t, intl } = useI18n();
  const nav = useNav();
  const { jobs, error } = useLibraryJobs();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<JobFilter["status"]>("all");
  const [tag, setTag] = useState<string | null>(null);
  const [since, setSince] = useState<Since>("any");
  const [busy, setBusy] = useState<number | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [addError, setAddError] = useState<string | null>(null);
  const { route, state } = useVectorSearch(jobs);
  const [vectors, setVectors] = useState<Map<string, number> | undefined>(undefined);

  // Meaning search runs a little after typing stops.
  useEffect(() => {
    setVectors(undefined);
    if (!route || state.kind !== "ready" || !query.trim()) return;
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const v = await vectorSimilarities(route, query);
        if (live) setVectors(v);
      } catch {
        // Words still work.
      }
    }, 350);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [route, state.kind, query]);

  const add = async (files: File[]) => {
    setBusy(files.length);
    setNotes([]);
    setAddError(null);
    try {
      const r = await addDocuments(null, files);
      setNotes(addMessages(t, r));
      if (r.added.length) nav.openLibrary({ kind: "job", id: r.job.id });
    } catch (e) {
      const refused = (e as { refused?: string[] }).refused;
      setAddError(refused ? t.library.refused(refused.join(", ")) : e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };
  const picker = useFilePicker(LIBRARY_ACCEPT, true, (f) => void add(f));

  const tags = useMemo(() => allTags(jobs ?? []), [jobs]);
  const shown = useMemo(() => {
    if (!jobs) return [];
    const filtered = filterJobs(jobs, { status, tag, since: sinceDate(since) });
    return searchJobs(query, filtered, vectors);
  }, [jobs, status, tag, since, query, vectors]);

  const modeLine = !route ? t.library.mode.wordsOnly
    : state.kind === "indexing" ? t.library.mode.indexing(state.done, state.total)
    : state.kind === "ready" ? t.library.mode.vectors(state.model, state.indexed, jobs?.length ?? 0)
    : state.kind === "error" ? t.library.mode.error(state.message) : "";

  return (
    <Screen top={
      <TopBar crumbs={[{ label: t.library.title }]}>
        <Button variant="outline" className="shrink-0" title={t.calibration.openHint} onClick={() => onView({ kind: "calibration" })}><Target />{t.calibration.open}</Button>
        <Button variant="outline" className="shrink-0" onClick={() => onView({ kind: "priceList" })}><FileSpreadsheet />{t.library.importPriceList}</Button>
        <Button className="shrink-0" disabled={busy !== null} title={t.library.addJobHint} onClick={picker.open}><FilePlus2 />{t.library.addJob}</Button>
        {picker.input}
      </TopBar>
    }>
      <FileDrop onFiles={(f) => void add(f)} disabled={busy !== null} label={t.library.drop} className="flex min-h-0 flex-1 flex-col">
        <Page className="grid content-start gap-3">
          {(error || addError) && <p className="panel px-5 py-3 font-medium text-foreground" role="alert">{error ?? addError}</p>}
          {(busy !== null || notes.length > 0) && (
            <div className="panel grid gap-0.5 px-5 py-3 text-xs" role="status">
              {busy !== null && <p className="font-medium">{t.library.adding(busy)}</p>}
              {notes.map((n, i) => <p key={i} className="text-foreground">{n}</p>)}
            </div>
          )}
          <section className="panel @container overflow-hidden" aria-labelledby="library-h">
            <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
              <h2 id="library-h" className="sr-only">{t.library.title}</h2>
              <div className="relative min-w-48 flex-1">
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.library.searchPlaceholder}
                  aria-label={t.library.search} className="pl-8" />
              </div>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t.library.filters}>
                <Select value={status} onValueChange={(v) => setStatus(v as JobFilter["status"])}>
                  <SelectTrigger aria-label={t.library.columns.status} className="min-w-32"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["all", "draft", "reviewed"] as const).map((s) => <SelectItem key={s} value={s}>{t.library.status[s]}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={tag ?? "__all__"} onValueChange={(v) => setTag(v === "__all__" ? null : v)}>
                  <SelectTrigger aria-label={t.library.tag} className="min-w-28"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">{t.library.tagAll}</SelectItem>
                    {tags.map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={since} onValueChange={(v) => setSince(v as Since)}>
                  <SelectTrigger aria-label={t.library.date.label} className="min-w-32"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["any", "year", "three"] as const).map((s) => <SelectItem key={s} value={s}>{t.library.date[s]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <p className="w-full truncate text-2xs text-muted-foreground" role="status" title={modeLine}>{modeLine}</p>
            </div>

            {jobs === undefined ? null : jobs.length === 0 ? (
              <div className="grid max-w-3xl gap-2 px-5 py-5">
                <p className="font-semibold">{t.library.empty}</p>
                <p className="leading-relaxed text-muted-foreground">{t.library.emptyHint}</p>
                <p className="text-xs text-faint">{t.library.accepted}</p>
              </div>
            ) : shown.length === 0 ? (
              <p className="px-5 py-4 text-muted-foreground">{t.library.noMatch}</p>
            ) : (
              <table className="w-full table-fixed border-collapse">
                <thead>
                  <tr className="text-left text-2xs text-muted-foreground">
                    <th scope="col" className="py-2 pr-3 pl-5 font-semibold">{t.library.columns.title}</th>
                    <th scope="col" className="hidden w-[18%] px-3 py-2 font-semibold @[640px]:table-cell">{t.library.columns.customer}</th>
                    <th scope="col" className="w-28 px-3 py-2 font-semibold">{t.library.columns.date}</th>
                    <th scope="col" className="hidden w-40 px-3 py-2 font-semibold @[900px]:table-cell">{t.library.columns.size}</th>
                    <th scope="col" className="w-32 px-3 py-2 text-right font-semibold">{t.library.columns.price}</th>
                    <th scope="col" className="w-28 py-2 pr-5 pl-3 font-semibold">{t.library.columns.status}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map(({ job }) => {
                    const c = job.design?.cabinets[0];
                    return (
                      <tr key={job.id} className="cursor-pointer border-t border-border-soft transition-colors hover:bg-accent" onClick={() => onView({ kind: "job", id: job.id })}>
                        <td className="py-2.5 pr-3 pl-5">
                          <button type="button" className="block max-w-full truncate text-left font-semibold" title={job.title} aria-label={t.library.openJob(job.title)}
                            onClick={(e) => { e.stopPropagation(); onView({ kind: "job", id: job.id }); }}>{job.title}</button>
                          {job.tags.length > 0 && (
                            <span className="mt-0.5 flex flex-wrap gap-1">
                              {job.tags.slice(0, 4).map((x) => <Badge key={x} variant="count" className="px-1.5">{x}</Badge>)}
                            </span>
                          )}
                        </td>
                        <td className="hidden truncate px-3 py-2.5 text-muted-foreground @[640px]:table-cell" title={job.customer}>{job.customer}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">
                          {job.date ? new Date(`${job.date}T12:00:00`).toLocaleDateString(intl, { dateStyle: "medium" }) : t.library.noDate}
                        </td>
                        <td className="hidden truncate px-3 py-2.5 text-muted-foreground @[900px]:table-cell">
                          {c ? `${c.width} × ${c.height} × ${c.depth}${(job.design?.cabinets.length ?? 0) > 1 ? ` +${job.design!.cabinets.length - 1}` : ""}` : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {job.actualPrice !== null && job.currency ? money(job.actualPrice, { code: marketOf(job.currency), currency: job.currency }) : <span className="text-faint">—</span>}
                        </td>
                        <td className="py-2.5 pr-5 pl-3">
                          <Badge variant="outline" className={cn(job.status === "draft" ? "border-dashed text-muted-foreground" : "text-foreground")}>{t.library.job.status[job.status]}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
          <p className="px-1 text-xs text-muted-foreground">{t.library.intro}</p>
        </Page>
      </FileDrop>
    </Screen>
  );
}
