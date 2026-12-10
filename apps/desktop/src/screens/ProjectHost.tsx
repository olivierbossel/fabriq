import { currentDesign } from "../lib/projects";
import { withMeubleDesign, type CompanyProfile } from "@timbr/engine";
import { FolderOpen } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Screen, TopBar } from "../components/shell/TopBar";
import { useI18n } from "../i18n";
import type { ProjectView } from "../lib/nav";
import { ScreenLoading } from "../components/ScreenLoading";
import { platform } from "../lib/platform";
import { useProjects } from "../lib/projects-context";
import { fileErrorText, fileName, openProjectFile, saveDesign, saveProject, syncWithFile, type FileState } from "../lib/project-files";
import type { Project, ProjectAsset } from "../lib/projects";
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

/**
 * The project in the main window (DESIGN.md: Project screen): read from its store and its file, then the project screen;
 * a panel when its file is missing; the welcome canvas and Projects when it is gone.
 */
export function ProjectHost({ view, onView, onGone, profile, onOpenModels }: {
  view: ProjectView;
  /** The project again on another step, or another project (a drawing made into a new one). */
  onView: (view: ProjectView) => void;
  /** The project is gone or was removed from the list. */
  onGone: () => void;
  profile: CompanyProfile;
  /** Settings › AI models (drawing intake without a usable model). */
  onOpenModels: () => void;
}) {
  return <OpenProject key={`${view.id}:${view.opened ?? 0}`} id={view.id} tab={view.tab} step={view.step} meuble={view.meuble} onView={onView} onGone={onGone} profile={profile} onOpenModels={onOpenModels} />;
}

/** A project still loading or failed: the top bar and, when there is one, the error. */
function Pending({ error }: { error: string | null }) {
  const { t } = useI18n();
  return (
    <Screen top={<TopBar crumbs={[{ label: "…" }]} />}>
      {error ? <p className="panel px-6 py-5 font-medium text-foreground" role="alert">{t.projects.error(error)}</p> : null}
    </Screen>
  );
}

/* One project ----------------------------------------------------------------------------------- */

function OpenProject({ id, tab, step, meuble, onView, onGone, profile, onOpenModels }: {
  id: string;
  meuble: ProjectView["meuble"];
  tab: ProjectView["tab"];
  step: ProjectView["step"];
  onView: (v: ProjectView) => void;
  onGone: () => void;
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
  if (!data.project) return <ProjectGone onBack={onGone} />;
  if (data.state === "missing") {
    return <MissingFile project={data.project} onLocated={() => void reload()} onRemoved={onGone} />;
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
      initialTab={tab}
      initialStep={step}
      initialMeuble={meuble}
      onSaveDesign={(design) => saveDesign(id, design, profile)}
      intake={(frame, meubleId) => (
        <Suspense fallback={<ScreenLoading />}>
          <IntakeScreen project={data.project!} profile={profile} onOpenModels={onOpenModels} {...frame}
            onApply={async (design, source) => {
              // Replaces the selected meuble's cabinets in the stored project (the screen wrote its last change first).
              const stored = await platform.projects.get(id);
              const project = stored ? currentDesign(stored.design, stored.name) : data.project!.design;
              await keepSource(id, source, meubleId);
              await saveDesign(id, withMeubleDesign(project, meubleId, design), profile);
              await reloadList();
              onView({ id, step: "design", meuble: meubleId, opened: Date.now() });
            }}
            onCreate={async (input, source) => {
              const p = await platform.projects.create(input);
              const design = currentDesign(input.design, input.name);
              await keepSource(p.id, source, design.meubles[0]!.id);
              await saveDesign(p.id, design, profile);
              await reloadList();
              onView({ id: p.id, step: "design" });
            }} />
        </Suspense>
      )}
      file={{ path: path === undefined ? data.project.filePath : path, onSave: () => save(false), onSaveAs: () => save(true) }}
      sources={data.assets} readAsset={readAsset} />
  );
}

/** A project whose file was moved or deleted: where it was, Locate… and Remove from list. */
function MissingFile({ project, onLocated, onRemoved }: {
  project: Project;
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
    <Screen top={<TopBar crumbs={[{ label: project.name }]} />}>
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
async function keepSource(projectId: string, source: File, meubleId?: string) {
  const mediaType = source.type || (source.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "application/octet-stream");
  await platform.projects.addAsset(projectId, { name: source.name, mediaType, role: "source", ...(meubleId ? { meubleId } : {}), bytes: new Uint8Array(await source.arrayBuffer()) });
}

function ProjectGone({ onBack }: { onBack: () => void }) {
  useEffect(onBack, [onBack]);
  return <Pending error={null} />;
}
