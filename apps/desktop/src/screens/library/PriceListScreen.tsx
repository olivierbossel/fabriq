import { resolveRoute, runPriceListExtraction, type IntakeProgress, type PriceListResult } from "@timbr/ai";
import type { CompanyProfile, CompanyProfileInput } from "@timbr/engine";
import { FileUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { Page, Screen, TopBar } from "../../components/shell/TopBar";
import { InfoTip } from "../../components/InfoTip";
import { useI18n } from "../../i18n";
import { useAiSettings } from "../../lib/ai-settings";
import { costMoney, pct } from "../../lib/format";
import { documentFormat, PRICE_LIST_ACCEPT, readDocument } from "../../lib/library/documents";
import { applyPriceChanges, priceListChanges, relevantLines, type PriceListDiff } from "../../lib/library/price-list";
import { useNav, type LibraryView } from "../../lib/nav";
import { platform } from "../../lib/platform";
import { FileDrop } from "../../components/FileDrop";
import { useFilePicker } from "../../hooks/use-file-picker";

const heading = "text-xs font-semibold text-muted-foreground";

type Stage =
  | { kind: "pick"; error?: string }
  | { kind: "reading"; file: string; lines: { kept: number; total: number }; progress: IntakeProgress }
  | { kind: "failed"; file: string; result: Exclude<PriceListResult, { status: "ok" }> }
  | { kind: "diff"; file: string; lines: { kept: number; total: number }; supplier: string | null; currency: string | null; diff: PriceListDiff; base: { profile: CompanyProfileInput; basedOn: number; draft: boolean } }
  | { kind: "applied"; count: number; basedOn: number };

/** A supplier's price list against the profile: the model lists prices, timbr proposes changes, the user picks those that go into the draft. */
export function PriceListScreen({ profile: _published, onView, onOpenModels }: {
  profile: CompanyProfile;
  onView: (v: LibraryView) => void;
  onOpenModels: () => void;
}) {
  const { t } = useI18n();
  const nav = useNav();
  const ai = useAiSettings();
  const route = resolveRoute(ai.settings, "extraction", (id) => !!ai.keys[id]);
  const [stage, setStage] = useState<Stage>({ kind: "pick" });
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  /** The profile the changes apply to: the draft when there is one, else the latest published version. */
  const baseProfile = async () => {
    const draft = await platform.profiles.getDraft();
    if (draft) return { profile: draft.profile, basedOn: draft.basedOn, draft: true };
    const current = await platform.profiles.current();
    if (!current) throw new Error("no published profile");
    return { profile: current.profile, basedOn: current.version, draft: false };
  };

  const open = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    if (!documentFormat(f.name) || !PRICE_LIST_ACCEPT.split(",").some((e) => f.name.toLowerCase().endsWith(e))) {
      return setStage({ kind: "pick", error: t.library.refused(f.name) });
    }
    if (!route.ok) return;
    const controller = new AbortController();
    abort.current = controller;
    try {
      const { mediaType } = documentFormat(f.name)!;
      const doc = await readDocument(f.name, f.type || mediaType, new Uint8Array(await f.arrayBuffer()), { image: false });
      if (!doc.text?.trim()) return setStage({ kind: "pick", error: t.library.priceList.noText });
      const base = await baseProfile();
      const sent = relevantLines(doc.text, base.profile);
      const lines = { kept: sent.kept, total: sent.total };
      setStage({ kind: "reading", file: f.name, lines, progress: { attempt: 1, maxAttempts: 3, correcting: [] } });
      const r = await runPriceListExtraction({
        transport: platform.transport, provider: route.provider, model: route.route.model, text: sent.text, fileName: f.name, profile: base.profile,
        signal: controller.signal, onProgress: (progress) => !controller.signal.aborted && setStage({ kind: "reading", file: f.name, lines, progress }),
      });
      if (abort.current !== controller) return;
      abort.current = null;
      if (r.status !== "ok") return setStage({ kind: "failed", file: f.name, result: r });
      const diff = priceListChanges(r.items, r.currency, base.profile);
      setSelected(new Set(diff.changes.map((c) => c.key)));
      setStage({ kind: "diff", file: f.name, lines, supplier: r.supplier, currency: r.currency, diff, base });
    } catch (e) {
      abort.current = null;
      setStage({ kind: "pick", error: e instanceof Error ? e.message : String(e) });
    }
  };
  const picker = useFilePicker(PRICE_LIST_ACCEPT, false, (f) => void open(f));

  const apply = async () => {
    if (stage.kind !== "diff") return;
    setBusy(true);
    try {
      // Read the base again: the draft may have changed in another window since the list was read.
      const base = await baseProfile();
      const chosen = stage.diff.changes.filter((c) => selected.has(c.key));
      const next = applyPriceChanges(base.profile, chosen);
      await platform.profiles.saveDraft(next, base.basedOn);
      setStage({ kind: "applied", count: chosen.length, basedOn: base.basedOn });
    } catch (e) {
      setStage({ kind: "pick", error: t.library.priceList.applyError(e instanceof Error ? e.message : String(e)) });
    } finally {
      setBusy(false);
    }
  };

  const crumbs = [{ label: t.library.title, onClick: () => onView({ kind: "list" }) }, { label: t.library.priceList.title }];
  const reading = stage.kind === "reading";
  return (
    <Screen top={
      <TopBar crumbs={crumbs} status={<InfoTip label={t.library.importPriceList}>{t.library.priceList.intro} {t.library.priceList.accepted}</InfoTip>}>
        {route.ok && (
          <span className="hidden min-w-0 truncate text-xs text-muted-foreground min-[1100px]:inline">{t.intake.model(route.route.model, route.provider.name)}</span>
        )}
        {route.ok && stage.kind !== "reading" && (
          <Button variant={stage.kind === "diff" ? "outline" : "default"} className="shrink-0" onClick={picker.open}>
            <FileUp />{stage.kind === "pick" ? t.library.priceList.choose : t.library.priceList.chooseOther}
          </Button>
        )}
        {stage.kind === "diff" && (
          <Button className="shrink-0" disabled={busy || selected.size === 0} data-tip={selected.size === 0 ? t.library.priceList.applyNone : undefined} onClick={() => void apply()}>
            {t.library.priceList.apply(selected.size)}
          </Button>
        )}
        {picker.input}
      </TopBar>
    }>
      <FileDrop onFiles={(f) => void open(f)} disabled={!route.ok || reading} label={t.library.priceList.drop} className="flex min-h-0 flex-1 flex-col">
        <Page className="grid content-start gap-3">
          <section className="panel grid max-w-4xl gap-2 px-6 py-4">
            {!ai.loaded ? null : !route.ok ? (
              <div className="grid gap-2" role="status">
                <p className="font-medium text-foreground">{t.library.priceList.noRoute}</p>
                <div><Button variant="outline" onClick={onOpenModels}>{t.library.job.openModels}</Button></div>
              </div>
            ) : stage.kind === "pick" ? (
              <>
                <p className="text-muted-foreground">{t.library.priceList.drop}</p>
                {stage.error && <p className="font-medium text-foreground" role="alert">{stage.error}</p>}
              </>
            ) : stage.kind === "reading" ? (
              <div className="grid gap-2" role="status" aria-live="polite">
                <p className="font-semibold">{t.library.priceList.reading(stage.progress.attempt, stage.progress.maxAttempts)}</p>
                <p className="text-xs text-muted-foreground">{stage.file} · {t.library.priceList.lines(stage.lines.kept, stage.lines.total)}</p>
                <div className="h-1 overflow-hidden rounded-full bg-border-soft" aria-hidden="true">
                  <div className="h-full rounded-full bg-scale transition-[width]" style={{ width: `${(stage.progress.attempt / stage.progress.maxAttempts) * 100}%` }} />
                </div>
                <div>
                  <Button variant="outline" size="sm" onClick={() => { abort.current?.abort(); abort.current = null; setStage({ kind: "pick" }); }}>{t.library.job.cancel}</Button>
                </div>
              </div>
            ) : stage.kind === "failed" ? (
              <div className="grid gap-1" role="alert">
                <p className="font-semibold">{t.library.priceList.failed}</p>
                <p className="text-xs text-foreground">
                  {stage.result.status === "invalid" ? t.library.job.failed.invalid(stage.result.attempts.length)
                    : stage.result.status === "provider_error" ? stage.result.error : t.library.job.failed.cancelled}
                </p>
              </div>
            ) : stage.kind === "applied" ? (
              <div className="grid gap-2" role="status">
                <p className="font-semibold">{t.library.priceList.applied(stage.count)}</p>
                <p className="text-xs text-muted-foreground">{t.library.priceList.draftBase(stage.basedOn)}</p>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => nav.go("profile")}>{t.library.priceList.openProfile}</Button>
                  <Button variant="outline" onClick={() => setStage({ kind: "pick" })}>{t.library.priceList.another}</Button>
                </div>
              </div>
            ) : (
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-xs">
                <dt className="text-muted-foreground">{t.library.priceList.file}</dt>
                <dd className="truncate font-medium" data-tip-cut={stage.file}>{stage.file} · {t.library.priceList.lines(stage.lines.kept, stage.lines.total)}</dd>
                <dt className="text-muted-foreground">{t.library.priceList.supplier}</dt>
                <dd className="truncate font-medium">{stage.supplier ?? "—"}</dd>
                <dt className="text-muted-foreground">{t.library.priceList.currency}</dt>
                <dd className="font-medium">{stage.currency ?? "—"}</dd>
              </dl>
            )}
          </section>

          {stage.kind === "diff" && <Diff stage={stage} selected={selected} setSelected={setSelected} />}
        </Page>
      </FileDrop>
    </Screen>
  );
}

function Diff({ stage, selected, setSelected }: {
  stage: Extract<Stage, { kind: "diff" }>;
  selected: ReadonlySet<string>;
  setSelected: (s: ReadonlySet<string>) => void;
}) {
  const { t, intl } = useI18n();
  const { diff } = stage;
  const cur = stage.base.profile.pricing.costCurrency;
  const all = diff.changes.length > 0 && diff.changes.every((c) => selected.has(c.key));
  const toggle = (key: string, on: boolean) => {
    const next = new Set(selected);
    if (on) next.add(key);
    else next.delete(key);
    setSelected(next);
  };
  return (
    <>
      <section className="panel @container overflow-hidden" aria-labelledby="pl-changes-h">
        <div className="flex items-center gap-3 border-b px-6 py-3">
          <h2 id="pl-changes-h" className="font-semibold">{t.library.priceList.changes(diff.changes.length)}</h2>
        </div>
        {diff.changes.length === 0 ? (
          <p className="px-6 py-4 text-muted-foreground">{t.library.priceList.noChanges}</p>
        ) : (
          <table className="w-full table-fixed border-collapse">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th scope="col" className="w-12 py-2.5 pl-6">
                  <Checkbox checked={all} aria-label={t.library.priceList.selectAll}
                    onCheckedChange={(v) => setSelected(v ? new Set(diff.changes.map((c) => c.key)) : new Set())} />
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium">{t.library.priceList.item}</th>
                <th scope="col" className="hidden w-[28%] px-3 py-2.5 font-medium @[760px]:table-cell">{t.library.priceList.from}</th>
                <th scope="col" className="w-28 px-3 py-2.5 text-right font-medium">{t.library.priceList.current}</th>
                <th scope="col" className="w-28 px-3 py-2.5 text-right font-medium">{t.library.priceList.proposed}</th>
                <th scope="col" className="w-20 py-2.5 pr-6 pl-3 text-right font-medium">{t.library.priceList.change}</th>
              </tr>
            </thead>
            <tbody>
              {diff.changes.map((c) => {
                const on = selected.has(c.key);
                const what = `${t.library.priceList.kinds[c.kind]} ${c.name}`;
                return (
                  <tr key={c.key} className={cn("border-t border-border-soft", !on && "text-muted-foreground")}>
                    <td className="py-3 pl-6"><Checkbox checked={on} onCheckedChange={(v) => toggle(c.key, v === true)} aria-label={t.library.priceList.select(what)} /></td>
                    <td className="px-3 py-3">
                      <span className="block truncate font-semibold" data-tip-cut={c.name}>{c.name}</span>
                      <span className="block truncate text-2xs text-muted-foreground">
                        {t.library.priceList.kinds[c.kind]} · {c.id} · {t.library.priceList.fieldNames[c.field]} · {t.library.priceList.matchedBy[c.matchedBy]}
                      </span>
                    </td>
                    <td className="hidden px-3 py-3 text-xs text-muted-foreground @[760px]:table-cell">
                      <span className="block truncate" data-tip={c.source.name}>{[c.source.ref, c.source.name].filter(Boolean).join(" · ")}</span>
                      <span className="block truncate text-2xs">{`${c.source.price} / ${t.library.priceList.units[c.source.unit]}${c.source.packSize ? ` (${c.source.packSize})` : ""}`}</span>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums line-through decoration-faint">{costMoney(c.before, cur)}</td>
                    <td className="px-3 py-3 text-right font-medium whitespace-nowrap tabular-nums">{costMoney(c.after, cur)}</td>
                    <td className="py-3 pr-6 pl-3 text-right text-xs whitespace-nowrap tabular-nums">{c.before > 0 ? pct(c.after / c.before - 1, intl, { decimals: 1, sign: true }) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {(diff.skipped.length > 0 || diff.unmatched.length > 0) && (
        <section className="panel grid gap-3 px-6 py-4 text-xs @container">
          {diff.skipped.length > 0 && (
            <div className="grid gap-1">
              <h2 className={heading}>{t.library.priceList.skipped(diff.skipped.length)}</h2>
              <ul className="grid gap-0.5 text-muted-foreground">
                {diff.skipped.slice(0, 20).map((s, i) => (
                  <li key={i} className="truncate">
                    {[s.item.ref, s.item.name].filter(Boolean).join(" · ")} — {s.reason.kind === "currency" ? t.library.priceList.skipReason.currency(s.reason.currency)
                      : s.reason.kind === "unit" ? t.library.priceList.skipReason.unit(t.library.priceList.units[s.reason.unit]) : t.library.priceList.skipReason.same}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {diff.unmatched.length > 0 && (
            <details className="grid gap-1">
              <summary className={cn(heading, "cursor-pointer")}>{t.library.priceList.unmatched(diff.unmatched.length)}</summary>
              <ul className="mt-1 grid gap-0.5 text-muted-foreground">
                {diff.unmatched.slice(0, 50).map((u, i) => (
                  <li key={i} className="truncate">{[u.ref, u.name].filter(Boolean).join(" · ")} — {u.price} / {t.library.priceList.units[u.unit]}</li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}
    </>
  );
}
