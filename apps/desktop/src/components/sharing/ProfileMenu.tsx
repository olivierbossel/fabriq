import { Check, ChevronDown, CloudOff, Download, FolderOpen, History, KeyRound, Pencil, Plus, RefreshCw, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";
import { foldersApi } from "../../lib/folders/api";
import { sharingErrorText, useProfiles } from "../../lib/sharing/context";
import { changeCount, type Slot } from "../../lib/sharing/sync";
import { IconButton } from "../shell/TopBar";
import { HistoryDialog } from "./HistoryDialog";
import { NameDialog } from "./NameDialog";
import { PlaceDialog } from "./PlaceDialog";

/** The profile in use, and the others: those of this computer and those waiting in the folder. */
export function ProfileMenu() {
  const { t } = useI18n();
  const x = t.sharing;
  const { sync, state, use, unlock } = useProfiles();
  const [dialog, setDialog] = useState<"new" | "rename" | "place" | null>(null);
  const [removing, setRemoving] = useState<Slot | null>(null);
  const { active, slots, found } = state;
  if (!active) return null;
  const others = slots.filter((s) => !s.active);
  const waiting = (found ?? []).filter((p) => !slots.some((s) => s.id === p.id));
  const detail = (s: Slot) => (s.shared ? x.version(s.shared.number) : state.folder ? x.notShared : null);
  const remove = async (s: Slot) => {
    try {
      await sync.remove(s.id);
    } catch (e) {
      toast.error(sharingErrorText(t, e));
    }
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="min-w-0 max-w-64 gap-1.5 font-medium" aria-label={`${x.menu}: ${active.name}`}>
            <span className="truncate">{active.name}</span><ChevronDown className="shrink-0 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="max-h-[70vh] w-72">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{x.onThisComputer}</DropdownMenuLabel>
            {slots.map((s) => (
              <DropdownMenuItem key={s.id} aria-current={s.active} onSelect={() => !s.active && void use(s.id)}>
                <Check className={s.active ? "" : "invisible"} />
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
                {detail(s) && <span className="text-xs text-muted-foreground">{detail(s)}</span>}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
          {waiting.length > 0 && (
            <DropdownMenuGroup>
              <DropdownMenuLabel>{x.inFolder}</DropdownMenuLabel>
              {waiting.map((p) => (
                <DropdownMenuItem key={p.id} onSelect={() => void use(p.id)}>
                  <Download /><span className="min-w-0 flex-1 truncate">{p.name}</span><span className="text-xs text-muted-foreground">{x.version(p.numbers[0]!)}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setDialog("new")}><Plus />{x.add}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog("rename")}><Pencil />{x.rename}</DropdownMenuItem>
          {others.length > 0 && (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger><Trash2 />{x.remove}</DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="max-w-72">
                {others.map((s) => <DropdownMenuItem key={s.id} onSelect={() => setRemoving(s)}><span className="truncate">{s.name}</span></DropdownMenuItem>)}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          )}
          {foldersApi.available && (
            <>
              <DropdownMenuSeparator />
              {state.folder && <DropdownMenuItem disabled={state.checking} onSelect={() => void sync.check()}><RefreshCw />{x.check}</DropdownMenuItem>}
              {active.shared?.locked && <DropdownMenuItem onSelect={unlock}><KeyRound />{x.unlock}</DropdownMenuItem>}
              <DropdownMenuItem onSelect={() => setDialog("place")}><FolderOpen />{x.folder}</DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {(dialog === "new" || dialog === "rename") && <NameDialog slot={active} rename={dialog === "rename"} onClose={() => setDialog(null)} />}
      {dialog === "place" && <PlaceDialog onClose={() => setDialog(null)} />}
      <AlertDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{removing && x.removeTitle(removing.name)}</AlertDialogTitle>
            <AlertDialogDescription>{removing?.shared ? x.removeShared : x.removeLocal}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{x.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={() => removing && void remove(removing)}>{x.removeConfirm}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** What there is to say about sharing: a newer version, changes to publish, the folder offline. Nothing when all is well. */
export function ProfileStatus() {
  const { t } = useI18n();
  const x = t.sharing;
  const { state, show } = useProfiles();
  if (state.update) return <Button variant="secondary" size="sm" onClick={() => show(state.update!)}>{x.newVersion(state.update.number)}</Button>;
  const [text, hint] = state.needsTimbr ? [x.needsTimbr, x.needsTimbrHint]
    : state.folder && state.offline ? [x.offline, t.folders.errors[state.offline as keyof typeof t.folders.errors] ?? state.offline]
    : changeCount(state.changes) ? [x.unpublished, x.unpublishedHint] : [];
  if (!text) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="outline" className="shrink-0 gap-1.5" tabIndex={0}>{text === x.offline && <CloudOff />}{text}</Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{hint}</TooltipContent>
    </Tooltip>
  );
}

/** Publish and History, once there is a profiles folder. */
export function ProfileShareActions() {
  const { t } = useI18n();
  const x = t.sharing;
  const { state, publish } = useProfiles();
  const [history, setHistory] = useState(false);
  if (!state.folder) return null;
  return (
    <>
      <Button variant={state.active?.shared && !changeCount(state.changes) ? "outline" : "default"} size="sm" onClick={publish}><Upload />{x.publish}</Button>
      {state.active?.shared && <IconButton label={x.history} onClick={() => setHistory(true)}><History /></IconButton>}
      {history && <HistoryDialog onClose={() => setHistory(false)} />}
    </>
  );
}
