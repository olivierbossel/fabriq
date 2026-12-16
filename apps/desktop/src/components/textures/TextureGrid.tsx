import { Archive, Check } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { peekFolderThumb, wantFolderThumb, type IndexedTexture, type TextureFolder } from "../../lib/textures/folders";

/** A texture in a grid: of the library, built in, or still in a connected folder. */
export interface TextureItem {
  key: string;
  name: string;
  detail: string;
  thumb?: string | null | undefined;
  /** Shown instead of an image ("no texture"). */
  color?: string | undefined;
  folder?: { folder: TextureFolder; texture: IndexedTexture } | undefined;
}

export interface TextureSection {
  id: string;
  label?: string | undefined;
  items: readonly TextureItem[];
}

const STEP = 120;

/**
 * Sections of tiles. Only the first ones are drawn, then more as the end comes near, so that a folder of thousands
 * stays quick. `reset` starts from the top again (another place or search).
 */
export function TextureGrid({ sections, reset, large = false, tile }: {
  sections: readonly TextureSection[];
  reset: string;
  large?: boolean;
  tile: (item: TextureItem) => ReactNode;
}) {
  const [shown, setShown] = useState({ reset, count: STEP });
  const count = shown.reset === reset ? shown.count : STEP;
  const total = sections.reduce((n, s) => n + s.items.length, 0);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = end.current;
    if (!el || count >= total) return;
    const seen = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setShown({ reset, count: count + STEP }), { rootMargin: "800px" });
    seen.observe(el);
    return () => seen.disconnect();
  }, [count, total, reset]);
  let left = count;
  return (
    <>
      {sections.map((s) => {
        const items = s.items.slice(0, Math.max(0, left));
        left -= items.length;
        return items.length > 0 && (
          <section key={s.id} className="mb-5 grid gap-2" aria-label={s.label}>
            {s.label && <h3 className="text-xs font-medium text-muted-foreground">{s.label}</h3>}
            <div className={cn("grid", large ? "grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3" : "grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-2")}>{items.map(tile)}</div>
          </section>
        );
      })}
      <div ref={end} aria-hidden="true" />
    </>
  );
}

/** The image of a folder's texture, made once it is on screen. */
export function useFolderThumb(item: TextureItem | undefined, el: React.RefObject<HTMLElement | null>): string | null {
  const texture = item?.folder?.texture;
  const folderId = item?.folder?.folder.id;
  const [, drawn] = useState(0);
  useEffect(() => {
    const node = el.current;
    if (!node || !texture || !folderId || peekFolderThumb(texture)) return;
    let stop: (() => void) | null = null;
    const seen = new IntersectionObserver((entries) => {
      const on = entries[entries.length - 1]!.isIntersecting;
      if (on) stop ??= wantFolderThumb(folderId, texture, (image) => image && drawn((n) => n + 1));
      else {
        stop?.();
        stop = null;
      }
    }, { rootMargin: "150px" });
    seen.observe(node);
    return () => {
      seen.disconnect();
      stop?.();
    };
  }, [texture, folderId, el]);
  return texture ? peekFolderThumb(texture) : item?.thumb ?? null;
}

/** A tile's picture; an archive or an image that can't be shown keeps an icon. */
export function TextureImage({ item, checked = false, className }: { item: TextureItem | undefined; checked?: boolean; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const thumb = useFolderThumb(item, ref);
  return (
    <span ref={ref} aria-hidden="true" className={cn("relative grid aspect-[3/2] place-items-center rounded-md border border-chip-border bg-muted bg-cover bg-center text-faint", className)}
      style={thumb ? { backgroundImage: `url("${thumb}")` } : item?.color ? { backgroundColor: item.color } : undefined}>
      {!thumb && item?.folder && !item.folder.texture.albedo && <Archive className="size-5" />}
      {checked && <Check className="absolute top-1 right-1 size-4 rounded-full bg-card p-0.5 text-foreground" />}
    </span>
  );
}
