/** A decor chip: one form (3:2, square corners, printed edge) repeated at fixed sizes. */
const SIZE = {
  row: "h-2.5 w-[15px]",
  legend: "h-5 w-[30px]",
  header: "h-[30px] w-[45px]",
  sample: "h-10 w-[60px]",
} as const;

export function Chip({ color, size = "row", className = "" }: { color: string | undefined; size?: keyof typeof SIZE; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 rounded-chip border border-black/15 shadow-[inset_0_-1px_0_rgb(0_0_0/0.08)] ${SIZE[size]} ${className}`}
      style={{ backgroundColor: color ?? "#d6d2c9" }}
    />
  );
}
