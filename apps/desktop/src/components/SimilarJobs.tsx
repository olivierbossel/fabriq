import type { CompanyProfile, DesignInput } from "@timbr/engine";
import { useEffect, useMemo, useState } from "react";
import { useI18n } from "../i18n";
import { useAiSettings } from "../lib/ai-settings";
import { marketOf, money } from "../lib/format";
import { similarJobs, type Ranked } from "../lib/library/rank";
import { embeddingRoute, useLibraryJobs, vectorSimilarities } from "../lib/library/service";
import { useNav } from "../lib/nav";

/**
 * Reviewed past jobs similar to a design, by structure and, when an embedding model is routed, by meaning of `text`.
 * Informational only: nothing here feeds the engine.
 */
export function useSimilarJobs(o: { design: DesignInput | null; text: string; profile: CompanyProfile; exclude?: string }) {
  const { jobs } = useLibraryJobs();
  const ai = useAiSettings();
  const route = useMemo(() => (ai.loaded ? embeddingRoute(ai.settings, (id) => !!ai.keys[id]) : null), [ai.loaded, ai.settings, ai.keys]);
  const [vectors, setVectors] = useState<Map<string, number> | undefined>(undefined);
  const [vectorError, setVectorError] = useState(false);
  const hasReviewed = !!jobs?.some((j) => j.status === "reviewed");

  useEffect(() => {
    setVectors(undefined);
    setVectorError(false);
    if (!route || !o.text.trim() || !hasReviewed) return;
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const v = await vectorSimilarities(route, o.text);
        if (live) setVectors(v);
      } catch {
        if (live) setVectorError(true);
      }
    }, 600);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [route, o.text, hasReviewed]);

  const ranked = useMemo(() => {
    if (!jobs) return undefined;
    return similarJobs({ jobs, design: o.design, vectors, profile: o.profile, exclude: o.exclude ? new Set([o.exclude]) : undefined });
  }, [jobs, o.design, vectors, o.profile, o.exclude]);
  const loading = jobs === undefined || (!!route && !vectors && !vectorError && !!o.text.trim() && hasReviewed);
  return { ranked, loading, model: route && vectors ? route.model : null };
}

const pct = (x: number, intl: string) => new Intl.NumberFormat(intl, { style: "percent", maximumFractionDigits: 0 }).format(x);

/** The list of similar jobs with their score and actual price; `net` compares each with the current quote. */
export function SimilarList({ ranked, loading, model, design, net, currency }: {
  ranked: Ranked[] | undefined;
  loading: boolean;
  model: string | null;
  design: DesignInput | null;
  net?: number | null;
  currency?: string;
}) {
  const { t, intl } = useI18n();
  const nav = useNav();
  return (
    <div className="grid gap-3">
      <p className="text-xs leading-relaxed text-muted-foreground">{t.library.similar.intro}</p>
      {!design && !model ? (
        <p className="text-muted-foreground">{t.library.similar.noDesign}</p>
      ) : !ranked || (loading && ranked.length === 0) ? (
        <p className="text-muted-foreground" role="status">{t.library.similar.loading}</p>
      ) : ranked.length === 0 ? (
        <p className="text-muted-foreground">{t.library.similar.none}</p>
      ) : (
        <ul className="grid gap-1.5">
          {ranked.map((r) => {
            const j = r.job;
            const same = currency !== undefined && j.currency === currency;
            const diff = net && same && j.actualPrice !== null ? net / j.actualPrice - 1 : null;
            const c = j.design?.cabinets[0];
            return (
              <li key={j.id}>
                <button type="button" onClick={() => nav.openLibrary({ kind: "job", id: j.id })} aria-label={t.library.similar.open(j.title)}
                  className="grid w-full gap-0.5 rounded-lg border border-border-soft px-3 py-2 text-left transition-colors hover:bg-accent">
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate font-semibold" title={j.title}>{j.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{t.library.similar.score(pct(r.score, intl))}</span>
                  </span>
                  <span className="flex min-w-0 items-baseline gap-2 text-xs text-muted-foreground">
                    <span className="min-w-0 flex-1 truncate">
                      {[j.customer, j.date, c ? `${c.width} × ${c.height} × ${c.depth}` : ""].filter(Boolean).join(" · ")}
                    </span>
                    <span className="shrink-0 text-foreground tabular-nums">
                      {j.actualPrice !== null && j.currency ? money(j.actualPrice, { code: marketOf(j.currency), currency: j.currency }) : t.library.similar.noPrice}
                    </span>
                  </span>
                  <span className="flex min-w-0 items-baseline gap-2 text-2xs text-faint">
                    <span className="min-w-0 flex-1 truncate">
                      {t.library.similar.scoreParts(r.structure === null ? null : pct(r.structure, intl), r.vector === null ? null : pct(r.vector, intl))}
                    </span>
                    {diff !== null ? (
                      <span className="shrink-0 tabular-nums">{`${diff >= 0 ? "+" : "−"}${pct(Math.abs(diff), intl)} ${t.library.similar.vsQuote}`}</span>
                    ) : currency !== undefined && j.actualPrice !== null && !same ? (
                      <span className="shrink-0">{t.library.similar.otherCurrency}</span>
                    ) : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-2xs text-faint">{model ? t.library.similar.withMeaning(model) : t.library.similar.structureOnly}</p>
    </div>
  );
}
