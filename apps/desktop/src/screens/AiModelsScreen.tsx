import {
  CAPABILITIES, checkModel, KINDS, listModels, PROVIDER_KINDS, resolveRoute, TASKS,
  type AiSettings, type Capability, type ModelCheck, type ProviderConfig, type ProviderKind, type Task,
} from "@timbr/ai";
import { useState } from "react";
import { useI18n } from "../i18n";
import { newId, useAiSettings } from "../lib/ai-settings";
import { platform } from "../lib/platform";

const field = "rounded-md border border-line bg-sheet px-2 py-1 text-sm text-ink hover:border-ink-faint";
const secondary = "shrink-0 rounded-md border border-line bg-sheet px-3 py-1 text-sm font-medium text-ink hover:border-ink-faint disabled:text-ink-faint disabled:hover:border-line";
const sheet = "rounded-lg border border-line bg-sheet";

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

  if (!ai.loaded) return <main className="px-8 py-7" />;

  return (
    <main className="min-h-0 overflow-auto px-8 py-7">
      <h1 className="text-[17px] leading-tight font-semibold">{t.models.title}</h1>
      <p className="mt-2 max-w-3xl leading-relaxed text-ink-muted">{t.models.intro} {t.models.engineChecks}</p>
      {ai.error && <p className="mt-3 font-medium text-ink" role="alert">{t.ai.saveError(ai.error)}</p>}

      <div className="mt-5 grid max-w-6xl items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <section aria-labelledby="providers-h" className="grid gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="providers-h" className="mr-auto text-xs font-semibold text-ink-muted">{t.ai.providers}</h2>
            <label className="flex items-center gap-1.5 text-xs text-ink-muted">
              <span className="sr-only">{t.ai.kind}</span>
              <select className={`${field} font-medium`} value={kind} onChange={(e) => setKind(e.target.value as ProviderKind)}>
                {(["cloud", "local", "custom"] as const).map((loc) => (
                  <optgroup key={loc} label={t.ai.location[loc]}>
                    {PROVIDER_KINDS.filter((k) => KINDS[k].location === loc).map((k) => <option key={k} value={k}>{KINDS[k].name}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <button type="button" onClick={addProvider}
              className="shrink-0 rounded-md border border-accent bg-accent px-3.5 py-1 font-medium text-white hover:bg-accent-hover">
              {t.ai.add}
            </button>
          </div>

          {ai.settings.providers.length === 0 && (
            <p className={`${sheet} px-5 py-4 leading-relaxed text-ink-muted`}>{t.ai.noProviders}</p>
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
          onRoute={(task, route) => ai.update((s) => {
            const routes = { ...s.routes };
            if (route) routes[task] = route;
            else delete routes[task];
            return { ...s, routes };
          })} />
      </div>
    </main>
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
    <article className={sheet} aria-label={p.name}>
      <div className="grid gap-3 px-5 py-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <input aria-label={t.ai.name} className="min-w-0 flex-1 border-b border-transparent bg-transparent text-[15px] font-semibold hover:border-line focus:border-line"
            value={p.name} onChange={(e) => onChange({ ...p, name: e.target.value })} />
          <span className="text-xs text-ink-muted">{info.name} · {t.ai.location[info.location]}</span>
        </div>

        <label className="grid gap-1 text-xs text-ink-muted">
          {t.ai.baseUrl}
          <input className={`${field} font-mono text-xs`} value={p.baseUrl} placeholder="https://…/v1" spellCheck={false}
            onChange={(e) => onChange({ ...p, baseUrl: e.target.value.trim(), checks: {} })} />
        </label>

        {needsKey && (
          <div className="grid gap-1 text-xs text-ink-muted">
            <span>{t.ai.key} · <span className="font-medium text-ink">{hasKey ? t.ai.keySaved : t.ai.keyMissing}</span></span>
            <div className="flex flex-wrap gap-2">
              <input type="password" autoComplete="off" spellCheck={false} aria-label={t.ai.key}
                className={`${field} min-w-0 flex-1 font-mono text-xs`} placeholder={hasKey ? t.ai.replaceKey : t.ai.keyPlaceholder}
                value={keyDraft} onChange={(e) => setKeyDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && keyDraft.trim() && saveKey()} />
              <button type="button" className={secondary} disabled={!keyDraft.trim()} onClick={saveKey}>{t.ai.saveKey}</button>
              {hasKey && <button type="button" className={secondary} onClick={() => onKey(null)}>{t.ai.removeKey}</button>}
            </div>
            <span>{platform.kind === "desktop" ? t.ai.keyStore : t.ai.keyBrowser}</span>
            {keyError && <span className="font-medium text-ink" role="alert">{keyError}</span>}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={secondary} disabled={listing === "loading" || !p.baseUrl} onClick={onTest}>
            {listing === "loading" ? t.ai.testing : t.ai.test}
          </button>
          {listing && listing !== "loading" && (
            <span className="min-w-0 text-xs text-ink-muted" role="status">
              {"error" in listing ? <span className="font-medium text-ink">{listing.error}</span> : listing.models.length ? t.ai.modelCount(listing.models.length) : t.ai.noModels}
            </span>
          )}
          <span className="flex-1" />
          {confirming ? (
            <span className="flex items-center gap-2 text-xs">
              {t.ai.confirmRemove}
              <button type="button" className={secondary} onClick={onRemove}>{t.ai.remove}</button>
              <button type="button" className={secondary} onClick={() => setConfirming(false)}>{t.ai.cancel}</button>
            </span>
          ) : (
            <button type="button" className="text-xs text-ink-muted underline-offset-2 hover:text-ink hover:underline" onClick={() => setConfirming(true)}>{t.ai.remove}</button>
          )}
        </div>
      </div>

      {models.length > 0 && (
        <table className="w-full border-collapse border-t border-line-soft text-sm">
          <thead>
            <tr className="text-left text-2xs font-semibold text-ink-muted">
              <th scope="col" className="px-5 py-1.5 font-semibold">{t.ai.model}</th>
              <th scope="col" className="px-2 py-1.5 font-semibold">{t.ai.checks}</th>
              <th scope="col" className="px-5 py-1.5"><span className="sr-only">{t.ai.check}</span></th>
            </tr>
          </thead>
          <tbody>
            {models.map((m) => (
              <tr key={m} className="border-t border-line-row">
                <td className="px-5 py-1.5 font-mono text-xs break-all">{m}</td>
                <td className="px-2 py-1.5"><CheckSummary check={p.checks[m]} /></td>
                <td className="px-5 py-1.5 text-right">
                  <button type="button" className={secondary} disabled={checking !== null} onClick={() => check(m)}>
                    {checking === m ? t.ai.checking : p.checks[m] ? t.ai.recheck : t.ai.check}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </article>
  );
}

function CheckSummary({ check }: { check: ModelCheck | undefined }) {
  const { t, intl } = useI18n();
  if (!check) return <span className="text-xs text-ink-faint">{t.ai.notChecked}</span>;
  return (
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs" title={t.ai.checkedOn(new Date(check.checkedAt).toLocaleString(intl))}>
      {CAPABILITIES.map((c) => {
        const r = check.results[c];
        if (!r) return null;
        return (
          <span key={c} className={r.ok ? "font-medium text-ink" : "text-ink-faint line-through"} title={r.error}>
            <span aria-hidden="true">{r.ok ? "✓ " : "✕ "}</span>
            {t.ai.capability[c]}
            <span className="sr-only">: {r.ok ? t.ai.passed : `${t.ai.failed} (${r.error ?? ""})`}</span>
          </span>
        );
      })}
    </span>
  );
}

function TaskRoutes({ settings, keys, listings, onRoute }: {
  settings: AiSettings;
  keys: Record<string, boolean>;
  listings: Record<string, Listing | "loading">;
  onRoute: (task: Task, route: { providerId: string; model: string } | null) => void;
}) {
  const { t } = useI18n();
  return (
    <section aria-labelledby="tasks-h" className="grid gap-3">
      <h2 id="tasks-h" className="text-xs font-semibold text-ink-muted xl:leading-[30px]">{t.ai.tasks}</h2>
      {(Object.keys(TASKS) as Task[]).map((task) => {
        const route = settings.routes[task];
        const status = resolveRoute(settings, task, (id) => !!keys[id]);
        const provider = settings.providers.find((p) => p.id === route?.providerId);
        const listing = provider ? listings[provider.id] : undefined;
        const listed = listing && listing !== "loading" && "models" in listing ? listing.models : [];
        const models = provider ? [...new Set([...Object.keys(provider.checks), ...listed, ...(route?.model ? [route.model] : [])])].sort() : [];
        return (
          <div key={task} className={`${sheet} grid gap-2.5 px-5 py-4`}>
            <div>
              <h3 className="font-semibold">{t.ai.task[task].name}</h3>
              <p className="text-xs text-ink-muted">{t.ai.task[task].purpose} {t.ai.needs(TASKS[task].map((c: Capability) => t.ai.capability[c]).join(", "))}</p>
            </div>
            <label className="grid gap-1 text-xs text-ink-muted">
              {t.ai.provider}
              <select className={`${field} font-medium`} value={route?.providerId ?? ""}
                onChange={(e) => onRoute(task, e.target.value ? { providerId: e.target.value, model: "" } : null)}>
                <option value="">{t.ai.choose}</option>
                {settings.providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            {provider && (
              <label className="grid gap-1 text-xs text-ink-muted">
                {t.ai.model}
                <select className={`${field} font-mono text-xs`} value={route?.model ?? ""}
                  onChange={(e) => onRoute(task, { providerId: provider.id, model: e.target.value })}>
                  <option value="">{models.length ? t.ai.choose : t.ai.testFirst}</option>
                  {models.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>
            )}
            <p className="text-xs" role="status">
              {status.ok
                ? <span className="font-semibold text-accent-ink">{t.ai.ready}</span>
                : <span className="text-ink-muted">{status.reason === "capability_failed"
                    ? t.ai.reason.capability_failed((status.missing ?? []).map((c) => t.ai.capability[c]).join(", "))
                    : route && !route.model ? t.ai.reason.no_model : t.ai.reason[status.reason]}</span>}
            </p>
          </div>
        );
      })}
    </section>
  );
}
