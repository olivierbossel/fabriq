import { packRules, tokenText, type TokenValue } from "@timbr/ai";
import { TOKEN_KEY, tokensIn, type IntakeTokenInput } from "@timbr/engine";
import { FolderInput, FolderPlus, Plus, RotateCcw, Search, Trash2, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { addTokenGroup, freeTokenKey, moveToken, removeToken, removeTokenGroup, renameToken, renameTokenGroup, rulesUsing, setBuiltinToken, tokenGroupsOf, tokensOf } from "../../lib/intake-rules";
import { packTexts, setPackValue } from "../../lib/rule-packs";
import { SelectField, TextField } from "../Field";
import { useEditing } from "./editing";
import { Num } from "./fields";
import { ListAction, RowActions } from "./ItemTable";
import { TokenMarks, useTokens } from "./TokenTextarea";

type Unit = "mm" | "°" | "%" | "text";
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const longText = (v: TokenValue) => !v.unit && String(v.value).length > 12;

/**
 * Settings › Values (DESIGN.md: Values): the named values rules refer to as `{key}`. Built-in values are the AI's
 * industry defaults (standard from the industry or the size grid; changing one changes the defaults and the rules
 * using it; Reset brings the standard back). Those of a pack are the same, for its rules. The workshop's own values are created, renamed, changed and deleted here;
 * deleting one that rules use asks first and writes its value into those rules.
 */
export function ValuesSection() {
  const { t } = useI18n();
  const tv = t.profileEditor.values;
  const { profile, edit, readOnly } = useEditing();
  const { values, label, groups } = useTokens(profile);
  const own = tokensOf(profile);
  const [query, setQuery] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  /** Values just added whose key still follows their name. */
  const [autoKey, setAutoKey] = useState<ReadonlySet<string>>(new Set());
  /** The row of the value just added, whose name field takes the focus. */
  const [fresh, setFresh] = useState<number | null>(null);
  /** The group just added, whose name field takes the focus. */
  const [freshGroup, setFreshGroup] = useState<string | null>(null);

  const ofPacks = useMemo(() => packRules(profile as never, packTexts(t)), [profile, t]);
  /** The rules naming a value: the workshop's own, then those of the packs. */
  const rules = (key: string) => [...rulesUsing(profile, key), ...ofPacks.filter((r) => tokensIn(r.text).includes(key)).map((rule) => ({ rule }))];
  const shown = useMemo(() => {
    const q = norm(query.trim());
    return [...values.values()].filter((v) => !q || norm(`${label(v.key)} ${v.key}`).includes(q));
  }, [values, query, label]);

  /** A new value of the workshop's own, in `group` when given, else in its usual group ("custom", or none once removed). */
  const add = (group?: string) => {
    const key = freeTokenKey(profile, tv.newKey);
    const inGroup = group && group !== "custom" ? { group } : {};
    edit((p) => ({ ...p, intakeTokens: [...tokensOf(p), { key, label: "", value: 0, unit: "mm", ...inGroup }] }));
    setAutoKey((s) => new Set(s).add(key));
    setFresh(own.length);
    setQuery("");
  };
  const updateOwn = (key: string, patch: Partial<IntakeTokenInput>) =>
    edit((p) => ({ ...p, intakeTokens: tokensOf(p).map((x) => (x.key === key ? { ...x, ...patch } : x)) }));
  const setLabel = (key: string, text: string) => {
    if (!autoKey.has(key)) return updateOwn(key, { label: text });
    // While the key follows the name, renaming the value renames its key (and the rules using it).
    edit((p) => {
      const others = { ...p, intakeTokens: tokensOf(p).filter((x) => x.key !== key) };
      const next = text.trim() ? freeTokenKey(others, text) : key;
      const renamed = next === key ? p : renameToken(p, key, next);
      if (next !== key) setAutoKey((s) => { const n = new Set(s); n.delete(key); n.add(next); return n; });
      return { ...renamed, intakeTokens: tokensOf(renamed).map((x) => (x.key === next ? { ...x, label: text } : x)) };
    });
  };
  const setKey = (key: string, next: string) => {
    setAutoKey((s) => { const n = new Set(s); n.delete(key); return n; });
    if (next !== key && TOKEN_KEY.test(next) && !values.has(next)) edit((p) => renameToken(p, key, next));
  };
  const setUnit = (v: TokenValue, unit: Unit) => {
    if (unit === "text") updateOwn(v.key, { unit: undefined, value: String(v.value === 0 ? "" : v.value) || "—" });
    else updateOwn(v.key, { unit, value: typeof v.value === "number" ? v.value : Number.parseFloat(String(v.value)) || 0 });
  };
  const remove = (key: string) => {
    const before = tokensOf(profile);
    const used = rules(key).length;
    if (used) return setRemoving(key);
    edit((p) => removeToken(p, key));
    toast.success(tv.removed(`{${key}}`), { action: { label: tv.undo, onClick: () => edit((p) => ({ ...p, intakeTokens: before })) } });
  };

  const addGroup = () => {
    const r = addTokenGroup(profile, tv.newGroup);
    edit(() => r.profile);
    setFreshGroup(r.id);
    setQuery("");
  };
  // Removing a group only moves its values back where they were: an undo is enough.
  const removeGroup = (id: string, name: string) => {
    const before = { intakeTokens: tokensOf(profile), intakeTokenGroups: tokenGroupsOf(profile) };
    edit((p) => removeTokenGroup(p, id));
    toast.success(tv.groupRemoved(name), { action: { label: tv.undo, onClick: () => edit((p) => ({ ...p, ...before })) } });
  };
  const moveMenu = (v: TokenValue) => readOnly ? null : (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon-xs" aria-label={`${tv.moveTo} · ${v.key}`} className="text-muted-foreground hover:text-foreground">
              <FolderInput />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{tv.moveTo}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuLabel className="text-xs text-muted-foreground">{tv.moveTo}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={v.group} onValueChange={(g) => edit((p) => moveToken(p, v.key, g))}>
          {groups.filter((g) => g.own).map((g) => <DropdownMenuRadioItem key={g.id} value={g.id}>{g.name}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const removingUses = removing ? rules(removing) : [];
  const removingValue = removing ? values.get(removing) : undefined;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label={tv.search} placeholder={tv.search} value={query} onChange={(e) => setQuery(e.target.value)} className="pl-8" />
        </div>
        {!readOnly && <ListAction icon={<Plus />} label={tv.add} onClick={() => add()} />}
        {!readOnly && <ListAction icon={<FolderPlus />} label={tv.addGroup} onClick={addGroup} />}
      </div>

      {groups.map((g) => {
        const items = shown.filter((v) => v.group === g.id);
        // Empty groups show only when not searching, to be filled; "ungrouped" only when it has values.
        if (!items.length && (query || !g.own)) return null;
        const groupLabel = tokenGroupsOf(profile).find((x) => x.id === g.id)?.label;
        return (
          <section key={g.id} className="grid gap-1.5" aria-label={g.name}>
            {g.own ? (
              <div className="flex items-center gap-1">
                {/* A starting group not renamed shows its usual name as the placeholder; left blank, it takes it again. */}
                <Input aria-label={tv.groupName} value={groupLabel ?? ""} placeholder={g.name} readOnly={readOnly} maxLength={60}
                  autoFocus={g.id === freshGroup} onFocus={(e) => g.id === freshGroup && e.currentTarget.select()}
                  aria-invalid={(groupLabel !== undefined && !groupLabel.trim()) || undefined}
                  className="h-7 w-auto max-w-72 min-w-24 border-transparent bg-transparent px-1 text-xs font-medium text-muted-foreground shadow-none field-sizing-content placeholder:text-muted-foreground hover:border-input focus-visible:text-foreground dark:bg-transparent"
                  onChange={(e) => edit((p) => renameTokenGroup(p, g.id, e.target.value))} />
                {!readOnly && (
                  <>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button type="button" variant="ghost" size="icon-xs" aria-label={`${tv.addHere} · ${g.name}`} className="text-muted-foreground hover:text-foreground" onClick={() => add(g.id)}><Plus /></Button>
                      </TooltipTrigger>
                      <TooltipContent>{tv.addHere}</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button type="button" variant="ghost" size="icon-xs" aria-label={`${tv.removeGroup} · ${g.name}`} className="text-muted-foreground hover:text-foreground" onClick={() => removeGroup(g.id, g.name)}><Trash2 /></Button>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-64">{tv.removeGroupHint}</TooltipContent>
                    </Tooltip>
                  </>
                )}
              </div>
            ) : <h3 className="px-1 text-xs font-medium text-muted-foreground">{g.name}</h3>}
            {!items.length && <p className="rounded-lg border border-dashed px-4 py-4 text-sm text-muted-foreground">{tv.emptyGroup}</p>}
            <ul className="grid gap-1.5">
              {items.map((v) => {
                const uses = rules(v.key);
                const i = own.findIndex((x) => x.key === v.key);
                const usedTip = uses.length ? uses.map((u) => u.rule.text).join("\n") : tv.unusedTip;
                const usedBy = (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span tabIndex={0} className="text-2xs tabular-nums text-muted-foreground outline-hidden focus-visible:underline">{tv.usedIn(uses.length)}</span>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-80 whitespace-pre-line">{usedTip}</TooltipContent>
                  </Tooltip>
                );
                const set = (n: number | string) => edit((p) => (v.pack ? setPackValue(p, v.key, n) : setBuiltinToken(p, v.key, n as number)));
                const standard = tokenText({ value: v.standard ?? "", ...(v.unit ? { unit: v.unit } : {}) });
                return v.builtin || v.pack ? (
                  <li key={v.key} className="grid grid-cols-[1fr_9rem_auto] items-center gap-3 rounded-lg border px-3 py-2">
                    <div className="grid min-w-0 gap-0.5">
                      <span className="truncate text-sm text-foreground">{label(v.key)}</span>
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        <span className="font-mono text-2xs text-muted-foreground">{`{${v.key}}`}</span>
                        {usedBy}
                        {v.overridden
                          ? <span className="text-2xs text-faint">{tv.modified(standard)}</span>
                          : <span className="text-2xs text-faint">{tv.standard}</span>}
                      </span>
                    </div>
                    {v.unit
                      ? <Num hideLabel label={label(v.key)} path={`intakeTokens.${i < 0 ? "x" : i}.value`} value={v.value as number} unit="mm" decimals={1}
                          onChange={(n) => n !== undefined && Number.isFinite(n) && set(n)} />
                      : <ListField label={label(v.key)} value={String(v.value)} readOnly={readOnly} onCommit={set} />}
                    <span className="col-start-3 flex w-14 items-center justify-end">
                      {v.overridden && !readOnly && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button type="button" variant="ghost" size="icon-xs" aria-label={`${tv.reset} · ${v.key}`} className="text-muted-foreground hover:text-foreground"
                              onClick={() => set(v.standard!)}>
                              <RotateCcw />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>{tv.resetHint(standard)}</TooltipContent>
                        </Tooltip>
                      )}
                      {v.builtin && moveMenu(v)}
                    </span>
                  </li>
                ) : (
                  // Keyed by position: the key follows the name while typing, and a new React key would drop focus.
                  <li key={`own-${i}`} className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-2 rounded-lg border px-3 py-2 @2xl/section:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_6rem_8rem_auto]">
                    <TextField label={tv.label} hideLabel placeholder={tv.labelPlaceholder} value={own[i]?.label ?? ""} autoFocus={i === fresh}
                      error={own[i]?.label?.trim() ? undefined : t.profileEditor.issue.required} onChange={(text) => setLabel(v.key, text)} />
                    <KeyField value={v.key} taken={(k) => k !== v.key && values.has(k)} onCommit={(k) => setKey(v.key, k)} readOnly={readOnly} />
                    <SelectField label={tv.unit} hideLabel value={v.unit ?? "text"} onChange={(u) => setUnit(v, u as Unit)}
                      choices={[{ value: "mm", label: "mm" }, { value: "°", label: "°" }, { value: "%", label: "%" }, { value: "text", label: tv.text }]} />
                    {v.unit
                      ? <Num hideLabel label={tv.value} path={`intakeTokens.${i}.value`} value={v.value as number} unit={v.unit} decimals={2}
                          onChange={(n) => updateOwn(v.key, { value: n ?? Number.NaN })} />
                      : <TextField label={tv.value} hideLabel value={String(v.value)} onChange={(text) => updateOwn(v.key, { value: text })}
                          // A long text (a list of widths) gets a line of its own.
                          className={cn(longText(v) && "order-last col-span-full")} />}
                    <span className={cn("flex items-center justify-end gap-1 pt-1.5", longText(v) ? "@2xl/section:col-span-2" : "col-span-2 @2xl/section:col-span-1")}>
                      {usedBy}
                      {moveMenu(v)}
                      <RowActions code={v.key} onRemove={() => remove(v.key)} />
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {query && shown.length === 0 && <p className="px-1 text-sm text-muted-foreground">{tv.none}</p>}

      <AlertDialog open={removing !== null} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent className="sm:max-w-lg" onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).querySelector<HTMLElement>("[data-cancel]")?.focus(); }}>
          <AlertDialogHeader>
            <AlertDialogTitle>{tv.removeTitle(`{${removing ?? ""}}`)}</AlertDialogTitle>
            <AlertDialogDescription className="sr-only">{tv.removeWarning(removingUses.length)}</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-3">
            <div role="alert" className="flex gap-2.5 rounded-lg border border-block-border bg-block-soft px-3.5 py-3 text-sm text-block-foreground">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" />
              <div className="grid gap-1">
                <p className="font-semibold">{tv.removeWarning(removingUses.length)}</p>
                <p>{tv.removeExplain(`{${removing ?? ""}}`, removingValue ? tokenText(removingValue) : "")}</p>
              </div>
            </div>
            <ul className="grid max-h-48 gap-1.5 overflow-auto">
              {removingUses.map(({ rule }) => (
                <li key={rule.id} className="rounded-md border px-3 py-2 text-sm">
                  <span className="mr-2 font-mono text-2xs text-muted-foreground">{rule.id}</span>
                  <TokenMarks text={rule.text} values={values} label={label} />
                </li>
              ))}
            </ul>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel data-cancel>{tv.cancel}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { if (removing) edit((p) => removeToken(p, removing)); setRemoving(null); }}>
              {tv.removeConfirm(removingUses.length)}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** A pack's value that is a text (a list of widths), on a line of its own; applied on blur or ↵. Left empty, it stays. */
function ListField({ label, value, readOnly, onCommit }: { label: string; value: string; readOnly: boolean; onCommit: (v: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft?.trim() && draft.trim() !== value) onCommit(draft.trim());
    setDraft(null);
  };
  return (
    <Input aria-label={label} value={draft ?? value} readOnly={readOnly} className="order-last col-span-full" onChange={(e) => setDraft(e.target.value)}
      onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } if (e.key === "Escape" && draft !== null) { e.preventDefault(); e.stopPropagation(); setDraft(null); } }} />
  );
}

/** A value's key, edited as text and applied on blur or ↵ when it is a valid, free key. */
function KeyField({ value, taken, onCommit, readOnly }: { value: string; taken: (k: string) => boolean; onCommit: (k: string) => void; readOnly: boolean }) {
  const { t } = useI18n();
  const tv = t.profileEditor.values;
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? value;
  const problem = !TOKEN_KEY.test(shown) ? tv.keyFormat : taken(shown) ? tv.keyTaken : null;
  const commit = () => {
    if (draft !== null && !problem) onCommit(draft);
    setDraft(null);
  };
  return (
    <div className="grid gap-1">
      <div className="relative">
        <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 font-mono text-xs text-muted-foreground">{"{"}</span>
        <Input aria-label={tv.key} value={shown} readOnly={readOnly} aria-invalid={problem ? true : undefined}
          className={cn("pr-5 pl-5 font-mono text-xs")} spellCheck={false}
          onChange={(e) => setDraft(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_"))}
          onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } if (e.key === "Escape" && draft !== null) { e.preventDefault(); e.stopPropagation(); setDraft(null); } }} />
        <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 font-mono text-xs text-muted-foreground">{"}"}</span>
      </div>
      {problem && draft !== null && <span className="text-xs font-medium text-foreground" role="alert">{problem}</span>}
    </div>
  );
}

