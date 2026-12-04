import { ENGINE_VERSION } from "@timbr/engine";
import { Monitor, Moon, Sun } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Segmented } from "../components/Field";
import { Page, Screen, TopBar } from "../components/shell/TopBar";
import { LOCALES, useI18n, type Locale } from "../i18n";
import type { ThemePreference } from "../lib/theme";
import { useTheme } from "../theme";
import { Facts } from "./Facts";

const APP_VERSION = "0.1.0";
const THEME_ICONS: Record<ThemePreference, typeof Sun> = { light: Sun, dark: Moon, system: Monitor };

/** Settings as tabs over cards (DESIGN.md: Settings page): language and theme, then versions. */
export function SettingsScreen() {
  const { t, locale, setLocale } = useI18n();
  const theme = useTheme();
  return (
    <Screen top={<TopBar crumbs={[{ label: t.settings.title }]} />}>
      <Page>
        <Tabs defaultValue="general" className="max-w-5xl gap-3">
          <TabsList>
            <TabsTrigger value="general">{t.tabs.general}</TabsTrigger>
            <TabsTrigger value="about">{t.tabs.about}</TabsTrigger>
          </TabsList>
          <TabsContent value="general" className="grid items-start gap-3 lg:grid-cols-2">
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
            <Card className="lg:col-span-2">
              <CardContent className="grid max-w-3xl gap-2 leading-relaxed">
                <p>{t.settings.intro}</p>
                <p className="text-muted-foreground">
                  {t.settings.traceBefore}<span className="font-medium text-foreground">{t.project.engine(ENGINE_VERSION)}</span>{t.settings.traceAfter}
                </p>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="about" className="grid items-start gap-3 lg:grid-cols-2">
            <Facts title={t.settings.about} rows={[[t.settings.application, `timbr ${APP_VERSION}`], [t.settings.engine, t.project.engine(ENGINE_VERSION)]]} />
          </TabsContent>
        </Tabs>
      </Page>
    </Screen>
  );
}
