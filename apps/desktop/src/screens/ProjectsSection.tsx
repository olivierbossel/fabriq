import { type CompanyProfile, flattenProject } from "@timbr/engine";
import { ChevronDown, Copy, FileQuestion, FolderInput, FolderOpen, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { ProjectDialog, type Details } from "../components/ProjectDialog";
import { RecentItems } from "../components/ProjectFileMenu";
import { TipWithKeys } from "../components/shell/Keys";
import { KEYMAP, useShortcuts } from "../lib/shortcuts";
import { Page, Screen, TopBar } from "../components/shell/TopBar";
import { useMenuArea } from "../components/context-menu/context";
import type { MenuItem } from "../lib/context-menu/types";
import { useI18n } from "../i18n";
import { useNav } from "../lib/nav";
import { platform } from "../lib/platform";
import { useProjects } from "../lib/projects-context";
import { fileName, saveDetails } from "../lib/project-files";
import { freeName, requireFree, sameName, sharedNames } from "../lib/project-names";
import { useUnsaved } from "../lib/unsaved";
import { freshProjects } from "../lib/workspace/service";
import type { ProjectSummary } from "../lib/projects";
import { renderThumbnail } from "../lib/thumbnail";
import { InfoTip } from "../components/InfoTip";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

function ErrorLine({ error }: { error: string | null }) {
  const { t } = useI18n();
  return error ? <p className="panel px-6 py-5 font-medium text-foreground" role="alert">{t.projects.error(error)}</p> : null;
}

/* Project list ---------------------------------------------------------------------------------- */

export function ProjectList({ onOpen, profile }: { onOpen: (id: string) => void; profile: CompanyProfile }) {
  const { t } = useI18n();
  const nav = useNav();
  const { projects, recent, error: loadError, reload } = useProjects();
  const [error, setError] = useState<string | null>(null);
  const native = platform.files.native;
  const shared = useMemo(() => sharedNames(projects ?? []), [projects]);

  // ↑ and ↓ move between the projects (from anywhere on the list), ↵ opens the one in focus (or the first not open), N starts a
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
      // The open project is the one behind the overlay: ↵ goes to another.
      const first = projects?.find((p) => p.id !== nav.project?.id);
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
                  <ProjectRow key={p.id} project={p} shared={shared.has(p.id)} profile={profile} current={p.id === nav.project?.id} onOpen={() => onOpen(p.id)}
                    onSave={async (patch) => {
                      if (!p.filePath && !sameName(patch.name, p.name)) requireFree(await freshProjects(), patch.name, p.id);
                      await act(() => saveDetails(p.id, patch, profile));
                    }}
                    onDuplicate={() => act(() => platform.projects.duplicate(p.id, freeName(projects, t.projects.copyName(p.name))))}
                    onDelete={() => act(async () => {
                      await platform.projects.remove(p.id);
                      // The open project deleted: the welcome canvas stays under Projects.
                      if (nav.project?.id === p.id) nav.projectGone();
                    })} />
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
      const thumb = full && (await renderThumbnail(flattenProject(full.design), profile));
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

function ProjectRow({ project: p, shared, profile, current, onOpen, onSave, onDuplicate, onDelete }: {
  project: ProjectSummary;
  /** Another project has its name. */
  shared: boolean;
  profile: CompanyProfile;
  current: boolean;
  onOpen: () => void;
  onSave: (d: Details) => Promise<void>;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const { t, intl } = useI18n();
  const nav = useNav();
  const unsaved = useUnsaved(p);
  const [editing, setEditing] = useState<Details | null>(null);
  const [confirming, setConfirming] = useState(false);

  const edit = async () => {
    const full = await platform.projects.get(p.id);
    setEditing({ name: p.name, customer: p.customer, notes: full?.notes ?? "" });
  };

  const actions: Array<MenuItem | "-"> = [
    { id: "edit", label: t.projects.edit, icon: Pencil, run: () => void edit() },
    { id: "duplicate", label: t.projects.duplicate, icon: Copy, run: onDuplicate },
    ...(p.filePath ? [{ id: "workspace", label: t.files.outside.add, icon: FolderInput, run: () => nav.addToWorkspace(p.id) }] : []),
    "-",
    { id: "delete", label: t.projects.delete, icon: Trash2, run: () => setConfirming(true) },
  ];
  const area = useMenuArea(() => ({ label: p.name, items: [{ id: "open", label: t.cm.lists.open, icon: FolderOpen, run: onOpen }, "-", ...actions] }));

  return (
    <tr {...area} className="group cursor-pointer border-t border-border-soft transition-colors hover:bg-accent has-[[data-project-open]:focus-visible]:bg-accent" onClick={onOpen}>
      <td className="min-w-40 py-2 pr-4 pl-6 xl:pl-8">
        <span className="flex min-w-0 items-center gap-3.5">
          <Thumb project={p} profile={profile} />
          <span className="grid min-w-0">
            <span className="flex min-w-0 items-center gap-2">
            <button type="button" data-project-open aria-current={current || undefined} className="truncate rounded-sm text-left font-semibold outline-hidden focus-visible:underline focus-visible:decoration-2 focus-visible:underline-offset-4" aria-label={t.projects.open(p.name)}
              onClick={(e) => { e.stopPropagation(); onOpen(); }}>{p.name}</button>
            {current && <Badge variant="secondary" className="shrink-0 px-1.5 py-0 text-2xs leading-5">{t.projects.current}</Badge>}
            {p.filePath && <Badge variant="outline" className="shrink-0 border-warn-border bg-warn-soft px-1.5 py-0 text-2xs leading-5 text-warn-foreground" data-tip={t.files.outside.text}>{t.files.outside.badge}</Badge>}
            {unsaved && <Badge variant="outline" className="shrink-0 px-1.5 py-0 text-2xs leading-5" data-tip={t.files.saving.badgeHint}>{t.files.saving.badge}</Badge>}
            {shared && <Badge variant="outline" className="shrink-0 px-1.5 py-0 text-2xs leading-5" data-tip={t.projects.sameNameHint}>{t.projects.sameName}</Badge>}
            </span>
            {p.filePath && (
              <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground" data-tip={p.filePath}>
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
            {actions.map((x, i) => (x === "-" ? <DropdownMenuSeparator key={i} /> : <DropdownMenuItem key={x.id} onSelect={() => void x.run?.()}>{x.icon && <x.icon />}{x.label}</DropdownMenuItem>))}
          </DropdownMenuContent>
        </DropdownMenu>

        <ProjectDialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}
          title={t.dialogs.editProject} submitLabel={t.projects.save} initial={editing ?? { name: "", customer: "", notes: "" }} self={p.id} anyName={!!p.filePath}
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

