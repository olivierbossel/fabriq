import { useTitleBarInset } from "../../hooks/use-title-bar-inset";
import { useI18n } from "../../i18n";
import { cn } from "@/lib/utils";
import { BrandMark } from "../BrandMark";

/**
 * The main window with no project open (DESIGN.md: Welcome canvas): the grid and the wordmark. The Projects tab of the
 * overlay always sits over it, so it carries nothing to read or press.
 */
export function Welcome() {
  const { t } = useI18n();
  const inset = useTitleBarInset();
  return (
    <main className="canvas-grid flex min-h-0 flex-1 flex-col">
      <h1 className="sr-only">{t.overlay.welcome.title}</h1>
      {/* The title bar's drag region, as the project's top bar would be. */}
      <div data-tauri-drag-region className={cn("flex h-14 shrink-0 items-center gap-2.5 short:h-12", inset ? "pl-[84px]" : "pl-5")}>
        <BrandMark />
        <span className="text-base font-bold tracking-tight">Fabriq</span>
      </div>
    </main>
  );
}
