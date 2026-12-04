import {
  CAPABILITIES, checkModel, KINDS, listModels, PROVIDER_KINDS, resolveRoute, TASKS,
  type AiSettings, type Capability, type ModelCheck, type ProviderConfig, type ProviderKind, type Task,
} from "@timbr/ai";
import { Check, Plus, Trash2, X } from "lucide-react";
import { useId, useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Page, Screen, TopBar } from "../components/shell/TopBar";
import { useI18n } from "../i18n";
import { newId, useAiSettings } from "../lib/ai-settings";
import { platform } from "../lib/platform";

/** Radix Select reserves the empty value: "no provider" and "no model" use this. */
const NONE = "__none__";

/** Models listed by the last connection test, per provider (not saved: the provider is the source). */
type Listing = { models: string[] } | { error: string };

export function AiModelsScreen() {
  const { t } = useI18n();
  const ai = useAiSettings();
  const [listings, setListings] = useState<Record<string, Listing | "loading">>({});
  const [kind, setKind] = useState<ProviderKind>("ollama");

  const addProvider = () => {
    const info = KINDS[kind];
    const p: ProviderConfig = { id: newId(), kind, name: info.name, baseUrl: info.defaultBaseUrl, checks: {} };
    ai.update((s) => ({ ...s, providers: [...s.providers, p] }));
  };

  const test = async (p: ProviderConfig) => {
    setListings((l) => ({ ...l, [p.id]: "loading" }));
    try {
      const models = await listModels(platform.transport, p);
      setListings((l) => ({ ...l, [p.id]: { models } }));
    } catch (e) {
      setListings((l) => ({ ...l, [p.id]: { error: e instanceof Error ? e.message : String(e) } }));
    }
  };

  const top = <TopBar crumbs={[{ label: t.models.title }]} />;
  if (!ai.loaded) return <Screen top={top}>{null}</Screen>;

  return (
    <Screen top={top}>
      <Page className="grid content-start gap-3">
        <p className="max-w-3xl px-1 leading-relaxed text-muted-foreground">{t.models.intro} {t.models.engineChecks}</p>
        {ai.error && <p className="panel px-5 py-3 font-medium text-foreground" role="alert">{t.ai.saveError(ai.error)}</p>}

        <div className="grid max-w-6xl items-start gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
          <section aria-labelledby="providers-h" className="grid gap-3">
            <div className="flex flex-wrap items-center gap-2 px-1">
              <h2 id="providers-h" className="mr-auto text-xs font-semibold text-muted-foreground">{t.ai.providers}</h2>
              <Select value={kind} onValueChange={(v) => setKind(v as ProviderKind)}>
                <SelectTrigger aria-label={t.ai.kind} className="min-w-44 bg-card"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(["cloud", "local", "custom"] as const).map((loc) => (
                    <SelectGroup key={loc}>
                      <SelectLabel>{t.ai.location[loc]}</SelectLabel>
                      {PROVIDER_KINDS.filter((k) => KINDS[k].location === loc).map((k) => <SelectItem key={k} value={k}>{KINDS[k].name}</SelectItem>)}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={addProvider} className="shrink-0"><Plus />{t.ai.add}</Button>
            </div>

            {ai.settings.providers.length === 0 && (
              <p className="panel px-5 py-4 leading-relaxed text-muted-foreground">{t.ai.noProviders}</p>
            )}

            {ai.settings.providers.map((p) => (
              <ProviderCard key={p.id} provider={p} hasKey={!!ai.keys[p.id]} listing={listings[p.id]}
                onTest={() => test(p)}
                onChange={(next) => ai.update((s) => ({ ...s, providers: s.providers.map((x) => (x.id === p.id ? next : x)) }))}
                onKey={(key) => ai.setKey(p.id, key)}
                onRemove={async () => {
                  await ai.setKey(p.id, null);
                  await ai.update((s) => ({ ...s, providers: s.providers.filter((x) => x.id !== p.id) }));
                }} />
            ))}
          </section>

          <TaskRoutes settings={ai.settings} keys={ai.keys} listings={listings}
            onExamples={(on) => ai.update((s) => ({ ...s, intakeExamples: on }))}
            onRoute={(task, route) => ai.update((s) => {
              const routes = { ...s.routes };
              if (route) routes[task] = route;
              else delete routes[task];
              return { ...s, routes };
            })} />
        </div>
      </Page>
    </Screen>
  );
}

function ProviderCard({ provider: p, hasKey, listing, onTest, onChange, onKey, onRemove }: {
  provider: ProviderConfig;
  hasKey: boolean;
  listing: Listing | "loading" | undefined;
  onTest: () => void;
  onChange: (p: ProviderConfig) => void;
  onKey: (key: string | null) => Promise<void>;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  const info = KINDS[p.kind];
  const [keyDraft, setKeyDraft] = useState("");
  const [keyError, setKeyError] = useState<string | null>(null);
  const [checking, setChecking] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const needsKey = info.location !== "local";
  const uid = useId();

  const saveKey = async () => {
    try {
      await onKey(keyDraft);
      setKeyDraft("");
      setKeyError(null);
    } catch (e) {
      setKeyError(String(e));
    }
  };

  const check = async (model: string) => {
    setChecking(model);
    const result = await checkModel(platform.transport, p, model, new Date());
    setChecking(null);
    onChange({ ...p, checks: { ...p.checks, [model]: result } });
  };

  const listed = listing && listing !== "loading" && "models" in listing ? listing.models : [];
  const models = [...new Set([...listed, ...Object.keys(p.checks)])].sort((a, b) => a.localeCompare(b));

  return (
    <Card className="gap-0 py-0" role="article" aria-label={p.name}>
      <div className="grid gap-3 px-5 py-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <input aria-label={t.ai.name} className="min-w-0 flex-1 rounded-sm border-b border-transparent bg-transparent text-[15px] font-semibold outline-none hover:border-border focus-visible:border-ring"
            value={p.name} onChange={(e) => onChange({ ...p, name: e.target.value })} />
          <span className="text-xs text-muted-foreground">{info.name} · {t.ai.location[info.location]}</span>
        </div>

        <div className="grid gap-1">
          <Label htmlFor={`${uid}-url`}>{t.ai.baseUrl}</Label>
          <Input id={`${uid}-url`} className="font-mono text-xs" value={p.baseUrl} placeholder="https://…/v1" spellCheck={false}
            onChange={(e) => onChange({ ...p, baseUrl: e.target.value.trim(), checks: {} })} />
        </div>

        {needsKey && (
          <div className="grid gap-1">
            <Label htmlFor={`${uid}-key`}>{t.ai.key} · <span className="font-medium text-foreground">{hasKey ? t.ai.keySaved : t.ai.keyMissing}</span></Label>
            <div className="flex flex-wrap gap-2">
              <Input id={`${uid}-key`} type="password" autoComplete="off" spellCheck={false}
                className="min-w-0 flex-1 font-mono text-xs" placeholder={hasKey ? t.ai.replaceKey : t.ai.keyPlaceholder}
                value={keyDraft} onChange={(e) => setKeyDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && keyDraft.trim() && saveKey()} />
              <Button variant="outline" disabled={!keyDraft.trim()} onClick={saveKey}>{t.ai.saveKey}</Button>
              {hasKey && <Button variant="ghost" onClick={() => onKey(null)}>{t.ai.removeKey}</Button>}
            </div>
            <span className="text-xs text-muted-foreground">{platform.kind === "desktop" ? t.ai.keyStore : t.ai.keyBrowser}</span>
            {keyError && <span className="text-xs font-medium text-foreground" role="alert">{keyError}</span>}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" disabled={listing === "loading" || !p.baseUrl} onClick={onTest}>
            {listing === "loading" ? t.ai.testing : t.ai.test}
          </Button>
          {listing && listing !== "loading" && (
            <span className="min-w-0 text-xs text-muted-foreground" role="status">
              {"error" in listing ? <span className="font-medium text-foreground">{listing.error}</span> : listing.models.length ? t.ai.modelCount(listing.models.length) : t.ai.noModels}
            </span>
          )}
          <span className="flex-1" />
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setConfirming(true)}><Trash2 />{t.ai.remove}</Button>
          <AlertDialog open={confirming} onOpenChange={setConfirming}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t.dialogs.removeProvider}</AlertDialogTitle>
                <AlertDialogDescription>{t.ai.confirmRemove}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t.ai.cancel}</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={onRemove}>{t.ai.remove}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {models.length > 0 && (
        <table className="w-full border-collapse border-t">
          <thead>
            <tr className="text-left text-2xs font-semibold text-muted-foreground">
              <th scope="col" className="px-5 py-1.5 font-semibold">{t.ai.model}</th>
              <th scope="col" className="px-2 py-1.5 font-semibold">{t.ai.checks}</th>
              <th scope="col" className="px-5 py-1.5"><span className="sr-only">{t.ai.check}</span></th>
            </tr>
          </thead>
          <tbody>
            {models.map((m) => (
              <tr key={m} className="border-t border-border-soft">
                <td className="px-5 py-1.5 font-mono text-xs break-all">{m}</td>
                <td className="px-2 py-1.5"><CheckSummary check={p.checks[m]} /></td>
                <td className="px-5 py-1.5 text-right">
                  <Button variant="outline" size="sm" disabled={checking !== null} onClick={() => check(m)}>
                    {checking === m ? t.ai.checking : p.checks[m] ? t.ai.recheck : t.ai.check}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

function CheckSummary({ check }: { check: ModelCheck | undefined }) {
  const { t, intl } = useI18n();
  if (!check) return <span className="text-xs text-faint">{t.ai.notChecked}</span>;
  return (
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs" title={t.ai.checkedOn(new Date(check.checkedAt).toLocaleString(intl))}>
      {CAPABILITIES.map((c) => {
        const r = check.results[c];
        if (!r) return null;
        return (
          <span key={c} className={cn("inline-flex items-center gap-0.5", r.ok ? "font-medium text-foreground" : "text-faint line-through")} title={r.error}>
            {r.ok ? <Check aria-hidden="true" className="size-3" /> : <X aria-hidden="true" className="size-3" />}
            {t.ai.capability[c]}
            <span className="sr-only">: {r.ok ? t.ai.passed : `${t.ai.failed} (${r.error ?? ""})`}</span>
          </span>
        );
      })}
    </span>
  );
}

function TaskRoutes({ settings, keys, listings, onRoute, onExamples }: {
  onExamples: (on: boolean) => void;
  settings: AiSettings;
  keys: Record<string, boolean>;
  listings: Record<string, Listing | "loading">;
  onRoute: (task: Task, route: { providerId: string; model: string } | null) => void;
}) {
  const { t } = useI18n();
  return (
    <section aria-labelledby="tasks-h" className="grid gap-3">
      <h2 id="tasks-h" className="px-1 text-xs font-semibold text-muted-foreground xl:leading-8">{t.ai.tasks}</h2>
      {(Object.keys(TASKS) as Task[]).map((task) => {
        const route = settings.routes[task];
        const status = resolveRoute(settings, task, (id) => !!keys[id]);
        const provider = settings.providers.find((p) => p.id === route?.providerId);
        const listing = provider ? listings[provider.id] : undefined;
        const listed = listing && listing !== "loading" && "models" in listing ? listing.models : [];
        const models = provider ? [...new Set([...Object.keys(provider.checks), ...listed, ...(route?.model ? [route.model] : [])])].sort() : [];
        return (
          <Card key={task}>
            <CardHeader className="border-b">
              <CardTitle className="flex items-center gap-2">
                <span className="mr-auto">{t.ai.task[task].name}</span>
                {status.ok && <Badge className="bg-primary-soft text-primary-ink">{t.ai.ready}</Badge>}
              </CardTitle>
              <CardDescription>{t.ai.task[task].purpose} {t.ai.needs(TASKS[task].map((c: Capability) => t.ai.capability[c]).join(", "))}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5">
              <div className="grid gap-1">
                <Label htmlFor={`route-${task}-provider`}>{t.ai.provider}</Label>
                <Select value={route?.providerId ?? NONE} onValueChange={(v) => onRoute(task, v !== NONE ? { providerId: v, model: "" } : null)}>
                  <SelectTrigger id={`route-${task}-provider`} className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>{t.ai.choose}</SelectItem>
                    {settings.providers.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {provider && (
                <div className="grid gap-1">
                  <Label htmlFor={`route-${task}-model`}>{t.ai.model}</Label>
                  <Select value={route?.model || NONE} onValueChange={(v) => onRoute(task, { providerId: provider.id, model: v === NONE ? "" : v })}>
                    <SelectTrigger id={`route-${task}-model`} className="w-full font-mono text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>{models.length ? t.ai.choose : t.ai.testFirst}</SelectItem>
                      {models.map((m) => <SelectItem key={m} value={m} className="font-mono text-xs">{m}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {!status.ok && (
                <p className="text-xs text-muted-foreground" role="status">
                  {status.reason === "capability_failed"
                    ? t.ai.reason.capability_failed((status.missing ?? []).map((c) => t.ai.capability[c]).join(", "))
                    : route && !route.model ? t.ai.reason.no_model : t.ai.reason[status.reason]}
                </p>
              )}
              {status.ok && <p className="sr-only" role="status">{t.ai.ready}</p>}
              {task === "embedding" && provider?.kind === "anthropic" && (
                <p className="text-xs font-medium text-foreground" role="note">{t.library.embedding.anthropic}</p>
              )}
              {task === "drawing_intake" && (
                <div className="flex items-start gap-2 border-t border-border-soft pt-2.5">
                  <Checkbox id="intake-examples" className="mt-0.5" checked={settings.intakeExamples} onCheckedChange={(v) => onExamples(v === true)} />
                  <div className="grid gap-0.5">
                    <Label htmlFor="intake-examples">{t.library.examples.setting}</Label>
                    <p className="text-xs text-muted-foreground">{t.library.examples.settingHint}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </section>
  );
}
