import type { CompanyProfile } from "@timbr/engine";
import { FolderInput, FolderOpen } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Screen, TopBar } from "../components/shell/TopBar";
import { useI18n } from "../i18n";
import { useNav, type ProjectView } from "../lib/nav";
import { inWorkspace } from "../lib/same-project";
import type { Step } from "../lib/session";
import { platform } from "../lib/platform";
import { useProjects } from "../lib/projects-context";
import { discardChanges, downloadProject, fileErrorText, fileName, openProjectFile, saveDesign, saveOutside, saveProject, syncWithFile, type FileState } from "../lib/project-files";
import type { Project, ProjectAsset } from "../lib/projects";
import { useWorkspace } from "../lib/workspace/context";
import { isRecovered } from "../lib/unsaved";
import { itemsPulled } from "../lib/workspace/events";
import type { Access, LockHandle } from "../lib/workspace/locks";
import { ProjectScreen } from "./ProjectScreen";
import { InfoTip } from "../components/InfoTip";
import { ConfirmDialog, useQuestion } from "../components/project/OutsideDialogs";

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
export function ProjectHost({ view, onGone, profile }: {
  view: ProjectView;
  /** The project is gone or was removed from the list. */
  onGone: () => void;
  profile: CompanyProfile;
}) {
  return <OpenProject key={`${view.id}:${view.opened ?? 0}`} id={view.id} tab={view.tab} step={view.step} meuble={view.meuble} onGone={onGone} profile={profile} />;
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

/** A folder slower than this to say who has the project does not hold back its screen. */
const LOCK_WAIT_MS = 1500;

/** Whether this computer edits the project or sees it as another one does; null until the workspace's folder has answered. */
function useAccess(id: string): { access: Access | null; takeOver: () => Promise<void> } {
  const { t } = useI18n();
  const { sync, state } = useWorkspace();
  const folder = state.folder?.id ?? null;
  const [access, setAccess] = useState<Access | null>(null);
  const last = useRef(access);
  last.current = access;
  const lock = useRef<LockHandle | null>(null);
  const free = useRef(t.workspace.project.free);
  free.current = t.workspace.project.free;
  useEffect(() => {
    let live = true;
    const waited = setTimeout(() => setAccess((a) => a ?? { kind: "edit" }), LOCK_WAIT_MS);
    const opened = sync.openProject(id, (a) => {
      if (!live) return;
      if (last.current?.kind === "read" && a.kind === "edit" && !taking.current) toast(free.current, { id: "project-free" });
      setAccess(a);
    });
    opened.then((l) => {
      if (!live) return;
      lock.current = l;
      setAccess(l.access());
    }, () => live && setAccess({ kind: "edit" }));
    return () => {
      live = false;
      clearTimeout(waited);
      lock.current = null;
      void opened.then((l) => l.close()).catch(() => {});
    };
  }, [sync, id, folder]);
  const taking = useRef(false);
  const takeOver = useCallback(async () => {
    taking.current = true;
    await lock.current?.takeOver();
    setAccess({ kind: "edit" });
    taking.current = false;
  }, []);
  return { access, takeOver };
}

/** Before saving outside the workspace, after a place inside it was chosen, and before replacing a file changed elsewhere. */
type Asked = { kind: "explain" } | { kind: "inside" } | { kind: "changed"; path: string };

/* One project ----------------------------------------------------------------------------------- */

function OpenProject({ id, tab, step, meuble, onGone, profile }: {
  id: string;
  meuble: ProjectView["meuble"];
  tab: ProjectView["tab"];
  step: ProjectView["step"];
  onGone: () => void;
  profile: CompanyProfile;
}) {
  const { t } = useI18n();
  const projects = useProjects();
  // A file-backed project is compared with its file first: read again when it changed, "missing" when it is gone.
  const { data, error, reload } = useLoad(async () => {
    const stored = await platform.projects.get(id);
    if (!stored) return { project: null, state: "none" as FileState, assets: [] as ProjectAsset[], recovered: false };
    const { state, project } = await syncWithFile(stored);
    return { project, state, assets: await platform.projects.listAssets(id), recovered: isRecovered(project) };
  }, [id]);
  const { reload: reloadList } = projects;
  // The list orders projects by their last change: refresh it when leaving a project that may have been edited.
  useEffect(() => () => void reloadList(), [reloadList]);
  // The file of a project outside the workspace; changes with Save as.
  const [path, setPath] = useState<string | null | undefined>(undefined);
  const { access, takeOver } = useAccess(id);
  const nav = useNav();
  const { state } = useWorkspace();
  const { asked, ask } = useQuestion<Asked, boolean>();
  // What others save in the workspace shows here; a change of this computer is never waiting then (`settle`).
  useEffect(() => itemsPulled.on((keys) => {
    if (!keys.has(`project.${id}`)) return;
    void reload();
  }), [id, reload]);
  const readAsset = useCallback((sha: string) => platform.projects.readAsset(id, sha), [id]);

  if (error || !data) return <Pending error={error} />;
  if (!data.project) return <ProjectGone onBack={onGone} />;
  if (data.state === "missing") {
    return <MissingFile project={data.project} onLocated={() => void reload()} onRemoved={onGone} />;
  }

  if (!access) return <Pending error={null} />;
  const file = path === undefined ? data.project.filePath : path;

  const failed = (e: unknown): never => {
    toast.error(t.files.saveFailed(fileErrorText(t, e)));
    throw e;
  };
  const save = async () => {
    const r = await saveProject(id, profile).catch(failed);
    if (r.kind === "changed") {
      if (!(await ask({ kind: "changed", path: r.path }))) throw new Error("cancelled");
      await saveProject(id, profile, { over: true }).catch(failed);
    }
    await reloadList();
  };
  const saveElsewhere = async (at: { step: Step; meuble: string }) => {
    if (!platform.files.native) {
      const name = await downloadProject(id, profile).catch(failed);
      toast.success(t.files.downloaded(name));
      return;
    }
    if (!file && !(await ask({ kind: "explain" }))) return;
    for (;;) {
      const r = await saveOutside(id, profile, { workspace: state.workspace?.id ?? null, isInside: (p) => inWorkspace(state.folder, p) !== null }).catch(failed);
      if (r.kind === "cancelled") return;
      if (r.kind === "inside") {
        if (await ask({ kind: "inside" })) continue;
        return;
      }
      await reloadList();
      if (r.project.id === id) setPath(r.path);
      else nav.openProject({ id: r.project.id, step: at.step, meuble: at.meuble });
      toast.success(t.files.savedTo(fileName(r.path)));
      return;
    }
  };
  const o = t.files.outside;
  const words = (q: Asked) => q.kind === "explain" ? { title: o.saveTitle, text: o.saveText, confirm: o.choose }
    : q.kind === "inside" ? { title: o.insideTitle, text: o.insideText, confirm: o.choose }
    : { title: o.changedTitle(fileName(q.path)), text: o.changedText, confirm: o.replace, destructive: true };

  return (
    <>
    {asked && <ConfirmDialog {...words(asked.question)} onAnswer={asked.answer} />}
    <ProjectScreen project={data.project} projectId={id} profile={profile} scene={data.project.scene}
      initialTab={tab}
      initialStep={step}
      initialMeuble={meuble}
      onSaveDesign={(design) => saveDesign(id, design, profile)}
      file={{ path: file, onSave: save, onSaveAs: saveElsewhere }}
      draft={{
        unsaved: data.project.unsaved, recovered: data.recovered,
        onDiscard: async () => {
          await discardChanges(id);
          await reload();
          await reloadList();
        },
      }}
      sources={data.assets} readAsset={readAsset}
      reader={access.kind === "read" ? { by: access.by, onEdit: takeOver } : null} />
    </>
  );
}

/** A project whose file was moved or deleted: where it was, Locate…, Add to the workspace and Remove from list. */
function MissingFile({ project, onLocated, onRemoved }: {
  project: Project;
  onLocated: () => void;
  onRemoved: () => void;
}) {
  const { t } = useI18n();
  const { reload } = useProjects();
  const nav = useNav();
  const { state: { folder } } = useWorkspace();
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
    if (inWorkspace(folder, path) !== null) {
      setError(`${t.files.outside.insideTitle}. ${t.files.outside.insideText}`);
      return false;
    }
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
        <p className="max-w-full truncate text-xs text-muted-foreground" data-tip-cut={project.filePath ?? ""}>{project.filePath}</p>
        {error && <p className="font-medium text-foreground" role="alert">{error}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          <Button disabled={busy} onClick={() => void locate()}><FolderOpen />{t.files.missing.locate}</Button>
          <Button variant="outline" disabled={busy} onClick={() => nav.addToWorkspace(project.id)}><FolderInput />{t.files.outside.add}</Button>
          <Button variant="outline" disabled={busy} onClick={() => void remove()}>{t.files.missing.remove}</Button>
        </div>
      </section>
    </Screen>
  );
}

function ProjectGone({ onBack }: { onBack: () => void }) {
  useEffect(onBack, [onBack]);
  return <Pending error={null} />;
}
