import { ChevronDown, Copy, Pencil, Plus, SquareArrowOutUpRight, Trash2 } from "lucide-react";
import { useContext, useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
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
import type { MenuSpec } from "../../lib/context-menu/types";
import { MenuContext, useMenuArea } from "../context-menu/context";
import { TipWithKeys } from "../shell/Keys";
import type { MeublePreview } from "../../lib/meuble-preview";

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
 * The project's meubles in the top bar (DESIGN.md: Meubles): a plain "+" while the project has one; else a menu
 * button with the selected meuble's front view, name and place ("2/3"). The menu shows each meuble's front view, name
 * and overall size, then the meuble commands (add, duplicate, rename, delete), each with its key.
 */
export function MeubleSwitcher({ meubles, selected, onSelect, onAdd, onDuplicate, onRename, onDelete, previewOf }: {
  meubles: readonly MeubleItem[];
  selected: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onDuplicate: () => void;
  onRename: () => void;
  onDelete: () => void;
  /** A meuble's front view (drawn when shown). */
  previewOf?: ((id: string) => MeublePreview | null) | undefined;
}) {
  const { t, intl } = useI18n();
  const m = t.meubles;
  const k = KEYMAP.project;
  const current = meubles.find((x) => x.id === selected) ?? meubles[0]!;
  const index = meubles.findIndex((x) => x.id === current.id);
  const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false }).format(v);

  // Right click on the button (the unit shown) or on a unit of its menu, which closes first: two menus open at once
  // take the focus from each other.
  const [open, setOpen] = useState(false);
  const menus = useContext(MenuContext);
  const button = useRef<HTMLButtonElement>(null);
  const next = useRef<(() => void) | null>(null);
  const area = useMenuArea((a) => {
    const x = meubles.find((o) => o.id === a.target.closest("[data-unit]")?.getAttribute("data-unit"));
    if (!x) return null;
    // The actions are those of the unit shown: it is shown first.
    const on = (run: () => void) => () => {
      flushSync(() => onSelect(x.id));
      run();
    };
    const spec: MenuSpec = {
      label: x.name,
      items: [
        x.id !== current.id && { id: "open", label: t.cm.lists.open, icon: SquareArrowOutUpRight, run: () => onSelect(x.id) },
        "-",
        { id: "rename", label: m.rename, icon: Pencil, keys: k.renameMeuble, run: on(() => latest.current.onRename()) },
        { id: "duplicate", label: m.duplicate, icon: Copy, keys: k.duplicateMeuble, run: on(() => latest.current.onDuplicate()) },
        { id: "delete", label: m.delete, icon: Trash2, keys: k.deleteMeuble, run: on(() => latest.current.onDelete()) },
      ],
    };
    if (!open) return spec;
    next.current = () => button.current && menus?.open(spec, { x: a.x, y: a.y }, button.current);
    setOpen(false);
    return null;
  });
  const latest = useRef({ onRename, onDuplicate, onDelete });
  latest.current = { onRename, onDuplicate, onDelete };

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

  const shown = previewOf?.(current.id) ?? null;
  return (
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button ref={button} {...area} data-unit={current.id} variant="outline" aria-label={`${m.switcher}: ${current.name}`}
              className="h-8! max-w-64 min-w-0 shrink gap-2 pr-2 pl-1 font-normal">
              <Preview preview={shown} className="h-6 w-9" />
              <span className="min-w-0 truncate">{current.name}</span>
              <span className="shrink-0 text-2xs text-muted-foreground tabular-nums">{index + 1}/{meubles.length}</span>
              <ChevronDown className="size-3.5 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent><TipWithKeys label={`${m.more} · ${m.count(meubles.length)}`} keys={MEUBLE_KEYS[Math.min(index, MEUBLE_KEYS.length - 1)]!} /></TooltipContent>
      </Tooltip>
      <DropdownMenuContent {...area} align="start" className="w-80" onCloseAutoFocus={(e) => {
        const show = next.current;
        next.current = null;
        if (!show) return;
        e.preventDefault();
        setTimeout(show);
      }}>
        <DropdownMenuLabel className="text-xs text-muted-foreground">{m.label}</DropdownMenuLabel>
        {meubles.map((x, i) => {
          const p = previewOf?.(x.id) ?? null;
          const on = x.id === current.id;
          return (
            <DropdownMenuItem key={x.id} data-unit={x.id} onSelect={() => onSelect(x.id)} aria-current={on ? "true" : undefined}
              className={cn("gap-3 py-1.5", on && "bg-primary-soft/60")}>
              <Preview preview={p} className={cn("h-11 w-16", on && "ring-2 ring-primary")} />
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className={cn("truncate", on && "font-medium")}>{x.name}</span>
                {p && <span className="text-xs text-muted-foreground tabular-nums">{fig(p.width)} × {fig(p.height)} mm</span>}
              </span>
              {i < MEUBLE_KEYS.length && <DropdownMenuShortcut>{keyText(MEUBLE_KEYS[i]!)}</DropdownMenuShortcut>}
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onAdd}><Plus />{m.add}<DropdownMenuShortcut>{keyText(k.addMeuble)}</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onSelect={onDuplicate}><Copy />{m.duplicate}<DropdownMenuShortcut>{keyText(k.duplicateMeuble)}</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onSelect={onRename}><Pencil />{m.rename}<DropdownMenuShortcut>{keyText(k.renameMeuble)}</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onSelect={onDelete}><Trash2 />{m.delete}<DropdownMenuShortcut>{keyText(k.deleteMeuble)}</DropdownMenuShortcut></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A meuble's front view on its white sheet, fitted in the box; an empty sheet while it cannot be drawn. */
function Preview({ preview, className }: { preview: MeublePreview | null; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("grid shrink-0 place-items-center overflow-hidden rounded-sm border bg-white", className)}>
      {preview && <img src={preview.src} alt="" draggable={false} className="size-full object-contain" />}
    </span>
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
