import type { CompanyProfileInput } from "@timbr/engine";
import { useCallback, useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { useI18n } from "../i18n";
import { money } from "../lib/format";
import { platform } from "../lib/platform";
import type { Project, ProjectSummary, QuoteSummary, StoredQuote } from "../lib/projects";
import { sampleProject } from "../sample-project";
import { IntakeScreen } from "./IntakeScreen";
import { ProjectScreen } from "./ProjectScreen";

/** Where the Projects section is: the list, one project, its quote history, or one stored quote. */
export type ProjectsView =
  | { kind: "list" }
  | { kind: "project"; id: string }
  | { kind: "quotes"; id: string }
  | { kind: "quote"; id: string; quoteId: string }
  | { kind: "intake"; id: string };

const field = "rounded-md border border-line bg-sheet px-2 py-1 text-sm text-ink hover:border-ink-faint";
const secondary = "shrink-0 rounded-md border border-line bg-sheet px-3 py-1 text-sm font-medium text-ink hover:border-ink-faint disabled:text-ink-faint disabled:hover:border-line";
const quiet = "text-xs text-ink-muted underline-offset-2 hover:text-ink hover:underline";
const sheet = "rounded-lg border border-line bg-sheet";
const th = "px-3 py-1.5 font-semibold first:pl-5 last:pr-5";
const td = "px-3 py-2 first:pl-5 last:pr-5";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The sample project is added once, on the first start with a never-seeded store. */
let seeding: Promise<unknown> | null = null;
function ensureSeeded() {
  seeding ??= platform.projects.seed(sampleProject).catch((e) => {
    seeding = null;
    throw e;
  });
  return seeding;
}

/** Loads data for a screen; `reload` runs the loader again. */
function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(load, deps);
  const reload = useCallback(async () => {
    try {
      setData(await run());
      setError(null);
    } catch (e) {
      setError(message(e));
    }
  }, [run]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, error, setError, reload };
}

export function ProjectsSection({ view, onView, profileInput, onOpenModels }: {
  view: ProjectsView;
  onView: (view: ProjectsView) => void;
  profileInput: CompanyProfileInput;
  /** Switches to the AI models section (drawing intake without a usable model). */
  onOpenModels: () => void;
}) {
  switch (view.kind) {
    case "list":
      return <ProjectList onOpen={(id) => onView({ kind: "project", id })} />;
    case "project":
      return <OpenProject key={view.id} id={view.id} onView={onView} profileInput={profileInput} />;
    case "quotes":
      return <QuoteHistory key={view.id} id={view.id} onView={onView} />;
    case "quote":
      return <OpenQuote key={view.quoteId} view={view} onView={onView} profileInput={profileInput} />;
    case "intake":
      return <Intake key={view.id} id={view.id} onView={onView} profileInput={profileInput} onOpenModels={onOpenModels} />;
  }
}

function Page({ children }: { children: ReactNode }) {
  return <main className="min-h-0 overflow-auto px-8 py-7">{children}</main>;
}

function ErrorLine({ error }: { error: string | null }) {
  const { t } = useI18n();
  return error ? <p className="mt-3 font-medium text-ink" role="alert">{t.projects.error(error)}</p> : null;
}

/* Project list ---------------------------------------------------------------------------------- */

function ProjectList({ onOpen }: { onOpen: (id: string) => void }) {
  const { t } = useI18n();
  const { data: projects, error, setError, reload } = useLoad(async () => {
    await ensureSeeded();
    return platform.projects.list();
  }, []);

  const act = async (f: () => Promise<unknown>) => {
    try {
      await f();
      await reload();
    } catch (e) {
      setError(message(e));
    }
  };

  return (
    <Page>
      <h1 className="text-[17px] leading-tight font-semibold">{t.projects.title}</h1>
      <p className="mt-2 max-w-3xl leading-relaxed text-ink-muted">
        {t.projects.intro} {platform.kind === "desktop" ? t.projects.storedDesktop : t.projects.storedBrowser}
      </p>
      <ErrorLine error={error} />

      <div className="mt-5 grid max-w-6xl items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        {projects === undefined ? <div /> : projects.length === 0 ? (
          <p className={`${sheet} px-5 py-4 leading-relaxed text-ink-muted`}>{t.projects.empty}</p>
        ) : (
          <div className={`${sheet} overflow-hidden`}>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="text-left text-2xs text-ink-muted">
                  <th scope="col" className={th}>{t.projects.head.name}</th>
                  <th scope="col" className={th}>{t.projects.head.customer}</th>
                  <th scope="col" className={`${th} text-right`}>{t.projects.head.quotes}</th>
                  <th scope="col" className={`${th} hidden min-[1100px]:table-cell`}>{t.projects.head.changed}</th>
                  <th scope="col" className={th}><span className="sr-only">{t.projects.actions}</span></th>
                </tr>
              </thead>
              <tbody>
                {projects.map((p) => (
                  <ProjectRow key={p.id} project={p} onOpen={() => onOpen(p.id)}
                    onSave={(patch) => act(() => platform.projects.update(p.id, patch))}
                    onDuplicate={() => act(() => platform.projects.duplicate(p.id, t.projects.copyName(p.name)))}
                    onDelete={() => act(() => platform.projects.remove(p.id))} />
                ))}
              </tbody>
            </table>
          </div>
        )}

        <NewProject onCreate={async (input) => {
          try {
            const p = await platform.projects.create({ ...input, design: sampleProject.design });
            onOpen(p.id);
          } catch (e) {
            setError(message(e));
          }
        }} />
      </div>
    </Page>
  );
}

interface Details {
  name: string;
  customer: string;
  notes: string;
}

function DetailFields({ value, onChange, idPrefix, invalid }: { value: Details; onChange: (d: Details) => void; idPrefix: string; invalid: boolean }) {
  const { t } = useI18n();
  return (
    <>
      <label className="grid gap-1 text-xs text-ink-muted">
        {t.projects.name}
        <input id={`${idPrefix}-name`} className={field} value={value.name} aria-invalid={invalid || undefined}
          onChange={(e) => onChange({ ...value, name: e.target.value })} />
        {invalid && <span className="font-medium text-ink" role="alert">{t.projects.nameRequired}</span>}
      </label>
      <label className="grid gap-1 text-xs text-ink-muted">
        {t.projects.customer}
        <input className={field} value={value.customer} onChange={(e) => onChange({ ...value, customer: e.target.value })} />
      </label>
      <label className="grid gap-1 text-xs text-ink-muted">
        {t.projects.notes}
        <textarea rows={2} className={`${field} resize-y`} value={value.notes} onChange={(e) => onChange({ ...value, notes: e.target.value })} />
      </label>
    </>
  );
}

function NewProject({ onCreate }: { onCreate: (d: Details) => Promise<void> }) {
  const { t } = useI18n();
  const empty = { name: "", customer: "", notes: "" };
  const [draft, setDraft] = useState<Details>(empty);
  const [invalid, setInvalid] = useState(false);
  const submit = async () => {
    if (!draft.name.trim()) return setInvalid(true);
    await onCreate(draft);
    setDraft(empty);
    setInvalid(false);
  };
  return (
    <form className={`${sheet} grid gap-3 px-5 py-4`} aria-labelledby="new-project-h"
      onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <h2 id="new-project-h" className="text-xs font-semibold text-ink-muted">{t.projects.new}</h2>
      <DetailFields idPrefix="new" value={draft} invalid={invalid} onChange={(d) => { setDraft(d); if (d.name.trim()) setInvalid(false); }} />
      <p className="text-xs text-ink-muted">{t.projects.newHint}</p>
      <div>
        <button type="submit" className="rounded-md border border-accent bg-accent px-3.5 py-1.5 font-medium text-white hover:bg-accent-hover">
          {t.projects.create}
        </button>
      </div>
    </form>
  );
}

function ProjectRow({ project: p, onOpen, onSave, onDuplicate, onDelete }: {
  project: ProjectSummary;
  onOpen: () => void;
  onSave: (d: Details) => Promise<void>;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const { t, intl } = useI18n();
  const [mode, setMode] = useState<"idle" | "edit" | "confirm">("idle");
  const [draft, setDraft] = useState<Details | null>(null);
  const [invalid, setInvalid] = useState(false);

  const edit = async () => {
    const full = await platform.projects.get(p.id);
    setDraft({ name: p.name, customer: p.customer, notes: full?.notes ?? "" });
    setInvalid(false);
    setMode("edit");
  };
  const save = async () => {
    if (!draft) return;
    if (!draft.name.trim()) return setInvalid(true);
    await onSave(draft);
    setMode("idle");
  };

  const stop = (f: () => void) => (e: MouseEvent) => {
    e.stopPropagation();
    f();
  };

  return (
    <>
      <tr className={`border-t border-line-row ${mode === "idle" ? "cursor-pointer hover:bg-accent-soft" : ""}`} onClick={mode === "idle" ? onOpen : undefined}>
        <td className={`${td} min-w-40`}>
          <button type="button" className="text-left font-semibold" aria-label={t.projects.open(p.name)}
            onClick={stop(onOpen)}>{p.name}</button>
        </td>
        <td className={`${td} text-ink-muted`}>{p.customer}</td>
        <td className={`${td} text-right font-semibold`}>{p.quoteCount}</td>
        <td className={`${td} hidden whitespace-nowrap text-ink-muted min-[1100px]:table-cell`}>
          {new Date(p.updatedAt).toLocaleString(intl, { dateStyle: "medium", timeStyle: "short" })}
        </td>
        <td className={`${td} whitespace-nowrap text-right`}>
          {mode === "idle" && (
            <span className="inline-flex gap-3">
              <button type="button" className={quiet} onClick={stop(() => void edit())}>{t.projects.edit}</button>
              <button type="button" className={quiet} onClick={stop(onDuplicate)}>{t.projects.duplicate}</button>
              <button type="button" className={quiet} onClick={stop(() => setMode("confirm"))}>{t.projects.delete}</button>
            </span>
          )}
        </td>
      </tr>
      {mode === "confirm" && (
        <tr className="border-t border-line-row">
          <td colSpan={5} className={td}>
            <span className="flex flex-wrap items-center justify-end gap-2 text-xs">
              {t.projects.confirmDelete(p.quoteCount)}
              <button type="button" className={secondary} onClick={() => { setMode("idle"); onDelete(); }}>{t.projects.delete}</button>
              <button type="button" className={secondary} autoFocus onClick={() => setMode("idle")}>{t.projects.cancel}</button>
            </span>
          </td>
        </tr>
      )}
      {mode === "edit" && draft && (
        <tr className="border-t border-line-row">
          <td colSpan={5} className={td}>
            <form className="grid gap-3 py-1 lg:grid-cols-3" onSubmit={(e) => { e.preventDefault(); void save(); }}
              onKeyDown={(e) => e.key === "Escape" && setMode("idle")}>
              <DetailFields idPrefix={`edit-${p.id}`} value={draft} invalid={invalid} onChange={setDraft} />
              <div className="flex gap-2 lg:col-span-3">
                <button type="submit" className={secondary}>{t.projects.save}</button>
                <button type="button" className={secondary} onClick={() => setMode("idle")}>{t.projects.cancel}</button>
              </div>
            </form>
          </td>
        </tr>
      )}
    </>
  );
}

/* One project ----------------------------------------------------------------------------------- */

function OpenProject({ id, onView, profileInput }: { id: string; onView: (v: ProjectsView) => void; profileInput: CompanyProfileInput }) {
  const { t } = useI18n();
  const { data, error } = useLoad(async () => {
    const [project, quotes] = await Promise.all([platform.projects.get(id), platform.projects.listQuotes(id)]);
    return { project, count: quotes.length };
  }, [id]);
  const [created, setCreated] = useState(0);

  if (error) return <Page><ErrorLine error={error} /></Page>;
  if (!data) return <Page>{null}</Page>;
  if (!data.project) return <ProjectGone onBack={() => onView({ kind: "list" })} />;
  return (
    <ProjectScreen project={data.project} profileInput={profileInput}
      back={{ label: t.projects.back, onClick: () => onView({ kind: "list" }) }}
      quoteCount={data.count + created}
      onOpenQuotes={() => onView({ kind: "quotes", id })}
      onSaveDesign={(design) => platform.projects.update(id, { design })}
      onReadDrawing={() => onView({ kind: "intake", id })}
      onCreateQuote={async (quote) => {
        const saved = await platform.projects.createQuote(id, quote);
        setCreated((n) => n + 1);
        return saved;
      }} />
  );
}

/** Drawing intake for a project: nothing is stored until the proposal is applied or saved as a new project. */
function Intake({ id, onView, profileInput, onOpenModels }: {
  id: string;
  onView: (v: ProjectsView) => void;
  profileInput: CompanyProfileInput;
  onOpenModels: () => void;
}) {
  const { data, error } = useLoad(async () => {
    const [project, quotes] = await Promise.all([platform.projects.get(id), platform.projects.listQuotes(id)]);
    return { project, count: quotes.length };
  }, [id]);
  if (error) return <Page><ErrorLine error={error} /></Page>;
  if (!data) return <Page>{null}</Page>;
  if (!data.project) return <ProjectGone onBack={() => onView({ kind: "list" })} />;
  return (
    <IntakeScreen project={data.project} quoteCount={data.count} profileInput={profileInput}
      onBack={() => onView({ kind: "project", id })}
      onOpenModels={onOpenModels}
      onApply={async (design) => {
        await platform.projects.update(id, { design });
        onView({ kind: "project", id });
      }}
      onCreate={async (input) => {
        const p = await platform.projects.create(input);
        onView({ kind: "project", id: p.id });
      }} />
  );
}

function ProjectGone({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  useEffect(onBack, [onBack]);
  return <Page><p className="text-ink-muted">{t.projects.empty}</p></Page>;
}

function BackLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-md text-ink-muted hover:text-ink">
      <span aria-hidden="true">‹ </span>{label}
    </button>
  );
}

/* Quote history --------------------------------------------------------------------------------- */

function QuoteHistory({ id, onView }: { id: string; onView: (v: ProjectsView) => void }) {
  const { t, intl } = useI18n();
  const { data, error } = useLoad(async () => {
    const [project, quotes] = await Promise.all([platform.projects.get(id), platform.projects.listQuotes(id)]);
    return { project, quotes };
  }, [id]);
  const open = (q: QuoteSummary) => onView({ kind: "quote", id, quoteId: q.id });

  return (
    <Page>
      {data?.project && <BackLink label={data.project.name} onClick={() => onView({ kind: "project", id })} />}
      <h1 className="mt-2 text-[17px] leading-tight font-semibold">{t.quotes.title}</h1>
      <p className="mt-2 max-w-3xl leading-relaxed text-ink-muted">{t.quotes.intro}</p>
      <ErrorLine error={error} />
      {data && (
        <div className="mt-5 max-w-6xl">
          {data.quotes.length === 0 ? (
            <p className={`${sheet} px-5 py-4 leading-relaxed text-ink-muted`}>{t.quotes.none}</p>
          ) : (
            <div className={`${sheet} overflow-hidden`}>
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="text-left text-2xs text-ink-muted">
                    <th scope="col" className={`${th} text-right`}>{t.quotes.head.number}</th>
                    <th scope="col" className={th}>{t.quotes.head.date}</th>
                    <th scope="col" className={`${th} text-right`}>{t.quotes.head.total}</th>
                    <th scope="col" className={th}>{t.quotes.head.market}</th>
                    <th scope="col" className={th}>{t.quotes.head.channel}</th>
                    <th scope="col" className={th}>{t.quotes.head.versions}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.quotes.map((q) => (
                    <tr key={q.id} className="cursor-pointer border-t border-line-row hover:bg-accent-soft" onClick={() => open(q)}>
                      <td className={`${td} w-16 text-right font-semibold`}>
                        <button type="button" aria-label={t.quotes.open(q.number)} onClick={(e) => { e.stopPropagation(); open(q); }}>{q.number}</button>
                      </td>
                      <td className={`${td} whitespace-nowrap`}>{new Date(q.createdAt).toLocaleString(intl, { dateStyle: "medium", timeStyle: "short" })}</td>
                      <td className={`${td} text-right font-semibold whitespace-nowrap`}>
                        {q.gross === null ? <span className="font-normal text-ink-muted">{t.quotes.noPrice}</span> : money(q.gross, { code: q.market, currency: q.currency })}
                      </td>
                      <td className={`${td} whitespace-nowrap`}>{q.market} · {q.currency}</td>
                      <td className={td}>{q.channel}</td>
                      <td className={`${td} whitespace-nowrap text-ink-muted`}>{t.quotes.versions(q.engineVersion, q.profileId, q.profileVersion)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Page>
  );
}

/* One stored quote ------------------------------------------------------------------------------ */

function OpenQuote({ view, onView, profileInput }: {
  view: { id: string; quoteId: string };
  onView: (v: ProjectsView) => void;
  profileInput: CompanyProfileInput;
}) {
  const { t } = useI18n();
  const { data, error } = useLoad(async (): Promise<{ project: Project | null; quote: StoredQuote | null }> => {
    const [project, quote] = await Promise.all([platform.projects.get(view.id), platform.projects.getQuote(view.quoteId)]);
    return { project, quote };
  }, [view.id, view.quoteId]);

  if (error) return <Page><ErrorLine error={error} /></Page>;
  if (!data) return <Page>{null}</Page>;
  if (!data.project || !data.quote) return <ProjectGone onBack={() => onView({ kind: "list" })} />;
  return (
    <ProjectScreen project={data.project} profileInput={profileInput} stored={data.quote}
      back={{ label: t.quotes.title, onClick: () => onView({ kind: "quotes", id: view.id }) }} />
  );
}
