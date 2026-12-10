import { MAP_ROLES, texturesUsed, type Design, type MapRole, type Texture } from "@timbr/engine";
import { ExternalLink, FileImage, Plus, Search, Trash2, X } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { FileDrop } from "../../components/FileDrop";
import { NumberField, Segmented, TextField } from "../../components/Field";
import { InfoTip } from "../../components/InfoTip";
import { Keys, TipWithKeys } from "../../components/shell/Keys";
import { LibraryTabs } from "../../components/shell/LibraryTabs";
import { Page, Screen, TopBar } from "../../components/shell/TopBar";
import { MtexturButton } from "../../components/textures/TextureBrowser";
import { filesToEntries, useTextureImport } from "../../components/textures/TextureImport";
import { TintField } from "../../components/textures/TintField";
import { useI18n } from "../../i18n";
import type { LibraryView } from "../../lib/nav";
import { openLink } from "../../lib/open-link";
import { platform } from "../../lib/platform";
import { useProfile } from "../../lib/profile-context";
import { ariaKeys, KEYMAP, useShortcuts } from "../../lib/shortcuts";
import { extensionOf, isImageName, TILE_PRESETS } from "../../lib/textures/detect";
import { refreshTextures, rememberTexture, useTextureList } from "../../lib/textures/service";
import type { StoredTexture } from "../../lib/textures/store";
import { imageMime } from "../../lib/textures/thumbnail";

const TexturePreview = lazy(() => import("../../components/textures/TexturePreview"));

type SourceFilter = "all" | "file" | "mtextur" | "project";

/** Library › Textures: the decors imported, searchable, each opening in a sheet with its preview and settings. */
export function TexturesScreen({ openId, onView }: { openId: string | undefined; onView: (v: LibraryView) => void }) {
  const { t, intl } = useI18n();
  const x = t.textures;
  const list = useTextureList();
  const importer = useTextureImport();
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<SourceFilter>("all");
  const num = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false }).format(v);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (list ?? []).filter(({ texture: tx }) => {
      if (source === "project" ? !tx.fromProject : source !== "all" && (tx.source.kind !== source || tx.fromProject)) return false;
      return !q || [tx.name, tx.source.manufacturer, tx.source.productRef].filter(Boolean).join(" ").toLowerCase().includes(q);
    });
  }, [list, query, source]);
  const open = openId ? list?.find((s) => s.texture.id === openId) : undefined;

  const drop = async (files: File[]) => importer.importFiles({ files: await filesToEntries(files) });

  return (
    <Screen top={
      <TopBar crumbs={[{ label: t.library.title }]} center={<LibraryTabs value="textures" onChange={(tab) => tab === "jobs" && onView({ kind: "list" })} />}>
        <MtexturButton />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button className="shrink-0" aria-keyshortcuts={ariaKeys(KEYMAP.global.importTexture)} onClick={() => importer.choose()}><FileImage />{x.import}</Button>
          </TooltipTrigger>
          <TooltipContent><TipWithKeys label={x.importHint} keys={KEYMAP.global.importTexture} /></TooltipContent>
        </Tooltip>
      </TopBar>
    }>
      <FileDrop onFiles={(f) => void drop(f)} label={x.drop} className="flex min-h-0 flex-1 flex-col">
        <Page className="grid content-start gap-4">
          <section className="panel overflow-hidden" aria-labelledby="textures-h">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-6 pt-6 pb-4 xl:px-8">
              <h2 id="textures-h" className="sr-only">{x.title}</h2>
              <div className="relative min-w-48 flex-1">
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={x.searchPlaceholder} aria-label={x.search} className="pl-9" />
              </div>
              <Select value={source} onValueChange={(v) => setSource(v as SourceFilter)}>
                <SelectTrigger aria-label={x.source.label} className="min-w-36"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(["all", "file", "mtextur", "project"] as const).map((s) => <SelectItem key={s} value={s}>{x.source[s]}</SelectItem>)}
                </SelectContent>
              </Select>
              {list && list.length > 0 && <span className="text-sm text-muted-foreground tabular-nums" role="status">{x.count(shown.length)}</span>}
              <InfoTip label={x.title}>{x.intro}</InfoTip>
            </div>

            {list === undefined ? null : list.length === 0 ? (
              <div className="grid justify-items-start gap-3 px-6 pb-8 xl:px-8">
                <p className="font-medium">{x.empty}</p>
                <p className="max-w-prose text-muted-foreground">{x.emptyHint}</p>
                <Button variant="outline" onClick={() => importer.choose()}><FileImage />{x.import}<Keys keys={KEYMAP.global.importTexture} className="ml-1" /></Button>
              </div>
            ) : shown.length === 0 ? (
              <p className="px-6 pb-6 text-muted-foreground xl:px-8">{x.noMatch}</p>
            ) : (
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-4 px-6 pb-6 xl:px-8">
                {shown.map(({ texture: tx, thumbnail }) => (
                  <li key={tx.id}>
                    <button type="button" data-texture={tx.id} onClick={() => onView({ kind: "textures", id: tx.id })} aria-label={tx.name}
                      className="group grid w-full content-start gap-2 rounded-lg p-1.5 text-left transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50">
                      <span className="block aspect-[3/2] rounded-md border border-chip-border bg-muted bg-cover bg-center"
                        style={thumbnail ? { backgroundImage: `url("${thumbnail}")` } : undefined} aria-hidden="true" />
                      <span className="grid gap-0.5 px-0.5">
                        <span className="truncate font-medium" title={tx.name}>{tx.name}</span>
                        <span className="truncate text-xs text-muted-foreground">
                          {[tx.source.manufacturer, x.size(num(tx.tile.width), num(tx.tile.height))].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </Page>
      </FileDrop>
      <Sheet open={!!open} onOpenChange={(o) => !o && onView({ kind: "textures" })}>
        {open && <TextureSheet key={open.texture.id} stored={open} onClose={() => onView({ kind: "textures" })} />}
      </Sheet>
    </Screen>
  );
}

/** Where a texture is used: profile boards whose finish names it, and projects whose design does. */
function useUsedBy(id: string) {
  const { profile } = useProfile();
  const boards = (profile?.boards ?? []).filter((b) => b.finish?.textureId === id).map((b) => b.name || b.id);
  const [projects, setProjects] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const names: string[] = [];
        for (const s of await platform.projects.list()) {
          const p = await platform.projects.get(s.id);
          if (p && texturesUsed(p.design as unknown as Design).includes(id)) names.push(p.name);
        }
        if (live) setProjects(names);
      } catch {
        /* projects unavailable */
      }
    })();
    return () => {
      live = false;
    };
  }, [id]);
  return { boards, projects };
}

/** A texture's sheet: preview, maps, real size and grain, look defaults, source, where it is used, delete. */
function TextureSheet({ stored, onClose }: { stored: StoredTexture; onClose: () => void }) {
  const { t, intl } = useI18n();
  const x = t.textures;
  const [tx, setTx] = useState<Texture>(stored.texture);
  const [confirm, setConfirm] = useState(false);
  const used = useUsedBy(tx.id);
  const saved = useRef(JSON.stringify(stored.texture));

  // Saved a moment after the last change; the preview and every view follow.
  useEffect(() => {
    const json = JSON.stringify(tx);
    if (json === saved.current) return;
    const timer = setTimeout(async () => {
      try {
        const s = await platform.textures.put(tx);
        saved.current = json;
        rememberTexture(s);
      } catch (e) {
        toast.error(x.dialog.failed(e instanceof Error ? e.message : String(e)));
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [tx, x]);

  // Closing the sheet right after a change still saves it.
  const latest = useRef(tx);
  latest.current = tx;
  useEffect(() => () => {
    const last = latest.current;
    if (JSON.stringify(last) !== saved.current) void platform.textures.put(last).then(rememberTexture).catch(() => {});
  }, []);

  const set = (patch: Partial<Texture>) => setTx((v) => ({ ...v, ...patch }));
  const setDefaults = (patch: Partial<Texture["defaults"]>) => setTx((v) => ({ ...v, defaults: clean({ ...v.defaults, ...patch }) }));
  const setSource = (patch: Partial<Texture["source"]>) => setTx((v) => ({ ...v, source: clean({ ...v.source, ...patch }) }));

  const replaceMap = async (role: MapRole, file: File) => {
    if (!isImageName(file.name)) return;
    try {
      const sha256 = await platform.textures.addMap(new Uint8Array(await file.arrayBuffer()));
      setTx((v) => ({ ...v, maps: { ...v.maps, [role]: { sha256, ext: extensionOf(file.name) } } }));
    } catch (e) {
      toast.error(x.dialog.failed(e instanceof Error ? e.message : String(e)));
    }
  };
  const removeMap = (role: Exclude<MapRole, "albedo">) => setTx((v) => {
    const maps = { ...v.maps };
    delete maps[role];
    return { ...v, maps };
  });

  const remove = async () => {
    try {
      await platform.textures.remove(tx.id, true);
      await refreshTextures();
      toast.success(x.detail.deleted(tx.name));
      onClose();
    } catch (e) {
      toast.error(x.dialog.failed(e instanceof Error ? e.message : String(e)));
    }
  };

  useShortcuts("tool", [
    { id: "textureDelete", keys: KEYMAP.textures.delete, label: x.detail.delete, group: "edit", inDialog: true, inFields: false, run: () => setConfirm(true) },
  ], x.title);

  const usedNames = [...used.boards.map(x.detail.board), ...used.projects.map(x.detail.project)];
  const date = new Date(tx.importedAt);
  return (
    <SheetContent className="w-[min(40rem,calc(100vw-2rem))] gap-0 p-0 sm:max-w-none" onOpenAutoFocus={(e) => {
      const name = (e.currentTarget as HTMLElement | null)?.querySelector<HTMLInputElement>("input[type=text]");
      if (name) {
        e.preventDefault();
        name.focus({ preventScroll: true });
      }
    }} onCloseAutoFocus={(e) => {
      const card = document.querySelector<HTMLElement>(`[data-texture="${tx.id}"]`);
      if (card) {
        e.preventDefault();
        card.focus();
      }
    }}>
      <SheetHeader className="border-b px-6 pt-5 pb-4">
        <SheetTitle className="truncate pr-8 text-lg">{tx.name}</SheetTitle>
        <SheetDescription>
          {tx.fromProject ? x.detail.fromProject : Number.isNaN(date.getTime()) ? null : x.detail.imported(date.toLocaleDateString(intl, { dateStyle: "medium" }))}
        </SheetDescription>
      </SheetHeader>
      <div className="grid min-h-0 flex-1 content-start gap-6 overflow-y-auto px-6 py-5">
        <section className="grid gap-2" aria-label={x.detail.preview}>
          <h3 className="flex items-center gap-1 text-sm font-semibold">{x.detail.preview}<InfoTip label={x.detail.preview}>{x.detail.previewHint}</InfoTip></h3>
          <div className="h-60 rounded-lg bg-muted">
            <Suspense fallback={null}><TexturePreview texture={tx} label={x.detail.previewHint} /></Suspense>
          </div>
        </section>

        <TextField label={x.field.name} value={tx.name} onChange={(v) => v.trim() && set({ name: v })} />

        <section className="grid gap-2" aria-label={x.maps.label}>
          <h3 className="flex items-center gap-1 text-sm font-semibold">{x.maps.label}<InfoTip label={x.maps.label}>{x.maps.hint}</InfoTip></h3>
          <ul className="grid grid-cols-[repeat(6,minmax(0,1fr))] gap-1.5">
            {MAP_ROLES.map((role) => (
              <MapTile key={role} role={role} map={tx.maps[role]} label={x.maps[role]} replaceLabel={x.maps.replace} addLabel={x.maps.add} removeLabel={x.maps.none}
                onFile={(f) => void replaceMap(role, f)} onRemove={role === "albedo" ? undefined : () => removeMap(role)} />
            ))}
          </ul>
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            {tx.maps.normal && (
              <div className="grid gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">{x.maps.normalMap}</span>
              <Segmented label={x.maps.normalMap} value={tx.normalConvention} onChange={(v) => set({ normalConvention: v })}
                options={[{ value: "gl", label: x.maps.gl }, { value: "dx", label: x.maps.dx }]} />
              </div>
            )}
            {tx.maps.roughness && (
              <div className="grid gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">{x.maps.roughnessMap}</span>
              <Segmented label={x.maps.roughnessMap} value={tx.roughnessFrom} onChange={(v) => set({ roughnessFrom: v })}
                options={[{ value: "roughness", label: x.maps.roughness }, { value: "gloss", label: x.maps.gloss }]} />
              </div>
            )}
          </div>
        </section>

        <section className="grid gap-3" aria-label={x.field.tile}>
          <h3 className="flex items-center gap-1 text-sm font-semibold">{x.field.tile}<InfoTip label={x.field.tile}>{x.field.tileHint}</InfoTip></h3>
          <div className="grid grid-cols-2 gap-4">
            <NumberField label={x.field.width} unit="mm" value={tx.tile.width} onChange={(v) => v && v > 0 && set({ tile: { ...tx.tile, width: v } })} />
            <NumberField label={x.field.height} unit="mm" value={tx.tile.height} onChange={(v) => v && v > 0 && set({ tile: { ...tx.tile, height: v } })} />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TILE_PRESETS.map((p) => (
              <Button key={p.id} type="button" variant="outline" size="sm" onClick={() => set({ tile: { width: p.width, height: p.height } })}>{x.field.presets[p.id]}</Button>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
            <div className="grid gap-1.5">
              <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">{x.field.grain}<InfoTip label={x.field.grain}>{x.field.grainHint}</InfoTip></span>
              <Segmented label={x.field.grain} value={tx.grain} onChange={(v) => set({ grain: v })}
                options={(["horizontal", "vertical", "none"] as const).map((g) => ({ value: g, label: x.field.grains[g] }))} />
            </div>
            <div className="grid gap-1.5">
              <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">{x.field.rotation}<InfoTip label={x.field.rotation}>{x.field.rotationHint}</InfoTip></span>
              <Segmented label={x.field.rotation} value={String(tx.defaults.rotation ?? 0) as "0" | "90"} onChange={(v) => setDefaults({ rotation: v === "90" ? 90 : undefined })}
                options={[{ value: "0", label: "0°" }, { value: "90", label: "90°" }]} />
            </div>
          </div>
        </section>

        <section className="grid grid-cols-2 gap-4">
          <div className="grid gap-1">
            <NumberField label={x.field.roughness} decimals={2} value={tx.defaults.roughness} placeholder="—"
              onChange={(v) => setDefaults({ roughness: v === undefined ? undefined : Math.min(1, Math.max(0, v)) })} />
            <span className="text-xs text-muted-foreground">{x.field.roughnessHint}</span>
          </div>
          <TintField label={x.field.tint} hint={x.field.tintHint} value={tx.defaults.tint} onChange={(v) => setDefaults({ tint: v })} clearLabel={x.finish.reset} />
        </section>

        <section className="grid gap-3" aria-label={x.source.label}>
          <h3 className="text-sm font-semibold">{x.source.label}</h3>
          <div className="grid grid-cols-2 gap-4">
            <TextField label={x.field.manufacturer} value={tx.source.manufacturer ?? ""} onChange={(v) => setSource({ manufacturer: v.trim() || undefined })} />
            <TextField label={x.field.productRef} value={tx.source.productRef ?? ""} onChange={(v) => setSource({ productRef: v.trim() || undefined })} />
          </div>
          <div className="flex items-end gap-2">
            <TextField className="min-w-0 flex-1" label={x.field.url} value={tx.source.url ?? ""} onChange={(v) => setSource({ url: v.trim() || undefined })} />
            {tx.source.url && /^https?:\/\//.test(tx.source.url) && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button type="button" variant="outline" size="icon" aria-label={x.detail.open} onClick={() => void openLink(tx.source.url!)}><ExternalLink /></Button>
                </TooltipTrigger>
                <TooltipContent>{x.detail.open}</TooltipContent>
              </Tooltip>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="texture-licence" className="flex items-center gap-1">{x.field.licence}<InfoTip label={x.field.licence}>{x.field.licenceHint}</InfoTip></Label>
            <Textarea id="texture-licence" rows={2} value={tx.source.licenceNote ?? ""} onChange={(e) => setSource({ licenceNote: e.target.value || undefined })} />
          </div>
        </section>

        <section className="grid gap-2" aria-label={x.detail.usedBy}>
          <h3 className="text-sm font-semibold">{x.detail.usedBy}</h3>
          {usedNames.length === 0 ? <p className="text-muted-foreground">{x.detail.usedNone}</p> : (
            <ul className="grid gap-1">{usedNames.map((n) => <li key={n} className="truncate">{n}</li>)}</ul>
          )}
        </section>

        <div className="border-t pt-4">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="outline" aria-keyshortcuts={ariaKeys(KEYMAP.textures.delete)} onClick={() => setConfirm(true)}><Trash2 />{x.detail.delete}</Button>
            </TooltipTrigger>
            <TooltipContent><TipWithKeys label={x.detail.delete} keys={KEYMAP.textures.delete} /></TooltipContent>
          </Tooltip>
        </div>
      </div>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{x.detail.deleteTitle}</AlertDialogTitle>
            <AlertDialogDescription>{usedNames.length ? x.detail.deleteInUse(usedNames.join(", ")) : x.detail.deleteHint}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{x.finish.cancel}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => void remove()}>{x.detail.delete}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SheetContent>
  );
}

/** Drops undefined keys (the schema's optional fields stay absent). */
function clean<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}

/** One map: its image (when the WebView can show it), its role, a drop or click to replace, and remove. */
function MapTile({ role, map, label, replaceLabel, addLabel, removeLabel, onFile, onRemove }: {
  role: MapRole;
  map: Texture["maps"][MapRole];
  label: string;
  replaceLabel: string;
  addLabel: string;
  removeLabel: string;
  onFile: (f: File) => void;
  onRemove: (() => void) | undefined;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!map) return setUrl(null);
    let live = true;
    let made: string | null = null;
    platform.textures.readMap(map.sha256).then((bytes) => {
      if (!live) return;
      made = URL.createObjectURL(new Blob([bytes as BlobPart], { type: imageMime(`x.${map.ext}`) }));
      setUrl(made);
    }).catch(() => setUrl(null));
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [map]);
  return (
    <li className="relative min-w-0">
      <Tooltip>
      <TooltipTrigger asChild>
      <button type="button" aria-label={`${label} · ${map ? replaceLabel : addLabel}`} onClick={() => input.current?.click()}
        onDragOver={(e) => { if (!e.dataTransfer.types.includes("Files")) return; e.preventDefault(); e.stopPropagation(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOver(false); const f = e.dataTransfer.files[0]; if (f) onFile(f); }}
        className={cn("grid w-full content-start gap-1 rounded-md p-1 text-left transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50",
          over && "bg-primary-soft ring-2 ring-highlight")}>
        <span className={cn("grid aspect-square place-items-center rounded border border-chip-border bg-muted bg-cover bg-center text-muted-foreground", !map && "border-dashed border-input bg-transparent")} aria-hidden="true"
          style={url ? { backgroundImage: `url("${url}")` } : undefined}>
          {!map && <Plus className="size-4" />}
        </span>
        <span className={cn("truncate px-0.5 text-xs", map ? "font-medium" : "text-muted-foreground")}>{label}</span>
      </button>
      </TooltipTrigger>
      <TooltipContent>{map ? `${label} · ${map.ext.toUpperCase()} · ${replaceLabel}` : `${label} · ${addLabel}`}</TooltipContent>
      </Tooltip>
      {map && onRemove && (
        <button type="button" onClick={onRemove} aria-label={`${label}: ${removeLabel}`}
          className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-card/90 text-muted-foreground shadow-xs hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <X className="size-3.5" />
        </button>
      )}
      <input ref={input} type="file" accept="image/*,.tif,.tiff" className="hidden" aria-label={`${label}: ${replaceLabel}`} data-role={role}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
    </li>
  );
}
