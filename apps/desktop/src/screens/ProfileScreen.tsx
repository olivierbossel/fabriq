import type { CompanyProfileInput } from "@timbr/engine";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Chip } from "../components/Chip";
import { Page, Screen, TopBar } from "../components/shell/TopBar";
import { useI18n } from "../i18n";
import { Facts } from "./Facts";

/** The company profile in use (read-only until profile editing lands): overview and boards, as tabs over cards. */
export function ProfileScreen({ profile }: { profile: CompanyProfileInput }) {
  const { t } = useI18n();
  return (
    <Screen top={<TopBar crumbs={[{ label: t.profile.title }]} />}>
      <Page>
        <Tabs defaultValue="overview" className="max-w-5xl gap-3">
          <TabsList>
            <TabsTrigger value="overview">{t.tabs.overview}</TabsTrigger>
            <TabsTrigger value="boards">{t.tabs.boards}</TabsTrigger>
          </TabsList>
          <TabsContent value="overview" className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
            <Card>
              <CardContent className="grid gap-2.5 leading-relaxed">
                <p>{t.profile.intro}</p>
                <p className="text-muted-foreground">{t.profile.meanwhile}</p>
              </CardContent>
            </Card>
            <Facts title={t.profile.inUse} rows={[
              [t.profile.workshop, profile.name],
              [t.profile.version, `v${profile.version}`],
              [t.profile.machines, profile.machines.length],
              [t.profile.boards, profile.boards.length],
              [t.profile.hardware, profile.hardware.length],
              [t.profile.markets, profile.pricing.markets.map((m) => m.code).join(", ")],
            ]} />
          </TabsContent>
          <TabsContent value="boards">
            <Card>
              <CardHeader className="border-b">
                <CardTitle>{t.profile.boards}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
                  {profile.boards.map((b) => (
                    <li key={b.id} className="flex items-center gap-3">
                      <Chip color={b.color} size="sample" />
                      <span className="min-w-0">
                        <span className="block font-semibold">{b.supplierRef ?? b.id} · {b.thickness} mm</span>
                        <span className="block truncate text-xs text-muted-foreground">{b.name}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </Page>
    </Screen>
  );
}
