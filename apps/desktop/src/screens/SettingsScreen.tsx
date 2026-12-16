import { ENGINE_VERSION } from "@timbr/engine";
import { SCENE_CREDITS } from "../lib/scene/credits";
import { Bot, Info, Layers2, Monitor, Moon, Network, SlidersHorizontal, Sun } from "lucide-react";
import { lazy, Suspense, useEffect, useId, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Segmented } from "../components/Field";
import { InfoTip } from "../components/InfoTip";
import { Page, Screen, TopBar } from "../components/shell/TopBar";
import { LOCALES, useI18n, type Locale } from "../i18n";
import { csvNumber, loadCsvFormat, saveCsvFormat, type CsvFormat } from "../lib/cutlist";
import { platform } from "../lib/platform";
import { settingsApplied, settingsTouched } from "../lib/workspace/events";
import { APP_VERSION } from "../lib/version";
import { UpdatesCard } from "../components/updates/UpdatesCard";
import { useNav } from "../lib/nav";
import type { SettingsTab } from "../lib/session";
import { ScreenLoading } from "../components/ScreenLoading";
import type { ThemePreference } from "../lib/theme";
import { isMac, parseWindowSettings, WINDOW_SETTINGS, type WindowSettings } from "../lib/window-settings";
import { useTheme } from "../theme";
import { Facts } from "./Facts";
import { SharesPage } from "./settings/SharesPage";
import { WorkspacePage } from "./settings/WorkspacePage";
import { useTextureBrowser } from "../components/textures/TextureBrowser";

// The AI models page loads on first use (its chunk carries the catalogue and the provider cards).
const AiModelsPage = lazy(() => import("./settings/AiModelsPage").then((m) => ({ default: m.AiModelsPage })));

const THEME_ICONS: Record<ThemePreference, typeof Sun> = { light: Sun, dark: Moon, system: Monitor };

const PAGES: { key: SettingsTab; icon: typeof Sun }[] = [
  { key: "general", icon: SlidersHorizontal },
  { key: "workspace", icon: Layers2 },
  { key: "shares", icon: Network },
  { key: "models", icon: Bot },
  { key: "about", icon: Info },
];

/**
 * Settings: a list of pages beside the page (DESIGN.md: Settings), like the Company profile's sections. General
 * (language, theme, exports, window), Workspace, SMB shares, AI models (local models, cloud services, task routes) and About.
 */
export function SettingsScreen() {
  const { t } = useI18n();
  const nav = useNav();
  const tab = nav.settingsTab;
  return (
    <Screen top={<TopBar crumbs={[{ label: t.settings.title }]} />}>
      <div className="flex min-h-0 flex-1 gap-3">
        <aside className="panel flex w-56 shrink-0 flex-col overflow-auto" aria-label={t.settings.pages}>
          <nav className="grid gap-0.5 p-2">
            {PAGES.map(({ key, icon: Icon }) => {
              const active = tab === key;
              return (
                <button key={key} type="button" onClick={() => nav.openSettings(key)} aria-current={active ? "page" : undefined}
                  className={cn("flex h-9 items-center gap-2 rounded-md px-2.5 text-left outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    active ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground")}>
                  <Icon className="size-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{t.settings.page[key]}</span>
                </button>
              );
            })}
          </nav>
        </aside>
        <Page className="min-w-0">
          {tab === "general" && <GeneralPage />}
          {tab === "workspace" && <WorkspacePage />}
          {tab === "shares" && <SharesPage />}
          {tab === "models" && (
            <Suspense fallback={<ScreenLoading />}>
              <AiModelsPage />
            </Suspense>
          )}
          {tab === "about" && (
            <div className="grid max-w-5xl items-start gap-3 lg:grid-cols-2">
              <Facts title={t.settings.about} rows={[[t.settings.application, `Timbr ${APP_VERSION}`], [t.settings.engine, t.project.engine(ENGINE_VERSION)]]} />
              <UpdatesCard />
              <Facts title={t.settings.presentCredits} rows={SCENE_CREDITS.map((c) => [c.asset, c.source])} />
            </div>
          )}
        </Page>
      </div>
    </Screen>
  );
}

/** Language, theme, CSV dialect, window and the engine note. */
function GeneralPage() {
  const { t, locale, setLocale } = useI18n();
  const theme = useTheme();
  return (
    <div className="grid max-w-5xl items-start gap-3 lg:grid-cols-2">
            <Card>
              <CardHeader className="border-b">
                <CardTitle className="flex items-center gap-1">{t.settings.language}<InfoTip label={t.localModels.info}>{t.settings.languageHint}</InfoTip></CardTitle>
              </CardHeader>
              <CardContent className="grid gap-1">
                <Label htmlFor="ui-language">{t.settings.language}</Label>
                <Select value={locale} onValueChange={(v) => setLocale(v as Locale)}>
                  <SelectTrigger id="ui-language" className="w-56"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LOCALES.map((l) => <SelectItem key={l.code} value={l.code} lang={l.code}>{l.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="border-b">
                <CardTitle className="flex items-center gap-1">{t.theme.label}<InfoTip label={t.localModels.info}>{t.theme.hint}</InfoTip></CardTitle>
              </CardHeader>
              <CardContent>
                <Segmented label={t.theme.label} value={theme.preference} onChange={theme.setPreference} size="default"
                  options={(["light", "dark", "system"] as const).map((p) => {
                    const Icon = THEME_ICONS[p];
                    return { value: p, label: <><Icon className="size-3.5" />{t.theme[p]}</> };
                  })} />
              </CardContent>
            </Card>
            <CsvCard />
            {isMac() && <WindowCard />}
            <MtexturCard />
    </div>
  );
}

/** The CSV dialect of exported cut lists: separator and decimal mark, with a sample row. */
function CsvCard() {
  const { t } = useI18n();
  const c = t.exports.csv;
  const [format, setFormat] = useState<CsvFormat>(loadCsvFormat);
  useEffect(() => settingsApplied.on(() => setFormat(loadCsvFormat())), []);
  const change = (patch: Partial<CsvFormat>) => {
    const next = { ...format, ...patch };
    setFormat(next);
    saveCsvFormat(next);
    settingsTouched.emit();
  };
  const n = (v: number) => csvNumber(v, "length", format.decimal);
  const quoted = (s: string) => (s.includes(format.separator) ? `"${s}"` : s);
  const sample = ["P01", t.role.side, quoted(n(1920)), quoted(n(400)), "2"].join(format.separator);
  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-1">{c.title}<InfoTip label={t.localModels.info}>{c.hint}</InfoTip></CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          <div className="grid gap-1">
            <Label>{c.separator}</Label>
            <Segmented label={c.separator} value={format.separator} onChange={(v) => change({ separator: v })} size="default"
              options={[{ value: ";", label: c.semicolon }, { value: ",", label: c.comma }]} />
          </div>
          <div className="grid gap-1">
            <Label>{c.decimal}</Label>
            <Segmented label={c.decimal} value={format.decimal} onChange={(v) => change({ decimal: v })} size="default"
              options={[{ value: ".", label: c.point }, { value: ",", label: c.decimalComma }]} />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{c.example("")}<code className="rounded-sm bg-muted px-1.5 py-0.5 font-mono text-2xs text-foreground">{sample}</code></p>
      </CardContent>
    </Card>
  );
}

/** The mtextur browser (off until its terms are confirmed) and watching Downloads for textures. */
function MtexturCard() {
  const { t, intl } = useI18n();
  const b = t.textures.browser;
  const api = useTextureBrowser();
  const id = useId();
  const watchId = useId();
  const date = api.settings.acceptedAt ? new Date(api.settings.acceptedAt) : null;
  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-1">{b.settingsTitle}<InfoTip label={t.localModels.info}>{b.settingsHint}</InfoTip></CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="grid gap-1">
          <div className="flex items-center gap-2">
            <Checkbox id={id} checked={api.settings.enabled} onCheckedChange={(v) => (v === true ? api.requestEnable() : api.disable())} />
            <Label htmlFor={id} className="text-foreground">{b.enable}</Label>
          </div>
          {api.settings.enabled && date && !Number.isNaN(date.getTime()) && (
            <p className="pl-6 text-xs text-muted-foreground">{b.accepted(date.toLocaleDateString(intl, { dateStyle: "medium" }))}</p>
          )}
        </div>
        {api.native && (
          <div className="flex items-center gap-2">
            <Checkbox id={watchId} checked={api.settings.watchDownloads} onCheckedChange={(v) => api.setWatchDownloads(v === true)} />
            <Label htmlFor={watchId} className="text-foreground">{b.watch}</Label>
            <InfoTip label={t.localModels.info}>{b.watchHint}</InfoTip>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** How the window reopens (macOS: on the same desktop). Read by the Rust shell at launch. */
function WindowCard() {
  const { t } = useI18n();
  const id = useId();
  const [settings, setSettings] = useState<WindowSettings | null>(null);
  useEffect(() => {
    let live = true;
    platform.readSettings(WINDOW_SETTINGS)
      .then((raw) => live && setSettings(parseWindowSettings(raw)))
      .catch(() => live && setSettings(parseWindowSettings(null)));
    return () => {
      live = false;
    };
  }, []);
  const change = (sameDesktop: boolean) => {
    const next = { ...settings, sameDesktop };
    setSettings(next);
    void platform.writeSettings(WINDOW_SETTINGS, next).catch(() => {});
  };
  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-1">{t.settings.window}<InfoTip label={t.localModels.info}>{t.settings.windowHint}</InfoTip></CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-2">
          <Checkbox id={id} checked={settings?.sameDesktop ?? true} disabled={!settings}
            onCheckedChange={(v) => change(v === true)} />
          <Label htmlFor={id} className="text-foreground">{t.settings.sameDesktop}</Label>
          <InfoTip label={t.localModels.info}>{t.settings.sameDesktopHint}</InfoTip>
        </div>
      </CardContent>
    </Card>
  );
}
