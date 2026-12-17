import type { IntakeProblem, IntakeProgress, ProviderConfig, resolveRoute } from "@timbr/ai";
import { FileUp } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useI18n } from "../../i18n";
import type { OpenedDrawing, PreparedDrawing } from "../../lib/drawing-file";
import { problemText } from "../../lib/labels";
import { InfoTip } from "../InfoTip";

/**
 * Pieces of drawing conversion shared by the workspace and the Drawing step (DESIGN.md: Conversion workspace): the
 * reading in progress, a failed reading, the PDF page select, the file facts and the missing model.
 */

export const railHeading = "text-xs font-semibold text-muted-foreground";

/** The reading in progress: attempt, time, what is being corrected, Cancel. */
export function Reading({ progress, started, onCancel, compact = false }: {
  progress: IntakeProgress | null;
  started: number;
  onCancel: () => void;
  /** In the rework composer: one line and the bar. */
  compact?: boolean;
}) {
  const { t } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const { attempt, maxAttempts, correcting } = progress ?? { attempt: 1, maxAttempts: 3, correcting: [] };
  const seconds = Math.max(0, Math.round((now - started) / 1000));
  return (
    <div className="grid gap-3">
      <div className="flex items-start gap-3">
        <div role="status" aria-live="polite" className="grid min-w-0 flex-1 gap-1">
          <p className="font-semibold">{compact && attempt === 1 ? t.conversion.reworking(attempt, maxAttempts) : attempt === 1 ? t.intake.reading(attempt, maxAttempts) : t.intake.correcting(attempt, maxAttempts)}</p>
          <p className="text-xs text-muted-foreground tabular-nums">{t.intake.elapsed(seconds)}</p>
        </div>
        <Button variant="outline" size="sm" className="shrink-0" onClick={onCancel}>{t.intake.cancel}</Button>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-border-soft" aria-hidden="true">
        <div className="h-full rounded-full bg-scale transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${(attempt / maxAttempts) * 100}%` }} />
      </div>
      {correcting.length > 0 && <Problems title={t.intake.correctingWhat} problems={correcting} />}
      {!compact && <p className="text-xs text-muted-foreground">{t.intake.slow}</p>}
    </div>
  );
}

export function Problems({ title, problems }: { title: string; problems: IntakeProblem[] }) {
  const { t } = useI18n();
  return (
    <div className="grid gap-1">
      <p className={railHeading}>{title}</p>
      <ul className="grid gap-0.5 text-xs text-foreground">
        {problems.slice(0, 8).map((p, i) => <li key={i}>{problemText(t, p)}</li>)}
        {problems.length > 8 && <li className="text-muted-foreground">{t.intake.more(problems.length - 8)}</li>}
      </ul>
    </div>
  );
}

export interface FailedReading {
  status: "invalid" | "provider_error" | "cancelled";
  attempts: number;
  error?: string | undefined;
  problems?: IntakeProblem[] | undefined;
}

/** Why a reading or a round gave no version. */
export function Failed({ result, title }: { result: FailedReading; title?: string }) {
  const { t } = useI18n();
  return (
    <div className="grid gap-2" role="alert">
      {title && <p className="font-semibold">{title}</p>}
      <p className={title ? "text-xs text-foreground" : "font-semibold"}>
        {result.status === "invalid" ? t.intake.failed.invalid(result.attempts)
          : result.status === "provider_error" ? t.intake.failed.provider
          : t.intake.failed.cancelled}
      </p>
      {result.status === "provider_error" && result.error && <p className="text-xs break-words text-foreground">{result.error}</p>}
      {result.status === "invalid" && result.problems && result.problems.length > 0 && <Problems title={t.intake.remaining} problems={result.problems} />}
    </div>
  );
}

/** The page of a PDF to read. */
export function PageSelect({ pages, page, disabled, onPage, id = "conversion-page" }: {
  pages: number;
  page: number;
  disabled: boolean;
  onPage: (p: number) => void;
  id?: string;
}) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span id={id}>{t.intake.page}</span>
      <Select disabled={disabled} value={String(page)} onValueChange={(v) => onPage(Number(v))}>
        <SelectTrigger size="sm" aria-labelledby={id} className="min-w-16"><SelectValue /></SelectTrigger>
        <SelectContent>
          {Array.from({ length: pages }, (_, i) => <SelectItem key={i} value={String(i + 1)}>{i + 1}</SelectItem>)}
        </SelectContent>
      </Select>
      {t.intake.pageOf(pages)}
    </div>
  );
}

/** The file read: its name, the size sent to the model, the PDF page and another file. */
export function FileFacts({ opened, drawing, disabled, onPage, onChoose }: {
  opened: OpenedDrawing | null;
  drawing: PreparedDrawing | null;
  disabled: boolean;
  onPage: (p: number) => void;
  onChoose?: (() => void) | undefined;
}) {
  const { t } = useI18n();
  return (
    <div className="grid gap-2.5">
      {drawing && (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-xs">
          <dt className="text-muted-foreground">{t.intake.file}</dt>
          <dd className="truncate font-medium" data-tip-cut={drawing.fileName}>{drawing.fileName}</dd>
          <dt className="text-muted-foreground">{t.intake.sent}</dt>
          <dd className="font-medium">{t.intake.pixels(drawing.width, drawing.height)}</dd>
        </dl>
      )}
      {opened?.kind === "pdf" && opened.pages > 1 && <PageSelect pages={opened.pages} page={drawing?.page ?? 1} disabled={disabled} onPage={onPage} id="intake-page" />}
      {onChoose && (
        <div>
          <Button variant="outline" disabled={disabled} onClick={onChoose}><FileUp />{drawing ? t.intake.chooseOther : t.intake.choose}</Button>
        </div>
      )}
    </div>
  );
}

/** No usable model is routed to drawing intake: why, and the way to AI models. */
export function NoModel({ reason, provider, onOpenModels }: {
  reason: Extract<ReturnType<typeof resolveRoute>, { ok: false }>;
  provider: ProviderConfig | undefined;
  onOpenModels: () => void;
}) {
  const { t } = useI18n();
  const why = reason.reason === "capability_failed"
    ? t.ai.reason.capability_failed((reason.missing ?? []).map((c) => t.ai.capability[c]).join(", "))
    : reason.route && !reason.route.model ? t.ai.reason.no_model : t.ai.reason[reason.reason];
  return (
    <section className="grid max-w-md justify-items-center gap-3 text-center" role="status">
      <div className="flex items-center gap-2"><h2 className="text-base font-semibold">{t.intake.noModel}</h2><InfoTip label={t.intake.noModel}>{t.intake.noModelHint}</InfoTip></div>
      <p className="text-muted-foreground">
        {provider && reason.route?.model ? `${provider.name} · ${reason.route.model} · ` : ""}{why}
      </p>
      <Button onClick={onOpenModels}>{t.intake.openModels}</Button>
    </section>
  );
}
