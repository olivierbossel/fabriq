import type { CompanyProfile } from "@timbr/engine";
import { FilePlus2, FileSpreadsheet, Search, Target } from "lucide-react";
import { lazy, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { FileDrop } from "../components/FileDrop";
import { LibraryTabs } from "../components/shell/LibraryTabs";
import { Page, Screen, TopBar } from "../components/shell/TopBar";
import { useFilePicker } from "../hooks/use-file-picker";
import { InfoTip } from "../components/InfoTip";
import { useI18n } from "../i18n";
import { useAiSettings } from "../lib/ai-settings";
import { PRICING_UI } from "../lib/features";
import { marketOf, money } from "../lib/format";
import { addMessages } from "../lib/library/add-messages";
import { LIBRARY_ACCEPT } from "../lib/library/documents";
import { allTags, filterJobs, searchJobs, type JobFilter } from "../lib/library/rank";
import { addDocuments, embeddingRoute, indexJobs, useLibraryJobs, vectorSimilarities } from "../lib/library/service";
import type { Job } from "../lib/library/store";
import { useNav, type LibraryView } from "../lib/nav";

const JobScreen = lazy(() => import("./library/JobScreen").then((m) => ({ default: m.JobScreen })));
const CalibrationScreen = lazy(() => import("./library/CalibrationScreen").then((m) => ({ default: m.CalibrationScreen })));
const TexturesScreen = lazy(() => import("./library/TexturesScreen").then((m) => ({ default: m.TexturesScreen })));
const PriceListScreen = lazy(() => import("./library/PriceListScreen").then((m) => ({ default: m.PriceListScreen })));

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
    // Price lists and calibration only make sense with pricing, which is out of the interface for now.
    case "priceList":
      return PRICING_UI ? <PriceListScreen profile={profile} onView={onView} onOpenModels={onOpenModels} /> : <LibraryList onView={onView} />;
    case "calibration":
      return PRICING_UI ? <CalibrationScreen onView={onView} /> : <LibraryList onView={onView} />;
    case "textures":
      return <TexturesScreen openId={view.id} onView={onView} />;
  }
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
function useVectorSearch(jobs: Job[] | undefined) {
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
      <TopBar crumbs={[{ label: t.library.title }]} center={<LibraryTabs value="jobs" onChange={(tab) => tab === "textures" && onView({ kind: "textures" })} />}>
        {PRICING_UI && (
          <>
            <Button variant="outline" className="shrink-0" title={t.calibration.openHint} onClick={() => onView({ kind: "calibration" })}><Target />{t.calibration.open}</Button>
            <Button variant="outline" className="shrink-0" onClick={() => onView({ kind: "priceList" })}><FileSpreadsheet />{t.library.importPriceList}</Button>
          </>
        )}
        <Button className="shrink-0" disabled={busy !== null} title={t.library.addJobHint} onClick={picker.open}><FilePlus2 />{t.library.addJob}</Button>
        {picker.input}
      </TopBar>
    }>
      <FileDrop onFiles={(f) => void add(f)} disabled={busy !== null} label={t.library.drop} className="flex min-h-0 flex-1 flex-col">
        <Page className="grid content-start gap-4">
          {(error || addError) && <p className="panel px-6 py-3 font-medium text-foreground" role="alert">{error ?? addError}</p>}
          {(busy !== null || notes.length > 0) && (
            <div className="panel grid gap-0.5 px-6 py-3 text-xs" role="status">
              {busy !== null && <p className="font-medium">{t.library.adding(busy)}</p>}
              {notes.map((n, i) => <p key={i} className="text-foreground">{n}</p>)}
            </div>
          )}
          <section className="panel @container overflow-hidden" aria-labelledby="library-h">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-6 pt-6 pb-4 xl:px-8">
              <h2 id="library-h" className="sr-only">{t.library.title}</h2>
              <div className="relative min-w-48 flex-1">
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.library.searchPlaceholder}
                  aria-label={t.library.search} className="pl-9" />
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
                <InfoTip label={t.library.title}>
                  <span className="grid gap-1.5"><span>{t.library.intro}</span><span role="status">{modeLine}</span></span>
                </InfoTip>
              </div>
            </div>

            {jobs === undefined ? null : jobs.length === 0 ? (
              <p className="flex items-center gap-2 px-6 pb-6 text-muted-foreground xl:px-8">
                {t.library.empty}<InfoTip label={t.library.empty}>{t.library.emptyHint} {t.library.accepted}</InfoTip>
              </p>
            ) : shown.length === 0 ? (
              <p className="px-6 pb-6 text-muted-foreground xl:px-8">{t.library.noMatch}</p>
            ) : (
              <table className="w-full table-fixed border-collapse">
                <thead>
                  <tr className="border-b border-border-soft text-left text-xs text-muted-foreground">
                    <th scope="col" className="py-2.5 pr-3 pl-6 font-medium xl:pl-8">{t.library.columns.title}</th>
                    <th scope="col" className="hidden w-[18%] px-3 py-2.5 font-medium @[640px]:table-cell">{t.library.columns.customer}</th>
                    <th scope="col" className="w-28 px-3 py-2.5 font-medium">{t.library.columns.date}</th>
                    <th scope="col" className="hidden w-40 px-3 py-2.5 font-medium @[900px]:table-cell">{t.library.columns.size}</th>
                    <th scope="col" className="w-32 px-3 py-2.5 text-right font-medium">{t.library.columns.price}</th>
                    <th scope="col" className="w-28 py-2.5 pr-6 pl-3 font-medium xl:pr-8">{t.library.columns.status}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map(({ job }) => {
                    const c = job.design?.cabinets[0];
                    return (
                      <tr key={job.id} className="cursor-pointer border-t border-border-soft transition-colors hover:bg-accent" onClick={() => onView({ kind: "job", id: job.id })}>
                        <td className="py-3 pr-3 pl-6 xl:pl-8">
                          <button type="button" className="block max-w-full truncate text-left font-semibold" title={job.title} aria-label={t.library.openJob(job.title)}
                            onClick={(e) => { e.stopPropagation(); onView({ kind: "job", id: job.id }); }}>{job.title}</button>
                          {job.tags.length > 0 && (
                            <span className="mt-1 flex flex-wrap gap-1">
                              {job.tags.slice(0, 4).map((x) => <Badge key={x} variant="count" className="px-1.5">{x}</Badge>)}
                            </span>
                          )}
                        </td>
                        <td className="hidden truncate px-3 py-3 text-muted-foreground @[640px]:table-cell" title={job.customer}>{job.customer}</td>
                        <td className="px-3 py-3 whitespace-nowrap text-muted-foreground">
                          {job.date ? new Date(`${job.date}T12:00:00`).toLocaleDateString(intl, { dateStyle: "medium" }) : t.library.noDate}
                        </td>
                        <td className="hidden truncate px-3 py-3 text-muted-foreground @[900px]:table-cell">
                          {c ? `${c.width} × ${c.height} × ${c.depth}${(job.design?.cabinets.length ?? 0) > 1 ? ` +${job.design!.cabinets.length - 1}` : ""}` : "—"}
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          {job.actualPrice !== null && job.currency ? money(job.actualPrice, { code: marketOf(job.currency), currency: job.currency }) : <span className="text-faint">—</span>}
                        </td>
                        <td className="py-3 pr-6 pl-3 xl:pr-8">
                          <Badge variant="outline" className={cn(job.status === "draft" ? "border-dashed text-muted-foreground" : "text-foreground")}>{t.library.job.status[job.status]}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        </Page>
      </FileDrop>
    </Screen>
  );
}
