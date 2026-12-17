import { ChevronDown, CloudOff, FolderOpen, FolderSync, History, KeyRound, Layers2, LogOut, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "../../i18n";
import { foldersApi } from "../../lib/folders/api";
import { useWorkspace } from "../../lib/workspace/context";
import { registry, type Workspace } from "../../lib/workspace/registry";
import { folderPlace } from "../../lib/textures/folder-list";
import { workspaceStatus } from "./status";

const RECENT = 5;

/** The open workspace: its name, whether everything is in its folder, and the way to the others (DESIGN.md: Workspace). */
export function WorkspaceMenu() {
  const { t } = useI18n();
  const x = t.workspace;
  const { state, show, goTo } = useWorkspace();
  const [others, setOthers] = useState<Workspace[]>([]);
  const w = state.workspace;
  if (!w || !foldersApi.available) return null;
  // Only what needs attention is said beside the name; the rest is in the menu.
  const { text, hint, attention: said } = workspaceStatus(t, state);
  const load = (open: boolean) => {
    if (open) void registry.state().then((s) => setOthers(s.list.filter((o) => o.id !== w.id).sort((a, b) => b.openedAt - a.openedAt).slice(0, RECENT)));
  };
  return (
    <DropdownMenu onOpenChange={load}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="min-w-0 max-w-64 shrink gap-1.5 px-2.5 font-medium" aria-label={`${x.menu(w.name)}, ${text}`}>
          {state.phase === "offline" ? <CloudOff className="shrink-0" /> : <Layers2 className="shrink-0 text-muted-foreground" />}
          <span className="truncate">{w.name}</span>
          {said && <span className="shrink-0 text-xs text-muted-foreground max-[1100px]:hidden">{text}</span>}
          <ChevronDown className="shrink-0 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[70vh] w-72">
        <div className="grid gap-0.5 px-2 py-1.5">
          <span className="truncate font-medium">{w.name}</span>
          <span className="text-xs text-muted-foreground" role="status">{text}</span>
          {state.folder && <span className="truncate text-xs text-muted-foreground" data-tip-cut={folderPlace(state.folder)}>{folderPlace(state.folder)}</span>}
          {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => show("place")}><FolderSync />{state.folder ? x.move : x.place}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => show("rename")}><Pencil />{x.rename}</DropdownMenuItem>
        {state.folder && <DropdownMenuItem onSelect={() => show("password")}><KeyRound />{x.password}</DropdownMenuItem>}
        {state.folder && <DropdownMenuItem onSelect={() => show("history")}><History />{x.history}</DropdownMenuItem>}
        <DropdownMenuSeparator />
        {others.length > 0 && (
          <DropdownMenuGroup>
            <DropdownMenuLabel>{x.recent}</DropdownMenuLabel>
            {others.map((o) => <DropdownMenuItem key={o.id} onSelect={() => goTo(o.id)}><Layers2 /><span className="truncate">{o.name}</span></DropdownMenuItem>)}
          </DropdownMenuGroup>
        )}
        <DropdownMenuItem onSelect={() => show("open")}><FolderOpen />{x.open}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => show("new")}><Plus />{x.create}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => goTo(null)}><LogOut />{x.leave}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
