import type { DesignInput } from "@timbr/engine";
import { useI18n } from "../i18n";
import { marketOf, money, pct } from "../lib/format";
import type { Ranked } from "../lib/library/rank";
import { useNav } from "../lib/nav";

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
                      <span className="shrink-0 tabular-nums">{`${pct(diff, intl, { sign: true })} ${t.library.similar.vsQuote}`}</span>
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
