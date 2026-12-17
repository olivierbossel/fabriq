import {
  autoRoutes, BUILTIN_ID, builtinProvider, CAPABILITIES, CATALOGUE, catalogueModel, checkModel, checksFor, downloadSize, ensureBuiltin, forgetModel,
  KINDS, listModels, PROVIDER_KINDS, recommend, resolveRoute, TASKS, tooLarge,
  type AiSettings, type Capability, type CatalogueModel, type ModelCheck, type ProviderConfig, type ProviderKind, type Task,
} from "@timbr/ai";
import { Check, Download, ExternalLink, HardDrive, Plus, Trash2, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { InfoTip } from "../../components/InfoTip";
import { useI18n } from "../../i18n";
import { newId, useAiSettings, type AiSettingsState } from "../../lib/ai-settings";
import {
  cancelDownload, clearError, deleteModel, downloadModel, refreshLocalModels, retest, useLocalModels, type DownloadState,
} from "../../lib/local-models";
import { parseDownloadError } from "../../lib/download-error";
import { EXTRA_AI_TASKS_UI, LIBRARY_UI } from "../../lib/features";
import { platform } from "../../lib/platform";
import { useWorkspace } from "../../lib/workspace/context";
import { settingsApplied } from "../../lib/workspace/events";
import { readWorkspaceFile } from "../../lib/workspace/places";

/** Radix Select reserves the empty value: "no provider" and "no model" use this. */
const NONE = "__none__";

/** Models listed by the last connection test, per provider (not saved: the provider is the source). */
type Listing = { models: string[] } | { error: string };

type PageTab = "local" | "cloud" | "routes";

/** The tasks the page shows: drawing intake only while EXTRA_AI_TASKS_UI is off. */
const SHOWN_TASKS: Task[] = EXTRA_AI_TASKS_UI ? (Object.keys(TASKS) as Task[]) : ["drawing_intake"];
const GROUPS: Task[] = EXTRA_AI_TASKS_UI ? ["drawing_intake", "extraction", "embedding"] : ["drawing_intake"];
/** A model's group: the first task it serves (vision models read drawings and also extract). */
const groupOf = (m: CatalogueModel): Task => m.tasks[0]!;

/** Bytes as GB (or MB below one GB) in the interface language. */
function useBytes() {
  const { intl } = useI18n();
  return (n: number) => {
    const gb = n / 1024 ** 3;
    return gb >= 1
      ? new Intl.NumberFormat(intl, { style: "unit", unit: "gigabyte", maximumFractionDigits: 1 }).format(gb)
      : new Intl.NumberFormat(intl, { style: "unit", unit: "megabyte", maximumFractionDigits: 0 }).format(n / 1024 ** 2);
  };
}

/** Opens a web page in the system browser (desktop) or a new tab (preview). */
async function openLink(url: string) {
  if (platform.kind === "desktop") {
    const { openUrl } = await import("@tauri-apps/plugin-opener");
    await openUrl(url);
  } else window.open(url, "_blank", "noopener");
}

/** Settings › AI models: local models to download, cloud services and own servers, and which model each task uses. */
export function AiModelsPage() {
  const { t } = useI18n();
  const ai = useAiSettings();
  const [tab, setTab] = useState<PageTab>("local");
  const [listings, setListings] = useState<Record<string, Listing | "loading">>({});

  const test = async (p: ProviderConfig) => {
    setListings((l) => ({ ...l, [p.id]: "loading" }));
    try {
      const models = await listModels(platform.transport, p);
      setListings((l) => ({ ...l, [p.id]: { models } }));
    } catch (e) {
      setListings((l) => ({ ...l, [p.id]: { error: e instanceof Error ? e.message : String(e) } }));
    }
  };

  if (!ai.loaded) return null;

  return (
    <div className="@container grid max-w-6xl content-start gap-3">
      {ai.error && <p className="panel px-5 py-3 font-medium text-foreground" role="alert">{t.ai.saveError(ai.error)}</p>}
      <Tabs value={tab} onValueChange={(v) => setTab(v as PageTab)} className="gap-3">
        <TabsList>
          <TabsTrigger value="local">{t.localModels.tabs.local}</TabsTrigger>
          <TabsTrigger value="cloud">{t.localModels.tabs.cloud}</TabsTrigger>
          <TabsTrigger value="routes">{t.localModels.tabs.routes}</TabsTrigger>
        </TabsList>
        <TabsContent value="local"><LocalModels /></TabsContent>
        <TabsContent value="cloud"><Providers listings={listings} onTest={test} /></TabsContent>
        <TabsContent value="routes">
          <TaskRoutes settings={ai.settings} keys={ai.keys} listings={listings}
            onExamples={(on) => ai.update((s) => ({ ...s, intakeExamples: on }))}
            onRoute={(task, route) => ai.update((s) => {
              const routes = { ...s.routes };
              if (route) routes[task] = route;
              else delete routes[task];
              return { ...s, routes };
            })} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ---------- On this computer ---------- */

/**
 * After a download: the built-in provider, the real checks through the bundled runtime, then the tasks the model
 * passed that had no usable route. Says what changed, with Undo.
 */
function useAfterInstall() {
  const { t } = useI18n();
  const ai = useAiSettings();
  return async (m: CatalogueModel) => {
    let provider: ProviderConfig | undefined;
    await ai.update((s) => {
      const next = ensureBuiltin(s);
      provider = builtinProvider(next);
      return next;
    });
    if (!provider) return;
    const check = await checkModel(platform.transport, provider, m.id, new Date(), checksFor(m));
    let before: AiSettings["routes"] = {};
    let tasks: Task[] = [];
    await ai.update((s) => {
      before = s.routes;
      const withCheck = { ...s, providers: s.providers.map((p) => (p.id === provider!.id ? { ...p, checks: { ...p.checks, [m.id]: check } } : p)) };
      const r = autoRoutes(withCheck, provider!.id, m.id, (id) => !!ai.keys[id]);
      tasks = r.tasks;
      return r.settings;
    });
    const failed = checksFor(m).filter((c) => !check.results[c]?.ok);
    if (failed.length) {
      toast(t.localModels.failedChecks(m.name, failed.map((c) => t.ai.capability[c]).join(", ")));
    } else if (tasks.length) {
      const changed = tasks;
      toast(t.localModels.readyFor(m.name, changed.map((task) => t.localModels.taskName[task])), {
        action: {
          label: t.localModels.undo,
          onClick: () => void ai.update((s) => {
            const routes = { ...s.routes };
            for (const task of changed) {
              if (before[task]) routes[task] = before[task];
              else delete routes[task];
            }
            return { ...s, routes };
          }),
        },
      });
    } else toast(t.localModels.readyNoRoute(m.name));
  };
}

function LocalModels() {
  const { t } = useI18n();
  const bytes = useBytes();
  const local = useLocalModels();
  const ai = useAiSettings();
  const afterInstall = useAfterInstall();

  // The models the workspace uses, on any of its computers.
  const [inWorkspace, setInWorkspace] = useState<readonly string[]>([]);
  useEffect(() => {
    void refreshLocalModels().catch(() => {});
  }, []);
  useEffect(() => {
    const read = () => void readWorkspaceFile().then((w) => setInWorkspace(w.localModels), () => {});
    read();
    return settingsApplied.on(read);
  }, [local.installed]);

  const recommended = recommend(CATALOGUE, local.system?.totalMemory);
  const sys = local.system;
  const available = platform.localModels.available;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-1">
        {available && sys && (
          <p className="flex shrink-0 items-center gap-1.5 text-muted-foreground tabular-nums" role="status">
            <HardDrive aria-hidden="true" className="size-4" />
            {t.localModels.system(sys.freeDisk === null ? t.localModels.unknown : bytes(sys.freeDisk), sys.totalMemory === null ? t.localModels.unknown : bytes(sys.totalMemory))}
          </p>
        )}
      </div>
      {!available && <p className="panel px-5 py-4 leading-relaxed" role="note">{t.localModels.browserOnly}</p>}
      {available && sys && !sys.runtime && <p className="panel px-5 py-4 leading-relaxed font-medium" role="alert">{t.localModels.runtimeMissing}</p>}

      {GROUPS.map((group) => (
        <section key={group} aria-labelledby={`group-${group}`} className="grid gap-2">
          <div className="flex items-center gap-1 px-1 pt-2">
            <h2 id={`group-${group}`} className="font-semibold">{t.localModels.groups[group].title}</h2>
            <InfoTip label={t.localModels.info}>{t.localModels.groups[group].hint}</InfoTip>
          </div>
          <div className="grid gap-3 @2xl:grid-cols-2">
            {CATALOGUE.filter((m) => groupOf(m) === group).map((m) => (
              <ModelCard key={m.id} model={m} settings={ai.settings}
                installed={local.installed.some((i) => i.spec.id === m.id)}
                inWorkspace={inWorkspace.includes(m.id)}
                running={!!sys?.running.includes(m.id)}
                partial={sys?.partial[m.id] ?? 0}
                download={local.downloads[m.id]}
                recommended={recommended[group] === m.id}
                tooLarge={tooLarge(m, sys?.totalMemory)}
                disabled={!available || (!!sys && !sys.runtime)}
                onDownload={() => void downloadModel(m, afterInstall)}
                onRetest={() => void retest(m, afterInstall)}
                onDelete={async () => {
                  await deleteModel(m.id);
                  await ai.update((s) => forgetModel(s, BUILTIN_ID, m.id));
                }} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function ModelCard({ model: m, settings, installed, inWorkspace, running, partial, download, recommended, tooLarge: big, disabled, onDownload, onRetest, onDelete }: {
  model: CatalogueModel;
  settings: AiSettings;
  installed: boolean;
  inWorkspace: boolean;
  running: boolean;
  partial: number;
  download: DownloadState | undefined;
  recommended: boolean;
  tooLarge: boolean;
  disabled: boolean;
  onDownload: () => void;
  onRetest: () => void;
  onDelete: () => Promise<void>;
}) {
  const { t, intl } = useI18n();
  const bytes = useBytes();
  const [confirming, setConfirming] = useState(false);
  const size = downloadSize(m);
  const usedFor = SHOWN_TASKS.filter((task) => {
    const r = settings.routes[task];
    return r?.providerId === BUILTIN_ID && r.model === m.id;
  });
  const check = builtinProvider(settings)?.checks[m.id];
  const busy = download && download.phase !== "failed";
  const failure = download?.phase === "failed" ? parseDownloadError(download.error) : null;

  const errorText = (code: string, values: string[]) => {
    const e = t.localModels.errors;
    switch (code) {
      case "disk_full": return e.disk_full(bytes(Number(values[0])), bytes(Number(values[1])));
      case "http": return e.http(values[0] ?? "");
      case "cancelled": return e.cancelled;
      case "busy": return e.busy;
      case "sha_mismatch": return e.sha_mismatch;
      case "network": return e.network;
      case "desktop_only": return e.desktop_only;
      default: return e.other(values[0] ?? "");
    }
  };

  const left = (d: Extract<DownloadState, { phase: "downloading" }>) => {
    const secs = d.bytesPerSecond > 0 ? (d.total - d.downloaded) / d.bytesPerSecond : 0;
    const unit = secs >= 90 ? "minute" : "second";
    return new Intl.NumberFormat(intl, { style: "unit", unit, unitDisplay: "long", maximumFractionDigits: 0 }).format(unit === "minute" ? Math.ceil(secs / 60) : Math.ceil(secs));
  };

  return (
    <Card className="gap-0 py-0" role="article" aria-label={m.name}>
      <div className="grid gap-3 px-5 py-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="font-semibold">{m.name}</h3>
          <InfoTip label={t.localModels.info}>
            <span className="grid gap-1">
              <span>{t.localModels.description[m.id]}</span>
              <span>{t.localModels.memory(`${m.minMemoryGb} GB`)} · {t.localModels.licenceLink(m.licence.name)}</span>
            </span>
          </InfoTip>
          <span className="flex-1" />
          {inWorkspace && !installed && <Badge variant="outline">{t.workspace.modelInUse}</Badge>}
          {recommended && !installed && <Badge className="bg-primary-soft text-primary-ink">{t.localModels.recommended}</Badge>}
          {big && <Badge variant="outline">{t.localModels.tooLarge}</Badge>}
          {installed && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="outline" tabIndex={0}><Check />{t.localModels.installed}</Badge>
              </TooltipTrigger>
              <TooltipContent><CheckSummary check={check} /></TooltipContent>
            </Tooltip>
          )}
          {running && <Badge variant="secondary">{t.localModels.running}</Badge>}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-muted-foreground tabular-nums">
          <Badge variant="secondary">{t.localModels.kindBadge[m.capabilities.includes("vision") ? "vision" : m.kind === "embedding" ? "embedding" : "text"]}</Badge>
          <span>{bytes(size)}</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" onClick={() => void openLink(m.licence.url)} aria-label={t.localModels.licenceLink(m.licence.name)}
                className="inline-grid size-6 place-items-center rounded-full outline-hidden hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                <ExternalLink className="size-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent>{t.localModels.licenceLink(m.licence.name)}</TooltipContent>
          </Tooltip>
        </div>

        {download?.phase === "downloading" || download?.phase === "verifying" ? (
          <div className="grid gap-1.5" role="status">
            <Progress value={download.total ? (download.downloaded / download.total) * 100 : 0} aria-label={m.name} />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
              <span>{t.localModels.progress(bytes(download.downloaded), bytes(download.total))}</span>
              <span className="text-muted-foreground">
                {download.phase === "verifying" ? t.localModels.verifying : download.bytesPerSecond > 0 ? t.localModels.speed(bytes(download.bytesPerSecond), left(download)) : ""}
              </span>
              <span className="flex-1" />
              {download.phase === "downloading" && <Button variant="ghost" size="sm" onClick={() => void cancelDownload(m.id)}><X />{t.localModels.cancel}</Button>}
            </div>
          </div>
        ) : busy ? (
          <p className="text-muted-foreground" role="status">{download.phase === "testing" ? t.localModels.testing : t.localModels.starting}</p>
        ) : installed ? (
          <div className="flex flex-wrap items-center gap-2">
            {usedFor.map((task) => <Badge key={task} className="bg-primary-soft text-primary-ink">{t.ai.task[task].name}</Badge>)}
            <span className="flex-1" />
            <Button variant="outline" size="sm" disabled={disabled} onClick={onRetest}>{t.localModels.checkAgain}</Button>
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setConfirming(true)}><Trash2 />{t.localModels.remove}</Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" disabled={disabled} onClick={() => { clearError(m.id); onDownload(); }}>
              <Download />{partial > 0 ? t.localModels.resume(bytes(partial), bytes(size)) : t.localModels.download}
            </Button>
          </div>
        )}
        {failure && <p className="font-medium text-foreground" role="alert">{errorText(failure.code, failure.values)}</p>}
      </div>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.localModels.removeTitle(m.name)}</AlertDialogTitle>
            <AlertDialogDescription>{t.localModels.removeBody(bytes(size))}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.ai.cancel}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => void onDelete()}>{t.localModels.remove}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

/* ---------- Cloud services and own servers ---------- */

const CLOUD_KINDS = PROVIDER_KINDS.filter((k) => KINDS[k].location === "cloud");
const SERVER_KINDS = PROVIDER_KINDS.filter((k) => k !== "builtin" && KINDS[k].location !== "cloud");

function Providers({ listings, onTest }: { listings: Record<string, Listing | "loading">; onTest: (p: ProviderConfig) => void }) {
  const { t } = useI18n();
  const ai = useAiSettings();
  const space = useWorkspace();
  const cloud = ai.settings.providers.filter((p) => KINDS[p.kind].location === "cloud");
  const servers = ai.settings.providers.filter((p) => p.kind !== "builtin" && KINDS[p.kind].location !== "cloud");
  return (
    <div className="grid gap-3">
      <AddProvider kinds={CLOUD_KINDS} label={t.localModels.addCloud} primary ai={ai} />
      {space.state.folder && !space.state.protected && cloud.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-muted-foreground">
          {t.workspace.keys.outside}
          <Button variant="link" className="h-auto p-0" onClick={() => space.show("password")}>{t.workspace.keys.outsideAction}</Button>
        </p>
      )}
      {cloud.length === 0 && <p className="panel px-5 py-4 leading-relaxed text-muted-foreground">{t.localModels.noCloud}</p>}
      <div className="grid items-start gap-3 @4xl:grid-cols-2">
        {cloud.map((p) => <ProviderItem key={p.id} provider={p} listing={listings[p.id]} onTest={() => onTest(p)} ai={ai} />)}
      </div>

      <section aria-labelledby="servers-h" className="grid gap-3 border-t pt-4">
        <div className="flex items-center gap-1 px-1">
          <h2 id="servers-h" className="font-semibold">{t.localModels.advanced}</h2>
          <InfoTip label={t.localModels.info}>{t.localModels.advancedHint}</InfoTip>
        </div>
        <AddProvider kinds={SERVER_KINDS} label={t.localModels.addServer} ai={ai} />
        {servers.length === 0 && <p className="px-1 text-muted-foreground">{t.localModels.noServers}</p>}
        <div className="grid items-start gap-3 @4xl:grid-cols-2">
          {servers.map((p) => <ProviderItem key={p.id} provider={p} listing={listings[p.id]} onTest={() => onTest(p)} ai={ai} />)}
        </div>
      </section>
    </div>
  );
}

function AddProvider({ kinds, label, primary, ai }: { kinds: ProviderKind[]; label: string; primary?: boolean; ai: AiSettingsState }) {
  const { t } = useI18n();
  const [kind, setKind] = useState<ProviderKind>(kinds[0]!);
  const add = () => {
    const info = KINDS[kind];
    const p: ProviderConfig = { id: newId(), kind, name: info.name, baseUrl: info.defaultBaseUrl, checks: {} };
    void ai.update((s) => ({ ...s, providers: [...s.providers, p] }));
  };
  return (
    <div className="flex flex-wrap items-center gap-2 px-1">
      <Select value={kind} onValueChange={(v) => setKind(v as ProviderKind)}>
        <SelectTrigger aria-label={t.ai.kind} className="min-w-48 bg-card"><SelectValue /></SelectTrigger>
        <SelectContent>
          {kinds.map((k) => <SelectItem key={k} value={k}>{KINDS[k].name}</SelectItem>)}
        </SelectContent>
      </Select>
      <Button variant={primary ? "default" : "outline"} onClick={add} className="shrink-0"><Plus />{label}</Button>
    </div>
  );
}

function ProviderItem({ provider: p, listing, onTest, ai }: { provider: ProviderConfig; listing: Listing | "loading" | undefined; onTest: () => void; ai: AiSettingsState }) {
  return (
    <ProviderCard provider={p} hasKey={!!ai.keys[p.id]} listing={listing} onTest={onTest}
      onChange={(next) => ai.update((s) => ({ ...s, providers: s.providers.map((x) => (x.id === p.id ? next : x)) }))}
      onKey={(key) => ai.setKey(p.id, key)}
      onRemove={async () => {
        await ai.setKey(p.id, null);
        await ai.update((s) => ({ ...s, providers: s.providers.filter((x) => x.id !== p.id) }));
      }} />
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
          <input aria-label={t.ai.name} className="min-w-0 flex-1 rounded-sm border-b border-transparent bg-transparent font-semibold outline-none hover:border-border focus-visible:border-ring"
            value={p.name} onChange={(e) => onChange({ ...p, name: e.target.value })} />
          <span className="text-muted-foreground">{info.name} · {t.ai.location[info.location]}</span>
        </div>

        <div className="grid gap-1">
          <Label htmlFor={`${uid}-url`}>{t.ai.baseUrl}</Label>
          <Input id={`${uid}-url`} className="font-mono" value={p.baseUrl} placeholder="https://…/v1" spellCheck={false}
            onChange={(e) => onChange({ ...p, baseUrl: e.target.value.trim(), checks: {} })} />
        </div>

        {needsKey && (
          <div className="grid gap-1">
            <div className="flex items-center gap-1">
              <Label htmlFor={`${uid}-key`}>{t.ai.key} · <span className="font-medium text-foreground">{hasKey ? t.ai.keySaved : t.ai.keyMissing}</span></Label>
              <InfoTip label={t.localModels.keyInfo}>{platform.kind === "desktop" ? t.ai.keyStore : t.ai.keyBrowser}</InfoTip>
            </div>
            <div className="flex flex-wrap gap-2">
              <Input id={`${uid}-key`} type="password" autoComplete="off" spellCheck={false}
                className="min-w-0 flex-1 font-mono" placeholder={hasKey ? t.ai.replaceKey : t.ai.keyPlaceholder}
                value={keyDraft} onChange={(e) => setKeyDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && keyDraft.trim() && saveKey()} />
              <Button variant="outline" disabled={!keyDraft.trim()} onClick={saveKey}>{t.ai.saveKey}</Button>
              {hasKey && <Button variant="ghost" onClick={() => onKey(null)}>{t.ai.removeKey}</Button>}
            </div>
            {keyError && <span className="font-medium text-foreground" role="alert">{keyError}</span>}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" disabled={listing === "loading" || !p.baseUrl} onClick={onTest}>
            {listing === "loading" ? t.ai.testing : t.ai.test}
          </Button>
          {listing && listing !== "loading" && (
            <span className="min-w-0 text-muted-foreground" role="status">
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
            <tr className="text-left font-semibold text-muted-foreground">
              <th scope="col" className="px-5 py-2 font-semibold">{t.ai.model}</th>
              <th scope="col" className="px-2 py-2 font-semibold">{t.ai.checks}</th>
              <th scope="col" className="px-5 py-2"><span className="sr-only">{t.ai.check}</span></th>
            </tr>
          </thead>
          <tbody>
            {models.map((m) => (
              <tr key={m} className="border-t border-border-soft">
                <td className="px-5 py-2 font-mono break-all">{m}</td>
                <td className="px-2 py-2"><CheckSummary check={p.checks[m]} /></td>
                <td className="px-5 py-2 text-right">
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
  if (!check) return <span className="text-faint">{t.ai.notChecked}</span>;
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5" data-tip={t.ai.checkedOn(new Date(check.checkedAt).toLocaleString(intl))}>
      {CAPABILITIES.map((c) => {
        const r = check.results[c];
        if (!r) return null;
        return (
          <span key={c} className={cn("inline-flex items-center gap-1", r.ok ? "font-medium text-foreground" : "text-faint line-through")} data-tip={r.error}>
            {r.ok ? <Check aria-hidden="true" className="size-3.5" /> : <X aria-hidden="true" className="size-3.5" />}
            {t.ai.capability[c]}
            <span className="sr-only">: {r.ok ? t.ai.passed : `${t.ai.failed} (${r.error ?? ""})`}</span>
          </span>
        );
      })}
    </span>
  );
}

/* ---------- Use in timbr ---------- */

function TaskRoutes({ settings, keys, listings, onRoute, onExamples }: {
  onExamples: (on: boolean) => void;
  settings: AiSettings;
  keys: Record<string, boolean>;
  listings: Record<string, Listing | "loading">;
  onRoute: (task: Task, route: { providerId: string; model: string } | null) => void;
}) {
  const { t } = useI18n();
  const local = useLocalModels();
  useEffect(() => {
    void refreshLocalModels().catch(() => {});
  }, []);
  const providerName = (p: ProviderConfig) => (p.kind === "builtin" ? t.localModels.provider : p.name);
  const modelName = (p: ProviderConfig, m: string) => (p.kind === "builtin" ? catalogueModel(m)?.name ?? m : m);
  return (
    <section aria-labelledby="tasks-h" className="grid gap-3">
      <h2 className="sr-only" id="tasks-h">{t.localModels.tabs.routes}</h2>
      <div className="grid items-start gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {SHOWN_TASKS.map((task) => {
          const route = settings.routes[task];
          const status = resolveRoute(settings, task, (id) => !!keys[id]);
          const provider = settings.providers.find((p) => p.id === route?.providerId);
          const listing = provider ? listings[provider.id] : undefined;
          const listed = provider?.kind === "builtin"
            ? local.installed.map((i) => i.spec.id).filter((id) => catalogueModel(id)?.tasks.includes(task))
            : listing && listing !== "loading" && "models" in listing ? listing.models : [];
          const all = provider ? [...new Set([...Object.keys(provider.checks), ...listed, ...(route?.model ? [route.model] : [])])].sort() : [];
          // Drawing intake lists only models whose check passed for every capability it needs (the chosen one stays, flagged by the badge).
          const verifiedOnly = task === "drawing_intake";
          const verified = (m: string) => TASKS[task].every((c: Capability) => provider?.checks[m]?.results[c]?.ok);
          const models = verifiedOnly ? all.filter((m) => verified(m) || m === route?.model) : all;
          const groups: { label: string; providers: ProviderConfig[] }[] = [
            { label: t.localModels.tabs.local, providers: settings.providers.filter((p) => p.kind === "builtin") },
            { label: t.localModels.tabs.cloud, providers: settings.providers.filter((p) => KINDS[p.kind].location === "cloud") },
            { label: t.localModels.advanced, providers: settings.providers.filter((p) => p.kind !== "builtin" && KINDS[p.kind].location !== "cloud") },
          ].filter((g) => g.providers.length);
          return (
            <Card key={task}>
              <CardHeader className="border-b">
                <CardTitle className="flex items-center gap-1">
                  <span>{t.ai.task[task].name}</span>
                  <InfoTip label={t.localModels.info}>{t.ai.task[task].purpose} {t.ai.needs(TASKS[task].map((c: Capability) => t.ai.capability[c]).join(", "))}</InfoTip>
                  <span className="flex-1" />
                  {status.ok ? <Badge className="bg-primary-soft text-primary-ink">{t.localModels.status.ready}</Badge> : (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Badge variant="outline" tabIndex={0} role="status">{t.localModels.status[route && !route.model ? "no_model" : status.reason]}</Badge>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-72">
                        {status.reason === "capability_failed"
                          ? t.ai.reason.capability_failed((status.missing ?? []).map((c) => t.ai.capability[c]).join(", "))
                          : route && !route.model ? t.ai.reason.no_model : t.ai.reason[status.reason]}
                      </TooltipContent>
                    </Tooltip>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                <div className="grid gap-1">
                  <Label htmlFor={`route-${task}-provider`}>{t.ai.provider}</Label>
                  <Select value={route?.providerId ?? NONE} onValueChange={(v) => onRoute(task, v !== NONE ? { providerId: v, model: "" } : null)}>
                    <SelectTrigger id={`route-${task}-provider`} className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>{t.ai.choose}</SelectItem>
                      {groups.map((g) => (
                        <SelectGroup key={g.label}>
                          <SelectLabel>{g.label}</SelectLabel>
                          {g.providers.map((p) => <SelectItem key={p.id} value={p.id}>{providerName(p)}</SelectItem>)}
                        </SelectGroup>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {provider && (
                  <div className="grid gap-1">
                    <Label htmlFor={`route-${task}-model`}>{t.ai.model}</Label>
                    <Select value={route?.model || NONE} onValueChange={(v) => onRoute(task, { providerId: provider.id, model: v === NONE ? "" : v })}>
                      <SelectTrigger id={`route-${task}-model`} className={cn("w-full", provider.kind !== "builtin" && "font-mono")}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>{models.length ? t.ai.choose : verifiedOnly && all.length ? t.ai.noVerified : t.ai.testFirst}</SelectItem>
                        {models.map((m) => <SelectItem key={m} value={m} className={cn(provider.kind !== "builtin" && "font-mono")}>{modelName(provider, m)}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                {task === "embedding" && provider?.kind === "anthropic" && (
                  <p className="font-medium text-foreground" role="note">{t.library.embedding.anthropic}</p>
                )}
                {/* Examples come from the library's reviewed jobs: hidden with it. */}
                {task === "drawing_intake" && LIBRARY_UI && (
                  <div className="flex items-center gap-2 border-t border-border-soft pt-3">
                    <Checkbox id="intake-examples" checked={settings.intakeExamples} onCheckedChange={(v) => onExamples(v === true)} />
                    <Label htmlFor="intake-examples">{t.library.examples.setting}</Label>
                    <InfoTip label={t.localModels.info}>{t.library.examples.settingHint}</InfoTip>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
