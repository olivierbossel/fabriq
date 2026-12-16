import { tokenText } from "@timbr/ai";
import { DIMENSION_SYSTEMS, MAX_INTAKE_RULES, type DimensionSystem, type IntakeTokenInput } from "@timbr/engine";
import { ArrowRight } from "lucide-react";
import { useId, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { baseState, overLimit, planBase } from "../../lib/base-rules";
import { Segmented } from "../Field";
import { focusDialog, InfoTip } from "../InfoTip";
import { useEditing } from "./editing";
import { RuleReading, useTokens } from "./TokenTextarea";

/**
 * Adds the industry rules ("Base") for a size system, or brings them up to date: the system first, then exactly what
 * changes (rules with their figures and the manual's sheet, values, the standard values that follow the system).
 */
export function BaseRulesDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const x = t.baseRules;
  const { profile, edit } = useEditing();
  const ids = useId();
  const [system, setSystem] = useState<DimensionSystem | "">(profile.dimensionSystem ?? "");
  const [skip, setSkip] = useState<ReadonlySet<string>>(new Set());
  const [keepStep, setKeepStep] = useState(false);
  const { present } = baseState(profile, x);
  // Every rule is shown with its figures, the unticked ones too; what is applied leaves those out.
  const full = useMemo(() => (system ? planBase(profile, system, x) : null), [profile, system, x]);
  const plan = useMemo(() => (system ? planBase(profile, system, x, { skip, keepStepRules: keepStep }) : null), [profile, system, x, skip, keepStep]);
  const { values, label } = useTokens(full?.profile ?? profile);

  const count = full ? full.added.filter((a) => !skip.has(a.key)).length : 0;
  const v = plan?.values;
  const nothing = !plan || (!count && !plan.removed.length && !v!.added.length && !v!.changed.length && !v!.removed.length && system === profile.dimensionSystem);
  const over = plan && overLimit(plan.profile);
  const text = (k: IntakeTokenInput) => tokenText({ value: k.value ?? "", ...(k.unit ? { unit: k.unit } : {}) });

  const apply = () => {
    if (!system || nothing) return;
    edit((p) => planBase(p, system, x, { skip, keepStepRules: keepStep }).profile);
    toast.success(count ? x.done(count) : x.updated);
    onClose();
  };

  const part = (title: string, children: ReactNode, hint?: string) => (
    <section className="grid gap-2" aria-label={title}>
      <h3 className="flex items-center gap-1 text-sm font-medium">{title}{hint && <InfoTip label={title}>{hint}</InfoTip>}</h3>
      {children}
    </section>
  );
  const change = (key: string, name: string, before: string, after: string) => (
    // A list (of widths) takes the whole row.
    <li key={key} className={cn("flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 border-b border-border-soft py-1.5", `${before}${after}`.length > 24 && "sm:col-span-2")}>
      <span className="min-w-0">{name}</span>
      <span className="flex min-w-0 flex-wrap items-center gap-1.5 tabular-nums">
        {before && <><span className="text-muted-foreground">{before}</span><ArrowRight className="size-3 text-muted-foreground" aria-hidden="true" /></>}{after}
      </span>
    </li>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={focusDialog} className="grid max-h-[calc(100vh-4rem)] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1">{x.title}<InfoTip label={x.title}>{x.hint}</InfoTip></DialogTitle>
          <DialogDescription className="sr-only">{x.hint}</DialogDescription>
        </DialogHeader>
        <div className="-mx-1 grid min-w-0 content-start gap-6 overflow-auto px-1 text-sm">
          <div className="grid justify-items-start gap-2">
            <span className="font-medium">{x.system}</span>
            <Segmented<DimensionSystem | ""> label={x.system} value={system} onChange={setSystem} size="default" className="h-auto flex-wrap"
              options={DIMENSION_SYSTEMS.map((s) => ({ value: s, label: t.profileEditor.dimensionSystems[s] ?? s }))} />
            {!system && <p className="text-muted-foreground">{x.pick}</p>}
          </div>
          {full && plan && (
            <>
              {full.added.length > 0 && part(x.rules, (
                <ul className="grid gap-1.5">
                  {full.added.map((a) => (
                    <li key={a.key}>
                      <label className="flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
                        <Checkbox className="mt-0.5" checked={!skip.has(a.key)} aria-label={x.include(a.text)}
                          onCheckedChange={(on) => setSkip((s) => { const n = new Set(s); if (on === true) n.delete(a.key); else n.add(a.key); return n; })} />
                        <span className="grid min-w-0 gap-0.5">
                          <span><RuleReading text={a.text} values={values} label={label} /></span>
                          <span className="text-2xs text-muted-foreground">{x.sheet(a.sheet)}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              ))}
              {plan.removed.length > 0 && part(x.removed, (
                <ul className="grid gap-1.5">
                  {plan.removed.map((r) => <li key={r.id} className="rounded-md border px-3 py-2 text-muted-foreground"><span className="mr-2 font-mono text-2xs">{r.id}</span>{r.text}</li>)}
                </ul>
              ))}
              {plan.builtin.length > 0 && part(x.builtin, (
                <ul className="grid gap-x-8 sm:grid-cols-2">{plan.builtin.map((b) => change(b.key, label(b.key), `${b.before} mm`, `${b.after} mm`))}</ul>
              ), x.builtinHint)}
              {(v!.added.length > 0 || v!.changed.length > 0 || v!.removed.length > 0 || v!.kept.length > 0) && part(x.values, (
                <ul className="grid gap-x-8 sm:grid-cols-2">
                  {v!.changed.map((c) => change(c.key, c.after.label ?? c.key, text(c.before), text(c.after)))}
                  {v!.kept.map((k) => change(k.key, k.label ?? k.key, "", `${text(k)} · ${x.kept}`))}
                  {v!.removed.map((k) => change(k.key, k.label ?? k.key, text(k), "—"))}
                  {v!.added.map((k) => change(k.key, k.label ?? k.key, "", text(k)))}
                </ul>
              ), x.valuesHint)}
              {plan.stepRules.length > 0 && (
                <div className="flex items-start gap-3">
                  <Checkbox id={`${ids}-step`} className="mt-0.5" checked={!keepStep} onCheckedChange={(on) => setKeepStep(on !== true)} />
                  <label htmlFor={`${ids}-step`} className="min-w-0 cursor-pointer">{x.step(plan.stepRules.map((r) => r.id).join(", "))}</label>
                </div>
              )}
              {over && <p role="status" className="font-medium">{x.over(over, MAX_INTAKE_RULES)}</p>}
            </>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>{x.cancel}</Button>
          <Button type="button" disabled={nothing} onClick={apply}>{present || !count ? x.apply : x.add(count)}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
