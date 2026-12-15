import { activeRules, freeRuleId, MAX_INTAKE_RULES, MAX_RULE_LENGTH, type IntakeRuleInput } from "@timbr/engine";
import { Download, ListPlus, Plus, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { isUnused, loadUsage, mergeRules, mergeTokens, parseRulesFile, parseRulesFileTokens, rulesFile, rulesFileName, tokensOf } from "../../lib/intake-rules";
import { issueAt } from "../../lib/profile-edit";
import { platform } from "../../lib/platform";
import { starterRules } from "../../lib/starter-rules";
import { Segmented } from "../Field";
import { InfoTip } from "../InfoTip";
import { useEditing } from "./editing";
import { ListAction, RowActions } from "./ItemTable";
import { TokenTextarea, useTokens } from "./TokenTextarea";

type Filter = "all" | "unused" | "off";

/**
 * Settings › Drawing rules (DESIGN.md: Drawing rules): the rules the AI follows when it reads a drawing, kept from
 * conversions or written here. Each can be turned off, reworded or removed; the list goes to and comes from a rules
 * file. How often a rule was followed is counted on this computer.
 */
export function RulesSection() {
  const { t, intl } = useI18n();
  const pr = t.profileEditor.rules;
  const { profile, edit, readOnly, issues } = useEditing();
  const rules: IntakeRuleInput[] = (profile as { intakeRules?: IntakeRuleInput[] }).intakeRules ?? [];
  const usage = useMemo(() => loadUsage(profile.id), [profile.id]);
  const tokens = useTokens(profile);
  const [filter, setFilter] = useState<Filter>("all");
  const fileInput = useRef<HTMLInputElement>(null);
  /** The rule just added, whose field takes the focus. */
  const [fresh, setFresh] = useState<string | null>(null);
  const date = new Intl.DateTimeFormat(intl, { day: "numeric", month: "short", year: "numeric" });
  const active = activeRules(rules).length;
  const onCount = rules.filter((r) => r.enabled !== false).length;

  const setRules = (f: (rules: IntakeRuleInput[]) => IntakeRuleInput[]) => edit((p) => ({ ...p, intakeRules: f((p as { intakeRules?: IntakeRuleInput[] }).intakeRules ?? []) }));
  const update = (i: number, patch: Partial<IntakeRuleInput>) => setRules((rs) => rs.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  // Starter rules not yet in the list (same text), written in the interface language with this profile's values.
  const starters = starterRules(profile, pr.starterTexts);
  const missingStarters = mergeRules(rules, starters).added;
  const addStarters = () => {
    const merged = mergeRules(rules, starters);
    if (merged.added) setRules(() => merged.rules);
    toast.success(pr.starterAdded(merged.added, merged.skipped));
  };

  const doExport = async () => {
    const name = rulesFileName(profile.id);
    try {
      const path = await platform.saveFile(name, rulesFile(rules, tokensOf(profile)), "application/json");
      if (path) toast.success(pr.exported(path), { action: { label: t.profileEditor.showInFolder, onClick: () => void platform.revealFile(path) } });
      else toast.success(pr.downloaded(name));
    } catch (e) {
      toast.error(pr.exportError(e instanceof Error ? e.message : String(e)));
    }
  };
  const onFile = async (file: File) => {
    const text = await file.text();
    const incoming = parseRulesFile(text);
    const incomingTokens = parseRulesFileTokens(text) ?? [];
    if (!incoming) {
      toast.error(pr.notRulesFile(file.name));
      return;
    }
    const merged = mergeRules(rules, incoming);
    const values = mergeTokens(tokensOf(profile), incomingTokens);
    if (merged.added || values.added) edit((p) => ({ ...p, intakeRules: merged.rules, intakeTokens: values.tokens }));
    toast.success(pr.imported(merged.added, merged.skipped), values.added || values.kept ? { description: pr.importedValues(values.added, values.kept) } : undefined);
  };

  const shown = rules.map((r, i) => ({ r, i })).filter(({ r }) =>
    filter === "off" ? r.enabled === false : filter === "unused" ? isUnused(usage[r.id]) : true);

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {!readOnly && (
          <ListAction icon={<Plus />} label={pr.add}
            disabledReason={onCount >= MAX_INTAKE_RULES ? pr.full(MAX_INTAKE_RULES) : null}
            onClick={() => {
              const id = freeRuleId(rules);
              setRules((rs) => [...rs, { id, text: "", enabled: true, created: new Date().toISOString().slice(0, 10) }]);
              setFilter("all");
              setFresh(id);
            }} />
        )}
        {!readOnly && (
          <ListAction icon={<ListPlus />} label={pr.starter} onClick={addStarters}
            disabledReason={missingStarters === 0 ? pr.starterDone : null} />
        )}
        {!readOnly && <InfoTip label={pr.starter}>{pr.starterHint}</InfoTip>}
        {!readOnly && <ListAction icon={<Upload />} label={pr.importFile} onClick={() => fileInput.current?.click()} />}
        <ListAction icon={<Download />} label={pr.exportFile} disabledReason={rules.length ? null : pr.nothingToExport} onClick={() => void doExport()} />
        <input ref={fileInput} type="file" accept="application/json,.json" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void onFile(f); }} />
        <span className={cn("ml-auto text-xs tabular-nums", onCount > MAX_INTAKE_RULES ? "font-semibold text-foreground" : "text-muted-foreground")}>
          {onCount > MAX_INTAKE_RULES ? pr.over(active, onCount) : pr.count(onCount, MAX_INTAKE_RULES)}
        </span>
        <Segmented<Filter> label={pr.filter} value={filter} onChange={setFilter}
          options={[{ value: "all", label: pr.all }, { value: "unused", label: pr.unused, title: pr.unusedHint }, { value: "off", label: pr.off }]} />
      </div>

      {rules.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{pr.empty}</p>
      ) : shown.length === 0 ? (
        <p className="px-1 text-sm text-muted-foreground">{pr.noneFiltered}</p>
      ) : (
        <ul aria-label={t.profileEditor.section.rules} className="grid gap-2">
          {shown.map(({ r, i }) => {
            const u = usage[r.id];
            const err = issueAt(issues, `intakeRules.${i}.text`);
            const on = r.enabled !== false;
            return (
              <li key={r.id} className={cn("grid grid-cols-[auto_1fr_auto] items-start gap-3 rounded-lg border px-3 py-2.5", !on && "bg-muted/40")}>
                <Switch className="mt-1.5" checked={on} disabled={readOnly} aria-label={pr.enabled(r.id)} onCheckedChange={(v) => update(i, { enabled: v })} />
                <div className="grid min-w-0 gap-1">
                  <TokenTextarea ariaLabel={pr.text(r.id)} value={r.text} readOnly={readOnly} maxLength={MAX_RULE_LENGTH} placeholder={pr.placeholder}
                    autoFocus={r.id === fresh} values={tokens.values} label={tokens.label} invalid={!!err} className={cn(!on && "text-muted-foreground")}
                    onChange={(text) => update(i, { text })}
                    footer={err && err.code !== "unknown_token" ? <span className="text-xs font-medium text-foreground" role="alert">{pr.textRequired}</span> : null} />
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-muted-foreground">
                    <span className="font-mono">{r.id}</span>
                    {r.source ? <span className="truncate">{pr.from(r.source.fileName, r.source.version)}</span> : <span>{r.starter ? pr.starterLabel : pr.byHand}</span>}
                    {r.created && <span>{date.format(new Date(r.created))}</span>}
                    <span className="tabular-nums">{u?.uses ? pr.used(u.uses, u.last ? date.format(new Date(u.last)) : "") : pr.neverUsed}</span>
                    {isUnused(u) && <Badge variant="outline" className="h-4 px-1.5 text-2xs font-normal">{pr.unusedBadge(u!.seen)}</Badge>}
                  </span>
                </div>
                <RowActions code={r.id} onRemove={() => setRules((rs) => rs.filter((_, k) => k !== i))} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
