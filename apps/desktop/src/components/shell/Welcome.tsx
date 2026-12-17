import { useI18n } from "../../i18n";
import { BrandMark } from "../BrandMark";

/**
 * The main window with no project open (DESIGN.md: Welcome canvas): the grid and the logo. The Projects tab of the
 * overlay always sits over it, so it carries nothing to read or press.
 */
export function Welcome() {
  const { t } = useI18n();
  return (
    <main className="canvas-grid flex min-h-0 flex-1 flex-col">
      <h1 className="sr-only">{t.overlay.welcome.title}</h1>
      {/* The title bar's drag region, as the project's top bar would be. */}
      <div data-tauri-drag-region className="shrink-0 p-(--top-bar-space)">
        <BrandMark />
      </div>
    </main>
  );
}
