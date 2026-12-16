import { ChevronDown, CloudOff, FolderOpen, FolderSync, History, KeyRound, Layers2, LogOut, Pencil, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "../../i18n";
import { foldersApi } from "../../lib/folders/api";
import { platform } from "../../lib/platform";
import { useWorkspace } from "../../lib/workspace/context";
import { registry, type Workspace } from "../../lib/workspace/registry";

const RECENT = 5;

/** The open workspace: its name, whether everything is in its folder, and the way to the others (DESIGN.md: Workspace). */
export function WorkspaceMenu() {
  const { t } = useI18n();
  const x = t.workspace;
  const { state, show, goTo } = useWorkspace();
  const [others, setOthers] = useState<Workspace[]>([]);
  const w = state.workspace;
  if (!w || !foldersApi.available) return null;
  const { phase } = state;
  const text = phase === "offline" ? x.state.offline(state.waiting) : x.state[phase];
  // Only what needs attention is said beside the name; the rest is in the menu.
  const said = phase === "offline" || phase === "newer";
  const hint = phase === "offline" ? (state.error && state.error !== "offline" && state.error !== "failed" ? t.folders.errors[state.error] : x.state.offlineHint) : phase === "newer" ? x.state.newerHint : null;
  const load = (open: boolean) => {
    if (open) void registry.state().then((s) => setOthers(s.list.filter((o) => o.id !== w.id).sort((a, b) => b.openedAt - a.openedAt).slice(0, RECENT)));
  };
  return (
    <DropdownMenu onOpenChange={load}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="min-w-0 max-w-64 shrink gap-1.5 px-2.5 font-medium" aria-label={`${x.menu(w.name)}, ${text}`}>
          {phase === "offline" ? <CloudOff className="shrink-0" /> : <Layers2 className="shrink-0 text-muted-foreground" />}
          <span className="truncate">{w.name}</span>
          {said && <span className="shrink-0 text-xs text-muted-foreground max-[1100px]:hidden">{text}</span>}
          <ChevronDown className="shrink-0 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[70vh] w-72">
        <div className="grid gap-0.5 px-2 py-1.5">
          <span className="truncate font-medium">{w.name}</span>
          <span className="text-xs text-muted-foreground" role="status">{text}</span>
          {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
        </div>
        <DropdownMenuSeparator />
        {!w.folder || state.error === "not_found" ? <DropdownMenuItem onSelect={() => show("place")}><FolderSync />{x.place}</DropdownMenuItem> : null}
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

/** Offers once to give a folder to the workspace made from the data that was here before workspaces. */
export function useFolderOffer() {
  const { t } = useI18n();
  const { state, show } = useWorkspace();
  const w = state.workspace;
  const wanted = !!w?.first && !w.folder && foldersApi.available;
  const x = t.workspace.offer;
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    const timer = setTimeout(() => void (async () => {
      const seen = await platform.readSettings("workspace-offer").catch(() => null);
      if (seen || !live) return;
      await platform.writeSettings("workspace-offer", { shown: true }).catch(() => {});
      toast.info(x.title(w.name), {
        id: "workspace-offer", duration: Infinity, description: x.hint,
        action: { label: x.choose, onClick: () => show("place") }, cancel: { label: x.later, onClick: () => {} },
      });
    })(), 1500);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per launch
  }, [wanted]);
}
