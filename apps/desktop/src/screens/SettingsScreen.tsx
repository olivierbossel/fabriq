import { ENGINE_VERSION } from "@timbr/engine";
import { Bot, Info, Monitor, Moon, SlidersHorizontal, Sun } from "lucide-react";
import { lazy, Suspense, useEffect, useId, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Segmented } from "../components/Field";
import { Page, Screen, TopBar } from "../components/shell/TopBar";
import { LOCALES, useI18n, type Locale } from "../i18n";
import { csvNumber, loadCsvFormat, saveCsvFormat, type CsvFormat } from "../lib/cutlist";
import { platform } from "../lib/platform";
import { useNav } from "../lib/nav";
import type { SettingsTab } from "../lib/session";
import { ScreenLoading } from "../components/ScreenLoading";
import type { ThemePreference } from "../lib/theme";
import { isMac, parseWindowSettings, WINDOW_SETTINGS, type WindowSettings } from "../lib/window-settings";
import { useTheme } from "../theme";
import { Facts } from "./Facts";

// The AI models page loads on first use (its chunk carries the catalogue and the provider cards).
const AiModelsPage = lazy(() => import("./settings/AiModelsPage").then((m) => ({ default: m.AiModelsPage })));

const APP_VERSION = "0.1.0";
const THEME_ICONS: Record<ThemePreference, typeof Sun> = { light: Sun, dark: Moon, system: Monitor };

const PAGES: { key: SettingsTab; icon: typeof Sun }[] = [
  { key: "general", icon: SlidersHorizontal },
  { key: "models", icon: Bot },
  { key: "about", icon: Info },
];

/**
 * Settings: a list of pages beside the page (DESIGN.md: Settings), like the Company profile's sections. General
 * (language, theme, exports, window), AI models (local models, cloud services, task routes) and About.
 */
export function SettingsScreen() {
  const { t } = useI18n();
  const nav = useNav();
  const tab = nav.settingsTab;
  return (
    <Screen top={<TopBar crumbs={[{ label: t.settings.title, onClick: () => nav.openSettings("general") }, { label: t.settings.page[tab] }]} />}>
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
          {tab === "models" && (
            <Suspense fallback={<ScreenLoading />}>
              <AiModelsPage />
            </Suspense>
          )}
          {tab === "about" && (
            <div className="grid max-w-5xl items-start gap-3 lg:grid-cols-2">
              <Facts title={t.settings.about} rows={[[t.settings.application, `timbr ${APP_VERSION}`], [t.settings.engine, t.project.engine(ENGINE_VERSION)]]} />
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
                <CardTitle>{t.settings.language}</CardTitle>
                <CardDescription>{t.settings.languageHint}</CardDescription>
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
                <CardTitle>{t.theme.label}</CardTitle>
                <CardDescription>{t.theme.hint}</CardDescription>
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
            <Card className="lg:col-span-2">
              <CardContent className="grid max-w-3xl gap-2 leading-relaxed">
                <p>{t.settings.intro}</p>
                <p className="text-muted-foreground">
                  {t.settings.traceBefore}<span className="font-medium text-foreground">{t.project.engine(ENGINE_VERSION)}</span>{t.settings.traceAfter}
                </p>
              </CardContent>
            </Card>
    </div>
  );
}

/** The CSV dialect of exported cut lists: separator and decimal mark, with a sample row. */
function CsvCard() {
  const { t } = useI18n();
  const c = t.exports.csv;
  const [format, setFormat] = useState<CsvFormat>(loadCsvFormat);
  const change = (patch: Partial<CsvFormat>) => {
    const next = { ...format, ...patch };
    setFormat(next);
    saveCsvFormat(next);
  };
  const n = (v: number) => csvNumber(v, "length", format.decimal);
  const quoted = (s: string) => (s.includes(format.separator) ? `"${s}"` : s);
  const sample = ["P01", t.role.side, quoted(n(1920)), quoted(n(400)), "2"].join(format.separator);
  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>{c.title}</CardTitle>
        <CardDescription>{c.hint}</CardDescription>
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
        <CardTitle>{t.settings.window}</CardTitle>
        <CardDescription>{t.settings.windowHint}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-start gap-2">
          <Checkbox id={id} checked={settings?.sameDesktop ?? true} disabled={!settings}
            onCheckedChange={(v) => change(v === true)} className="mt-0.5" />
          <span className="grid min-w-0 gap-0.5">
            <Label htmlFor={id} className="text-foreground">{t.settings.sameDesktop}</Label>
            <span className="text-2xs text-muted-foreground">{t.settings.sameDesktopHint}</span>
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
