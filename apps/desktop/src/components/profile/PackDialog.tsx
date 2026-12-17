import { packGroup, packNeedsSystem, packRulesFor, packSheet, packRules, rulePack, tokenText, tokenValues } from "@timbr/ai";
import { DIMENSION_SYSTEMS, MAX_INTAKE_RULES, type DimensionSystem } from "@timbr/engine";
import { ArrowRight } from "lucide-react";
import { useId, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { applyPack, overLimit, packOf, packTexts, stepRules } from "../../lib/rule-packs";
import { Segmented } from "../Field";
import { focusDialog, InfoTip } from "../InfoTip";
import { packText, useGroupedRules } from "./rule-groups";
import { RuleReading, useTokens } from "./TokenTextarea";

/**
 * Applies a pack of rules for a size system, or changes its system: the system first, then the rules with their figures
 * and source, each of which can be left out, and the values that come or change with the system. Nothing is copied into
 * the workshop's rules. A pack that needs no size system has only its rules.
 */
export function PackDialog({ id, onClose, onApplied }: { id: string; onClose: () => void; onApplied: (id: string) => void }) {
  const { t } = useI18n();
  const x = t.rulePacks;
  const own = packText(t, id)!;
  const pack = rulePack(id)!;
  const free = !packNeedsSystem(pack);
  const { profile, edit } = useGroupedRules();
  const ids = useId();
  const there = packOf(profile, id);
  const [system, setSystem] = useState<DimensionSystem | "">(profile.dimensionSystem ?? "");
  const [off, setOff] = useState<ReadonlySet<string>>(new Set(Object.keys(there?.off ?? {})));
  const [keepStep, setKeepStep] = useState(false);
  const texts = useMemo(() => packTexts(t), [t]);
  const next = useMemo(() => (system || free ? applyPack(profile, id, system || undefined, { off, keepStepRules: keepStep }) : null), [profile, id, system, free, off, keepStep]);
  const { values, label } = useTokens(next ?? profile);
  const rules = next ? packRules({ ...(next as object), intakePacks: [{ id }] } as never, texts) : [];
  const sheets = new Map(packRulesFor(pack, system || undefined).map((r) => [r.key, packSheet(r, system || undefined)]));
  const before = useMemo(() => tokenValues(profile as never), [profile]);
  const mine = [...values.values()].filter((v) => v.group === packGroup(id));
  const builtin = [...values.values()].filter((v) => v.builtin && v.value !== before.get(v.key)?.value);
  const steps = free ? [] : stepRules(profile);
  const over = next && overLimit(next, texts);
  const same = !next || (!!there && JSON.stringify(next) === JSON.stringify(profile));

  const apply = () => {
    if (same) return;
    edit((p) => applyPack(p, id, system || undefined, { off, keepStepRules: keepStep }));
    toast.success(there ? x.updated(own.title) : x.applied(own.title));
    onApplied(id);
    onClose();
  };

  const part = (title: string, children: ReactNode, hint?: string) => (
    <section className="grid gap-2" aria-label={title}>
      <h3 className="flex items-center gap-1 text-sm font-medium">{title}{hint && <InfoTip label={title}>{hint}</InfoTip>}</h3>
      {children}
    </section>
  );
  const change = (key: string, name: string, was: string, is: string) => (
    // A list (of widths) takes the whole row.
    <li key={key} className={cn("flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 border-b border-border-soft py-1.5", `${was}${is}`.length > 24 && "sm:col-span-2")}>
      <span className="min-w-0">{name}</span>
      <span className="flex min-w-0 flex-wrap items-center gap-1.5 tabular-nums">
        {was && <><span className="text-muted-foreground">{was}</span><ArrowRight className="size-3 text-muted-foreground" aria-hidden="true" /></>}{is}
      </span>
    </li>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={focusDialog} className="grid max-h-[calc(100vh-4rem)] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1">{own.title}<InfoTip label={own.title}>{own.hint} {x.locked}</InfoTip></DialogTitle>
          <DialogDescription className="sr-only">{own.hint}</DialogDescription>
        </DialogHeader>
        <div className="-mx-1 grid min-w-0 content-start gap-6 overflow-auto px-1 text-sm">
          {!free && <div className="grid justify-items-start gap-2">
            <span className="font-medium">{x.system}</span>
            <Segmented<DimensionSystem | ""> label={x.system} value={system} onChange={setSystem} size="default" className="h-auto flex-wrap"
              options={DIMENSION_SYSTEMS.map((s) => ({ value: s, label: t.profileEditor.dimensionSystems[s] ?? s }))} />
            {!system && <p className="text-muted-foreground">{x.pick}</p>}
          </div>}
          {next && (
            <>
              {part(x.rules, (
                <ul className="grid gap-1.5">
                  {rules.map((r) => (
                    <li key={r.key}>
                      <label className="flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
                        <Checkbox className="mt-0.5" checked={!off.has(r.key)} aria-label={x.include(r.text)}
                          onCheckedChange={(on) => setOff((s) => { const n = new Set(s); if (on === true) n.delete(r.key); else n.add(r.key); return n; })} />
                        <span className="grid min-w-0 gap-0.5">
                          <span><RuleReading text={r.text} values={values} label={label} /></span>
                          {sheets.get(r.key) && <span className="text-2xs text-muted-foreground">{x.sheet(sheets.get(r.key)!)}</span>}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              ))}
              {builtin.length > 0 && part(x.builtin, (
                <ul className="grid gap-x-8 sm:grid-cols-2">{builtin.map((v) => change(v.key, label(v.key), tokenText(before.get(v.key)!), tokenText(v)))}</ul>
              ), x.builtinHint)}
              {mine.length > 0 && part(x.values, (
                <ul className="grid gap-x-8 sm:grid-cols-2">
                  {mine.map((v) => {
                    const was = before.get(v.key);
                    return change(v.key, label(v.key), was && was.value !== v.value ? tokenText(was) : "", v.overridden ? `${tokenText(v)} · ${x.kept}` : tokenText(v));
                  })}
                </ul>
              ), x.valuesHint)}
              {steps.length > 0 && (
                <div className="flex items-start gap-3">
                  <Checkbox id={`${ids}-step`} className="mt-0.5" checked={!keepStep} onCheckedChange={(on) => setKeepStep(on !== true)} />
                  <label htmlFor={`${ids}-step`} className="min-w-0 cursor-pointer">{x.step(steps.map((r) => r.id).join(", "))}</label>
                </div>
              )}
              {over && <p role="status" className="font-medium">{x.over(over, MAX_INTAKE_RULES)}</p>}
            </>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>{x.cancel}</Button>
          <Button type="button" disabled={same} onClick={apply}>{there ? x.update : x.apply}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
