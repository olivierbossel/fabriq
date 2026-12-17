import { ChevronRight, CloudOff, Folder, FolderOpen, FolderPlus, Images, Layers, LoaderCircle, MapPin, MoreHorizontal, Package, Pencil, RefreshCw, Trash2, TriangleAlert } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { foldersApi } from "../../lib/folders/api";
import { folderErrorCode } from "../../lib/folders/errors";
import { addTextureFolder, removeTextureFolder, scanTextureFolder, updateTextureFolder, useTextureFolders, type FolderSource, type TextureFolder } from "../../lib/textures/folders";
import { folderPlace } from "../../lib/textures/folder-list";
import type { FolderNode } from "../../lib/textures/group";
import { NumberField, TextField } from "../Field";
import type { MenuItem } from "../../lib/context-menu/types";
import { useMenuArea } from "../context-menu/context";
import { FolderDialog } from "../folders/FolderDialog";
import { InfoTip } from "../InfoTip";

/** What the grid shows: everything, the library, or a connected folder (or a directory in it). */
export type TexturePlace = { kind: "all" } | { kind: "mine" } | { kind: "builtin" } | { kind: "folder"; id: string; dir: string };

const row = "flex h-9 w-full min-w-0 items-center gap-2 rounded-md pr-2 text-left text-sm transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50";
const current = "bg-primary-soft font-medium hover:bg-primary-soft";

/** The places textures come from, beside the grid: the library, then the folders with their subfolders. */
export function TextureSources({ place, onPlace, counts, builtin = false }: {
  place: TexturePlace;
  onPlace: (p: TexturePlace) => void;
  counts: { all: number; mine: number };
  /** Offers the built-in veneers as a place (pickers). */
  builtin?: boolean;
}) {
  const { t } = useI18n();
  const x = t.folders.textures;
  const sources = useTextureFolders();
  const [connect, setConnect] = useState<{ again?: TextureFolder } | null>(null);
  const [edit, setEdit] = useState<TextureFolder | null>(null);
  const [remove, setRemove] = useState<TextureFolder | null>(null);
  const item = (kind: "all" | "mine" | "builtin", icon: ReactNode, label: string, count?: number) => (
    <li>
      <button type="button" aria-current={place.kind === kind} onClick={() => onPlace({ kind })} className={cn(row, "pl-2.5", place.kind === kind && current)}>
        {icon}<span className="min-w-0 flex-1 truncate">{label}</span>
        {count !== undefined && <span className="text-xs font-normal text-muted-foreground tabular-nums">{count}</span>}
      </button>
    </li>
  );
  return (
    <nav aria-label={x.sources} className="grid min-h-0 content-start gap-4 overflow-auto p-1">
      <ul className="grid gap-0.5">
        {item("all", <Layers aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />, x.all, counts.all)}
        {item("mine", <Images aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />, x.mine, counts.mine)}
        {builtin && item("builtin", <Package aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />, t.textures.finish.builtin)}
      </ul>
      {foldersApi.available && (
        <div className="grid gap-1">
          <h3 className="flex items-center gap-1 pl-2.5 text-xs font-medium text-muted-foreground">{x.folders}<InfoTip label={x.folders}>{x.addHint}</InfoTip></h3>
          <ul className="grid gap-0.5">
            {sources.map((s) => (
              <FolderRows key={s.folder.id} source={s} place={place} onPlace={onPlace} onEdit={() => setEdit(s.folder)} onRemove={() => setRemove(s.folder)} onLocate={() => setConnect({ again: s.folder })} />
            ))}
          </ul>
          <Button type="button" variant="ghost" size="sm" className="justify-start px-2.5 text-sm font-normal" onClick={() => setConnect({})}><FolderPlus className="text-muted-foreground" />{x.add}</Button>
        </div>
      )}
      {connect && (
        <FolderDialog title={connect.again ? `${x.locate.replace("…", "")} · ${connect.again.name}` : x.addTitle} hint={x.addHint}
          again={connect.again && { id: connect.again.id, ...connect.again.location }} onClose={() => setConnect(null)}
          onConnected={(f) => {
            const isNew = !connect.again;
            setConnect(null);
            void addTextureFolder(f).then((folder) => {
              onPlace({ kind: "folder", id: folder.id, dir: "" });
              // Its name and the size its decors have are asked once it is there.
              if (isNew) setEdit(folder);
            }, (e) => toast.error(t.folders.errors[folderErrorCode(e)]));
          }} />
      )}
      {edit && <EditFolderDialog key={edit.id} folder={edit} onClose={() => setEdit(null)} />}
      <AlertDialog open={!!remove} onOpenChange={(o) => !o && setRemove(null)}>
        {remove && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{x.removeTitle(remove.name)}</AlertDialogTitle>
              <AlertDialogDescription>{x.removeHint}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t.folders.dialog.cancel}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => {
                if (place.kind === "folder" && place.id === remove.id) onPlace({ kind: "all" });
                void removeTextureFolder(remove.id).catch((e) => toast.error(t.folders.errors[folderErrorCode(e)]));
              }}>{x.removeConfirm}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </nav>
  );
}

function FolderRows({ source: s, place, onPlace, onEdit, onRemove, onLocate }: {
  source: FolderSource;
  place: TexturePlace;
  onPlace: (p: TexturePlace) => void;
  onEdit: () => void;
  onRemove: () => void;
  onLocate: () => void;
}) {
  const { t, intl } = useI18n();
  const x = t.folders.textures;
  const { id, name } = s.folder;
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const at = place.kind === "folder" && place.id === id ? place.dir : null;
  const toggle = (key: string) => setOpen((o) => {
    const n = new Set(o);
    if (!n.delete(key)) n.add(key);
    return n;
  });
  const state = s.scanning !== null ? { icon: <LoaderCircle className="size-4 animate-spin" />, text: x.scanning(s.scanning) }
    : s.missing ? { icon: <MapPin className="size-4" />, text: x.missing }
    : s.error === "offline" ? { icon: <CloudOff className="size-4" />, text: x.offline }
    : s.error ? { icon: <TriangleAlert className="size-4" />, text: t.folders.errors[s.error] }
    : null;
  const read = s.scannedAt ? x.updated(new Date(s.scannedAt).toLocaleString(intl, { dateStyle: "short", timeStyle: "short" })) : null;

  const line = (key: string, label: string, count: number, children: FolderNode[], depth: number, extra?: ReactNode) => {
    const here = at === key;
    const shown = open.has(key);
    return (
      <li key={key}>
        <div {...(depth === 0 ? area : {})} className={cn("group flex items-center rounded-md", here && current)} style={{ paddingLeft: `${depth * 0.875}rem` }}>
          {children.length > 0 ? (
            <button type="button" aria-expanded={shown} aria-label={x.expand(label)} onClick={() => toggle(key)}
              className="grid h-9 w-6 shrink-0 place-items-center rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <ChevronRight className={cn("size-3.5 transition-transform", shown && "rotate-90")} />
            </button>
          ) : <span className="w-6 shrink-0" aria-hidden="true" />}
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" aria-current={here} onClick={() => onPlace({ kind: "folder", id, dir: key })} className={cn(row, "flex-1 pl-0.5", here && "hover:bg-transparent")}>
                {here ? <FolderOpen aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" /> : <Folder aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />}
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {!(depth === 0 && state) && <span className="text-xs font-normal text-muted-foreground tabular-nums">{count}</span>}
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" className="grid max-w-80 gap-0.5 break-words">
              <span>{depth === 0 ? folderPlace(s.folder.location) : key}</span>
              {depth === 0 && (state?.text ?? read) && <span className="opacity-80">{state?.text ?? read}</span>}
              {depth === 0 && s.truncated && <span className="opacity-80">{x.truncated}</span>}
            </TooltipContent>
          </Tooltip>
          {extra}
        </div>
        {shown && children.length > 0 && <ul className="grid gap-0.5 pt-0.5">{children.map((n) => line(n.path, n.name, n.count, n.children, depth + 1))}</ul>}
      </li>
    );
  };
  const actions: Array<MenuItem | "-"> = [
    ...(s.missing || s.error === "auth" || s.error === "not_found" || s.error === "denied" ? [{ id: "locate", label: x.locate, icon: MapPin, run: onLocate }] : []),
    ...(s.missing ? [] : [{ id: "refresh", label: x.refresh, icon: RefreshCw, disabled: s.scanning !== null, run: () => void scanTextureFolder(id) }]),
    { id: "edit", label: x.edit, icon: Pencil, run: onEdit },
    "-",
    { id: "remove", label: x.remove, icon: Trash2, run: onRemove },
  ];
  const area = useMenuArea(() => ({ label: name, items: actions }));
  return line("", name, s.textures.length, s.tree, 0, (
    <>
      {state && <span role="status" aria-label={`${name}: ${state.text}`} className="mr-1 text-muted-foreground">{state.icon}</span>}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon-xs" aria-label={x.menu(name)} className="shrink-0 text-muted-foreground"><MoreHorizontal /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {actions.map((a, i) => (a === "-" ? <DropdownMenuSeparator key={i} /> : <DropdownMenuItem key={a.id} disabled={a.disabled} onSelect={() => void a.run?.()}>{a.icon && <a.icon />}{a.label}</DropdownMenuItem>))}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  ));
}

function EditFolderDialog({ folder, onClose }: { folder: TextureFolder; onClose: () => void }) {
  const { t } = useI18n();
  const x = t.folders.textures;
  const [name, setName] = useState(folder.name);
  const [width, setWidth] = useState<number | undefined>(folder.tile.width);
  const [height, setHeight] = useState<number | undefined>(folder.tile.height);
  const ok = !!name.trim() && !!width && !!height && width > 0 && height > 0;
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    void updateTextureFolder(folder.id, { name: name.trim().slice(0, 200), tile: { width, height } }).catch((err) => toast.error(t.folders.errors[folderErrorCode(err)]));
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form className="grid gap-5" onSubmit={save}>
          <DialogHeader>
            <DialogTitle>{x.editTitle}</DialogTitle>
            <DialogDescription className="truncate">{folderPlace(folder.location)}</DialogDescription>
          </DialogHeader>
          <TextField label={x.name} value={name} onChange={setName} autoFocus />
          <div className="grid gap-2">
            <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">{x.tile}<InfoTip label={x.tile}>{x.tileHint}</InfoTip></span>
            <div className="grid grid-cols-2 gap-4">
              <NumberField label={t.textures.field.width} unit="mm" decimals={0} value={width} onChange={setWidth} />
              <NumberField label={t.textures.field.height} unit="mm" decimals={0} value={height} onChange={setHeight} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t.folders.dialog.cancel}</Button>
            <Button type="submit" disabled={!ok}>{x.save}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
