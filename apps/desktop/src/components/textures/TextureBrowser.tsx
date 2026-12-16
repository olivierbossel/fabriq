import { ExternalLink, Globe } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";
import { openLink } from "../../lib/open-link";
import { platform } from "../../lib/platform";
import { settingsApplied, settingsTouched } from "../../lib/workspace/events";
import { ariaKeys, KEYMAP } from "../../lib/shortcuts";
import {
  DEFAULT_BROWSER_SETTINGS, downloadEntries, downloadSource, MTEXTUR_HOME, mtexturUrl, parseBrowserSettings, TEXTURE_BROWSER_SETTINGS,
  type TextureBrowserSettings,
} from "../../lib/textures/browser";
import { InfoTip } from "../InfoTip";
import { TipWithKeys } from "../shell/Keys";
import { useTextureImport, type PendingTarget } from "./TextureImport";

/**
 * The mtextur browser: its settings and terms gate, the overlay's mtextur tab (or a tab in the preview), and the
 * downloads it catches (and the Downloads folder's, when watched) handed to the import dialog.
 */
interface TextureBrowserApi {
  settings: TextureBrowserSettings;
  /** A webview inside the app (desktop); false: a browser tab. */
  native: boolean;
  /** Browse mtextur buttons: the mtextur tab (desktop, or its terms while off) or a browser tab (preview); a target gets
   * the next texture added. */
  open: (target?: PendingTarget) => void;
  /** The mtextur tab of the overlay (the tab key); a new Browse forgets an earlier slot. */
  show: (target?: PendingTarget) => void;
  /** Turns the browser on: the terms were confirmed (the tab's terms panel). */
  accept: () => void;
  /** Shows the terms dialog to turn the browser on (Settings). */
  requestEnable: () => void;
  disable: () => void;
  setWatchDownloads: (on: boolean) => void;
}

const Ctx = createContext<TextureBrowserApi | null>(null);

export function useTextureBrowser(): TextureBrowserApi {
  const c = useContext(Ctx);
  if (!c) throw new Error("useTextureBrowser outside TextureBrowserProvider");
  return c;
}

export function TextureBrowserProvider({ children, onShow }: { children: ReactNode; /** Opens the overlay on its mtextur tab. */ onShow: () => void }) {
  const { t, locale } = useI18n();
  const b = t.textures.browser;
  const importer = useTextureImport();
  const [settings, setSettings] = useState<TextureBrowserSettings>(DEFAULT_BROWSER_SETTINGS);
  // The terms dialog, and the target to open with once confirmed (undefined: only turn on).
  const [terms, setTerms] = useState<{ thenOpen: boolean; target?: PendingTarget | undefined } | null>(null);
  const tb = platform.textureBrowser;

  useEffect(() => {
    let live = true;
    let watching = false;
    const load = () => platform.readSettings(TEXTURE_BROWSER_SETTINGS).then((raw) => {
      if (!live) return;
      const s = parseBrowserSettings(raw);
      setSettings(s);
      if (s.watchDownloads || watching) void tb.watchDownloads(s.watchDownloads).catch(() => {});
      watching = s.watchDownloads;
    }).catch(() => {});
    void load();
    // Another profile's settings; watching may have been turned on since they were read.
    const stop = settingsApplied.on(() => {
      watching = true;
      void load();
    });
    return () => {
      live = false;
      stop();
    };
  }, [tb]);

  const save = useCallback((next: TextureBrowserSettings) => {
    setSettings(next);
    void platform.writeSettings(TEXTURE_BROWSER_SETTINGS, next).then(settingsTouched.emit).catch(() => {});
  }, []);

  // Downloads reach the import dialog; temporary files are deleted once their import is added or dismissed.
  const importerRef = useRef(importer);
  importerRef.current = importer;
  const textsRef = useRef(b);
  textsRef.current = b;
  useEffect(() => {
    const stopDownloaded = tb.onDownloaded((d) => {
      const done = d.temporary ? () => void tb.discard(d.path).catch(() => {}) : undefined;
      downloadEntries(d, platform.textureFiles).then((files) => {
        importerRef.current.importFiles({ files, label: d.fileName, source: downloadSource(d, textsRef.current.licenceNote), done });
      }).catch((e) => {
        toast.error(textsRef.current.readFailed(d.fileName, e instanceof Error ? e.message : String(e)));
        done?.();
      });
    });
    const stopRefused = tb.onRefused((r) => toast.error(r.reason === "size" ? textsRef.current.refusedSize(r.fileName) : textsRef.current.refusedType(r.fileName)));
    return () => {
      stopDownloaded();
      stopRefused();
    };
  }, [tb]);

  const onShowRef = useRef(onShow);
  onShowRef.current = onShow;
  const show = useCallback((target?: PendingTarget) => {
    // Only the desktop webview's downloads come back here; a new Browse forgets an earlier slot.
    importerRef.current.setTarget(tb.native ? target ?? null : null);
    onShowRef.current();
  }, [tb]);
  const openNow = useCallback((target?: PendingTarget) => {
    if (tb.native) return show(target);
    void tb.open(mtexturUrl(locale), locale, { x: 0, y: 0, width: 0, height: 0 })
      .catch((e) => toast.error(textsRef.current.openFailed(e instanceof Error ? e.message : String(e))));
  }, [tb, locale, show]);

  const api = useMemo<TextureBrowserApi>(() => ({
    settings,
    native: tb.native,
    // Off: the tab shows the terms (desktop and preview alike).
    open: (target) => (settings.enabled ? openNow(target) : show(target)),
    show,
    accept: () => save({ ...settings, enabled: true, acceptedAt: new Date().toISOString() }),
    requestEnable: () => setTerms({ thenOpen: false }),
    disable: () => {
      save({ ...settings, enabled: false });
      void tb.close().catch(() => {});
    },
    setWatchDownloads: (on) => {
      save({ ...settings, watchDownloads: on });
      void tb.watchDownloads(on).catch(() => {});
    },
  }), [settings, tb, openNow, show, save]);

  return (
    <Ctx.Provider value={api}>
      {children}
      {terms && (
        <TermsDialog onClose={() => setTerms(null)} onConfirm={() => {
          save({ ...settings, enabled: true, acceptedAt: new Date().toISOString() });
          const next = terms;
          setTerms(null);
          if (next.thenOpen) openNow(next.target);
        }} />
      )}
    </Ctx.Provider>
  );
}

/** The terms' link and the "I've read the terms" checkbox (the dialog and the mtextur tab's panel). */
export function TermsFields({ read, onRead }: { read: boolean; onRead: (read: boolean) => void }) {
  const { t } = useI18n();
  const x = t.textures.browser.terms;
  const id = useId();
  return (
    <div className="grid gap-4">
      <span className="grid justify-items-start gap-0.5">
        <Button type="button" variant="link" className="h-auto px-0" onClick={() => void openLink(MTEXTUR_HOME)}>
          {x.link}<ExternalLink />
        </Button>
        <span className="text-sm text-muted-foreground">{x.linkHint}</span>
      </span>
      <div className="flex items-center gap-2">
        <Checkbox id={id} checked={read} onCheckedChange={(v) => onRead(v === true)} />
        <Label htmlFor={id} className="text-base text-foreground">{x.read}</Label>
      </div>
    </div>
  );
}

/** Turn on, disabled until the terms are read, with ⌘↵ in its tooltip. */
export function TermsConfirm({ read, onConfirm }: { read: boolean; onConfirm: () => void }) {
  const { t } = useI18n();
  const x = t.textures.browser.terms;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={read ? -1 : 0} className="inline-flex"><Button type="button" disabled={!read} onClick={onConfirm}>{x.confirm}</Button></span>
      </TooltipTrigger>
      <TooltipContent><TipWithKeys label={x.confirm} keys="mod+enter" /></TooltipContent>
    </Tooltip>
  );
}

function TermsDialog({ onClose, onConfirm }: { onClose: () => void; onConfirm: () => void }) {
  const { t } = useI18n();
  const x = t.textures.browser.terms;
  const [read, setRead] = useState(false);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md"
        onOpenAutoFocus={(e) => {
          const box = (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>('button[role="checkbox"]');
          if (box) {
            e.preventDefault();
            box.focus();
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && read) {
            e.preventDefault();
            onConfirm();
          }
        }}>
        <DialogHeader>
          <DialogTitle>{x.title}</DialogTitle>
          <DialogDescription className="text-base text-foreground">{x.body}</DialogDescription>
        </DialogHeader>
        <TermsFields read={read} onRead={setRead} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>{x.cancel}</Button>
          <TermsConfirm read={read} onConfirm={onConfirm} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Browse mtextur (Library › Textures) or Find on mtextur… (pickers, with the slot as target). Disabled with an
 * explanation until the browser is turned on; in the browser preview it opens mtextur in a tab.
 */
export function MtexturButton({ kind = "browse", target, variant = "outline", onOpened }: {
  kind?: "browse" | "find";
  target?: PendingTarget | undefined;
  variant?: "outline" | "ghost" | "default";
  onOpened?: () => void;
}) {
  const { t } = useI18n();
  const b = t.textures.browser;
  const api = useTextureBrowser();
  const label = !api.native ? b.open : kind === "find" ? b.find : b.browse;
  const keys = KEYMAP.global.browseMtextur;
  if (!api.settings.enabled) {
    return (
      <span className="flex shrink-0 items-center gap-0.5">
        <Button type="button" variant={variant} disabled><Globe />{label}</Button>
        <InfoTip label={label}><TipWithKeys label={b.off} keys={keys} /></InfoTip>
      </span>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant={variant} className="shrink-0" aria-keyshortcuts={ariaKeys(keys)}
          onClick={() => {
            api.open(target);
            onOpened?.();
          }}>
          <Globe />{label}
        </Button>
      </TooltipTrigger>
      <TooltipContent><TipWithKeys label={api.native ? b.hint : b.previewHint} keys={keys} /></TooltipContent>
    </Tooltip>
  );
}
