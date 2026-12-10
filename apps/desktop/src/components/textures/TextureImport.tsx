import { MAP_ROLES, type MapRole, type Texture } from "@timbr/engine";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useFilePicker } from "../../hooks/use-file-picker";
import { useI18n } from "../../i18n";
import { platform } from "../../lib/platform";
import type { FileEntry } from "../../lib/textures/archive";
import { TILE_PRESETS } from "../../lib/textures/detect";
import { commitImport, draftFromFiles, expandFiles, type ImportDraft } from "../../lib/textures/import";
import { refreshTextures, rememberTexture } from "../../lib/textures/service";
import type { StoredTexture } from "../../lib/textures/store";
import { imageMime, textureThumbnail } from "../../lib/textures/thumbnail";
import { NumberField, Segmented, TextField } from "../Field";
import { InfoTip } from "../InfoTip";

/**
 * Importing textures from anywhere (Library › Textures, a board's finish, the editor's texture picker, the command
 * palette, downloads): one file chooser and one import dialog for the whole app. A caller may name a pending target:
 * the next texture added is applied to it ("Add and apply"), with Undo in the toast. Several imports queue up.
 */

export const TEXTURE_ACCEPT = ".zip,.jpg,.jpeg,.png,.webp,.tif,.tiff,.glb,.gltf,.bin,application/zip,image/*,model/gltf-binary,model/gltf+json";

/** Where the next texture goes: its label in the dialog, and how to apply it (returns an undo). */
export interface PendingTarget {
  label: string;
  apply: (t: StoredTexture) => (() => void) | void;
}

/** A queued import: the files and what is known of their origin. */
export interface ImportRequest {
  files: FileEntry[];
  /** Archive or download name, for the texture's name and size. */
  label?: string | undefined;
  source?: Partial<Texture["source"]> | undefined;
  /** Called once the import is added or dismissed (a downloaded file can then be deleted). */
  done?: (() => void) | undefined;
}

interface TextureImportApi {
  /** Opens the file chooser, then the import dialog. */
  choose: (target?: PendingTarget) => void;
  /** Imports given files (drops, downloads). */
  importFiles: (req: ImportRequest, target?: PendingTarget) => void;
  /** Sets or clears the target of the next texture added. */
  setTarget: (target: PendingTarget | null) => void;
  target: PendingTarget | null;
}

const Ctx = createContext<TextureImportApi | null>(null);

export function useTextureImport(): TextureImportApi {
  const c = useContext(Ctx);
  if (!c) throw new Error("useTextureImport outside TextureImportProvider");
  return c;
}

export async function filesToEntries(files: readonly File[]): Promise<FileEntry[]> {
  return Promise.all(files.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
}

export function TextureImportProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [queue, setQueue] = useState<Array<ImportRequest & { draft: ImportDraft }>>([]);
  const [target, setTarget] = useState<PendingTarget | null>(null);
  const importFiles = useCallback((req: ImportRequest, tgt?: PendingTarget) => {
    if (tgt) setTarget(tgt);
    try {
      const files = expandFiles(req.files);
      const draft = draftFromFiles(files, req.label ?? (req.files.length === 1 ? req.files[0]!.name : undefined));
      if (!draft.maps.albedo && draft.images.length === 0) {
        toast.error(t.textures.dialog.refused);
        req.done?.();
        return;
      }
      setQueue((q) => [...q, { ...req, files, draft }]);
    } catch (e) {
      toast.error(t.textures.dialog.failed(e instanceof Error ? e.message : String(e)));
      req.done?.();
    }
  }, [t]);
  const picker = useFilePicker(TEXTURE_ACCEPT, true, (files) => {
    void filesToEntries(files).then((entries) => importFiles({ files: entries, label: files.length === 1 ? files[0]!.name : undefined }));
  }, () => setTarget(null));
  const pickerRef = useRef(picker.open);
  pickerRef.current = picker.open;
  const api = useMemo<TextureImportApi>(() => ({
    choose: (tgt) => {
      // A choice without a target never applies to an earlier one.
      setTarget(tgt ?? null);
      pickerRef.current();
    },
    importFiles,
    setTarget,
    target,
  }), [importFiles, target]);

  const current = queue[0];
  const next = () => setQueue((q) => {
    q[0]?.done?.();
    return q.slice(1);
  });
  return (
    <Ctx.Provider value={api}>
      {children}
      {picker.input}
      {current && (
        <ImportTextureDialog key={queue.length + current.draft.name} request={current} more={queue.length - 1} target={target}
          onClose={() => {
            if (queue.length <= 1) setTarget(null);
            next();
          }}
          onAdded={(stored, apply) => {
            rememberTexture(stored);
            void refreshTextures().catch(() => {});
            const tg = apply ? target : null;
            if (tg) {
              const undo = tg.apply(stored);
              setTarget(null);
              toast.success(t.textures.dialog.applied(stored.texture.name), undo ? { action: { label: t.textures.dialog.undo, onClick: undo } } : undefined);
            } else toast.success(t.textures.dialog.added(stored.texture.name));
            next();
          }} />
      )}
    </Ctx.Provider>
  );
}

/** Object URLs of the draft's images, revoked when the dialog closes. */
function useImageUrls(images: readonly FileEntry[]) {
  const [urls, setUrls] = useState<Map<FileEntry, string>>(() => new Map());
  useEffect(() => {
    const made = new Map(images.map((f) => [f, URL.createObjectURL(new Blob([f.bytes as BlobPart], { type: imageMime(f.name) }))]));
    setUrls(made);
    return () => made.forEach((u) => URL.revokeObjectURL(u));
  }, [images]);
  return urls;
}

const NONE = "__none__";
const baseName = (n: string) => n.split("/").pop() ?? n;

function ImportTextureDialog({ request, more, target, onClose, onAdded }: {
  request: ImportRequest & { draft: ImportDraft };
  more: number;
  target: PendingTarget | null;
  onClose: () => void;
  onAdded: (t: StoredTexture, apply: boolean) => void;
}) {
  const { t, intl } = useI18n();
  const x = t.textures;
  const { draft } = request;
  const [name, setName] = useState(draft.name);
  const [maps, setMaps] = useState(draft.maps);
  const [normalConvention, setNormal] = useState(draft.normalConvention);
  const [roughnessFrom, setRoughness] = useState(draft.roughnessFrom);
  const [width, setWidth] = useState<number | undefined>(draft.tile?.width);
  const [height, setHeight] = useState<number | undefined>(draft.tile?.height);
  const [grain, setGrain] = useState<Texture["grain"]>("horizontal");
  const [manufacturer, setManufacturer] = useState(request.source?.manufacturer ?? "");
  const [productRef, setProductRef] = useState(request.source?.productRef ?? "");
  const [url, setUrl] = useState(request.source?.url ?? "");
  const [licence, setLicence] = useState(request.source?.licenceNote ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const urls = useImageUrls(draft.images);
  const sizeOk = !!width && !!height && width > 0 && height > 0;
  const used = new Set(Object.values(maps));
  const unused = draft.images.filter((f) => !used.has(f)).length;
  const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 0, useGrouping: false }).format(v);

  const add = async (apply: boolean) => {
    if (!maps.albedo || !sizeOk) return;
    setBusy(true);
    setError(null);
    try {
      const stored = await commitImport({
        name, maps, normalConvention, roughnessFrom, tile: { width: width!, height: height! }, grain,
        source: {
          kind: request.source?.kind ?? "file",
          ...(url.trim() ? { url: url.trim() } : {}),
          ...(manufacturer.trim() ? { manufacturer: manufacturer.trim() } : {}),
          ...(productRef.trim() ? { productRef: productRef.trim() } : {}),
          ...(licence.trim() ? { licenceNote: licence.trim() } : {}),
        },
      }, platform.textures, async (albedo) => {
        try {
          return await textureThumbnail(albedo.bytes, albedo.name);
        } catch {
          // A colour map this system cannot decode cannot be shown either.
          throw new Error(x.dialog.undecodable(baseName(albedo.name)));
        }
      });
      onAdded(stored, apply);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="grid max-h-[calc(100vh-4rem)] max-w-[min(56rem,calc(100vw-4rem))] grid-rows-[auto_minmax(0,1fr)_auto] gap-5 sm:max-w-[min(56rem,calc(100vw-4rem))]"
        onOpenAutoFocus={(e) => {
          // The real size is what blocks adding when no name gave it; the name otherwise.
          const root = e.currentTarget as HTMLElement | null;
          const name = (!sizeOk ? root?.querySelector<HTMLInputElement>("[data-tile] input") : null) ?? root?.querySelector<HTMLInputElement>("input[type=text]");
          if (name) {
            e.preventDefault();
            name.focus({ preventScroll: true });
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && maps.albedo && sizeOk && !busy) {
            e.preventDefault();
            void add(!!target);
          }
        }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {x.dialog.title}
            {more > 0 && <Badge variant="count">{x.dialog.more(more)}</Badge>}
          </DialogTitle>
          <DialogDescription>{target ? x.dialog.target(target.label) : x.dialog.description}</DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_minmax(0,20rem)] gap-6 overflow-auto pr-1 max-[1100px]:grid-cols-1">
          <section aria-labelledby="tex-maps" className="grid content-start gap-2">
            <h3 id="tex-maps" className="flex items-center gap-1 text-xs font-medium text-muted-foreground">{x.maps.label}<InfoTip label={x.maps.label}>{x.maps.hint}</InfoTip></h3>
            <ul className="grid gap-1.5">
              {MAP_ROLES.map((role) => (
                <MapRow key={role} role={role} file={maps[role]} images={draft.images} urls={urls}
                  onChange={(f) => setMaps((m) => {
                    const out = { ...m };
                    if (f) out[role] = f;
                    else delete out[role];
                    return out;
                  })}
                  extra={role === "normal" && maps.normal ? (
                    <Segmented label={x.maps.normal} value={normalConvention} onChange={setNormal} options={[{ value: "gl", label: x.maps.gl }, { value: "dx", label: x.maps.dx }]} />
                  ) : role === "roughness" && maps.roughness ? (
                    <Segmented label={x.maps.roughness} value={roughnessFrom} onChange={setRoughness} options={[{ value: "roughness", label: x.maps.roughness }, { value: "gloss", label: x.maps.gloss }]} />
                  ) : null} />
              ))}
            </ul>
            {unused > 0 && <p className="text-xs text-muted-foreground">{x.maps.unused(unused)}</p>}
            {!maps.albedo && <p className="text-sm font-medium" role="alert">{x.dialog.noAlbedo}</p>}
          </section>
          <section className="grid content-start gap-4 rounded-xl bg-muted/60 p-4">
            <TextField label={x.field.name} value={name} onChange={setName} />
            <div className="grid gap-2">
              <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">{x.field.tile}<InfoTip label={x.field.tile}>{x.field.tileHint}</InfoTip></span>
              <div className="grid grid-cols-2 gap-2" data-tile="">
                <NumberField label={x.field.width} value={width} onChange={setWidth} unit="mm" decimals={0} />
                <NumberField label={x.field.height} value={height} onChange={setHeight} unit="mm" decimals={0} />
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={x.field.tile}>
                {TILE_PRESETS.map((p) => (
                  <Button key={p.id} type="button" size="sm" variant="outline" aria-pressed={width === p.width && height === p.height}
                    className="h-7 px-2 text-xs aria-pressed:border-highlight aria-pressed:bg-primary-soft"
                    onClick={() => { setWidth(p.width); setHeight(p.height); }}>{x.field.presets[p.id]}</Button>
                ))}
              </div>
              {sizeOk && <span className="text-xs text-muted-foreground tabular-nums">{x.size(fig(width!), fig(height!))}</span>}
            </div>
            <div className="grid gap-1.5">
              <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">{x.field.grain}<InfoTip label={x.field.grain}>{x.field.grainHint}</InfoTip></span>
              <Segmented label={x.field.grain} value={grain} onChange={setGrain} className="justify-self-start"
                options={(["horizontal", "vertical", "none"] as const).map((g) => ({ value: g, label: x.field.grains[g] }))} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <TextField label={x.field.manufacturer} value={manufacturer} onChange={setManufacturer} />
              <TextField label={x.field.productRef} value={productRef} onChange={setProductRef} />
            </div>
            <TextField label={x.field.url} value={url} onChange={setUrl} placeholder="https://" />
            <div className="grid gap-1.5">
              <Label htmlFor="tex-licence" className="flex items-center gap-1">{x.field.licence}<InfoTip label={x.field.licence}>{x.field.licenceHint}</InfoTip></Label>
              <Textarea id="tex-licence" rows={2} value={licence} onChange={(e) => setLicence(e.target.value)} />
            </div>
          </section>
        </div>
        <DialogFooter className="items-center gap-2 sm:justify-between">
          <span className="min-w-0 text-sm">
            {error ? <span className="font-medium" role="alert">{error}</span> : maps.albedo && !sizeOk ? <span className="text-muted-foreground" role="status">{x.dialog.needSize}</span> : null}
          </span>
          <span className="flex shrink-0 gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t.textures.finish.cancel}</Button>
            {target && <Button type="button" variant="outline" disabled={busy || !maps.albedo || !sizeOk} onClick={() => void add(false)}>{x.dialog.add}</Button>}
            <Button type="button" disabled={busy || !maps.albedo || !sizeOk} onClick={() => void add(!!target)}>
              {busy ? x.dialog.adding : target ? x.dialog.addApply : x.dialog.add}
            </Button>
          </span>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MapRow({ role, file, images, urls, onChange, extra }: {
  role: MapRole;
  file: FileEntry | undefined;
  images: readonly FileEntry[];
  urls: Map<FileEntry, string>;
  onChange: (f: FileEntry | undefined) => void;
  extra: ReactNode;
}) {
  const { t } = useI18n();
  const x = t.textures.maps;
  const index = file ? images.indexOf(file) : -1;
  return (
    <li className={cn("grid grid-cols-[3rem_6.5rem_minmax(0,1fr)] items-center gap-3 rounded-lg px-1 py-1", !file && "text-muted-foreground")}>
      <span className="block size-12 rounded-md border border-chip-border bg-muted bg-cover bg-center" aria-hidden="true"
        style={file && urls.get(file) ? { backgroundImage: `url("${urls.get(file)}")` } : undefined} />
      <span className={cn("text-sm", file && "font-medium")}>{x[role]}</span>
      <span className="grid min-w-0 justify-items-start gap-1.5">
        <Select value={index >= 0 ? String(index) : NONE} onValueChange={(v) => onChange(v === NONE ? undefined : images[Number(v)])}>
          <SelectTrigger aria-label={x[role]} className="h-8 w-full min-w-0 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value={NONE}>{x.none}</SelectItem>
            {images.map((f, i) => <SelectItem key={i} value={String(i)}><span className="truncate">{baseName(f.name)}</span></SelectItem>)}
          </SelectContent>
        </Select>
        {extra}
      </span>
    </li>
  );
}
