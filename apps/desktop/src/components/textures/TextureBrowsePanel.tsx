import { Search } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState, type HTMLAttributes, type ReactNode } from "react";
import type { Texture } from "@timbr/engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "../../i18n";
import { refreshTextureFolders, useTextureFolders, type FolderSource } from "../../lib/textures/folders";
import { isInDir, matches, searchable } from "../../lib/textures/group";
import { useTextureList } from "../../lib/textures/service";
import type { StoredTexture } from "../../lib/textures/store";
import { NumberField } from "../Field";
import { InfoTip } from "../InfoTip";
import { TextureGrid, type TextureItem, type TextureSection } from "./TextureGrid";
import { TextureSources, type TexturePlace } from "./TextureFolders";

/** The place last looked at in a picker: choosing several decors from one folder stays there. */
let lastPlace: TexturePlace = { kind: "all" };

/** A library texture as a tile. */
export function useStoredItem(): (s: StoredTexture) => TextureItem {
  const { t, intl } = useI18n();
  return useMemo(() => {
    const f = new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false });
    return ({ texture: tx, thumbnail }) => ({
      key: tx.id, name: tx.name, thumb: thumbnail,
      detail: [tx.source.manufacturer, t.textures.size(f.format(tx.tile.width), f.format(tx.tile.height))].filter(Boolean).join(" · "),
    });
  }, [t, intl]);
}

const textOf = ({ texture: tx }: StoredTexture) => searchable([tx.name, tx.source.manufacturer, tx.source.productRef, tx.source.folder?.name, tx.source.folder?.path].filter(Boolean).join(" "));

/**
 * Every texture in one view (the Textures tab and the pickers): the places on the left, one search over all of them,
 * and the tiles. `leading` sections come first (no texture, built-in veneers, a room's floors).
 */
export function TextureBrowsePanel({ leading = [], builtin = false, large = false, remember = false, keep, filter, info, empty, tile, grid }: {
  leading?: readonly TextureSection[];
  builtin?: boolean;
  large?: boolean;
  remember?: boolean;
  /** Which library textures to show. */
  keep?: (t: Texture) => boolean;
  /** Beside the search, while library textures show. */
  filter?: ReactNode;
  info?: ReactNode;
  /** Shown while there is no texture at all. */
  empty?: ReactNode;
  tile: (item: TextureItem) => ReactNode;
  grid?: HTMLAttributes<HTMLDivElement>;
}) {
  const { t, intl } = useI18n();
  const x = t.textures;
  const f = t.folders.textures;
  const list = useTextureList();
  const sources = useTextureFolders();
  const itemOf = useStoredItem();
  const [asked, setAsked] = useState<TexturePlace>(remember ? lastPlace : { kind: "all" });
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query.trim());
  useEffect(() => void refreshTextureFolders(), []);
  const source = asked.kind === "folder" ? sources.find((s) => s.folder.id === asked.id) : undefined;
  // A folder removed meanwhile.
  const place: TexturePlace = asked.kind === "folder" && !source ? { kind: "all" } : asked;
  const go = (p: TexturePlace) => {
    setAsked(p);
    if (remember) lastPlace = p;
  };

  const picked = useMemo(() => new Set((list ?? []).flatMap((s) => (s.texture.source.folder ? [`${s.texture.source.folder.id}/${s.texture.source.folder.path}`] : []))), [list]);
  const folderItems = useMemo(() => {
    const fmt = new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false });
    return new Map(sources.map((s) => [s.folder.id, s.textures.map((tx) => ({
      key: tx.key, name: tx.name, folder: { folder: s.folder, texture: tx },
      detail: picked.has(tx.key) ? f.inLibrary : [tx.tile && x.size(fmt.format(tx.tile.width), fmt.format(tx.tile.height)), tx.dir.split("/").pop()].filter(Boolean).join(" · "),
    }))]));
  }, [sources, picked, intl, f, x]);
  const inPlace = (s: FolderSource, dir: string, hidePicked: boolean): TextureItem[] =>
    (folderItems.get(s.folder.id) ?? []).filter((i) => (!hidePicked || !picked.has(i.key)) && isInDir(i.folder.texture, dir) && (!q || matches(i.folder.texture.text, q)));
  const mine = useMemo(() => (list ?? []).filter((s) => (!keep || keep(s.texture)) && (!q || matches(textOf(s), q))).map(itemOf), [list, keep, q, itemOf]);

  const first = leading.map((s) => ({ ...s, items: q ? s.items.filter((i) => i.key && matches(searchable(`${i.name} ${i.detail}`), q)) : s.items }));
  const sections: TextureSection[] = place.kind === "folder" ? [{ id: place.id, items: inPlace(source!, place.dir, false) }]
    : place.kind === "mine" ? [{ id: "mine", items: mine }]
    : place.kind === "builtin" ? first.filter((s) => s.id !== "none")
    // With a single source its name says nothing.
    : [...first, { id: "mine", label: builtin || sources.length ? f.mine : undefined, items: mine }, ...sources.map((s) => ({ id: s.folder.id, label: s.folder.name, items: inPlace(s, "", true) }))];
  const found = sections.reduce((n, s) => n + s.items.filter((i) => i.key).length, 0);
  const fromFolders = sources.reduce((n, s) => n + s.textures.filter((i) => !picked.has(i.key)).length, 0);
  const none = list !== undefined && list.length === 0 && sources.length === 0 && !builtin;
  const what = source?.scanning != null && source.textures.length === 0 ? f.scanning(source.scanning)
    : q ? x.noMatch
    : source?.missing ? f.missing
    : source?.error ? t.folders.errors[source.error]
    : source ? f.noneIn
    : x.noMatch;

  return (
    <div className="grid h-full min-h-0 grid-cols-[14rem_minmax(0,1fr)] gap-6 max-[900px]:grid-cols-[11rem_minmax(0,1fr)] max-[900px]:gap-4">
      <TextureSources place={place} onPlace={go} builtin={builtin} counts={{ all: (list?.length ?? 0) + fromFolders, mine: list?.length ?? 0 }} />
      <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-48 flex-1">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={x.searchPlaceholder} aria-label={x.search} className="pl-9" />
          </div>
          {(place.kind === "mine" || (place.kind === "all" && sources.length === 0)) && filter}
          {!none && <span className="text-sm text-muted-foreground tabular-nums" role="status">{x.count(found)}</span>}
          {info}
        </div>
        <div {...grid} key={`${JSON.stringify(place)}`} className="min-h-0 overflow-auto p-1">
          {none && empty ? empty : found === 0 && !sections.some((s) => s.items.length) ? (
            <div className="grid justify-items-start gap-3 text-muted-foreground">
              <p>{what}</p>
              {q && place.kind !== "all" && <Button type="button" variant="outline" size="sm" onClick={() => go({ kind: "all" })}>{f.everywhere}</Button>}
            </div>
          ) : <TextureGrid sections={sections} reset={`${JSON.stringify(place)}|${q}`} large={large} tile={tile} />}
        </div>
      </div>
    </div>
  );
}

/** The real size of a folder's texture, before it is copied. */
export function TileFields({ value, onChange }: {
  value: { width: number | undefined; height: number | undefined };
  onChange: (v: { width: number | undefined; height: number | undefined }) => void;
}) {
  const { t } = useI18n();
  const x = t.folders.textures;
  return (
    <div className="grid gap-2">
      <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">{x.size}<InfoTip label={x.size}>{x.sizeHint}</InfoTip></span>
      <div className="grid grid-cols-2 gap-2">
        <NumberField label={t.textures.field.width} unit="mm" decimals={0} value={value.width} onChange={(width) => onChange({ ...value, width })} />
        <NumberField label={t.textures.field.height} unit="mm" decimals={0} value={value.height} onChange={(height) => onChange({ ...value, height })} />
      </div>
    </div>
  );
}
