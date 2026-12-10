import { ExternalLink, Globe, Settings } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";
import { useNav } from "../../lib/nav";
import { platform, type ViewRect } from "../../lib/platform";
import { ariaKeys, KEYMAP } from "../../lib/shortcuts";
import { mtexturUrl } from "../../lib/textures/browser";
import { useOverlayTab } from "../shell/Overlay";
import { Keys, TipWithKeys } from "../shell/Keys";
import { TermsConfirm, TermsFields, useTextureBrowser } from "./TextureBrowser";

/** Open dialogs, sheets and popovers other than the overlay: the native webview is drawn over the page, so it hides. */
const OVER_THE_OVERLAY = "[role=dialog][data-state=open]:not([data-overlay]),[role=alertdialog][data-state=open]";

/** Whether a dialog other than the overlay is open (import, palette, shortcuts): watched live. */
export function useNativeOcclusion(): boolean {
  const [covered, setCovered] = useState(() => typeof document !== "undefined" && !!document.querySelector(OVER_THE_OVERLAY));
  useEffect(() => {
    const check = () => setCovered(!!document.querySelector(OVER_THE_OVERLAY));
    const observer = new MutationObserver(check);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-state"] });
    check();
    return () => observer.disconnect();
  }, []);
  return covered;
}

const rectOf = (el: HTMLElement): ViewRect => {
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) };
};

/**
 * The overlay's mtextur tab (DESIGN.md: Overlay): the site in a native webview over this tab's box (desktop), its terms
 * before they are confirmed, a line and Open Settings while turned off, or a link to a browser tab (preview).
 */
export function MtexturTab() {
  const api = useTextureBrowser();
  if (!api.settings.enabled) return api.settings.acceptedAt ? <TurnedOff /> : <TermsPanel />;
  return api.native ? <Site /> : <PreviewPanel />;
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 overflow-auto p-3">
      <section className="panel m-auto grid w-full max-w-lg content-start gap-5 px-6 py-6" aria-labelledby="mtextur-h">
        <h2 id="mtextur-h" className="flex items-center gap-2.5 text-lg font-semibold"><Globe className="size-5 text-muted-foreground" />{title}</h2>
        {children}
      </section>
    </div>
  );
}

function TermsPanel() {
  const { t } = useI18n();
  const x = t.textures.browser.terms;
  const api = useTextureBrowser();
  const [read, setRead] = useState(false);
  return (
    <div className="contents" onKeyDown={(e) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && read) {
        e.preventDefault();
        api.accept();
      }
    }}>
      <Panel title={x.title}>
        <p className="leading-relaxed">{x.body}</p>
        <TermsFields read={read} onRead={setRead} />
        <div className="flex justify-end"><TermsConfirm read={read} onConfirm={api.accept} /></div>
      </Panel>
    </div>
  );
}

function TurnedOff() {
  const { t } = useI18n();
  const nav = useNav();
  const b = t.textures.browser;
  return (
    <Panel title={t.overlay.mtextur.offTitle}>
      <p className="text-muted-foreground">{b.settingsHint}</p>
      <div className="flex justify-end">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" aria-keyshortcuts={ariaKeys(KEYMAP.global.settings)} onClick={() => nav.openSettings("general")}>
              <Settings />{t.overlay.mtextur.openSettings}
            </Button>
          </TooltipTrigger>
          <TooltipContent><TipWithKeys label={t.overlay.tabs.settings} keys={KEYMAP.global.settings} /></TooltipContent>
        </Tooltip>
      </div>
    </Panel>
  );
}

function PreviewPanel() {
  const { t, locale } = useI18n();
  const b = t.textures.browser;
  return (
    <Panel title={t.overlay.mtextur.previewTitle}>
      <p className="text-muted-foreground">{t.overlay.mtextur.dropHint}</p>
      <div className="flex justify-end">
        <Button onClick={() => void platform.textureBrowser.open(mtexturUrl(locale), locale, { x: 0, y: 0, width: 0, height: 0 })}>
          {b.open}<ExternalLink />
        </Button>
      </div>
    </Panel>
  );
}

/**
 * The site: an empty box whose place goes to the shell (ResizeObserver and window resizes, once per frame). The webview
 * shows while this tab is active and nothing covers the overlay, and hides (keeping its page) otherwise.
 */
function Site() {
  const { t, locale } = useI18n();
  const b = t.textures.browser;
  const tab = useOverlayTab();
  const box = useRef<HTMLDivElement>(null);
  const covered = useNativeOcclusion();
  const visible = (tab?.active ?? false) && !covered;
  const tb = platform.textureBrowser;
  const textsRef = useRef(b);
  textsRef.current = b;

  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !visible) return;
    let frame = 0;
    let live = true;
    // Shown (created the first time) at the box, then kept on it.
    tb.open(mtexturUrl(locale), locale, rectOf(el)).catch((e) => {
      if (live) toast.error(textsRef.current.openFailed(e instanceof Error ? e.message : String(e)));
    });
    const place = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = rectOf(el);
        if (r.width > 0 && r.height > 0) void tb.bounds(r).catch(() => {});
      });
    };
    const observer = new ResizeObserver(place);
    observer.observe(el);
    window.addEventListener("resize", place);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", place);
      void tb.hide().catch(() => {});
    };
  }, [visible, tb, locale]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Under the webview while it loads, and when it is hidden behind a dialog. */}
      <div ref={box} className="grid min-h-0 flex-1 place-items-center bg-card text-muted-foreground" aria-busy={visible}>
        <span className="flex items-center gap-2"><Globe className="size-4" />{t.overlay.mtextur.loading}</span>
      </div>
      {/* The toasts' row: the webview would hide them. */}
      <footer className="flex h-14 shrink-0 items-center justify-between gap-4 border-t px-5 text-sm text-muted-foreground short:h-12">
        <span className="flex min-w-0 items-center gap-2 truncate"><Globe className="size-4 shrink-0" />mtextur.com</span>
        <span className="flex shrink-0 items-center gap-2">{t.overlay.close}<Keys keys={KEYMAP.overlay.close} /><Keys keys="mod+w" /></span>
      </footer>
    </div>
  );
}
