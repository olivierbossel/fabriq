import { parseProfile, type CompanyProfile, type DesignInput, type Market, type Quote } from "@timbr/engine";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { defaultChannel, evaluateQuote } from "../../lib/evaluate";
import { useNesting } from "../../lib/nesting";
import { costMoney, money } from "../../lib/format";
import { useNav } from "../../lib/nav";
import { platform } from "../../lib/platform";
import type { Profile } from "../../lib/profile-edit";
import { profileIssueText } from "../../lib/profile-labels";
import { useProjects } from "../../lib/projects-context";
import { SelectField } from "../Field";

type Outcome = { quote: Quote } | { error: string };

/**
 * What a stored project would cost and sell for with the published version and with the draft. The engine is pure and
 * fast, so both are computed on every change of the draft.
 */
export function ImpactPanel({ published, draft, draftValid, compact = false }: {
  published: CompanyProfile;
  /** The draft, or null when there is none. */
  draft: Profile | null;
  draftValid: boolean;
  /** In the narrow column under the section list. */
  compact?: boolean;
}) {
  const { t, intl } = useI18n();
  const pe = t.profileEditor;
  const im = pe.impact;
  const nav = useNav();
  const { projects } = useProjects();
  const lastOpened = nav.projectsView.kind !== "list" ? nav.projectsView.id : undefined;
  const [projectId, setProjectId] = useState<string | undefined>(undefined);
  const chosen = projectId ?? (projects?.some((p) => p.id === lastOpened) ? lastOpened : projects?.[0]?.id);
  const [market, setMarket] = useState(published.pricing.markets[0]!.code);
  const [channel, setChannel] = useState(() => defaultChannel(published));
  const [design, setDesign] = useState<{ id: string; design: DesignInput } | null>(null);
  const nesting = useNesting();

  useEffect(() => {
    if (!chosen) return;
    let live = true;
    void platform.projects.get(chosen).then((p) => live && p && setDesign({ id: p.id, design: p.design }));
    return () => { live = false; };
  }, [chosen]);

  const draftProfile = useMemo(() => (draft && draftValid ? parseProfile(draft) : null), [draft, draftValid]);
  const run = (profile: CompanyProfile): Outcome => {
    if (!design) return { error: "" };
    if (!profile.pricing.markets.some((m) => m.code === market)) return { error: im.missingMarket(market) };
    if (!(channel in profile.pricing.channels)) return { error: im.missingChannel(channel) };
    const r = evaluateQuote(design.design, profile, market, channel, nesting.resolve);
    return r.quote ? { quote: r.quote } : { error: r.issues[0] ? profileIssueText(t, r.issues[0]) : "" };
  };
  const computedBefore = useMemo(() => run(published), [design, published, market, channel, t, nesting.version]); // eslint-disable-line react-hooks/exhaustive-deps
  const computedAfter = useMemo(() => (draftProfile ? run(draftProfile) : null), [design, draftProfile, market, channel, t, nesting.version]); // eslint-disable-line react-hooks/exhaustive-deps
  // While a cutting plan is computed (optimised material), the last complete outcome stays, dimmed.
  const settledOf = (o: Outcome | null, profile: CompanyProfile | null) => !o || !("quote" in o) || o.quote.nesting !== null || profile?.nesting.mode !== "optimised";
  const lastBefore = useRef(computedBefore);
  const lastAfter = useRef(computedAfter);
  const beforeSettled = settledOf(computedBefore, published);
  const afterSettled = settledOf(computedAfter, draftProfile);
  if (beforeSettled) lastBefore.current = computedBefore;
  if (afterSettled) lastAfter.current = computedAfter;
  const before = beforeSettled ? computedBefore : lastBefore.current;
  const after = afterSettled ? computedAfter : lastAfter.current;
  const pending = !beforeSettled || !afterSettled;

  if (projects && projects.length === 0) {
    return <Shell compact={compact} title={im.title}><p className="text-muted-foreground">{im.noProject}</p></Shell>;
  }

  const metrics: Array<{ label: string; value: (q: Quote) => number | null; format: (v: number, q: Quote) => string }> = [
    { label: im.cost, value: (q) => q.totalCost, format: (v, q) => costMoney(v, q.costCurrency) },
    // The narrow column keeps cost and total only, so the total stays in view.
    ...(compact ? [] : [{ label: im.net, value: (q: Quote) => q.price?.net ?? null, format: (v: number, q: Quote) => money(v, q.market as Market) }]),
    { label: im.total, value: (q) => q.price?.gross ?? null, format: (v, q) => money(v, q.market as Market) },
  ];
  const pct = (a: number, b: number) => {
    const v = a === 0 ? 0 : Math.round(Math.abs((b - a) / a) * 1000) / 10;
    return v === 0 ? "" : ` · ${b >= a ? "+" : "−"}${new Intl.NumberFormat(intl, { maximumFractionDigits: 1 }).format(v)}${"\u00a0"}%`;
  };

  return (
    <Shell compact={compact} title={im.title}>
      <div className={cn("grid gap-3", !compact && "grid-cols-2")}>
        <SelectField className={cn(!compact && "col-span-2")} label={im.project} value={chosen ?? ""} onChange={setProjectId}
          choices={(projects ?? []).map((p) => ({ value: p.id, label: p.name }))} />
        <div className={cn("contents", compact && "grid grid-cols-2 gap-3")}>
          <SelectField label={im.market} value={market} onChange={setMarket}
            choices={published.pricing.markets.map((m) => ({ value: m.code, label: compact ? m.code : `${m.code} · ${m.currency}` }))} />
          <SelectField label={im.channel} value={channel} onChange={setChannel}
            choices={Object.keys(published.pricing.channels).map((c) => ({ value: c, label: c }))} />
        </div>
      </div>
      {!design ? (
        <p className="text-muted-foreground">{im.loading}</p>
      ) : (
        <div className="grid gap-3" aria-live="polite">
          {"error" in before && before.error && <p className="text-xs font-medium">{im.cannot(before.error)}</p>}
          <dl className={cn("grid gap-3 transition-opacity", pending && "opacity-50")} title={pending ? t.sheets.optimising : undefined}>
          {metrics.map((m) => {
            const a = "quote" in before ? m.value(before.quote) : null;
            const b = after && "quote" in after ? m.value(after.quote) : null;
            return (
              <div key={m.label} className="grid gap-0.5">
                <dt className="text-xs font-semibold text-muted-foreground">{m.label}</dt>
                <dd className="flex items-baseline justify-between gap-2 tabular-nums">
                  <span className="text-muted-foreground">{im.publishedV(published.version)}</span>
                  <span>{"quote" in before ? (a === null ? im.notPriced : m.format(a, before.quote)) : "—"}</span>
                </dd>
                {after && (
                  <dd className="flex items-baseline justify-between gap-2 tabular-nums">
                    <span className="text-muted-foreground">{im.draft}</span>
                    <span className="font-semibold">{"quote" in after ? (b === null ? im.notPriced : m.format(b, after.quote)) : "—"}</span>
                  </dd>
                )}
                {after && "quote" in after && "quote" in before && a !== null && b !== null && (
                  <dd className={cn("text-right text-2xs tabular-nums", a === b ? "text-faint" : "font-medium text-foreground")}>
                    {a === b ? im.same : `${b > a ? "+" : "−"}${m.format(Math.abs(b - a), after.quote)}${pct(a, b)}`}
                  </dd>
                )}
              </div>
            );
          })}
          </dl>
          {!draft && <p className="text-2xs text-muted-foreground">{im.noDraft}</p>}
          {draft && !draftValid && <p className="text-2xs font-medium">{im.draftInvalid}</p>}
          {after && "error" in after && after.error && <p className="text-2xs font-medium">{im.cannot(after.error)}</p>}
        </div>
      )}
    </Shell>
  );

}

function Shell({ children, compact, title }: { children: React.ReactNode; compact: boolean; title: string }) {
  return (
    <section aria-labelledby="impact-h" className={cn("grid content-start gap-3", compact ? "border-t px-4 py-5" : "panel overflow-auto px-6 py-6")}>
      <h2 id="impact-h" className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}
