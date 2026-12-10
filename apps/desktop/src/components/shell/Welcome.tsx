import { useTitleBarInset } from "../../hooks/use-title-bar-inset";
import { useI18n } from "../../i18n";
import { KEYMAP } from "../../lib/shortcuts";
import { cn } from "@/lib/utils";
import { BrandMark } from "../Chip";
import { Keys } from "./Keys";

/**
 * The main window with no project open (DESIGN.md: Welcome canvas): the mark, one line and the three keys that lead to
 * a project. The Projects tab of the overlay usually sits over it.
 */
export function Welcome() {
  const { t } = useI18n();
  const inset = useTitleBarInset();
  const keys = [
    { label: t.shell.newProject, keys: KEYMAP.global.newProject },
    { label: t.files.open, keys: KEYMAP.global.open },
    { label: t.overlay.tabs.projects, keys: KEYMAP.global.projects },
  ];
  return (
    <main className="canvas-grid flex min-h-0 flex-1 flex-col">
      {/* The title bar's drag region, as the project's top bar would be. */}
      <div data-tauri-drag-region className={cn("flex h-14 shrink-0 items-center gap-2.5 short:h-12", inset ? "pl-[84px]" : "pl-5")}>
        <BrandMark />
        <span className="text-base font-bold tracking-tight">timbr</span>
      </div>
      <div className="grid flex-1 place-content-center justify-items-center gap-5 pb-14">
        <h1 className="text-lg font-semibold">{t.overlay.welcome.title}</h1>
        <ul className="grid gap-2 text-muted-foreground">
          {keys.map((k) => (
            <li key={k.label} className="flex min-w-56 items-center justify-between gap-6">
              <span>{k.label}</span>
              <Keys keys={k.keys} />
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
