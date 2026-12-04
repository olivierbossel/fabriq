import {
  applyAdjustments, MIN_FIT_JOBS, RELIABLE_JOBS, suggestCalibration, validateProfile,
  type CabinetType, type CalibrationResult, type GapMetrics, type Measure,
} from "@timbr/engine";
import { ArrowDown, ArrowUp, ChevronsUpDown, Info, Play, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { ScatterChart, TrendChart } from "../../components/calibration/Charts";
import { Segmented } from "../../components/Field";
import { ChangesView } from "../../components/profile/history";
import { IconButton, Page, Screen, TopBar } from "../../components/shell/TopBar";
import { useI18n } from "../../i18n";
import {
  addToDraft, adjustmentsOf, effectOf, filtered, gapRows, metricsOf, runCalibration, runTags, suggestionsFor, trend,
  type Effect, type GapRow, type MachineTarget, type RunFilter, type SuggestionKey,
} from "../../lib/calibration/service";
import type { CalibrationRun } from "../../lib/calibration/store";
import { marketOf, money } from "../../lib/format";
import { useNav, type LibraryView } from "../../lib/nav";
import { platform } from "../../lib/platform";
import type { ProfileDraft, ProfileVersionSummary } from "../../lib/profiles";

type Since = "any" | "year" | "three";
const sinceDate = (s: Since) => {
  if (s === "any") return null;
  const d = new Date();
  d.setFullYear(d.getFullYear() - (s === "year" ? 1 : 3));
  return d.toISOString().slice(0, 10);
};
const TYPES: CabinetType[] = ["open", "doors", "drawers", "mixed"];
type SortKey = "title" | "date" | "type" | "computed" | "actual" | "gap" | "pct";
const heading = "text-xs font-semibold text-muted-foreground";

/** Library › Calibration: re-price past jobs, compare with reality, follow the gap, suggest changes for the draft. */
export function CalibrationScreen({ onView }: { onView: (v: LibraryView) => void }) {
  const { t, intl } = useI18n();
  const c = t.calibration;
  const nav = useNav();

  /* ---------- profiles to run with, runs, the calibration set ---------- */
  const [versions, setVersions] = useState<ProfileVersionSummary[]>([]);
  const [draft, setDraft] = useState<{ draft: ProfileDraft; valid: boolean } | null>(null);
  const [choice, setChoice] = useState<string>("");
  const [runs, setRuns] = useState<CalibrationRun[] | undefined>(undefined);
  const [setCount, setSetCount] = useState<number | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadProfiles = useCallback(async () => {
    const [v, d] = await Promise.all([platform.profiles.versions(), platform.profiles.getDraft()]);
    setVersions(v);
    setDraft(d ? { draft: d, valid: validateProfile(d.profile).length === 0 } : null);
    setChoice((old) => old || (v[0] ? `v${v[0].version}` : ""));
  }, []);
  const loadRuns = useCallback(async () => {
    const list = await platform.calibration.list();
    setRuns(list);
    return list;
  }, []);
  useEffect(() => {
    void (async () => {
      try {
        await loadProfiles();
        const list = await loadRuns();
        setRunId((id) => id ?? list[0]?.id ?? null);
        setSetCount((await platform.library.calibrationSet()).length);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, [loadProfiles, loadRuns]);

  const run = runs?.find((r) => r.id === runId) ?? runs?.[0];

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const jobs = await platform.library.calibrationSet();
      setSetCount(jobs.length);
      let source: "published" | "draft" = "published";
      let version: number;
      let profile;
      if (choice === "draft" && draft) {
        source = "draft";
        version = draft.draft.basedOn;
        profile = draft.draft.profile;
      } else {
        version = Number(choice.slice(1));
        const v = await platform.profiles.getVersion(version);
        if (!v) throw new Error(`no profile version ${version}`);
        profile = v.profile;
      }
      // Let the button show its busy state before the engine runs.
      await new Promise((r) => setTimeout(r, 0));
      const created = await runCalibration(platform.calibration, { source, version, profile, jobs, now: new Date() });
      await loadRuns();
      setRunId(created.id);
    } catch (e) {
      setError(c.runError(e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  };

  /* ---------- deleting a run ---------- */
  const [deleting, setDeleting] = useState(false);
  const remove = async () => {
    if (!run) return;
    await platform.calibration.remove(run.id);
    setDeleting(false);
    const list = await loadRuns();
    setRunId(list[0]?.id ?? null);
  };

  /* ---------- selection: measure and filters ---------- */
  const [measure, setMeasure] = useState<Measure>("cost");
  const [tag, setTag] = useState<string | null>(null);
  const [since, setSince] = useState<Since>("any");
  const [type, setType] = useState<CabinetType | null>(null);
  const filter: RunFilter = useMemo(() => ({ tag, since: sinceDate(since), type }), [tag, since, type]);
  const tags = useMemo(() => runTags(runs ?? []), [runs]);
  const shown = useMemo(() => (run ? filtered(run, filter) : []), [run, filter]);
  const rows = useMemo(() => gapRows(shown, measure), [shown, measure]);
  const metrics = useMemo(() => metricsOf(shown, measure), [shown, measure]);
  const currency = shown.find((r) => r.currency)?.currency ?? run?.results[0]?.currency ?? "CHF";

  /* ---------- formatting ---------- */
  const fmtMoney = (v: number) => money(v, { code: marketOf(currency), currency });
  const signedMoney = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmtMoney(Math.abs(v))}`;
  const nb = (x: string) => x.replace(" %", "\u00a0%");
  // Fixed decimals, rounded first so a −0.01 % shows as "0.0 %", not "−0.0 %"; a non-breaking space before "%".
  const pctFmt = (v: number, decimals: number, sign: boolean) => {
    const x = Math.round(v * 10 ** (decimals + 2)) / 10 ** (decimals + 2) || 0;
    const n = new Intl.NumberFormat(intl, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(Math.abs(x * 100));
    return `${x > 0 && sign ? "+" : x < 0 ? "−" : ""}${n}\u00a0%`;
  };
  const pctS = (v: number, decimals = 1) => pctFmt(v, decimals, true);
  const pctU = (v: number, decimals = 1) => pctFmt(v, decimals, false);
  const num = (v: number, d = 0) => new Intl.NumberFormat(intl, { maximumFractionDigits: d }).format(v);
  const dateOf = (d: string) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString(intl, { dateStyle: "medium" }) : "—");
  const dateTime = (iso: string) => new Date(iso).toLocaleString(intl, { dateStyle: "medium", timeStyle: "short" });
  const profileOf = (r: CalibrationRun) => c.runProfile(r.profileSource, r.profileVersion);
  const runLabel = (r: CalibrationRun) => c.runLabel(dateTime(r.createdAt), profileOf(r), r.results.length);

  /* ---------- sorting ---------- */
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "pct", desc: true });
  const sorted = useMemo(() => {
    const val = (r: GapRow): string | number => {
      switch (sort.key) {
        case "title": return r.result.title.toLowerCase();
        case "date": return r.result.date;
        case "type": return r.result.cabinetType ?? "";
        case "computed": return r.computed;
        case "actual": return r.actual;
        case "gap": return r.gap;
        case "pct": return r.pct;
      }
    };
    return [...rows].sort((a, b) => {
      const x = val(a);
      const y = val(b);
      const o = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), intl);
      return sort.desc ? -o : o;
    });
  }, [rows, sort, intl]);
  const excluded = useMemo(() => shown.filter((r) => !rows.some((g) => g.result === r)), [shown, rows]);
  const reasonOf = (r: CalibrationResult) => (r.status === "ok" ? c.table.reason.no_actual[measure] : c.table.reason[r.status]);

  /* ---------- trend ---------- */
  const points = useMemo(() => trend(runs ?? [], measure, filter), [runs, measure, filter]);

  /* ---------- suggestions ---------- */
  const base = useMemo(() => suggestCalibration(shown), [shown]);
  const baseKeys = useMemo(() => [...base.cost.map((s) => `cost:${s.category}`), ...base.channels.map((s) => `channel:${s.channel}`)] as SuggestionKey[], [base]);
  const [selected, setSelected] = useState<ReadonlySet<SuggestionKey>>(new Set());
  const [machine, setMachine] = useState<MachineTarget>("time");
  const keysId = baseKeys.join("|");
  useEffect(() => {
    setSelected(new Set(baseKeys));
    setAdded(null);
    // Reset when the run or filter gives other suggestions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keysId, run?.id]);
  const suggestions = useMemo(() => suggestionsFor(shown, selected), [shown, selected]);
  const adjustments = useMemo(() => adjustmentsOf(suggestions, selected, machine), [suggestions, selected, machine]);
  const [effect, setEffect] = useState<Effect | null>(null);
  const [measuring, setMeasuring] = useState(false);
  useEffect(() => {
    if (!run || adjustments.length === 0) return setEffect(null);
    let live = true;
    setMeasuring(true);
    const timer = setTimeout(() => {
      try {
        const e = effectOf(run, filter, adjustments);
        if (live) setEffect(e);
      } catch {
        if (live) setEffect(null);
      } finally {
        if (live) setMeasuring(false);
      }
    }, 30);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [run, filter, adjustments]);
  const adjusted = useMemo(() => (run && adjustments.length ? applyAdjustments(run.profile, adjustments) : null), [run, adjustments]);

  const [added, setAdded] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const add = async () => {
    setAdding(true);
    try {
      const r = await addToDraft(platform.profiles, adjustments);
      setAdded(c.suggest.added(r.basedOn, r.created));
      await loadProfiles();
    } catch (e) {
      setAdded(c.suggest.addError(e instanceof Error ? e.message : String(e)));
    } finally {
      setAdding(false);
    }
  };
  const toggle = (k: SuggestionKey, on: boolean) => setSelected((s) => {
    const n = new Set(s);
    if (on) n.add(k);
    else n.delete(k);
    return n;
  });

  /* ---------- top bar ---------- */
  const crumbs = [{ label: t.library.title, onClick: () => onView({ kind: "list" }) }, { label: c.title }];
  const noJobs = setCount === 0;
  const runButton = (
    <Button className="shrink-0" disabled={busy || noJobs || !choice || (choice === "draft" && !draft?.valid)} onClick={() => void start()}>
      <Play />{busy ? c.running : c.run}
    </Button>
  );
  const top = (
    <TopBar crumbs={crumbs}>
      <Select value={choice} onValueChange={setChoice}>
        <SelectTrigger aria-label={c.profile.label} className="w-auto min-w-0 max-w-72 shrink"><SelectValue /></SelectTrigger>
        <SelectContent>
          {draft && <SelectItem value="draft" disabled={!draft.valid}>{c.profile.draft(draft.draft.basedOn)}</SelectItem>}
          {versions.map((v, i) => <SelectItem key={v.version} value={`v${v.version}`}>{i === 0 ? c.profile.current(v.version) : c.profile.published(v.version)}</SelectItem>)}
        </SelectContent>
      </Select>
      {noJobs ? (
        <Tooltip>
          <TooltipTrigger asChild><span tabIndex={0}>{runButton}</span></TooltipTrigger>
          <TooltipContent className="max-w-64">{c.noJobs}</TooltipContent>
        </Tooltip>
      ) : runButton}
    </TopBar>
  );

  /* ---------- body ---------- */
  const intro = (
    <div className="grid max-w-4xl gap-1">
      <p className="leading-relaxed text-muted-foreground">{c.intro}</p>
      {setCount !== null && <p className="text-xs text-faint">{noJobs ? c.noJobs : c.setCount(setCount)}</p>}
      {draft && !draft.valid && <p className="text-xs text-muted-foreground">{c.profile.draftInvalid}</p>}
    </div>
  );

  if (runs === undefined) return <Screen top={top}><Page>{error && <p className="panel px-5 py-3 font-medium" role="alert">{error}</p>}</Page></Screen>;
  if (!run) {
    return (
      <Screen top={top}>
        <Page className="grid auto-rows-max content-start gap-3">
          {error && <p className="panel px-5 py-3 font-medium" role="alert">{error}</p>}
          <section className="panel grid gap-3 px-5 py-4">
            {intro}
            <div className="grid max-w-3xl gap-1 border-t border-border-soft pt-3">
              <p className="font-semibold">{c.empty.title}</p>
              <p className="leading-relaxed text-muted-foreground">{c.empty.body}</p>
            </div>
          </section>
        </Page>
      </Screen>
    );
  }

  const fitted = base.fittedCategories.length;
  const costJobs = base.costJobs;
  const priceJobs = base.priceJobs;
  const optimised = (run.profile.nesting?.mode ?? "area") === "optimised";
  const cols: Array<{ key: SortKey; label: string; className: string }> = [
    { key: "title", label: c.table.job, className: "pl-5 pr-3 text-left" },
    { key: "date", label: c.table.date, className: "hidden w-28 px-3 text-left @[720px]:table-cell" },
    { key: "type", label: c.table.type, className: "hidden w-36 px-3 text-left @[1000px]:table-cell" },
    { key: "computed", label: c.table.computed, className: "w-32 px-3 text-right" },
    { key: "actual", label: c.table.actual, className: "w-32 px-3 text-right" },
    { key: "gap", label: c.table.gap, className: "w-32 px-3 text-right" },
    { key: "pct", label: c.table.gapPct, className: "w-24 pr-5 pl-3 text-right" },
  ];

  return (
    <Screen top={top}>
      <Page className="grid auto-rows-max content-start gap-3">
        {error && <p className="panel px-5 py-3 font-medium" role="alert">{error}</p>}

        {/* Run, measure and filters. */}
        <section className="panel @container grid gap-3 px-5 py-4" aria-label={c.runs}>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={run.id} onValueChange={setRunId}>
              <SelectTrigger aria-label={c.runs} className="min-w-0 flex-1 basis-72"><SelectValue /></SelectTrigger>
              <SelectContent>
                {runs.map((r) => <SelectItem key={r.id} value={r.id}>{runLabel(r)}</SelectItem>)}
              </SelectContent>
            </Select>
            <IconButton label={c.deleteRun} onClick={() => setDeleting(true)}><Trash2 /></IconButton>
            <Segmented label={c.measure.label} value={measure} onChange={setMeasure}
              options={[{ value: "cost", label: c.measure.cost }, { value: "price", label: c.measure.price }]} />
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={c.filters}>
            <Select value={tag ?? "__all__"} onValueChange={(v) => setTag(v === "__all__" ? null : v)}>
              <SelectTrigger aria-label={c.tag} className="min-w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">{c.tagAll}</SelectItem>
                {tags.map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={since} onValueChange={(v) => setSince(v as Since)}>
              <SelectTrigger aria-label={c.date.label} className="min-w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(["any", "year", "three"] as const).map((s) => <SelectItem key={s} value={s}>{c.date[s]}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={type ?? "__all__"} onValueChange={(v) => setType(v === "__all__" ? null : (v as CabinetType))}>
              <SelectTrigger aria-label={c.type.label} className="min-w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">{c.type.all}</SelectItem>
                {TYPES.map((x) => <SelectItem key={x} value={x}>{c.type[x]}</SelectItem>)}
              </SelectContent>
            </Select>
            <span className="min-w-2 flex-1" />
            <span className="text-xs text-muted-foreground">{c.runMeta(run.engineVersion, `${run.profileName} · ${profileOf(run)}`)}</span>
          </div>
          {metrics && metrics.n < RELIABLE_JOBS && <Note>{c.notReliable(metrics.n)}</Note>}
          {!metrics && <Note>{c.noneCompared[measure]}</Note>}
        </section>

        {/* Summary statistics. */}
        {metrics && <Stats m={metrics} excluded={excluded.length} fmt={{ signedMoney, pctS, pctU }} />}

        {/* Charts. */}
        <div className="@container">
          <div className="grid gap-3 @[1000px]:grid-cols-2">
            <section className="panel grid content-start gap-2 px-5 py-4" aria-labelledby="cal-scatter-h">
              <div>
                <h2 id="cal-scatter-h" className="font-semibold">{c.scatter.title}</h2>
                <p className="text-xs text-muted-foreground">{c.scatter.caption[measure]}</p>
              </div>
              <ScatterChart
                label={c.scatter.aria(rows.length, metrics ? pctU(metrics.mape) : "—")}
                axis={currency} tick={(v) => num(v)} xLabel={c.scatter.x} yLabel={c.scatter.y}
                onPick={(id) => nav.openLibrary({ kind: "job", id })}
                points={rows.map((r) => ({
                  id: r.result.jobId, actual: r.actual, computed: r.computed, outlier: r.outlier,
                  tip: (
                    <>
                      <p className="font-semibold">{r.result.title}</p>
                      <p className="text-muted-foreground">{c.table.computed} {fmtMoney(r.computed)} · {c.table.actual} {fmtMoney(r.actual)}</p>
                      <p>{c.table.gap} {signedMoney(r.gap)} ({pctS(r.pct)}){r.outlier ? ` · ${c.table.outlier}` : ""}</p>
                    </>
                  ),
                }))} />
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-hidden="true">
                <span className="inline-flex items-center gap-1.5"><svg width="10" height="10"><circle cx="5" cy="5" r="4" className="fill-foreground" /></svg>{c.table.job}</span>
                <span className="inline-flex items-center gap-1.5"><svg width="12" height="12"><circle cx="6" cy="6" r="4.5" className="fill-card stroke-foreground" strokeWidth={2} /></svg>{c.scatter.outlier}</span>
                <span className="inline-flex items-center gap-1.5"><svg width="18" height="10"><line x1="1" y1="9" x2="17" y2="1" className="stroke-dimension" /></svg>{c.scatter.line}</span>
                <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-4 rounded-[2px] bg-foreground/10" />{nb(c.scatter.band)}</span>
              </div>
            </section>
            <section className="panel grid content-start gap-2 px-5 py-4" aria-labelledby="cal-trend-h">
              <div>
                <h2 id="cal-trend-h" className="font-semibold">{c.trend.title}</h2>
                <p className="text-xs text-muted-foreground">{c.trend.caption}</p>
              </div>
              <TrendChart label={c.trend.aria(points.length)} pct={(v, d) => pctS(v, d)} mapeLabel={c.trend.mape} biasLabel={c.trend.bias}
                runs={points.map((p) => ({
                  id: p.run.id, tick: p.run.profileSource === "draft" ? `v${p.run.profileVersion}*` : `v${p.run.profileVersion}`,
                  mape: p.metrics?.mape ?? null, bias: p.metrics?.bias ?? null,
                  tip: (
                    <>
                      <p className="font-semibold">{dateTime(p.run.createdAt)} · {profileOf(p.run)}</p>
                      {p.metrics ? (
                        <>
                          <p>{c.trend.mape} {pctU(p.metrics.mape)}</p>
                          <p>{c.trend.bias} {pctS(p.metrics.bias)}</p>
                          <p className="text-muted-foreground">{c.stats.jobs} {p.metrics.n}</p>
                        </>
                      ) : <p className="text-muted-foreground">{c.trend.noData}</p>}
                    </>
                  ),
                }))} />
              {points.length < 2 && <p className="text-xs text-muted-foreground">{c.trend.single}</p>}
            </section>
          </div>
        </div>

        {/* Jobs. */}
        <section className="panel @container overflow-hidden" aria-labelledby="cal-jobs-h">
          <h2 id="cal-jobs-h" className="px-5 pt-4 pb-2 font-semibold">{c.table.title}</h2>
          {rows.length > 0 && (
            <table className="w-full table-fixed border-collapse">
              <thead>
                <tr className="text-2xs text-muted-foreground">
                  {cols.map((col) => {
                    const active = sort.key === col.key;
                    return (
                      <th key={col.key} scope="col" className={cn("py-1.5 font-semibold", col.className)} aria-sort={active ? (sort.desc ? "descending" : "ascending") : "none"}>
                        <button type="button" aria-label={c.table.sort(col.label)}
                          className={cn("inline-flex items-center gap-1 rounded-sm hover:text-foreground", col.className.includes("text-right") && "flex-row-reverse", active && "text-foreground")}
                          onClick={() => setSort((s) => ({ key: col.key, desc: s.key === col.key ? !s.desc : col.key !== "title" && col.key !== "type" }))}>
                          {col.label}
                          {active ? (sort.desc ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />) : <ChevronsUpDown className="size-3 opacity-50" />}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {sorted.map((r) => (
                  <tr key={r.result.jobId} className="cursor-pointer border-t border-border-soft transition-colors hover:bg-primary-soft" onClick={() => nav.openLibrary({ kind: "job", id: r.result.jobId })}>
                    <td className="py-2 pr-3 pl-5">
                      <span className="flex min-w-0 items-center gap-2">
                        <button type="button" className="min-w-0 truncate text-left font-medium" title={r.result.title} aria-label={c.table.open(r.result.title)}
                          onClick={(e) => { e.stopPropagation(); nav.openLibrary({ kind: "job", id: r.result.jobId }); }}>{r.result.title}</button>
                        {r.outlier && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Badge variant="outline" tabIndex={0} className="shrink-0 px-1.5 py-0 text-2xs font-normal text-muted-foreground">{c.table.outlier}</Badge>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-64">{c.table.outlierHint}</TooltipContent>
                          </Tooltip>
                        )}
                      </span>
                    </td>
                    <td className="hidden px-3 py-2 whitespace-nowrap text-muted-foreground @[720px]:table-cell">{dateOf(r.result.date)}</td>
                    <td className="hidden truncate px-3 py-2 text-muted-foreground @[1000px]:table-cell">{r.result.cabinetType ? c.type[r.result.cabinetType] : "—"}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">{fmtMoney(r.computed)}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">{fmtMoney(r.actual)}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">{signedMoney(r.gap)}</td>
                    <td className="py-2 pr-5 pl-3 text-right font-medium whitespace-nowrap">{pctS(r.pct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {excluded.length > 0 && (
            <div className="grid gap-0.5 border-t border-border-soft px-5 py-3 text-xs">
              <p className={heading}>{c.table.excluded}</p>
              {excluded.map((r) => <p key={r.jobId} className="text-muted-foreground"><span className="text-foreground">{r.title}</span> · {reasonOf(r)}</p>)}
            </div>
          )}
          {rows.length === 0 && excluded.length === 0 && <p className="px-5 pb-4 text-muted-foreground">{c.noneCompared[measure]}</p>}
          <div className="pb-2" />
        </section>

        {/* Suggestions. */}
        <section className="panel @container grid gap-4 px-5 py-4" aria-labelledby="cal-suggest-h">
          <div className="grid max-w-4xl gap-1">
            <h2 id="cal-suggest-h" className="font-semibold">{c.suggest.title}</h2>
            <p className="leading-relaxed text-muted-foreground">{c.suggest.intro}</p>
            <p className="text-xs text-muted-foreground">{c.suggest.method(costJobs, priceJobs)}</p>
          </div>
          {costJobs < MIN_FIT_JOBS && priceJobs < MIN_FIT_JOBS ? (
            <Note>{c.suggest.tooFew(Math.max(costJobs, priceJobs))}</Note>
          ) : (
            <>
              {Math.max(costJobs, priceJobs) < RELIABLE_JOBS && <Note>{c.notReliable(Math.max(costJobs, priceJobs))}</Note>}
              {costJobs >= MIN_FIT_JOBS && fitted > 0 && costJobs < 2 * fitted && <Note>{c.suggest.tradeOff(costJobs, fitted)}</Note>}
              {suggestions.cost.length === 0 && suggestions.channels.length === 0 ? (
                <p className="text-muted-foreground">{c.suggest.none}</p>
              ) : (
                <div className="grid gap-4 @[1100px]:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
                  <ul className="grid content-start overflow-hidden rounded-lg border">
                    {suggestions.cost.map((s) => {
                      const key: SuggestionKey = `cost:${s.category}`;
                      const name = c.category[s.category];
                      const what = s.category === "machine" ? c.suggest.what.machine[machine] : s.category === "material" ? c.suggest.what.material[optimised ? "optimised" : "area"] : c.suggest.what[s.category];
                      return (
                        <SuggestionRow key={key} checked={selected.has(key)} onChecked={(v) => toggle(key, v)} label={c.suggest.select(name)}
                          title={name} value={c.suggest.factor(num(s.factor, 3), pctS(s.factor - 1))}
                          detail={<>{what} · {c.suggest.share(pctU(s.share, 0))}</>}
                          extra={s.category === "machine" && (
                            <Segmented label={c.suggest.machineTarget.label} value={machine} onChange={setMachine}
                              options={[{ value: "time", label: c.suggest.machineTarget.time }, { value: "rate", label: c.suggest.machineTarget.rate }]} />
                          )} />
                      );
                    })}
                    {suggestions.channels.map((s) => {
                      const key: SuggestionKey = `channel:${s.channel}`;
                      const name = c.suggest.channel(s.channel);
                      return (
                        <SuggestionRow key={key} checked={selected.has(key)} onChecked={(v) => toggle(key, v)} label={c.suggest.select(name)}
                          title={name} value={c.suggest.factor(num(s.factor, 3), pctS(s.factor - 1))}
                          detail={c.suggest.channelChange(num(s.coefficient, 2), num(s.proposed, 2), s.jobs)} />
                      );
                    })}
                  </ul>
                  <div className="grid content-start gap-2">
                    <p className={heading}>{c.suggest.effect.title}</p>
                    {adjustments.length === 0 ? (
                      <p className="text-muted-foreground">{c.suggest.effect.nothing}</p>
                    ) : (
                      <EffectTable effect={effect} measuring={measuring} pctS={pctS} pctU={pctU} />
                    )}
                  </div>
                </div>
              )}
              {adjusted && (
                <details className="group rounded-lg border px-3 py-2">
                  <summary className="cursor-pointer text-xs font-semibold text-muted-foreground select-none">{c.suggest.changes(adjustments.length)}</summary>
                  <div className="pt-2">
                    <ChangesView before={run.profile} after={adjusted} title={c.suggest.changesTitle} empty={c.suggest.changesEmpty} />
                  </div>
                </details>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="outline" disabled={adding || adjustments.length === 0} title={adjustments.length === 0 ? c.suggest.addNone : undefined} onClick={() => void add()}>
                  {c.suggest.add(adjustments.length)}
                </Button>
                <p className="min-w-0 flex-1 basis-64 text-xs text-muted-foreground">{c.suggest.baseNote}</p>
              </div>
              {added && (
                <div className="flex flex-wrap items-center gap-3 rounded-lg bg-muted px-3 py-2" role="status">
                  <p className="min-w-0 flex-1 basis-64">{added}</p>
                  <Button variant="outline" size="sm" onClick={() => nav.go("profile")}>{c.suggest.openProfile}</Button>
                </div>
              )}
            </>
          )}
        </section>
        <div className="px-1">{intro}</div>
      </Page>

      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{c.deleteRun}</AlertDialogTitle>
            <AlertDialogDescription>{c.deleteConfirm(runLabel(run))}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{c.cancel}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => void remove()}>{c.deleteRun}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Screen>
  );
}

/** A neutral note (not an engine message: no amber). */
function Note({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-relaxed text-foreground" role="note">
      <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
      <span>{children}</span>
    </p>
  );
}

function Stats({ m, excluded, fmt }: { m: GapMetrics; excluded: number; fmt: { signedMoney: (v: number) => string; pctS: (v: number) => string; pctU: (v: number) => string } }) {
  const { t } = useI18n();
  const s = t.calibration.stats;
  const tiles: Array<[string, string, string]> = [
    [s.jobs, String(m.n), s.jobsHint(excluded)],
    [s.meanGap, fmt.signedMoney(m.meanGap), s.meanGapHint],
    [s.medianGap, fmt.signedMoney(m.medianGap), s.medianGapHint],
    [s.mape, fmt.pctU(m.mape), s.mapeHint],
    [s.bias, fmt.pctS(m.bias), s.biasHint(Math.abs(m.bias) < 0.005 ? 0 : Math.sign(m.bias))],
    [s.spread, fmt.pctU(m.spread), s.spreadHint],
  ];
  return (
    <section className="panel @container overflow-hidden" aria-label={s.label}>
      <dl className="grid grid-cols-2 gap-px bg-border-soft @[560px]:grid-cols-3 @[1080px]:grid-cols-6">
        {tiles.map(([label, value, hint]) => (
          <div key={label} className="grid content-start gap-0.5 bg-card px-5 py-3">
            <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
            <dd className="text-xl font-semibold [font-variant-numeric:normal]">{value}</dd>
            <dd className="text-2xs leading-snug text-faint">{hint}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function SuggestionRow({ checked, onChecked, label, title, value, detail, extra }: {
  checked: boolean;
  onChecked: (v: boolean) => void;
  label: string;
  title: string;
  value: string;
  detail: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <li className="flex items-start gap-3 border-border-soft px-3 py-2.5 [&:not(:first-child)]:border-t">
      <Checkbox className="mt-0.5" checked={checked} onCheckedChange={(v) => onChecked(v === true)} aria-label={label} />
      <div className="grid min-w-0 flex-1 gap-0.5">
        <p className="flex flex-wrap items-baseline gap-x-2"><span className="font-medium">{title}</span><span className="tabular-nums">{value}</span></p>
        <p className="text-xs text-muted-foreground">{detail}</p>
      </div>
      {extra}
    </li>
  );
}

function EffectTable({ effect, measuring, pctS, pctU }: { effect: Effect | null; measuring: boolean; pctS: (v: number) => string; pctU: (v: number) => string }) {
  const { t } = useI18n();
  const e = t.calibration.suggest.effect;
  const rows: Array<[string, (m: GapMetrics) => number, (v: number) => string, Measure]> = [
    [e.costMape, (m) => m.mape, pctU, "cost"],
    [e.costBias, (m) => m.bias, pctS, "cost"],
    [e.priceMape, (m) => m.mape, pctU, "price"],
    [e.priceBias, (m) => m.bias, pctS, "price"],
  ];
  return (
    <div className={cn("overflow-hidden rounded-lg border transition-opacity", measuring && "opacity-60")} aria-busy={measuring}>
      <table className="w-full border-collapse">
        <thead>
          <tr className="text-left text-2xs text-muted-foreground">
            <th scope="col" className="py-1.5 pr-2 pl-3 font-semibold">{e.metric}</th>
            <th scope="col" className="px-2 py-1.5 text-right font-semibold">{e.now}</th>
            <th scope="col" className="py-1.5 pr-3 pl-2 text-right font-semibold">{e.after}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, get, fmt, measure]) => {
            const before = effect?.before[measure];
            const after = effect?.after[measure];
            return (
              <tr key={label} className="border-t border-border-soft">
                <td className="py-1.5 pr-2 pl-3">{label}</td>
                <td className="px-2 py-1.5 text-right text-muted-foreground tabular-nums">{before ? fmt(get(before)) : "—"}</td>
                <td className="py-1.5 pr-3 pl-2 text-right font-medium tabular-nums">{after ? fmt(get(after)) : measuring ? e.computing : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
