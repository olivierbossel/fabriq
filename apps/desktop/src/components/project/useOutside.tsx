import type { CompanyProfile } from "@timbr/engine";
import { useCallback, type ReactNode } from "react";
import { toast } from "sonner";
import { useI18n } from "../../i18n";
import { askToLeave } from "../../lib/leave";
import { flushPendingSaves } from "../../lib/pending-saves";
import { platform } from "../../lib/platform";
import { addToWorkspace, contentsOf, fileErrorText, fileName, importAsNew, openOutside, readFileAt, updateFromFile } from "../../lib/project-files";
import { freeName, nameTaken, requireFree } from "../../lib/project-names";
import { useProjects } from "../../lib/projects-context";
import type { ProjectSummary } from "../../lib/projects";
import { inWorkspace, sameProject, type Origin } from "../../lib/same-project";
import { isUnsaved } from "../../lib/unsaved";
import { useWorkspace } from "../../lib/workspace/context";
import { freshProjects } from "../../lib/workspace/service";
import { ProjectDialog, type Details } from "../ProjectDialog";
import { SameProjectDialog, useQuestion, type SameAnswer, type SameQuestion } from "./OutsideDialogs";

/**
 * Opening a project file, and adding a project outside the workspace to it: both ask when the workspace has that project
 * already. `open` shows a project, read again.
 */
export function useOutside({ open, current, profile }: { open: (id: string) => void; current: () => string | null; profile: CompanyProfile | null }): {
  openAt: (path: string) => Promise<void>;
  add: (id: string) => Promise<void>;
  dialogs: ReactNode;
} {
  const { t } = useI18n();
  const f = t.files;
  const { reload } = useProjects();
  const { sync, state } = useWorkspace();
  const same = useQuestion<SameQuestion, SameAnswer>();
  const naming = useQuestion<Details, string | null>();
  const { ask: askSame } = same;
  const { ask: askName } = naming;

  const which = useCallback(async (there: ProjectSummary, fileAt: string, other: SameQuestion["other"]): Promise<SameAnswer> =>
    askSame({ name: there.name, workspaceAt: there.updatedAt, fileAt, openedBy: await sync.openedBy(there.id), unsaved: isUnsaved(there), other }), [askSame, sync]);
  const find = useCallback((list: ProjectSummary[], origin: Origin) => sameProject(list, origin, state.workspace?.id ?? null), [state.workspace]);
  const told = useCallback((name: string, unsaved: boolean) => void toast.success(unsaved ? f.same.updated(name) : f.same.unchanged(name)), [f]);
  /** A name no project of the workspace has: the one given, else one typed. Null: given up. */
  const named = useCallback(async (list: ProjectSummary[], d: Details) => (nameTaken(list, d.name) ? askName({ ...d, name: freeName(list, d.name) }) : d.name), [askName]);

  const openAt = useCallback(async (path: string) => {
    if (!(await askToLeave())) return;
    try {
      const inside = inWorkspace(state.folder, path);
      const list = await freshProjects();
      if (inside !== null) {
        const id = await sync.projectAt(inside);
        if (id && list.some((p) => p.id === id)) return open(id);
      }
      const { contents, modified, known } = await readFileAt(path);
      const { manifest } = contents;
      if (known && known.modified === modified) {
        await platform.files.addRecent(path, known.name);
        await reload();
        return open(known.id);
      }
      const there = find(list, manifest);
      const answer = there && (await which(there, manifest.modifiedAt, inside === null ? "separate" : "new"));
      if (answer === "cancel") return;
      if (there && answer === "update") {
        const p = await updateFromFile(there.id, contents);
        await reload();
        open(p.id);
        return told(p.name, p.unsaved);
      }
      // A file put in the workspace's folder by hand is of no project yet: it becomes one.
      const p = inside === null ? await openOutside(contents, { path, modified }) : await importAsNew(contents, freeName(list, manifest.name));
      if (inside === null) await platform.files.addRecent(path, manifest.name);
      await reload();
      open(p.id);
      toast.success(f.opened(fileName(path)));
    } catch (e) {
      toast.error(f.openFailed(fileName(path), fileErrorText(t, e)));
      await reload();
    }
  }, [find, f, open, reload, state.folder, sync, t, told, which]);

  const add = useCallback(async (id: string) => {
    if (!profile) return;
    try {
      const opened = current() === id;
      if (opened) await flushPendingSaves();
      const project = await platform.projects.get(id);
      if (!project?.filePath) return;
      const list = await freshProjects();
      const there = find(list, { createdAt: project.createdAt, project: project.origin });
      const answer = there && (await which(there, project.updatedAt, "new"));
      if (answer === "cancel") return;
      if (there && answer === "update") {
        // What is shown is left for the workspace's project: its own changes are saved in its file first, or dropped.
        if (!(await askToLeave())) return;
        const p = await updateFromFile(there.id, await contentsOf(id, profile));
        // One with changes that are in no file stays in the list, so nothing is lost if the update is discarded.
        if (!(await platform.projects.get(id))?.unsaved) await platform.projects.remove(id);
        await reload();
        open(p.id);
        return told(p.name, p.unsaved);
      }
      const name = await named(list, project);
      if (name === null) return;
      await addToWorkspace(id, { name, asNew: !!there });
      await reload();
      if (opened) open(id);
      toast.success(f.outside.added(name));
    } catch (e) {
      toast.error(fileErrorText(t, e));
      await reload();
    }
  }, [current, find, f, named, open, profile, reload, t, told, which]);

  const dialogs = (
    <>
      {same.asked && <SameProjectDialog question={same.asked.question} onAnswer={same.asked.answer} />}
      <ProjectDialog open={naming.asked !== null} onOpenChange={(o) => !o && naming.asked?.answer(null)} primary
        title={f.outside.nameTitle} description={f.outside.nameHint} submitLabel={f.outside.add}
        initial={naming.asked?.question ?? { name: "", customer: "", notes: "" }}
        onSubmit={async (d) => {
          requireFree(await freshProjects(), d.name);
          naming.asked?.answer(d.name.trim());
        }} />
    </>
  );
  return { openAt, add, dialogs };
}
