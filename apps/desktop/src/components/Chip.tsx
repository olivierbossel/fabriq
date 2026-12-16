import { cn } from "@/lib/utils";
import { textureThumb, useTexturesVersion } from "../lib/textures/service";

/** A decor chip: one form (3:2, square corners, printed edge) repeated at fixed sizes. */
const SIZE = {
  row: "h-2.5 w-[15px]",
  legend: "h-5 w-[30px]",
  header: "h-[30px] w-[45px]",
  sample: "h-10 w-[60px]",
} as const;

/**
 * Board colours are data: the fill is the board's colour in both themes; only the border adapts (it must read on dark).
 * A board shown with a texture shows the texture's thumbnail over its colour.
 */
export function Chip({ color, image, textureId, size = "row", className }: {
  color: string | undefined;
  image?: string | null | undefined;
  /** The texture of the board's finish: its thumbnail is shown once loaded. */
  textureId?: string | undefined;
  size?: keyof typeof SIZE;
  className?: string;
}) {
  useTexturesVersion();
  image ??= textureThumb(textureId);
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block shrink-0 rounded-chip border border-chip-border bg-cover bg-center shadow-[inset_0_-1px_0_rgb(0_0_0/0.08)]", SIZE[size], className)}
      style={{ backgroundColor: color ?? "#d6d2c9", ...(image ? { backgroundImage: `url("${image}")` } : {}) }}
    />
  );
}
