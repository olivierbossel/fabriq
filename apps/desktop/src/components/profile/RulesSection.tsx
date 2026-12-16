import { activeRules, BASE_GROUP, freeRuleId, MAX_INTAKE_RULES, MAX_RULE_LENGTH, type IntakeRuleGroupInput, type IntakeRuleInput } from "@timbr/engine";
import { BookOpenCheck, Braces, ChevronRight, Download, FolderInput, FolderPlus, ListPlus, Plus, Trash2, Upload } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n, type Messages } from "../../i18n";
import {
  addRuleGroup, applyRulesToTokens, groupOfRule, isUnused, loadUsage, mergeRuleGroups, mergeRules, mergeTokens, moveRule, parseRulesFile, parseRulesFileGroups, parseRulesFileTokens,
  removeRuleGroup, renameRuleGroup, reworded, ruleGroupsOf, rulesFile, rulesFileName, rulesOf, rulesToTokens, switchRuleGroup, today, tokensOf,
} from "../../lib/intake-rules";
import { issueAt } from "../../lib/profile-edit";
import { platform } from "../../lib/platform";
import { starterRules } from "../../lib/starter-rules";
import { baseState, sheetOf } from "../../lib/base-rules";
import { Segmented } from "../Field";
import { InfoTip } from "../InfoTip";
import { BaseRulesDialog } from "./BaseRulesDialog";
import { useEditing } from "./editing";
import { ListAction, RowActions } from "./ItemTable";
import { TokenMarks, TokenTextarea, useTokens } from "./TokenTextarea";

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

  const addBlocked = onCount >= MAX_INTAKE_RULES ? pr.full(MAX_INTAKE_RULES) : null;
  const addRule = (group: string | null) => {
    const id = freeRuleId(rules);
    setRules((rs) => [...rs, { id, text: "", enabled: true, created: today(new Date()), ...(group ? { group } : {}) }]);
    setFilter("all");
    if (group) fold(group, false);
    setFresh(id);
  };

  /** The group just added, whose name field takes the focus. */
  const [freshGroup, setFreshGroup] = useState<string | null>(null);
  const addGroup = () => {
    const r = addRuleGroup(profile, pr.groups.fresh);
    edit(() => r.profile);
    setFilter("all");
    setFreshGroup(r.id);
  };
  // Which groups are folded is a view of this computer, not part of the profile.
  const foldKey = `timbr.ruleGroupsFolded.${profile.id}`;
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => {
    try { return new Set((localStorage.getItem(foldKey) ?? "").split(" ").filter(Boolean)); } catch { return new Set(); }
  });
  const fold = (id: string, on: boolean) => {
    const next = new Set(folded);
    if (on) next.add(id); else next.delete(id);
    setFolded(next);
    try { localStorage.setItem(foldKey, [...next].join(" ")); } catch { /* the view is not kept */ }
  };

  // Starter rules not yet in the list (same text), written in the interface language with this profile's values.
  const starters = starterRules(profile, pr.starterTexts);
  const missingStarters = mergeRules(rules, starters).added;
  const addStarters = () => {
    const merged = mergeRules(rules, starters);
    if (merged.added) setRules(() => merged.rules);
    toast.success(pr.starterAdded(merged.added, merged.skipped));
  };

  // The industry rules of the Cuisine Suisse manual, for the profile's size system.
  const base = baseState(profile, t.baseRules);
  const [addingBase, setAddingBase] = useState(false);

  // Numbers in the rules that a value stands for: written as that value once the user has checked each rule.
  const toValues = useMemo(() => rulesToTokens(profile, tokens.label), [profile, tokens.label]);
  // The list is kept as it was opened, so it does not empty while the dialog closes.
  const [review, setReview] = useState<{ changes: typeof toValues; chosen: ReadonlySet<string> }>({ changes: [], chosen: new Set() });
  const [reviewing, setReviewing] = useState(false);
  const openReview = () => { setReview({ changes: toValues, chosen: new Set(toValues.map((c) => c.id)) }); setReviewing(true); };
  const applyValues = () => {
    const chosen = review.changes.filter((c) => review.chosen.has(c.id));
    edit((p) => applyRulesToTokens(p, chosen));
    setReviewing(false);
    toast.success(pr.toValuesDone(chosen.length));
  };

  const doExport = async () => {
    const name = rulesFileName(profile.id);
    try {
      const path = await platform.saveFile(name, rulesFile(rules, tokensOf(profile), ruleGroupsOf(profile)), "application/json");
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
    const g = mergeRuleGroups(ruleGroupsOf(profile), parseRulesFileGroups(text), (x) => ruleGroupName(t, x));
    const merged = mergeRules(rules, incoming.map(({ group, ...r }) => (group && g.ids.has(group) ? { ...r, group: g.ids.get(group)! } : r)));
    const values = mergeTokens(tokensOf(profile), incomingTokens);
    if (merged.added || values.added) edit((p) => ({ ...p, intakeRules: merged.rules, intakeRuleGroups: g.groups, intakeTokens: values.tokens }));
    toast.success(pr.imported(merged.added, merged.skipped), values.added || values.kept ? { description: pr.importedValues(values.added, values.kept) } : undefined);
  };

  const shown = rules.map((r, i) => ({ r, i })).filter(({ r }) =>
    filter === "off" ? r.enabled === false : filter === "unused" ? isUnused(usage[r.id]) : true);

  const groups = ruleGroupsOf(profile);
  const named = (g: (typeof groups)[number]) => ruleGroupName(t, g);
  const blockOf = (id: string | null, name: string) => {
    const inside = rules.filter((r) => groupOfRule(profile, r) === id);
    return { id, name, total: inside.length, on: inside.filter((r) => r.enabled !== false).length, items: shown.filter(({ r }) => groupOfRule(profile, r) === id) };
  };
  // Rules without a group come first: that is where new ones arrive. An empty group shows when not filtering, to be filled.
  const blocks = [blockOf(null, pr.groups.none), ...groups.map((g) => blockOf(g.id, named(g)))]
    .filter((b) => b.items.length > 0 || (b.id !== null && filter === "all"));

  const row = ({ r, i }: { r: IntakeRuleInput; i: number }) => {
    const u = usage[r.id];
    const err = issueAt(issues, `intakeRules.${i}.text`);
    const on = r.enabled !== false;
    return (
      <li key={r.id} className={cn("grid grid-cols-[auto_1fr_auto] items-start gap-3 rounded-lg border px-3 py-2.5", !on && "bg-muted/40")}>
        <Switch className="mt-1.5" checked={on} disabled={readOnly} aria-label={pr.enabled(r.id)} onCheckedChange={(v) => update(i, { enabled: v })} />
        <div className="grid min-w-0 gap-1">
          <TokenTextarea ariaLabel={pr.text(r.id)} value={r.text} readOnly={readOnly} maxLength={MAX_RULE_LENGTH} placeholder={pr.placeholder}
            autoFocus={r.id === fresh} values={tokens.values} label={tokens.label} groups={tokens.groups} invalid={!!err} className={cn(!on && "text-muted-foreground")}
            onChange={(text) => update(i, reworded(r, text))}
            footer={err && err.code !== "unknown_token" ? <span className="text-xs font-medium text-foreground" role="alert">{pr.textRequired}</span> : null} />
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-muted-foreground">
            <span className="font-mono">{r.id}</span>
            {r.source ? <span className="truncate">{pr.from(r.source.fileName, r.source.version)}</span> : <span>{r.base ? t.baseRules.source(sheetOf(r.base, profile.dimensionSystem)) : r.starter ? pr.starterLabel : pr.byHand}</span>}
            {r.base && r.changed && <span>{t.baseRules.changed}</span>}
            {r.created && <span>{date.format(new Date(r.created))}</span>}
            <span className="tabular-nums">{u?.uses ? pr.used(u.uses, u.last ? date.format(new Date(u.last)) : "") : pr.neverUsed}</span>
            {isUnused(u) && <Badge variant="outline" className="h-4 px-1.5 text-2xs font-normal">{pr.unusedBadge(u!.seen)}</Badge>}
          </span>
        </div>
        <span className="flex items-center">
          {!readOnly && groups.length > 0 && (
            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="icon-xs" aria-label={`${pr.groups.moveTo} · ${r.id}`} className="text-muted-foreground hover:text-foreground"><FolderInput /></Button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent>{pr.groups.moveTo}</TooltipContent>
              </Tooltip>
              <DropdownMenuContent align="end" className="min-w-48">
                <DropdownMenuLabel className="text-xs text-muted-foreground">{pr.groups.moveTo}</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={groupOfRule(profile, r) ?? ""} onValueChange={(g) => edit((p) => moveRule(p, r.id, g || null))}>
                  <DropdownMenuRadioItem value="">{pr.groups.none}</DropdownMenuRadioItem>
                  {groups.map((g) => <DropdownMenuRadioItem key={g.id} value={g.id}>{named(g)}</DropdownMenuRadioItem>)}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <RowActions code={r.id} onRemove={() => setRules((rs) => rs.filter((_, k) => k !== i))} />
        </span>
      </li>
    );
  };

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {!readOnly && (
          <ListAction icon={<Plus />} label={pr.add} disabledReason={addBlocked} onClick={() => addRule(null)} />
        )}
        {!readOnly && <ListAction icon={<FolderPlus />} label={pr.groups.add} onClick={addGroup} />}
        {!readOnly && (
          <ListAction icon={<ListPlus />} label={pr.starter} onClick={addStarters}
            disabledReason={missingStarters === 0 ? pr.starterDone : null} />
        )}
        {!readOnly && <InfoTip label={pr.starter}>{pr.starterHint}</InfoTip>}
        {!readOnly && (
          <ListAction icon={<BookOpenCheck />} label={base.present ? t.baseRules.update : t.baseRules.action} onClick={() => setAddingBase(true)} />
        )}
        {!readOnly && <InfoTip label={t.baseRules.title}>{t.baseRules.hint}</InfoTip>}
        {!readOnly && (
          <ListAction icon={<Braces />} label={pr.toValues} onClick={openReview}
            disabledReason={toValues.length ? null : pr.toValuesNone} />
        )}
        {!readOnly && <InfoTip label={pr.toValues}>{pr.toValuesHint}</InfoTip>}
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

      {rules.length === 0 && groups.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{pr.empty}</p>
      ) : blocks.length === 0 ? (
        <p className="px-1 text-sm text-muted-foreground">{pr.noneFiltered}</p>
      ) : (
        <div className="grid gap-4">
          {blocks.map((b) => (
            <RuleGroupBlock key={b.id ?? "none"} id={b.id} name={b.name} plain={groups.length === 0} total={b.total} on={b.on}
              folded={filter === "all" && b.id !== null && folded.has(b.id)} canFold={filter === "all"} fresh={b.id !== null && b.id === freshGroup}
              onFold={(v) => b.id !== null && fold(b.id, v)}
              onAdd={() => addRule(b.id)} addBlocked={addBlocked}>
              {b.items.length > 0 && (
                <ul aria-label={groups.length ? b.name : t.profileEditor.section.rules} className="grid gap-2">{b.items.map(row)}</ul>
              )}
            </RuleGroupBlock>
          ))}
        </div>
      )}
      {addingBase && <BaseRulesDialog onClose={() => setAddingBase(false)} />}
      <AlertDialog open={reviewing} onOpenChange={setReviewing}>
        <AlertDialogContent className="sm:max-w-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{pr.toValuesTitle}</AlertDialogTitle>
            <AlertDialogDescription>{pr.toValuesIntro}</AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="grid max-h-[55vh] gap-1.5 overflow-auto">
            {review.changes.map((c) => {
              const on = review.chosen.has(c.id);
              return (
                <li key={c.id}>
                  <label className="flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2 text-sm has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
                    <Checkbox className="mt-0.5" checked={on} aria-label={pr.toValuesRule(c.id)}
                      onCheckedChange={(v) => setReview((r) => { const n = new Set(r.chosen); if (v === true) n.add(c.id); else n.delete(c.id); return { ...r, chosen: n }; })} />
                    <span className="grid min-w-0 gap-1">
                      <span><span className="mr-2 font-mono text-2xs text-muted-foreground">{c.id}</span><TokenMarks text={c.after} values={tokens.values} label={tokens.label} /></span>
                      <span className="text-xs text-muted-foreground">{c.swaps.map((x) => `${x.from} → {${x.key}}`).join(" · ")}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.profileEditor.values.cancel}</AlertDialogCancel>
            <AlertDialogAction disabled={!review.chosen.size} onClick={applyValues}>{pr.toValuesConfirm(review.chosen.size)}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** A group's name: its own, else the usual name of the group of industry rules. */
export function ruleGroupName(t: Messages, g: IntakeRuleGroupInput): string {
  return g.label?.trim() || (g.id === BASE_GROUP ? t.profileEditor.values.group.base : t.profileEditor.rules.groups.unnamed);
}

/** A group of rules: fold, its name, how many are on, a switch for all of them, add and remove. Without any group, only its rules. */
function RuleGroupBlock({ id, name, plain, total, on, folded, canFold, fresh, onFold, onAdd, addBlocked, children }: {
  id: string | null;
  name: string;
  /** The profile has no group: the list as it is, without a heading. */
  plain: boolean;
  total: number;
  on: number;
  folded: boolean;
  canFold: boolean;
  fresh: boolean;
  onFold: (folded: boolean) => void;
  onAdd: () => void;
  addBlocked: string | null;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const g = t.profileEditor.rules.groups;
  const { profile, edit, readOnly } = useEditing();
  if (plain) return <>{children}</>;
  const count = <span className="px-1 text-2xs tabular-nums text-muted-foreground">{g.on(on, total)}</span>;
  if (id === null) {
    return (
      <section aria-label={name} className="grid gap-1.5">
        <div className="flex h-7 items-center gap-1"><h3 className="px-1 text-xs font-medium text-muted-foreground">{name}</h3>{count}</div>
        {children}
      </section>
    );
  }
  const label = ruleGroupsOf(profile).find((x) => x.id === id)?.label;
  // Removing a group keeps its rules: an undo is enough.
  const remove = () => {
    const before = { intakeRules: rulesOf(profile), intakeRuleGroups: ruleGroupsOf(profile) };
    edit((p) => removeRuleGroup(p, id));
    toast.success(g.removed(name), { action: { label: g.undo, onClick: () => edit((p) => ({ ...p, ...before })) } });
  };
  const icon = (text: string, child: ReactNode, onClick: () => void, tip: string = text, blocked = false) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon-xs" aria-label={`${text} · ${name}`} aria-disabled={blocked || undefined}
          className={cn("text-muted-foreground hover:text-foreground", blocked && "cursor-not-allowed opacity-50")} onClick={blocked ? undefined : onClick}>{child}</Button>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{tip}</TooltipContent>
    </Tooltip>
  );
  return (
    <section aria-label={name} className="grid gap-1.5">
      <div className="flex min-w-0 items-center gap-1">
        {canFold && (
          <Button type="button" variant="ghost" size="icon-xs" aria-expanded={!folded} aria-label={folded ? g.unfold(name) : g.fold(name)}
            className="text-muted-foreground hover:text-foreground" onClick={() => onFold(!folded)}>
            <ChevronRight className={cn("transition-transform motion-reduce:transition-none", !folded && "rotate-90")} />
          </Button>
        )}
        {/* The group of industry rules shows its usual name as the placeholder until renamed. */}
        <Input aria-label={g.name} value={label ?? ""} placeholder={name} readOnly={readOnly} maxLength={60} autoFocus={fresh} onFocus={(e) => fresh && e.currentTarget.select()}
          aria-invalid={(label !== undefined && !label.trim()) || undefined}
          className="h-7 w-auto max-w-72 min-w-16 border-transparent bg-transparent px-1 text-xs font-medium text-muted-foreground shadow-none field-sizing-content placeholder:text-muted-foreground hover:border-input focus-visible:text-foreground dark:bg-transparent"
          onChange={(e) => edit((p) => renameRuleGroup(p, id, e.target.value))} />
        {count}
        {!readOnly && icon(g.addHere, <Plus />, onAdd, addBlocked ?? g.addHere, !!addBlocked)}
        {!readOnly && icon(g.remove, <Trash2 />, remove, g.removeHint)}
        {total > 0 && <Switch size="sm" className="ml-auto mr-1" checked={on > 0} disabled={readOnly} aria-label={g.use(name)} onCheckedChange={(v) => edit((p) => switchRuleGroup(p, id, v))} />}
      </div>
      {!folded && (total === 0 ? <p className="rounded-lg border border-dashed px-4 py-4 text-sm text-muted-foreground">{g.empty}</p> : children)}
    </section>
  );
}
