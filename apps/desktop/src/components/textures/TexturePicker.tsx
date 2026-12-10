import { BUILTIN_TEXTURES, type BuiltinTexture } from "@timbr/engine";
import { Check, FileImage, Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { KEYMAP } from "../../lib/shortcuts";
import { textureThumb, useTextureList } from "../../lib/textures/service";
import type { StoredTexture } from "../../lib/textures/store";
import { InfoTip } from "../InfoTip";
import { TipWithKeys } from "../shell/Keys";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { MtexturButton, useTextureBrowser } from "./TextureBrowser";
import { useTextureImport, type PendingTarget } from "./TextureImport";

/** Textures picked recently in this session, most recent first (the editor's one-click circles). */
let recent: string[] = [];
export const recentTextures = (): readonly string[] => recent;
export function rememberTextureChoice(id: string): void {
  recent = [id, ...recent.filter((x) => x !== id)].slice(0, 8);
}

interface Option {
  id: string;
  name: string;
  detail: string;
  thumb: string | null;
}

/**
 * Picks a texture: the board colour (no texture), the built-in veneers and the library, with search and Import… (the
 * imported texture is chosen at once). `aside` adds controls under the preview (the editor's scope); `onReset` shows
 * a reset button on the left.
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
  const { t, intl } = useI18n();
  const x = t.textures;
  const list = useTextureList();
  const importer = useTextureImport();
  const browser = useTextureBrowser();
  const [pick, setPick] = useState<string | undefined>(current);
  const [query, setQuery] = useState("");
  const num = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false }).format(v);

  const builtins: Option[] = BUILTIN_TEXTURES.map((id: BuiltinTexture) => ({ id, name: x.finish[id], detail: x.finish.builtin, thumb: textureThumb(id) }));
  const library: Option[] = useMemo(() => (list ?? []).map((s: StoredTexture) => ({
    id: s.texture.id,
    name: s.texture.name,
    detail: [s.texture.source.manufacturer, x.size(num(s.texture.tile.width), num(s.texture.tile.height))].filter(Boolean).join(" · "),
    thumb: s.thumbnail,
  })), [list, x]); // eslint-disable-line react-hooks/exhaustive-deps
  const q = query.trim().toLowerCase();
  const match = (o: Option) => !q || `${o.name} ${o.detail}`.toLowerCase().includes(q);
  const extras: Option[] = (extra?.options ?? []).map((o) => ({ ...o, detail: extra!.label }));
  const all = [...extras, ...builtins, ...library];
  const chosen = all.find((o) => o.id === pick);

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

  const apply = (id: string | undefined) => {
    onPick(id);
    if (id) rememberTextureChoice(id);
    onClose();
  };
  // Arrows move through the tiles (one Tab stop), Enter applies the focused one.
  const onGridKey = (e: React.KeyboardEvent<HTMLElement>) => {
    const radios = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')];
    const at = radios.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      apply(radios[at]!.dataset.id || undefined);
      return;
    }
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = radios[(at + step + radios.length) % radios.length]!;
    next.focus();
    setPick(next.dataset.id || undefined);
  };
  const tile = (o: Option) => (
    <button key={o.id} type="button" role="radio" data-id={o.id} tabIndex={pick === o.id ? 0 : -1} aria-checked={pick === o.id} onClick={() => setPick(o.id)} onDoubleClick={() => apply(o.id)}
      className={cn("grid content-start gap-1.5 rounded-lg border p-1.5 text-left transition-colors hover:border-input hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50",
        pick === o.id && "border-highlight bg-primary-soft ring-1 ring-highlight")}>
      <span className="relative block aspect-[3/2] rounded-md border border-chip-border bg-muted bg-cover bg-center" style={o.thumb ? { backgroundImage: `url("${o.thumb}")` } : undefined}>
        {current === o.id && <Check aria-hidden="true" className="absolute top-1 right-1 size-4 rounded-full bg-card p-0.5 text-foreground" />}
      </span>
      <span className="line-clamp-2 text-xs leading-tight break-words" title={o.name}>{o.name}</span>
      <span className="truncate text-2xs text-muted-foreground" title={o.detail}>{o.detail}</span>
    </button>
  );
  const shownBuiltins = builtins.filter(match);
  const shownExtras = extras.filter(match);
  const shownLibrary = library.filter(match);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => {
        const chosen = (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]');
        if (chosen) {
          e.preventDefault();
          chosen.focus();
        }
      }} onKeyDown={(e) => {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          apply(pick);
        } else if (e.code === "KeyT" && e.altKey && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
          // ⌥⌘T here finds a texture for this slot.
          e.preventDefault();
          e.stopPropagation();
          if (browser.settings.enabled) onClose();
          browser.open(pending);
        }
      }} className="grid max-h-[calc(100vh-4rem)] max-w-[min(56rem,calc(100vw-4rem))] grid-rows-[auto_auto_minmax(0,1fr)_auto] gap-4 sm:max-w-[min(56rem,calc(100vw-4rem))]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1">{x.finish.choose} · {title}<InfoTip label={x.finish.texture}>{x.finish.textureHint}</InfoTip></DialogTitle>
          <DialogDescription className="sr-only">{x.finish.textureHint}</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={x.searchPlaceholder} aria-label={x.search} className="pl-9" />
        </div>
        <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_15rem] gap-6">
          <div className="min-h-0 overflow-auto p-1" role="radiogroup" aria-label={x.finish.texture} onKeyDown={onGridKey}>
            {!q && allowNone && (
              <section className="mb-4 grid gap-2">
                <div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2">
                  <button type="button" role="radio" data-id="" tabIndex={pick === undefined ? 0 : -1} aria-checked={pick === undefined} onClick={() => setPick(undefined)} onDoubleClick={() => apply(undefined)}
                    className={cn("grid content-start gap-1.5 rounded-lg border p-1.5 text-left transition-colors hover:border-input hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      pick === undefined && "border-highlight bg-primary-soft ring-1 ring-highlight")}>
                    <span className="block aspect-[3/2] rounded-md border border-chip-border bg-muted" style={boardColor ? { backgroundColor: boardColor } : undefined} aria-hidden="true" />
                    <span className="text-xs leading-tight">{noneLabel ?? x.finish.none}</span>
                  </button>
                </div>
              </section>
            )}
            {extra && shownExtras.length > 0 && (
              <section className="mb-4 grid gap-2" aria-label={extra.label}>
                <h3 className="text-xs font-medium text-muted-foreground">{extra.label}</h3>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2">{shownExtras.map(tile)}</div>
              </section>
            )}
            {shownBuiltins.length > 0 && (
              <section className="mb-4 grid gap-2" aria-label={x.finish.builtin}>
                <h3 className="text-xs font-medium text-muted-foreground">{x.finish.builtin}</h3>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2">{shownBuiltins.map(tile)}</div>
              </section>
            )}
            <section className="grid gap-2" aria-label={x.finish.library}>
              <h3 className="text-xs font-medium text-muted-foreground">{x.finish.library}</h3>
              {list !== undefined && library.length === 0 ? (
                <p className="text-muted-foreground">{x.empty}</p>
              ) : shownLibrary.length === 0 && q ? (
                <p className="text-muted-foreground">{x.noMatch}</p>
              ) : (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2">{shownLibrary.map(tile)}</div>
              )}
            </section>
          </div>
          <aside className="grid content-start gap-4 rounded-xl bg-muted/60 p-4">
            <span className="block aspect-[3/2] rounded-lg border border-chip-border bg-muted bg-cover bg-center" aria-hidden="true"
              style={chosen?.thumb ? { backgroundImage: `url("${chosen.thumb}")` } : !chosen && boardColor ? { backgroundColor: boardColor } : undefined} />
            <div className="grid gap-0.5">
              <span className="font-semibold">{chosen?.name ?? noneLabel ?? x.finish.none}</span>
              {chosen && <span className="text-xs text-muted-foreground">{chosen.detail}</span>}
            </div>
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
          <span className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>{x.finish.cancel}</Button>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="button" onClick={() => apply(pick)}>{x.finish.apply}</Button>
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
