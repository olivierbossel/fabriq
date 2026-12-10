import { Check, ChevronDown, Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { ariaKeys, KEYMAP, keyText } from "../../lib/shortcuts";
import { TipWithKeys } from "../shell/Keys";

export interface MeubleItem {
  id: string;
  name: string;
}

/** The keys that select the nth meuble (⌥⌘1…⌥⌘9). */
export const MEUBLE_KEYS = [
  KEYMAP.project.meuble1, KEYMAP.project.meuble2, KEYMAP.project.meuble3, KEYMAP.project.meuble4, KEYMAP.project.meuble5,
  KEYMAP.project.meuble6, KEYMAP.project.meuble7, KEYMAP.project.meuble8, KEYMAP.project.meuble9,
] as const;

/**
 * The project's meubles in the top bar (DESIGN.md: Meubles): a plain "+" while the project has one, a segmented
 * control for two to four on a wide bar, else a menu with the selected meuble's name. The menu also holds the meuble
 * commands (add, duplicate, rename, delete), each with its key.
 */
export function MeubleSwitcher({ meubles, selected, onSelect, onAdd, onDuplicate, onRename, onDelete }: {
  meubles: readonly MeubleItem[];
  selected: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onDuplicate: () => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  const { t } = useI18n();
  const m = t.meubles;
  const k = KEYMAP.project;
  const current = meubles.find((x) => x.id === selected) ?? meubles[0]!;

  if (meubles.length === 1) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={m.add} aria-keyshortcuts={ariaKeys(k.addMeuble)} onClick={onAdd}
            className="size-8! shrink-0 text-muted-foreground">
            <Plus />
          </Button>
        </TooltipTrigger>
        <TooltipContent><TipWithKeys label={m.add} keys={k.addMeuble} /></TooltipContent>
      </Tooltip>
    );
  }

  const menu = (wide: boolean) => (
    <DropdownMenu modal={false}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            {wide ? (
              <Button variant="ghost" size="icon" aria-label={m.more} className="size-8! shrink-0 text-muted-foreground"><ChevronDown /></Button>
            ) : (
              <Button variant="outline" aria-label={`${m.switcher}: ${current.name}`}
                className="h-8! max-w-48 min-w-0 shrink gap-1.5 px-2.5 font-normal">
                <span className="min-w-0 truncate">{current.name}</span>
                <span className="shrink-0 text-2xs text-muted-foreground tabular-nums">{meubles.findIndex((x) => x.id === current.id) + 1}/{meubles.length}</span>
                <ChevronDown className="size-3.5 opacity-60" />
              </Button>
            )}
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{wide ? m.more : <TipWithKeys label={`${m.more} · ${m.count(meubles.length)}`} keys={MEUBLE_KEYS[Math.min(meubles.findIndex((x) => x.id === current.id), MEUBLE_KEYS.length - 1)]!} />}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="start" className="min-w-64">
        <DropdownMenuLabel className="text-xs text-muted-foreground">{m.label}</DropdownMenuLabel>
        {meubles.map((x, i) => (
          <DropdownMenuItem key={x.id} onSelect={() => onSelect(x.id)} aria-current={x.id === current.id ? "true" : undefined}>
            <Check className={cn(x.id === current.id ? "text-primary" : "invisible")} />
            <span className="min-w-0 truncate">{x.name}</span>
            {i < MEUBLE_KEYS.length && <DropdownMenuShortcut>{keyText(MEUBLE_KEYS[i]!)}</DropdownMenuShortcut>}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onAdd}><Plus />{m.add}<DropdownMenuShortcut>{keyText(k.addMeuble)}</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onSelect={onDuplicate}><Copy />{m.duplicate}<DropdownMenuShortcut>{keyText(k.duplicateMeuble)}</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onSelect={onRename}><Pencil />{m.rename}<DropdownMenuShortcut>{keyText(k.renameMeuble)}</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onSelect={onDelete}><Trash2 />{m.delete}<DropdownMenuShortcut>{keyText(k.deleteMeuble)}</DropdownMenuShortcut></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="flex min-w-0 items-center gap-0.5" role="group" aria-label={m.label}>
      {meubles.length <= 4 && (
        <div role="radiogroup" aria-label={m.switcher} className="hidden shrink-0 gap-0.5 rounded-lg border bg-muted p-0.5 @[84rem]/top:flex">
          {meubles.map((x, i) => (
            <Tooltip key={x.id}>
              <TooltipTrigger asChild>
                <button type="button" role="radio" aria-checked={x.id === current.id} aria-keyshortcuts={ariaKeys(MEUBLE_KEYS[i]!)} onClick={() => onSelect(x.id)}
                  className="h-7 max-w-36 truncate rounded-md px-2.5 text-xs text-muted-foreground outline-hidden transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-checked:bg-card aria-checked:text-foreground aria-checked:shadow-xs dark:aria-checked:bg-input">
                  {x.name}
                </button>
              </TooltipTrigger>
              <TooltipContent><TipWithKeys label={x.name} keys={MEUBLE_KEYS[i]!} /></TooltipContent>
            </Tooltip>
          ))}
        </div>
      )}
      {meubles.length <= 4 ? (
        <>
          <div className="hidden @[84rem]/top:flex">{menu(true)}</div>
          <div className="flex min-w-0 @[84rem]/top:hidden">{menu(false)}</div>
        </>
      ) : menu(false)}
    </div>
  );
}

/** Renames a meuble: its name in a field, Rename (↵) and Cancel (Esc). */
export function RenameMeubleDialog({ name, open, onClose, onRename }: {
  name: string;
  open: boolean;
  onClose: () => void;
  onRename: (name: string) => void;
}) {
  const { t } = useI18n();
  const m = t.meubles;
  const [value, setValue] = useState(name);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) setValue(name);
  }, [open, name]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (!v) return;
    onRename(v);
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md" onOpenAutoFocus={(e) => { e.preventDefault(); field.current?.select(); }}>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader><DialogTitle>{m.renameTitle}</DialogTitle></DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="meuble-name">{m.name}</Label>
            <Input id="meuble-name" ref={field} value={value} maxLength={80} onChange={(e) => setValue(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{m.cancel}</Button>
            <Button type="submit" disabled={!value.trim()}>{m.save}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Asks before deleting a meuble (undo brings it back). */
export function DeleteMeubleDialog({ name, open, onClose, onDelete }: {
  name: string;
  open: boolean;
  onClose: () => void;
  onDelete: () => void;
}) {
  const { t } = useI18n();
  const m = t.meubles;
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.deleteTitle(name)}</AlertDialogTitle>
          <AlertDialogDescription>{m.deleteHint}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{m.cancel}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDelete}>{m.deleteConfirm}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
