import { packGroup, packNeedsSystem, packRules, RULE_PACKS } from "@timbr/ai";
import { activeRules, freeRuleId, MAX_INTAKE_RULES, MAX_RULE_LENGTH, type IntakeRuleInput } from "@timbr/engine";
import { Braces, ChevronRight, Download, FolderInput, FolderPlus, ListPlus, Plus, Trash2, Upload } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { undoToast } from "../../lib/undo-toast";
import { useI18n } from "../../i18n";
import {
  addRuleGroup, applyRulesToTokens, GENERAL_GROUP, groupAfter, isUnused, loadUsage, mergeRuleGroups, mergeRules, mergeTokens, moveRule, parseRulesFile, parseRulesFileGroups, parseRulesFilePacks, parseRulesFileTokens,
  removeRuleGroup, renameRuleGroup, ruleGroupsOf, rulesFile, rulesFileName, rulesOf, rulesToTokens, switchRuleGroup, today, tokensOf,
} from "../../lib/intake-rules";
import { issueAt } from "../../lib/profile-edit";
import { platform } from "../../lib/platform";
import { adoptPacks, mergePacks, packOf, packsOf, packTexts } from "../../lib/rule-packs";
import { Segmented } from "../Field";
import { InfoTip } from "../InfoTip";
import { PackBlock } from "./PackBlock";
import { PackDialog } from "./PackDialog";
import { packText, ruleGroupName, useGroupedRules } from "./rule-groups";
import { ListAction, RowActions } from "./ItemTable";
import { TokenMarks, TokenTextarea, useTokens } from "./TokenTextarea";

type Filter = "all" | "unused" | "off";
/** The group select showing every group. */
const EVERY = "*";

/**
 * Settings › Drawing rules (DESIGN.md: Drawing rules): the rules the AI follows when it reads a drawing, kept from
 * conversions or written here. Each can be turned off, reworded or removed; the packs applied come after them, and their
 * rules can only be turned off. The list goes to and comes from a rules
 * file. How often a rule was followed is counted on this computer.
 */
export function RulesSection() {
  const { t, intl } = useI18n();
  const pr = t.profileEditor.rules;
  const { profile, edit, readOnly, issues } = useGroupedRules();
  const rules = rulesOf(profile);
  const groups = ruleGroupsOf(profile);
  const named = (g: (typeof groups)[number]) => ruleGroupName(t, g);
  const usage = useMemo(() => loadUsage(profile.id), [profile.id]);
  const tokens = useTokens(profile);
  const [filter, setFilter] = useState<Filter>("all");
  const fileInput = useRef<HTMLInputElement>(null);
  /** The rule just added, whose field takes the focus. */
  const [fresh, setFresh] = useState<string | null>(null);
  const date = new Intl.DateTimeFormat(intl, { day: "numeric", month: "short", year: "numeric" });
  const texts = useMemo(() => packTexts(t), [t]);
  const packs = packsOf(profile);
  const ofPacks = useMemo(() => packRules(profile as never, texts), [profile, texts]);
  const every = [...rules, ...ofPacks];
  const active = activeRules(every).length;
  const onCount = every.filter((r) => r.enabled !== false).length;

  const setRules = (f: (rules: IntakeRuleInput[]) => IntakeRuleInput[]) => edit((p) => ({ ...p, intakeRules: f((p as { intakeRules?: IntakeRuleInput[] }).intakeRules ?? []) }));
  const update = (i: number, patch: Partial<IntakeRuleInput>) => setRules((rs) => rs.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  const addBlocked = onCount >= MAX_INTAKE_RULES ? pr.full(MAX_INTAKE_RULES) : null;
  const addRule = (into: string | null) => {
    const group = into ?? GENERAL_GROUP;
    const id = freeRuleId(rules);
    setRules((rs) => [...rs, { id, text: "", enabled: true, created: today(new Date()), ...(groups.some((g) => g.id === group) ? { group } : {}) }]);
    setFilter("all");
    fold(group, false);
    setFresh(id);
  };

  /** The group just added, whose name field takes the focus. */
  const [freshGroup, setFreshGroup] = useState<string | null>(null);
  const addGroup = () => {
    const r = addRuleGroup(profile, pr.groups.fresh);
    edit(() => r.profile);
    setFilter("all");
    setFreshGroup(r.id);
    if (current) show(r.id);
  };
  // The group shown, or every group: like the folds, a view of this computer.
  const viewKey = `timbr.ruleGroupShown.${profile.id}`;
  const [view, setView] = useState(() => { try { return localStorage.getItem(viewKey) ?? EVERY; } catch { return EVERY; } });
  const show = (id: string) => {
    setView(id);
    try { localStorage.setItem(viewKey, id); } catch { /* the view is not kept */ }
  };
  /** The one pack shown, when it is one. */
  const onlyPack = packs.find((x) => packGroup(x.id) === view)?.id ?? null;
  /** The one group shown; null with every group, a pack, or when that group is gone. */
  const current = groups.some((g) => g.id === view) ? view : null;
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

  /** The pack being applied or changed. */
  const [applying, setApplying] = useState<string | null>(null);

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
      const path = await platform.saveFile(name, rulesFile(rules, tokensOf(profile), ruleGroupsOf(profile), packs), "application/json");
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
    const merged = mergeRules(rules, incoming.map(({ group, ...r }) => {
      const into = (group && g.ids.get(group)) || current;
      return into ? { ...r, group: into } : r;
    }));
    const values = mergeTokens(tokensOf(profile), incomingTokens);
    const withPacks = mergePacks(packs, parseRulesFilePacks(text));
    // A file from before packs were applied holds copies of their rules: read as the pack.
    if (merged.added || values.added || withPacks.length > packs.length) edit((p) => adoptPacks({ ...p, intakeRules: merged.rules, intakeRuleGroups: g.groups, intakeTokens: values.tokens, intakePacks: withPacks } as typeof p));
    if (g.groups.length > groups.length || withPacks.length > packs.length) show(EVERY); // the groups that came are seen
    toast.success(pr.imported(merged.added, merged.skipped), values.added || values.kept ? { description: pr.importedValues(values.added, values.kept) } : undefined);
  };

  const shown = rules.map((r, i) => ({ r, i })).filter(({ r }) =>
    filter === "off" ? r.enabled === false : filter === "unused" ? isUnused(usage[r.id]) : true);

  // An empty group shows when not filtering, to be filled.
  const blocks = groups.filter((g) => !onlyPack && (!current || g.id === current)).map((g) => {
    const inside = rules.filter((r) => r.group === g.id);
    return { id: g.id, name: named(g), total: inside.length, on: inside.filter((r) => r.enabled !== false).length, items: shown.filter(({ r }) => r.group === g.id) };
  }).filter((b) => b.items.length > 0 || filter === "all");
  const packBlocks = packs.filter((x) => (onlyPack ? x.id === onlyPack : !current)).map((x) => {
    const all = ofPacks.filter((r) => r.pack === x.id);
    return { id: x.id, all, rules: all.filter((r) => (filter === "off" ? !r.enabled : filter === "unused" ? isUnused(usage[r.id]) : true)) };
  }).filter((b) => b.rules.length > 0 || filter === "all");
  const canFold = filter === "all" && !current && !onlyPack;

  const used = (id: string) => {
    const u = usage[id];
    return (
      <>
        <span className="tabular-nums">{u?.uses ? pr.used(u.uses, u.last ? date.format(new Date(u.last)) : "") : pr.neverUsed}</span>
        {isUnused(u) && <Badge variant="outline" className="h-4 px-1.5 text-2xs font-normal">{pr.unusedBadge(u!.seen)}</Badge>}
      </>
    );
  };

  const row = ({ r, i }: { r: IntakeRuleInput; i: number }) => {
    const err = issueAt(issues, `intakeRules.${i}.text`);
    const on = r.enabled !== false;
    return (
      <li key={r.id} className={cn("grid grid-cols-[auto_1fr_auto] items-start gap-3 rounded-lg border px-3 py-2.5", !on && "bg-muted/40")}>
        <Switch className="mt-1.5" checked={on} disabled={readOnly} aria-label={pr.enabled(r.id)} onCheckedChange={(v) => update(i, { enabled: v })} />
        <div className="grid min-w-0 gap-1">
          <TokenTextarea ariaLabel={pr.text(r.id)} value={r.text} readOnly={readOnly} maxLength={MAX_RULE_LENGTH} placeholder={pr.placeholder}
            autoFocus={r.id === fresh} values={tokens.values} label={tokens.label} groups={tokens.groups} invalid={!!err} className={cn(!on && "text-muted-foreground")}
            onChange={(text) => update(i, { text })}
            footer={err && err.code !== "unknown_token" ? <span className="text-xs font-medium text-foreground" role="alert">{pr.textRequired}</span> : null} />
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-muted-foreground">
            <span className="font-mono">{r.id}</span>
            {r.source ? <span className="truncate">{pr.from(r.source.fileName, r.source.version)}</span> : <span>{pr.byHand}</span>}
            {r.created && <span>{date.format(new Date(r.created))}</span>}
            {used(r.id)}
          </span>
        </div>
        <span className="flex items-center">
          {!readOnly && groups.length > 1 && (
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
                <DropdownMenuRadioGroup value={r.group ?? ""} onValueChange={(g) => edit((p) => moveRule(p, r.id, g))}>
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
          <ListAction icon={<Plus />} label={pr.add} disabledReason={addBlocked} onClick={() => addRule(current)} />
        )}
        {!readOnly && <ListAction icon={<FolderPlus />} label={pr.groups.add} onClick={addGroup} />}
        {!readOnly && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="xs" className="text-muted-foreground hover:text-foreground"><ListPlus />{t.rulePacks.button}</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="max-w-80">
              {RULE_PACKS.map((pack) => {
                const { id } = pack;
                return (
                  <DropdownMenuItem key={id} className="grid gap-0.5" onSelect={() => setApplying(id)}>
                    <span className="font-medium">{packText(t, id)?.title}</span>
                    <span className="text-xs text-muted-foreground">{packOf(profile, id) ? (packNeedsSystem(pack) ? t.rulePacks.there : t.rulePacks.thereRules) : packText(t, id)?.menu}</span>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {!readOnly && (
          <ListAction icon={<Braces />} label={pr.toValues} onClick={openReview}
            disabledReason={toValues.length ? null : pr.toValuesNone} />
        )}
        {!readOnly && <InfoTip label={pr.toValues}>{pr.toValuesHint}</InfoTip>}
        {!readOnly && <ListAction icon={<Download />} label={pr.importFile} onClick={() => fileInput.current?.click()} />}
        <ListAction icon={<Upload />} label={pr.exportFile} disabledReason={rules.length || packs.length ? null : pr.nothingToExport} onClick={() => void doExport()} />
        <input ref={fileInput} type="file" accept="application/json,.json" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void onFile(f); }} />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {groups.length + packs.length > 0 && (
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            {pr.groups.show}
            <Select value={current || onlyPack ? view : EVERY} onValueChange={show}>
              <SelectTrigger size="sm" aria-label={pr.groups.show} className="max-w-64 text-foreground"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={EVERY}>{pr.groups.every}</SelectItem>
                {groups.map((g) => <SelectItem key={g.id} value={g.id}>{named(g)}</SelectItem>)}
                {packs.map((x) => <SelectItem key={x.id} value={packGroup(x.id)}>{packText(t, x.id)?.title ?? x.id}</SelectItem>)}
              </SelectContent>
            </Select>
          </label>
        )}
        <span className={cn("ml-auto text-xs tabular-nums", onCount > MAX_INTAKE_RULES ? "font-semibold text-foreground" : "text-muted-foreground")}>
          {onCount > MAX_INTAKE_RULES ? pr.over(active, onCount) : pr.count(onCount, MAX_INTAKE_RULES)}
        </span>
        <Segmented<Filter> label={pr.filter} value={filter} onChange={setFilter}
          options={[{ value: "all", label: pr.all }, { value: "unused", label: pr.unused, title: pr.unusedHint }, { value: "off", label: pr.off }]} />
      </div>

      {rules.length === 0 && groups.length === 0 && packs.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{pr.empty}</p>
      ) : blocks.length + packBlocks.length === 0 ? (
        <p className="px-1 text-sm text-muted-foreground">{pr.noneFiltered}</p>
      ) : (
        <div className="grid gap-4">
          {blocks.map((b) => (
            <RuleGroupBlock key={b.id} id={b.id} name={b.name} total={b.total} on={b.on}
              folded={canFold && folded.has(b.id)} canFold={canFold} fresh={b.id === freshGroup}
              onFold={(v) => fold(b.id, v)}
              onAdd={() => addRule(b.id)} addBlocked={addBlocked}>
              {b.items.length > 0 && (
                <ul aria-label={b.name} className="grid gap-2">{b.items.map(row)}</ul>
              )}
            </RuleGroupBlock>
          ))}
          {packBlocks.map((b) => (
            <PackBlock key={b.id} id={b.id} all={b.all} rules={b.rules} values={tokens.values} label={tokens.label} usage={used}
              folded={canFold && folded.has(packGroup(b.id))} canFold={canFold} onFold={(v) => fold(packGroup(b.id), v)} onSystem={() => setApplying(b.id)}
              onCopied={(id) => { setFilter("all"); show(EVERY); fold(GENERAL_GROUP, false); setFresh(id); }} />
          ))}
        </div>
      )}
      {applying && <PackDialog id={applying} onClose={() => setApplying(null)}
        onApplied={(id) => { setFilter("all"); fold(packGroup(id), false); if (current) show(packGroup(id)); }} />}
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

/** A group of rules: fold, its name, how many are on, a switch for all of them, add and remove. */
function RuleGroupBlock({ id, name, total, on, folded, canFold, fresh, onFold, onAdd, addBlocked, children }: {
  id: string;
  name: string;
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
  const { profile, edit, readOnly } = useGroupedRules();
  const count = <span className="px-1 text-2xs tabular-nums text-muted-foreground">{g.on(on, total)}</span>;
  const label = ruleGroupsOf(profile).find((x) => x.id === id)?.label;
  // Removing a group keeps its rules: an undo is enough.
  const after = ruleGroupsOf(profile).find((x) => x.id === groupAfter(profile, id));
  const to = total > 0 && after ? ruleGroupName(t, after) : null;
  const last = total > 0 && !after;
  const remove = () => {
    const made = edit((p) => removeRuleGroup(p, id));
    if (made) undoToast(made, (o) => toast.success(g.removed(name, to), o), g.undo);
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
        {/* The general group shows its usual name as the placeholder until renamed. */}
        <Input aria-label={g.name} value={label ?? ""} placeholder={name} readOnly={readOnly} maxLength={60} autoFocus={fresh} onFocus={(e) => fresh && e.currentTarget.select()}
          aria-invalid={(label !== undefined && !label.trim()) || undefined}
          className="h-7 w-auto max-w-72 min-w-16 border-transparent bg-transparent px-1 text-xs font-medium text-muted-foreground shadow-none field-sizing-content placeholder:text-muted-foreground hover:border-input focus-visible:text-foreground dark:bg-transparent"
          onChange={(e) => edit((p) => renameRuleGroup(p, id, e.target.value))} />
        {count}
        {!readOnly && icon(g.addHere, <Plus />, onAdd, addBlocked ?? g.addHere, !!addBlocked)}
        {!readOnly && icon(g.remove, <Trash2 />, remove, last ? g.only : to ? g.removeHint(to) : g.remove, last)}
        {total > 0 && <Switch size="sm" className="ml-auto mr-1" checked={on > 0} disabled={readOnly} aria-label={g.use(name)} onCheckedChange={(v) => edit((p) => switchRuleGroup(p, id, v))} />}
      </div>
      {!folded && (total === 0 ? <p className="rounded-lg border border-dashed px-4 py-4 text-sm text-muted-foreground">{g.empty}</p> : children)}
    </section>
  );
}
