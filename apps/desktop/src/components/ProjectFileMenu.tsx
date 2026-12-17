import { ChevronDown, Download, File, FolderX, FileCheck2, FileScan, FolderInput, FolderOpen, FolderSearch, History, LibraryBig, Save, SaveAll, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuSub,
  DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../i18n";
import { useNav } from "../lib/nav";
import { platform } from "../lib/platform";
import { fileName } from "../lib/project-files";
import { useProjects } from "../lib/projects-context";
import { KEYMAP, keyText } from "../lib/shortcuts";

export const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/** File › Close in the native menu (macOS desktop app only): it closes the project when no panel is open. */
const closeKey = isMac && platform.files.native ? keyText("mod+w") : null;

/**
 * The File menu of the project's top bar, named after the project's own file when it has one: Save, Save outside the workspace… (Save as… and Add
 * to the workspace for one that is outside), Discard changes…, Open…, the recent files, Show in Finder and Close project. The browser preview downloads and uploads instead.
 */
export function ProjectFileMenu({ path, onSave, onDiscard, onSaveAs, onAdd, onReadDrawing, onAddToLibrary }: {
  path: string | null;
  onSave: () => void;
  /** Absent while there is nothing to discard. */
  onDiscard?: (() => void) | undefined;
  onSaveAs: () => void;
  /** Add to the workspace: for a project outside it. */
  onAdd?: (() => void) | undefined;
  /** Read drawing (the Drawing step) and Add to library, kept with the file commands. */
  onReadDrawing?: () => void;
  onAddToLibrary?: () => void;
}) {
  const { t } = useI18n();
  const f = t.files;
  const nav = useNav();
  const { recent } = useProjects();
  const native = platform.files.native;
  const name = path ? fileName(path) : null;
  const Icon = name ? FileCheck2 : File;
  const hint = !native ? f.browserHint : path ?? f.menu;

  return (
    <DropdownMenu modal={false}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" aria-label={name ? f.menuFor(name) : f.menu}
              className="min-w-0 shrink gap-1.5 px-2.5 font-normal text-muted-foreground hover:text-foreground">
              <Icon />
              <span className="hidden min-w-0 truncate @[72rem]/top:inline">{name ?? f.menu}</span>
              <ChevronDown className="size-3.5 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent className="max-w-72 whitespace-pre-line [overflow-wrap:anywhere]">{hint}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="min-w-60">
        <DropdownMenuItem onSelect={onSave}><Save />{f.save}<DropdownMenuShortcut>{keyText(KEYMAP.project.save)}</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onSelect={onSaveAs}>
          {native ? <SaveAll /> : <Download />}{!native ? f.download : path ? f.saveAs : f.outside.save}<DropdownMenuShortcut>{keyText(KEYMAP.project.saveAs)}</DropdownMenuShortcut>
        </DropdownMenuItem>
        {onAdd && <DropdownMenuItem onSelect={onAdd}><FolderInput />{f.outside.add}</DropdownMenuItem>}
        <DropdownMenuItem disabled={!onDiscard} onSelect={onDiscard}><Undo2 />{f.saving.discard}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={nav.openFile}><FolderOpen />{f.open}<DropdownMenuShortcut>{keyText(KEYMAP.global.open)}</DropdownMenuShortcut></DropdownMenuItem>
        {native && <RecentSub recent={recent} onOpen={nav.openFileAt} />}
        {native && path && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void platform.revealFile(path)}><FolderSearch />{isMac ? f.showInFinder : f.showInFolder}</DropdownMenuItem>
          </>
        )}
        {(onReadDrawing || onAddToLibrary) && <DropdownMenuSeparator />}
        {onReadDrawing && <DropdownMenuItem onSelect={onReadDrawing}><FileScan />{t.conversion.convert}<DropdownMenuShortcut>{keyText(KEYMAP.global.convert)}</DropdownMenuShortcut></DropdownMenuItem>}
        {onAddToLibrary && <DropdownMenuItem onSelect={onAddToLibrary}><LibraryBig />{t.keys.a.addToLibrary}</DropdownMenuItem>}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={nav.closeProject}><FolderX />{t.keys.a.closeProject}{closeKey && <DropdownMenuShortcut>{closeKey}</DropdownMenuShortcut>}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function RecentSub({ recent, onOpen }: { recent: ReturnType<typeof useProjects>["recent"]; onOpen: (path: string) => void }) {
  const { t } = useI18n();
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger><History />{t.files.recent}</DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="max-w-96">
        <RecentItems recent={recent} onOpen={onOpen} />
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

/** The recent files as menu items: name, folder under it; a file no longer there is shown but disabled. */
export function RecentItems({ recent, onOpen }: { recent: ReturnType<typeof useProjects>["recent"]; onOpen: (path: string) => void }) {
  const { t } = useI18n();
  if (recent.length === 0) return <DropdownMenuLabel className="font-normal text-muted-foreground">{t.files.noRecent}</DropdownMenuLabel>;
  return recent.map((r) => (
    <DropdownMenuItem key={r.path} disabled={r.missing} onSelect={() => onOpen(r.path)} data-tip={r.path} className="items-start">
      <File className="mt-0.5" />
      <span className="grid min-w-0">
        <span className="truncate">{fileName(r.path)}</span>
        <span className="truncate text-2xs text-muted-foreground">{r.missing ? t.files.missing.badge : r.path.slice(0, r.path.length - fileName(r.path).length - 1)}</span>
      </span>
    </DropdownMenuItem>
  ));
}
