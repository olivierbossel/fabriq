import { parseProfile, type CompanyProfile } from "@timbr/engine";
import { Copy, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ProjectDialog, type Details } from "../components/ProjectDialog";
import { Page, Screen, TopBar } from "../components/shell/TopBar";
import { useI18n } from "../i18n";
import { useNav, type InspectorTab, type ProjectsView } from "../lib/nav";
import { platform } from "../lib/platform";
import { useProjects } from "../lib/projects-context";
import type { Project, ProjectSummary, QuoteSummary, StoredQuote } from "../lib/projects";
import { IntakeScreen } from "./IntakeScreen";
import { ProjectScreen } from "./ProjectScreen";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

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

export function ProjectsSection({ view, onView, profile, onOpenModels }: {
  view: ProjectsView;
  onView: (view: ProjectsView) => void;
  profile: CompanyProfile;
  /** Switches to the AI models section (drawing intake without a usable model). */
  onOpenModels: () => void;
}) {
  switch (view.kind) {
    case "list":
      return <ProjectList onOpen={(id) => onView({ kind: "project", id })} />;
    case "project":
      return <OpenProject key={view.id} id={view.id} tab={view.tab} onView={onView} profile={profile} />;
    case "quote":
      return <OpenQuote key={view.quoteId} view={view} onView={onView} profile={profile} />;
    case "intake":
      return <Intake key={view.id} id={view.id} onView={onView} profile={profile} onOpenModels={onOpenModels} />;
  }
}

function ErrorLine({ error }: { error: string | null }) {
  const { t } = useI18n();
  return error ? <p className="panel px-5 py-4 font-medium text-foreground" role="alert">{t.projects.error(error)}</p> : null;
}

/** A screen still loading or failed: the top bar and, when there is one, the error. */
function Pending({ error }: { error: string | null }) {
  const { t } = useI18n();
  const nav = useNav();
  return (
    <Screen top={<TopBar crumbs={[{ label: t.projects.title, onClick: () => nav.openProjects({ kind: "list" }) }, { label: "…" }]} />}>
      <ErrorLine error={error} />
    </Screen>
  );
}

/* Project list ---------------------------------------------------------------------------------- */

function ProjectList({ onOpen }: { onOpen: (id: string) => void }) {
  const { t } = useI18n();
  const nav = useNav();
  const { projects, error: loadError, reload } = useProjects();
  const [error, setError] = useState<string | null>(null);

  const act = async (f: () => Promise<unknown>) => {
    try {
      await f();
      await reload();
      setError(null);
    } catch (e) {
      setError(message(e));
    }
  };

  return (
    <Screen top={
      <TopBar crumbs={[{ label: t.projects.title }]}>
        <Button onClick={nav.openNewProject} className="shrink-0"><Plus />{t.projects.new}</Button>
      </TopBar>
    }>
      <Page className="grid content-start gap-3">
        <ErrorLine error={error ?? loadError} />
        <section className="panel overflow-hidden" aria-labelledby="projects-h">
          <div className="flex items-baseline gap-3 border-b px-5 py-3.5">
            <h2 id="projects-h" className="font-semibold">{t.projects.title}</h2>
            {projects && <Badge variant="count">{projects.length}</Badge>}
            <p className="ml-auto hidden truncate text-xs text-muted-foreground lg:block">
              {t.projects.intro} {platform.kind === "desktop" ? t.projects.storedDesktop : t.projects.storedBrowser}
            </p>
          </div>
          {projects === undefined ? null : projects.length === 0 ? (
            <p className="px-5 py-4 leading-relaxed text-muted-foreground">{t.projects.empty}</p>
          ) : (
            <table className="w-full border-collapse">
              <thead>
                <tr className="text-left text-2xs text-muted-foreground">
                  <th scope="col" className="py-2 pr-3 pl-5 font-semibold">{t.projects.head.name}</th>
                  <th scope="col" className="px-3 py-2 font-semibold">{t.projects.head.customer}</th>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">{t.projects.head.quotes}</th>
                  <th scope="col" className="hidden px-3 py-2 font-semibold min-[1100px]:table-cell">{t.projects.head.changed}</th>
                  <th scope="col" className="w-12 py-2 pr-3 pl-1"><span className="sr-only">{t.projects.actions}</span></th>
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
          )}
        </section>
        <p className="px-1 text-xs text-muted-foreground lg:hidden">
          {t.projects.intro} {platform.kind === "desktop" ? t.projects.storedDesktop : t.projects.storedBrowser}
        </p>
      </Page>
    </Screen>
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
  const [editing, setEditing] = useState<Details | null>(null);
  const [confirming, setConfirming] = useState(false);

  const edit = async () => {
    const full = await platform.projects.get(p.id);
    setEditing({ name: p.name, customer: p.customer, notes: full?.notes ?? "" });
  };

  return (
    <tr className="group cursor-pointer border-t border-border-soft transition-colors hover:bg-accent" onClick={onOpen}>
      <td className="min-w-40 py-2.5 pr-3 pl-5">
        <button type="button" className="text-left font-semibold" aria-label={t.projects.open(p.name)}
          onClick={(e) => { e.stopPropagation(); onOpen(); }}>{p.name}</button>
      </td>
      <td className="px-3 py-2.5 text-muted-foreground">{p.customer}</td>
      <td className="px-3 py-2.5 text-right">
        {p.quoteCount > 0 ? <Badge variant="count">{p.quoteCount}</Badge> : <span className="text-faint">0</span>}
      </td>
      <td className="hidden px-3 py-2.5 whitespace-nowrap text-muted-foreground min-[1100px]:table-cell">
        {new Date(p.updatedAt).toLocaleString(intl, { dateStyle: "medium", timeStyle: "short" })}
      </td>
      <td className="py-1.5 pr-3 pl-1 text-right" onClick={(e) => e.stopPropagation()}>
        {/* Not modal: a dialog opened from an item must not inherit the menu's pointer lock. */}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={t.dialogs.projectActions(p.name)} className="text-muted-foreground">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => void edit()}><Pencil />{t.projects.edit}</DropdownMenuItem>
            <DropdownMenuItem onSelect={onDuplicate}><Copy />{t.projects.duplicate}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setConfirming(true)}><Trash2 />{t.projects.delete}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <ProjectDialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}
          title={t.dialogs.editProject} submitLabel={t.projects.save} initial={editing ?? { name: "", customer: "", notes: "" }}
          onSubmit={onSave} />

        <AlertDialog open={confirming} onOpenChange={setConfirming}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t.dialogs.deleteProject}</AlertDialogTitle>
              <AlertDialogDescription>{t.projects.confirmDelete(p.quoteCount)} {t.dialogs.deleteHint}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t.projects.cancel}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={onDelete}>{t.projects.delete}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </td>
    </tr>
  );
}

/* One project ----------------------------------------------------------------------------------- */

function OpenProject({ id, tab, onView, profile }: { id: string; tab: InspectorTab | undefined; onView: (v: ProjectsView) => void; profile: CompanyProfile }) {
  const { t } = useI18n();
  const projects = useProjects();
  const { data, error, reload } = useLoad(async () => {
    const [project, quotes] = await Promise.all([platform.projects.get(id), platform.projects.listQuotes(id)]);
    return { project, quotes };
  }, [id]);
  const { reload: reloadList } = projects;
  // The list orders projects by their last change: refresh it when leaving a project that may have been edited.
  useEffect(() => () => void reloadList(), [reloadList]);

  if (error || !data) return <Pending error={error} />;
  if (!data.project) return <ProjectGone onBack={() => onView({ kind: "list" })} />;
  return (
    <ProjectScreen project={data.project} profile={profile}
      crumbs={[{ label: t.projects.title, onClick: () => onView({ kind: "list" }) }]}
      quotes={data.quotes} initialTab={tab}
      onOpenQuote={(q) => onView({ kind: "quote", id, quoteId: q.id })}
      onSaveDesign={(design) => platform.projects.update(id, { design })}
      onReadDrawing={() => onView({ kind: "intake", id })}
      onCreateQuote={async (quote) => {
        const saved = await platform.projects.createQuote(id, quote);
        await Promise.all([reload(), reloadList()]);
        return saved;
      }} />
  );
}

/** Drawing intake for a project: nothing is stored until the proposal is applied or saved as a new project. */
function Intake({ id, onView, profile, onOpenModels }: {
  id: string;
  onView: (v: ProjectsView) => void;
  profile: CompanyProfile;
  onOpenModels: () => void;
}) {
  const { reload: reloadList } = useProjects();
  const { data, error } = useLoad(async () => {
    const [project, quotes] = await Promise.all([platform.projects.get(id), platform.projects.listQuotes(id)]);
    return { project, count: quotes.length };
  }, [id]);
  if (error || !data) return <Pending error={error} />;
  if (!data.project) return <ProjectGone onBack={() => onView({ kind: "list" })} />;
  return (
    <IntakeScreen project={data.project} quoteCount={data.count} profile={profile}
      onBack={() => onView({ kind: "project", id })}
      onOpenModels={onOpenModels}
      onApply={async (design) => {
        await platform.projects.update(id, { design });
        await reloadList();
        onView({ kind: "project", id });
      }}
      onCreate={async (input) => {
        const p = await platform.projects.create(input);
        await reloadList();
        onView({ kind: "project", id: p.id });
      }} />
  );
}

function ProjectGone({ onBack }: { onBack: () => void }) {
  useEffect(onBack, [onBack]);
  return <Pending error={null} />;
}

/* One stored quote ------------------------------------------------------------------------------ */

function OpenQuote({ view, onView, profile }: {
  view: { id: string; quoteId: string };
  onView: (v: ProjectsView) => void;
  profile: CompanyProfile;
}) {
  const { t } = useI18n();
  const { data, error } = useLoad(async (): Promise<{ project: Project | null; quote: StoredQuote | null; priced: CompanyProfile | null }> => {
    const [project, quote] = await Promise.all([platform.projects.get(view.id), platform.projects.getQuote(view.quoteId)]);
    return { project, quote, priced: quote ? await pricedWith(quote, profile) : null };
  }, [view.id, view.quoteId]);

  if (error || !data) return <Pending error={error} />;
  if (!data.project || !data.quote) return <ProjectGone onBack={() => onView({ kind: "list" })} />;
  return (
    <ProjectScreen project={data.project} profile={data.priced ?? profile} stored={data.quote}
      onBack={() => onView({ kind: "project", id: view.id, tab: "quotes" })}
      crumbs={[{ label: t.projects.title, onClick: () => onView({ kind: "list" }) }]} />
  );
}

/**
 * The profile version a stored quote was priced with, for its board names and colours (its amounts come from the
 * snapshot). Falls back to the profile in use when that version is not stored or no longer parses.
 */
async function pricedWith(quote: StoredQuote, current: CompanyProfile): Promise<CompanyProfile | null> {
  if (quote.profileVersion === current.version && quote.profileId === current.id) return current;
  try {
    const v = await platform.profiles.getVersion(quote.profileVersion);
    return v && v.profileId === quote.profileId ? parseProfile(v.profile) : null;
  } catch {
    return null;
  }
}

export type { QuoteSummary };
