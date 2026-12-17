import { BUILTIN_TEXTURES, type BuiltinTexture } from "@timbr/engine";
import { FileImage, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { folderErrorCode } from "../../lib/folders/errors";
import { KEYMAP } from "../../lib/shortcuts";
import { pickedFrom, pickFolderTexture } from "../../lib/textures/folders";
import { textureThumb, useTextureList } from "../../lib/textures/service";
import { InfoTip } from "../InfoTip";
import { TipWithKeys } from "../shell/Keys";
import { TextureBrowsePanel, TileFields, useStoredItem } from "./TextureBrowsePanel";
import { MtexturButton, useTextureBrowser } from "./TextureBrowser";
import { TextureImage, type TextureItem, type TextureSection } from "./TextureGrid";
import { useTextureImport, type PendingTarget } from "./TextureImport";

/** Textures picked recently in this session, most recent first (the editor's one-click circles). */
let recent: string[] = [];
export const recentTextures = (): readonly string[] => recent;
export function rememberTextureChoice(id: string): void {
  recent = [id, ...recent.filter((x) => x !== id)].slice(0, 8);
}

const BUILTIN_ITEMS = (x: { finish: Record<BuiltinTexture | "builtin", string> }): TextureItem[] =>
  BUILTIN_TEXTURES.map((id) => ({ key: id, name: x.finish[id], detail: x.finish.builtin, thumb: textureThumb(id) }));

/**
 * Picks a texture: the board colour (no texture), the built-in veneers, the library and the connected folders, with
 * one search and Import… (the imported texture is chosen at once). A folder's texture is copied into the library when
 * it is applied. `aside` adds controls under the preview (the editor's scope); `onReset` shows a reset button.
 */
export function TexturePickerDialog({ title, current, onClose, onPick, onReset, resetLabel, aside, target, boardColor, extra, noneLabel, allowNone = true }: {
  title: string;
  /** The board's colour, shown for "no texture". */
  boardColor?: string | undefined;
  current: string | undefined;
  onClose: () => void;
  onPick: (id: string | undefined) => void;
  onReset?: (() => void) | undefined;
  resetLabel?: string | undefined;
  aside?: ReactNode;
  /** What an imported texture is applied to (the dialog's label). */
  target: string;
  /** Options shown first, before the built-in veneers (the room's built-in floors). */
  extra?: { label: string; options: ReadonlyArray<{ id: string; name: string; thumb: string | null }> } | undefined;
  /** The "no texture" tile's name (default: the board colour's). */
  noneLabel?: string | undefined;
  /** False: no "no texture" tile (a floor is always one of the options). */
  allowNone?: boolean;
}) {
  const { t } = useI18n();
  const x = t.textures;
  const f = t.folders.textures;
  const list = useTextureList();
  const importer = useTextureImport();
  const browser = useTextureBrowser();
  const itemOf = useStoredItem();
  const leading: TextureSection[] = [
    ...(allowNone ? [{ id: "none", items: [{ key: "", name: noneLabel ?? x.finish.none, detail: "", color: boardColor }] }] : []),
    ...(extra ? [{ id: "extra", label: extra.label, items: extra.options.map((o) => ({ key: o.id, name: o.name, detail: extra.label, thumb: o.thumb })) }] : []),
    { id: "builtin", label: x.finish.builtin, items: BUILTIN_ITEMS(x) },
  ];
  const [pick, setPick] = useState<TextureItem | null>(null);
  const stored = list?.find((s) => s.texture.id === current);
  const key = pick?.key ?? current ?? "";
  const chosen = pick ?? leading.flatMap((s) => s.items).find((o) => o.key === key) ?? (stored && itemOf(stored));
  /** The size typed for a folder's texture; null: as found. */
  const [tile, setTile] = useState<{ width: number | undefined; height: number | undefined } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const choose = (o: TextureItem) => {
    setPick(o);
    setTile(null);
    setError(null);
  };
  const inFolder = chosen?.folder;
  const picked = inFolder && pickedFrom(list, inFolder.folder.id, inFolder.texture.path);
  const size = inFolder && (tile ?? inFolder.texture.tile ?? inFolder.folder.tile);
  const sizeOk = !size || (!!size.width && !!size.height && size.width > 0 && size.height > 0);

  // An imported or downloaded texture goes straight to this slot.
  const pending: PendingTarget = {
    label: target,
    apply: (s) => {
      onPick(s.texture.id);
      rememberTextureChoice(s.texture.id);
    },
  };
  const importNew = () => {
    onClose();
    importer.choose(pending);
  };

  const done = (id: string | undefined) => {
    onPick(id);
    if (id) rememberTextureChoice(id);
    onClose();
  };
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  const apply = async (o: TextureItem | undefined, typed: typeof tile) => {
    if (busy) return;
    if (!o?.folder) return done(o ? o.key || undefined : current);
    const { folder, texture } = o.folder;
    const there = pickedFrom(list, folder.id, texture.path);
    if (there) return done(there.texture.id);
    if (typed && !(typed.width && typed.height && typed.width > 0 && typed.height > 0)) return;
    setBusy(true);
    setError(null);
    try {
      const r = await pickFolderTexture(folder, texture, typed as { width: number; height: number } | null);
      // Closed meanwhile: the texture is in the library, and nothing else changes.
      if (!open.current) return;
      if (r.reused) toast(f.reused(r.stored.texture.name));
      done(r.stored.texture.id);
    } catch (e) {
      setError(f.failed(t.folders.errors[folderErrorCode(e)]));
      setBusy(false);
    }
  };
  const applyChosen = () => void apply(chosen, tile);

  // Arrows move through the tiles (one Tab stop), Enter applies the focused one.
  const items = useRef(new Map<string, TextureItem>());
  const onGridKey = (e: React.KeyboardEvent<HTMLElement>) => {
    const radios = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')];
    const at = radios.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      const o = items.current.get(radios[at]!.dataset.id!);
      void apply(o, o?.key === key ? tile : null);
      return;
    }
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = radios[(at + step + radios.length) % radios.length]!;
    next.focus();
    const o = items.current.get(next.dataset.id!);
    if (o) choose(o);
  };
  const drawTile = (o: TextureItem) => {
    items.current.set(o.key, o);
    const on = key === o.key;
    return (
      <button key={o.key} type="button" role="radio" data-id={o.key} tabIndex={on ? 0 : -1} aria-checked={on} onClick={() => choose(o)} onDoubleClick={() => void apply(o, on ? tile : null)}
        className={cn("grid content-start gap-1.5 rounded-lg border p-1.5 text-left transition-colors [content-visibility:auto] [contain-intrinsic-size:auto_8rem] hover:border-input hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50",
          on && "border-highlight bg-primary-soft ring-1 ring-highlight")}>
        <TextureImage item={o} checked={(current ?? "") === o.key} />
        <span className="line-clamp-2 text-xs leading-tight break-words" data-tip-cut={o.name}>{o.name}</span>
        {o.detail && <span className="truncate text-2xs text-muted-foreground" data-tip-cut={o.detail}>{o.detail}</span>}
      </button>
    );
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => {
        const on = (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]');
        const search = (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>("input[type=search]");
        if (on ?? search) {
          e.preventDefault();
          (on ?? search)!.focus();
        }
      }} onKeyDown={(e) => {
        // Keys of a dialog opened from here (a folder's) are its own.
        if (!e.currentTarget.contains(e.target as Node)) return;
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          applyChosen();
        } else if (e.code === "KeyT" && e.altKey && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
          // ⌥⌘T here finds a texture for this slot.
          e.preventDefault();
          e.stopPropagation();
          if (browser.settings.enabled) onClose();
          browser.open(pending);
        }
      }} className="grid h-[min(52rem,calc(100vh-4rem))] max-w-[min(76rem,calc(100vw-4rem))] grid-rows-[auto_minmax(0,1fr)_auto] gap-4 sm:max-w-[min(76rem,calc(100vw-4rem))]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1">{x.finish.choose} · {title}<InfoTip label={x.finish.texture}>{x.finish.textureHint}</InfoTip></DialogTitle>
          <DialogDescription className="sr-only">{x.finish.textureHint}</DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_15rem] gap-6">
          <TextureBrowsePanel leading={leading} builtin tile={drawTile} remember
            grid={{ role: "radiogroup", "aria-label": x.finish.texture, onKeyDown: onGridKey }} />
          <aside className="grid content-start gap-4 overflow-auto rounded-xl bg-muted/60 p-4">
            <TextureImage key={chosen?.key} item={chosen} className="rounded-lg" />
            <div className="grid gap-0.5">
              <span className="font-semibold break-words">{chosen?.name ?? x.finish.missing}</span>
              {chosen?.detail && <span className="text-xs text-muted-foreground">{chosen.detail}</span>}
              {inFolder && <span className="text-xs break-words text-muted-foreground">{f.from([inFolder.folder.name, ...inFolder.texture.dir.split("/").filter(Boolean)].join(" › "))}</span>}
            </div>
            {inFolder && !picked && size && <TileFields value={size} onChange={setTile} />}
            {aside}
          </aside>
        </div>
        <DialogFooter className="items-center gap-2 sm:justify-between">
          <span className="flex gap-2">
            {onReset && <Button type="button" variant="ghost" onClick={() => { onReset(); onClose(); }}>{resetLabel ?? x.finish.reset}</Button>}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="button" variant="outline" onClick={importNew}><FileImage />{x.import}</Button>
              </TooltipTrigger>
              <TooltipContent><TipWithKeys label={x.importHint} keys={KEYMAP.global.importTexture} /></TooltipContent>
            </Tooltip>
            <MtexturButton kind="find" target={pending} onOpened={onClose} />
          </span>
          {error && <span className="min-w-0 flex-1 text-right text-sm font-medium" role="alert">{error}</span>}
          <span className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>{x.finish.cancel}</Button>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="button" disabled={busy || !sizeOk} onClick={applyChosen}>{busy && <LoaderCircle className="animate-spin" />}{busy ? f.adding : x.finish.apply}</Button>
              </TooltipTrigger>
              <TooltipContent><TipWithKeys label={x.finish.apply} keys="mod+enter" /></TooltipContent>
            </Tooltip>
          </span>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** A finish's texture as a field: its thumbnail and name, opening the picker. */
export function TextureButton({ textureId, onOpen, disabled, placeholder, boardColor }: {
  textureId: string | undefined;
  onOpen: () => void;
  disabled?: boolean | undefined;
  placeholder?: string;
  /** Shown when there is no texture. */
  boardColor?: string | undefined;
}) {
  const { t } = useI18n();
  const x = t.textures;
  const list = useTextureList();
  const thumb = textureThumb(textureId);
  const known = !textureId || textureId === "oak" || textureId === "walnut" || list === undefined || list.some((s) => s.texture.id === textureId);
  const name = !textureId ? (placeholder ?? x.finish.none)
    : textureId === "oak" || textureId === "walnut" ? x.finish[textureId]
    : list?.find((s) => s.texture.id === textureId)?.texture.name ?? x.finish.missing;
  return (
    <button type="button" onClick={onOpen} disabled={disabled}
      className="flex h-9 min-w-0 items-center gap-2.5 rounded-md border bg-card px-2.5 text-left transition-colors hover:border-input hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60">
      <span className="block h-5 w-[30px] shrink-0 rounded-chip border border-chip-border bg-muted bg-cover bg-center" aria-hidden="true"
        style={thumb ? { backgroundImage: `url("${thumb}")` } : boardColor ? { backgroundColor: boardColor } : undefined} />
      <span className={cn("min-w-0 flex-1 truncate text-sm", (!textureId || !known) && "text-muted-foreground")}>{name}</span>
    </button>
  );
}
