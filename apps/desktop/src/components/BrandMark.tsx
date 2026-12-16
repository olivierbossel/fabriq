import { cn } from "@/lib/utils";

/**
 * The logo in the window's header: the sketched cupboard and the name, blue on the light theme and white on the dark
 * one (`public/logo-*.png`, 391 × 128 px, trimmed from `assets/fabriq-logo-full-*.png`). Both are in the page and the
 * theme's class shows one, so it changes with the theme. `className` may narrow it: 30 px wide shows the cupboard alone.
 */
export function BrandMark({ className }: { className?: string }) {
  const shared = { alt: "Fabriq", width: 98, height: 32, draggable: false, "data-slot": "brand-mark" };
  const size = "h-8 w-[98px] shrink-0 object-cover object-left";
  return (
    <>
      <img {...shared} src="/logo-light.png" className={cn(size, className, "dark:hidden")} />
      <img {...shared} src="/logo-dark.png" className={cn(size, className, "hidden dark:block")} />
    </>
  );
}
