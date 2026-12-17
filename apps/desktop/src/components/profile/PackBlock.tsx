import type { AppliedPackRule, TokenValue } from "@timbr/ai";
import { ChevronRight, CopyPlus, Lock, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { copyPackRule, markPackSeen, packOf, removePack, switchPack, switchPackRule } from "../../lib/rule-packs";
import { packText, useGroupedRules } from "./rule-groups";
import { RuleReading } from "./TokenTextarea";

/**
 * A pack the workshop applies (DESIGN.md: Rule packs): its rules are read, turned on and off, or copied to the
 * workshop's own to word them differently. They are never edited here, so an update of the pack can bring them all.
 */
export function PackBlock({ id, all, rules, values, label, folded, canFold, onFold, onSystem, onCopied, usage }: {
  id: string;
  /** Every rule of the pack, for the counts; `rules` are those the filter shows. */
  all: readonly AppliedPackRule[];
  rules: readonly AppliedPackRule[];
  values: ReadonlyMap<string, TokenValue>;
  label: (key: string) => string;
  folded: boolean;
  canFold: boolean;
  onFold: (folded: boolean) => void;
  onSystem: () => void;
  onCopied: (id: string) => void;
  /** How often a rule was followed, as the workshop's rules show it. */
  usage: (ruleId: string) => ReactNode;
}) {
  const { t } = useI18n();
  const x = t.rulePacks;
  const g = t.profileEditor.rules.groups;
  const { profile, edit, readOnly } = useGroupedRules();
  const pack = packOf(profile, id);
  const own = packText(t, id);
  if (!pack) return null;
  if (!own) return <p className="rounded-lg border border-dashed px-4 py-4 text-sm text-muted-foreground">{x.unknown(id)}</p>;
  const name = own.title;
  const used = pack.enabled !== false;
  const fresh = all.filter((r) => r.fresh).length;

  const remove = () => {
    const before = profile as { intakePacks?: unknown; intakeRules?: unknown };
    edit((p) => removePack(p, id));
    toast.success(x.removed(name), { action: { label: x.undo, onClick: () => edit((p) => ({ ...p, intakePacks: before.intakePacks, intakeRules: before.intakeRules }) as typeof p) } });
  };
  const copy = (r: AppliedPackRule) => {
    const done = copyPackRule(profile, r);
    edit((p) => copyPackRule(p, r).profile);
    toast.success(x.copied(done.id));
    onCopied(done.id);
  };

  return (
    <section aria-label={name} className="grid gap-1.5">
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        {canFold && (
          <Button type="button" variant="ghost" size="icon-xs" aria-expanded={!folded} aria-label={folded ? g.unfold(name) : g.fold(name)}
            className="text-muted-foreground hover:text-foreground" onClick={() => onFold(!folded)}>
            <ChevronRight className={cn("transition-transform motion-reduce:transition-none", !folded && "rotate-90")} />
          </Button>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <h3 tabIndex={0} className="flex h-7 items-center gap-1.5 rounded-md px-1 text-xs font-medium text-muted-foreground outline-hidden focus-visible:ring-[3px] focus-visible:ring-ring/50">
              {name}<Lock aria-hidden="true" className="size-3" />
            </h3>
          </TooltipTrigger>
          <TooltipContent className="max-w-72">{x.locked}</TooltipContent>
        </Tooltip>
        <span className="px-1 text-2xs tabular-nums text-muted-foreground">{g.on(all.filter((r) => r.enabled).length, all.length)}</span>
        {fresh > 0 && (
          <>
            <Badge className="h-4 px-1.5 text-2xs font-normal">{x.freshCount(fresh)}</Badge>
            {!readOnly && <Button type="button" variant="ghost" size="xs" className="text-muted-foreground hover:text-foreground" onClick={() => edit((p) => markPackSeen(p, id))}>{x.markSeen}</Button>}
          </>
        )}
        {!readOnly && <Button type="button" variant="ghost" size="xs" className="text-muted-foreground hover:text-foreground" onClick={onSystem}>{x.changeSystem}</Button>}
        {!readOnly && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="ghost" size="icon-xs" aria-label={`${x.remove} · ${name}`} className="text-muted-foreground hover:text-foreground" onClick={remove}><Trash2 /></Button>
            </TooltipTrigger>
            <TooltipContent className="max-w-64">{x.remove}. {x.removeHint}</TooltipContent>
          </Tooltip>
        )}
        {all.length > 0 && <Switch size="sm" className="ml-auto mr-1" checked={used} disabled={readOnly} aria-label={g.use(name)} onCheckedChange={(v) => edit((p) => switchPack(p, id, v))} />}
      </div>
      {!folded && (all.length === 0
        ? <p className="rounded-lg border border-dashed px-4 py-4 text-sm text-muted-foreground">{x.noSystem}</p>
        : (
          <ul aria-label={name} className="grid gap-2">
            {rules.map((r) => {
              const on = !pack.off?.[r.key];
              return (
                <li key={r.id} className={cn("grid grid-cols-[auto_1fr_auto] items-start gap-3 rounded-lg border px-3 py-2.5", !r.enabled && "bg-muted/40")}>
                  <Switch className="mt-0.5" checked={on} disabled={readOnly || !used} aria-label={t.profileEditor.rules.enabled(r.id)}
                    onCheckedChange={(v) => edit((p) => switchPackRule(p, id, r.key, v))} />
                  <div className="grid min-w-0 gap-1">
                    <p className={cn("text-sm leading-[1.55]", !r.enabled && "text-muted-foreground")}><RuleReading text={r.text} values={values} label={label} /></p>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-muted-foreground">
                      {r.fresh && (
                        <Tooltip>
                          <TooltipTrigger asChild><Badge tabIndex={0} className="h-4 px-1.5 text-2xs font-normal">{x.fresh}</Badge></TooltipTrigger>
                          <TooltipContent className="max-w-64">{x.freshHint}</TooltipContent>
                        </Tooltip>
                      )}
                      <span>{own.source(r.sheet)}</span>
                      {usage(r.id)}
                    </span>
                  </div>
                  {!readOnly && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button type="button" variant="ghost" size="icon-xs" aria-label={`${x.copy} · ${r.id}`} className="text-muted-foreground hover:text-foreground" onClick={() => copy(r)}><CopyPlus /></Button>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-64">{x.copy}. {x.copyHint}</TooltipContent>
                    </Tooltip>
                  )}
                </li>
              );
            })}
          </ul>
        ))}
    </section>
  );
}
