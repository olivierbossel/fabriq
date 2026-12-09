import { type CompanyProfile } from "@timbr/engine";
import { ChevronDown, Copy, FileQuestion, FolderOpen, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { ProjectDialog, type Details } from "../components/ProjectDialog";
import { RecentItems } from "../components/ProjectFileMenu";
import { TipWithKeys } from "../components/shell/Keys";
import { KEYMAP, useShortcuts } from "../lib/shortcuts";
import { Page, Screen, TopBar, type Crumb } from "../components/shell/TopBar";
import { useI18n } from "../i18n";
import { useNav, type InspectorTab, type ProjectsView } from "../lib/nav";
import type { Step } from "../lib/session";
import { ScreenLoading } from "../components/ScreenLoading";
import { platform } from "../lib/platform";
import { useProjects } from "../lib/projects-context";
import { fileErrorText, fileName, openProjectFile, saveDesign, saveDetails, saveProject, syncWithFile, type FileState } from "../lib/project-files";
import type { Project, ProjectAsset, ProjectSummary } from "../lib/projects";
import { renderThumbnail } from "../lib/thumbnail";
import { ProjectScreen } from "./ProjectScreen";
import { InfoTip } from "../components/InfoTip";

// Drawing intake loads on first use (with the AI extraction code).
const IntakeScreen = lazy(() => import("./IntakeScreen").then((m) => ({ default: m.IntakeScreen })));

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
      return <ProjectList onOpen={(id) => onView({ kind: "project", id })} profile={profile} />;
    case "project":
      return <OpenProject key={`${view.id}:${view.opened ?? 0}`} id={view.id} tab={view.tab} step={view.step} onView={onView} profile={profile} onOpenModels={onOpenModels} />;
  }
}

function ErrorLine({ error }: { error: string | null }) {
  const { t } = useI18n();
  return error ? <p className="panel px-6 py-5 font-medium text-foreground" role="alert">{t.projects.error(error)}</p> : null;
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

function ProjectList({ onOpen, profile }: { onOpen: (id: string) => void; profile: CompanyProfile }) {
  const { t } = useI18n();
  const nav = useNav();
  const { projects, recent, error: loadError, reload } = useProjects();
  const [error, setError] = useState<string | null>(null);
  const native = platform.files.native;

  // ↑ and ↓ move between the projects (from anywhere on the list), ↵ opens the one in focus (or the first), N starts a
  // new one, / searches.
  const kp = KEYMAP.projects;
  const a = t.keys.a;
  const rows = () => [...document.querySelectorAll<HTMLButtonElement>("[data-project-open]")];
  const move = (by: 1 | -1) => () => {
    const list = rows();
    if (!list.length) return false;
    const i = list.indexOf(document.activeElement as HTMLButtonElement);
    list[i < 0 ? (by > 0 ? 0 : list.length - 1) : Math.max(0, Math.min(list.length - 1, i + by))]!.focus();
  };
  useShortcuts("screen", [
    { id: "projects.previous", keys: kp.previous, label: a.previousProject, group: "selection", onControls: true, noPalette: true, run: move(-1) },
    { id: "projects.next", keys: kp.next, label: a.nextProject, group: "selection", onControls: true, noPalette: true, run: move(1) },
    { id: "projects.open", keys: kp.open, label: a.openProject, group: "selection", noPalette: true, run: () => {
      const first = projects?.[0];
      if (!first) return false;
      onOpen(first.id);
    } },
    { id: "projects.create", keys: kp.create, label: a.newProject, group: "file", noPalette: true, run: nav.openNewProject },
    { id: "projects.search", keys: kp.search, label: a.searchProjects, group: "general", noPalette: true, run: nav.openPalette },
  ], t.keys.screens.projects);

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
        <div className="flex shrink-0 items-center">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" onClick={nav.openFile} className={cn("shrink-0", native && "rounded-r-none border-r-0")}>
                <FolderOpen />{t.files.open}
              </Button>
            </TooltipTrigger>
            <TooltipContent><TipWithKeys label={t.files.open} keys={KEYMAP.global.open} /></TooltipContent>
          </Tooltip>
          {native && (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label={t.files.recent} className="shrink-0 rounded-l-none"><ChevronDown /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-w-96 min-w-64">
                <DropdownMenuLabel className="text-xs text-muted-foreground">{t.files.recent}</DropdownMenuLabel>
                <RecentItems recent={recent} onOpen={nav.openFileAt} />
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button onClick={nav.openNewProject} className="shrink-0"><Plus />{t.projects.new}</Button>
          </TooltipTrigger>
          <TooltipContent><TipWithKeys label={t.projects.new} keys={KEYMAP.global.newProject} /></TooltipContent>
        </Tooltip>
      </TopBar>
    }>
      <Page className="grid content-start gap-4">
        <ErrorLine error={error ?? loadError} />
        <section className="panel overflow-hidden" aria-labelledby="projects-h">
          <div className="flex items-center gap-2.5 px-6 pt-6 pb-4 xl:px-8">
            <h2 id="projects-h" className="text-base font-semibold">{t.projects.title}</h2>
            {projects && <Badge variant="count">{projects.length}</Badge>}
            <InfoTip label={t.projects.title}>{t.projects.intro} {native ? t.projects.storedDesktop : t.projects.storedBrowser}</InfoTip>
          </div>
          {projects === undefined ? null : projects.length === 0 ? (
            <p className="px-6 pb-6 leading-relaxed text-muted-foreground xl:px-8">{t.projects.empty}</p>
          ) : (
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-border-soft text-left text-xs text-muted-foreground">
                  <th scope="col" className="py-2.5 pr-4 pl-6 font-medium xl:pl-8">{t.projects.head.name}</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">{t.projects.head.customer}</th>
                  <th scope="col" className="hidden px-4 py-2.5 font-medium min-[1100px]:table-cell">{t.projects.head.changed}</th>
                  <th scope="col" className="w-14 py-2.5 pr-4 pl-1 xl:pr-6"><span className="sr-only">{t.projects.actions}</span></th>
                </tr>
              </thead>
              <tbody>
                {projects.map((p) => (
                  <ProjectRow key={p.id} project={p} profile={profile} onOpen={() => onOpen(p.id)}
                    onSave={(patch) => act(async () => {
                      await platform.projects.update(p.id, patch);
                      await saveDetails(p.id, profile);
                    })}
                    onDuplicate={() => act(() => platform.projects.duplicate(p.id, t.projects.copyName(p.name)))}
                    onDelete={() => act(() => platform.projects.remove(p.id))} />
                ))}
              </tbody>
            </table>
          )}
        </section>
      </Page>
    </Screen>
  );
}

/**
 * The front elevation of a project on its white sheet. Projects stored before thumbnails existed get one drawn from
 * their design for display (it is stored with their next change).
 */
function Thumb({ project, profile }: { project: ProjectSummary; profile: CompanyProfile }) {
  const [drawn, setDrawn] = useState<string | null>(null);
  useEffect(() => {
    if (project.thumbnail) return;
    let live = true;
    void (async () => {
      const full = await platform.projects.get(project.id);
      const thumb = full && (await renderThumbnail(full.design, profile));
      if (live && thumb) setDrawn(thumb.dataUrl);
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [project.id, project.thumbnail, profile]);
  const src = project.thumbnail ?? drawn;
  return (
    <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-md border bg-white">
      {src && <img src={src} alt="" className="size-full object-contain" />}
    </span>
  );
}

function ProjectRow({ project: p, profile, onOpen, onSave, onDuplicate, onDelete }: {
  project: ProjectSummary;
  profile: CompanyProfile;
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
    <tr className="group cursor-pointer border-t border-border-soft transition-colors hover:bg-accent has-[[data-project-open]:focus-visible]:bg-accent" onClick={onOpen}>
      <td className="min-w-40 py-2 pr-4 pl-6 xl:pl-8">
        <span className="flex min-w-0 items-center gap-3.5">
          <Thumb project={p} profile={profile} />
          <span className="grid min-w-0">
            <button type="button" data-project-open className="truncate rounded-sm text-left font-semibold outline-hidden focus-visible:underline focus-visible:decoration-2 focus-visible:underline-offset-4" aria-label={t.projects.open(p.name)}
              onClick={(e) => { e.stopPropagation(); onOpen(); }}>{p.name}</button>
            {p.filePath && (
              <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground" title={p.filePath}>
                <span className="truncate">{fileName(p.filePath)}</span>
                {p.fileMissing && <Badge variant="outline" className="shrink-0 px-1.5 py-0 text-2xs leading-5"><FileQuestion />{t.files.missing.badge}</Badge>}
              </span>
            )}
          </span>
        </span>
      </td>
      <td className="px-4 py-2 text-muted-foreground">{p.customer}</td>
      <td className="hidden px-4 py-2 whitespace-nowrap text-muted-foreground min-[1100px]:table-cell">
        {new Date(p.updatedAt).toLocaleString(intl, { dateStyle: "medium", timeStyle: "short" })}
      </td>
      <td className="py-1.5 pr-4 pl-1 text-right xl:pr-6" onClick={(e) => e.stopPropagation()}>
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
              <AlertDialogDescription>{t.projects.confirmDelete} {p.filePath ? t.files.keepsFile : t.dialogs.deleteHint}</AlertDialogDescription>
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

function OpenProject({ id, tab, step, onView, profile, onOpenModels }: {
  id: string;
  tab: InspectorTab | undefined;
  step: Step | undefined;
  onView: (v: ProjectsView) => void;
  profile: CompanyProfile;
  /** Settings › AI models (drawing intake without a usable model). */
  onOpenModels: () => void;
}) {
  const { t } = useI18n();
  const projects = useProjects();
  // A file-backed project is compared with its file first: read again when it changed, "missing" when it is gone.
  const { data, error, reload } = useLoad(async () => {
    const stored = await platform.projects.get(id);
    if (!stored) return { project: null, state: "none" as FileState, assets: [] as ProjectAsset[] };
    const { state, project } = await syncWithFile(stored);
    return { project, state, assets: await platform.projects.listAssets(id) };
  }, [id]);
  const { reload: reloadList } = projects;
  // The list orders projects by their last change: refresh it when leaving a project that may have been edited.
  useEffect(() => () => void reloadList(), [reloadList]);
  // The file the project is saved to; changes with Save as.
  const [path, setPath] = useState<string | null | undefined>(undefined);
  const readAsset = useCallback((sha: string) => platform.projects.readAsset(id, sha), [id]);

  if (error || !data) return <Pending error={error} />;
  if (!data.project) return <ProjectGone onBack={() => onView({ kind: "list" })} />;
  const crumbs = [{ label: t.projects.title, onClick: () => onView({ kind: "list" }) }];
  if (data.state === "missing") {
    return <MissingFile project={data.project} crumbs={crumbs} onLocated={() => void reload()} onRemoved={() => onView({ kind: "list" })} />;
  }

  const save = async (as: boolean) => {
    try {
      const r = await saveProject(id, profile, { as });
      if (r.kind === "cancelled") return;
      setPath(r.path ?? null);
      await reloadList();
      if (r.path === null) toast.success(t.files.downloaded(fileName(`${r.project.name}.timbr`)));
      else if (as || !data.project?.filePath) toast.success(t.files.savedTo(fileName(r.path)));
    } catch (e) {
      toast.error(t.files.saveFailed(fileErrorText(t, e)));
      throw e;
    }
  };

  return (
    <ProjectScreen project={data.project} projectId={id} profile={profile} scene={data.project.scene}
      crumbs={crumbs}
      initialTab={tab}
      initialStep={step}
      onSaveDesign={(design) => saveDesign(id, design, profile)}
      intake={(frame) => (
        <Suspense fallback={<ScreenLoading />}>
          <IntakeScreen project={data.project!} profile={profile} onOpenModels={onOpenModels} {...frame}
            onApply={async (design, source) => {
              await keepSource(id, source);
              await saveDesign(id, design, profile);
              await reloadList();
              onView({ kind: "project", id, step: "design", opened: Date.now() });
            }}
            onCreate={async (input, source) => {
              const p = await platform.projects.create(input);
              await keepSource(p.id, source);
              await saveDesign(p.id, input.design, profile);
              await reloadList();
              onView({ kind: "project", id: p.id, step: "design" });
            }} />
        </Suspense>
      )}
      file={{ path: path === undefined ? data.project.filePath : path, onSave: () => save(false), onSaveAs: () => save(true) }}
      sources={data.assets} readAsset={readAsset} />
  );
}

/** A project whose file was moved or deleted: where it was, Locate… and Remove from list. */
function MissingFile({ project, crumbs, onLocated, onRemoved }: {
  project: Project;
  crumbs: Crumb[];
  onLocated: () => void;
  onRemoved: () => void;
}) {
  const { t } = useI18n();
  const { reload } = useProjects();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<boolean>) => {
    setBusy(true);
    try {
      if (await f()) setError(null);
    } catch (e) {
      setError(fileErrorText(t, e));
    } finally {
      setBusy(false);
    }
  };
  const locate = () => run(async () => {
    const path = await platform.files.pickOpen();
    if (!path) return false;
    await openProjectFile(path, { into: project.id });
    await reload();
    onLocated();
    return true;
  });
  const remove = () => run(async () => {
    await platform.projects.remove(project.id);
    await reload();
    onRemoved();
    return true;
  });
  return (
    <Screen top={<TopBar crumbs={[...crumbs, { label: project.name }]} />}>
      <section className="panel grid max-w-2xl content-start justify-items-start gap-3 px-6 py-6" aria-labelledby="missing-h">
        <div className="flex items-center gap-2">
          <h2 id="missing-h" className="text-base font-semibold">{t.files.missing.title}</h2>
          <InfoTip label={t.files.missing.title}>{t.files.missing.hint}</InfoTip>
        </div>
        <p className="max-w-full truncate text-xs text-muted-foreground" title={project.filePath ?? ""}>{project.filePath}</p>
        {error && <p className="font-medium text-foreground" role="alert">{error}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          <Button disabled={busy} onClick={() => void locate()}><FolderOpen />{t.files.missing.locate}</Button>
          <Button variant="outline" disabled={busy} onClick={() => void remove()}>{t.files.missing.remove}</Button>
        </div>
      </section>
    </Screen>
  );
}

/** Keeps the drawing intake read, unchanged, as the project's source (written into its project file). */
async function keepSource(projectId: string, source: File) {
  const mediaType = source.type || (source.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "application/octet-stream");
  await platform.projects.addAsset(projectId, { name: source.name, mediaType, role: "source", bytes: new Uint8Array(await source.arrayBuffer()) });
}

function ProjectGone({ onBack }: { onBack: () => void }) {
  useEffect(onBack, [onBack]);
  return <Pending error={null} />;
}
