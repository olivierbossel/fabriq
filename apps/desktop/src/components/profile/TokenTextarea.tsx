import { packGroup, resolveTokens, splitPackKey, UNGROUPED, tokenText, tokenValues, type TokenValue } from "@timbr/ai";
import { DEFAULT_TOKEN_GROUPS, TOKEN_REFERENCE, tokensIn, type IntakePackInput, type IntakeTokenGroupInput, type IntakeTokenInput } from "@timbr/engine";
import { Braces } from "lucide-react";
import { Fragment, useCallback, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n, type Messages } from "../../i18n";
import { packText } from "./rule-groups";

/** A group of values as listed, with its name: one of the profile's groups, a pack's, or "ungrouped" (values whose group is gone). */
export interface TokenGroupView {
  id: string;
  name: string;
  /** One of the profile's groups (renamed and removed in Settings › Values); false for a pack's and "ungrouped". */
  own: boolean;
}

type TokenProfile = {
  dimensionSystem?: string | undefined;
  intakeTokens?: readonly IntakeTokenInput[] | undefined;
  intakeTokenGroups?: readonly IntakeTokenGroupInput[] | undefined;
  intakePacks?: readonly IntakePackInput[] | undefined;
};

/** The values of a profile with their names in the interface language, and the groups they are listed in, in order. */
export function useTokens(profile: TokenProfile) {
  const { t } = useI18n();
  const tv = t.profileEditor.values;
  const values = useMemo(() => tokenValues(profile as never), [profile]);
  const label = useCallback((key: string) => tokenLabel(t, values.get(key), key), [t, values]);
  const groups = useMemo<TokenGroupView[]>(() => [
    ...(profile.intakeTokenGroups ?? DEFAULT_TOKEN_GROUPS).map((g) => ({ id: g.id, name: groupName(tv, g), own: true })),
    ...(profile.intakePacks ?? []).flatMap((x) => { const pack = packText(t, x.id); return pack ? [{ id: packGroup(x.id), name: pack.title, own: false }] : []; }),
    { id: UNGROUPED, name: tv.ungrouped, own: false },
  ], [profile.intakeTokenGroups, profile.intakePacks, t, tv]);
  return { values, label, groups };
}

/** A group's name: its own, else the usual name of a starting group. */
export function groupName(tv: Messages["profileEditor"]["values"], g: IntakeTokenGroupInput): string {
  if (g.label?.trim()) return g.label.trim();
  return g.id in tv.group ? tv.group[g.id as keyof typeof tv.group] : tv.unnamedGroup;
}

export function tokenLabel(t: Messages, v: TokenValue | undefined, key: string): string {
  if (!v) return key;
  const at = v.pack ? splitPackKey(key) : null;
  if (at) return (packText(t, at.pack)?.value as Record<string, string> | undefined)?.[at.key] ?? key;
  return v.builtin ? t.profileEditor.values.builtin[key as keyof Messages["profileEditor"]["values"]["builtin"]] ?? key : v.label ?? key;
}

/** A text cut at its references: every second piece is a key. */
const pieces = (text: string) => text.split(TOKEN_REFERENCE).map((part, i) => (i % 2 ? { key: part, text: `{${part}}` } : { key: null, text: part }));
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** A text with its `{key}` references marked: known ones in Primary Soft, unknown ones underlined. */
export function TokenMarks({ text, values, label }: { text: string; values: ReadonlyMap<string, TokenValue>; label?: (key: string) => string }) {
  return (
    <>
      {pieces(text).map(({ key, text: part }, i) => {
        if (!key) return <Fragment key={i}>{part}</Fragment>;
        const v = values.get(key);
        return (
          <mark key={i} data-tip={v ? `${label?.(key) ?? key} · ${tokenText(v)}` : undefined}
            className={cn("rounded-[3px] text-inherit", v ? "bg-primary-soft" : "bg-transparent underline decoration-dashed decoration-foreground underline-offset-2")}>
            {part}
          </mark>
        );
      })}
    </>
  );
}

/** A rule as the AI reads it: the values in place of their `{key}`, marked, with their name in the tooltip. */
export function RuleReading({ text, values, label }: { text: string; values: ReadonlyMap<string, TokenValue>; label: (key: string) => string }) {
  return (
    <>
      {pieces(text).map(({ key, text: part }, i) => {
        const v = key ? values.get(key) : undefined;
        return v ? <mark key={i} data-tip={`${label(v.key)} · {${v.key}}`} className="rounded-[3px] bg-primary-soft text-inherit">{tokenText(v)}</mark> : <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

/**
 * The text of a rule (DESIGN.md: Values): a textarea over a copy of its text with the `{key}` references marked.
 * Typing "{" opens the list of values, filtered by what is typed after it (↑ ↓ choose, ↵ or Tab inserts, Esc keeps the text); the braces button opens it too and
 * inserts at the cursor. Under the field, the sentence as the AI reads it, and the unknown names.
 */
export function TokenTextarea({ value, onChange, values, label, groups: groupList, ariaLabel, placeholder, readOnly, maxLength, invalid, autoFocus, onKeyDown, className, footer }: {
  value: string;
  onChange: (text: string) => void;
  values: ReadonlyMap<string, TokenValue>;
  label: (key: string) => string;
  /** The groups the list is sorted into (`useTokens`). */
  groups: readonly TokenGroupView[];
  ariaLabel: string;
  placeholder?: string;
  readOnly?: boolean;
  maxLength?: number;
  invalid?: boolean;
  autoFocus?: boolean;
  onKeyDown?: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
  className?: string;
  /** Under the preview (an error message). */
  footer?: ReactNode;
}) {
  const { t } = useI18n();
  const tv = t.profileEditor.values;
  const area = useRef<HTMLTextAreaElement>(null);
  /**
   * Open from a typed "{" at `brace`: the text typed after it filters the list and stays in the field (↑ ↓ ↵ Tab Esc
   * are read there). Open from the button (`brace` null): a search field in the list, the value goes in at `at`.
   */
  const [open, setOpen] = useState<{ brace: number | null; at: number } | null>(null);
  const [search, setSearch] = useState("");
  const [caret, setCaret] = useState(0);
  const [selected, setSelected] = useState("");
  const used = tokensIn(value);
  const unknown = used.filter((k) => !values.has(k));
  const typed = open?.brace != null ? value.slice(open.brace + 1, Math.max(open.brace + 1, caret)) : search;
  const q = norm(typed);
  const groups = groupList
    .map((g) => ({ g, items: [...values.values()].filter((v) => v.group === g.id && (!q || norm(`${label(v.key)} ${v.key}`).includes(q))) }))
    .filter((x) => x.items.length);
  const keys = groups.flatMap((x) => x.items.map((v) => v.key));
  const current = keys.includes(selected) ? selected : (keys[0] ?? "");

  const show = (next: { brace: number | null; at: number }) => {
    setSearch("");
    setSelected("");
    setOpen(next);
  };
  const close = (refocus = true) => {
    setOpen(null);
    if (refocus) requestAnimationFrame(() => area.current?.focus());
  };
  const insert = (key: string) => {
    if (!open) return;
    const start = open.brace ?? open.at;
    // From a typed brace, the brace and what was typed after it are replaced (and a closing brace already there).
    let end = open.brace !== null ? open.brace + 1 + typed.length : open.at;
    if (open.brace !== null && value[end] === "}") end += 1;
    const next = `${value.slice(0, start)}{${key}}${value.slice(end)}`;
    onChange(maxLength ? next.slice(0, maxLength) : next);
    const at = start + key.length + 2;
    setOpen(null);
    requestAnimationFrame(() => {
      area.current?.focus();
      area.current?.setSelectionRange(at, at);
    });
  };
  /** The list opened by a brace follows the cursor: it closes once the cursor leaves the name being typed. */
  const follow = (el: HTMLTextAreaElement) => {
    const at = el.selectionStart;
    setCaret(at);
    if (open?.brace == null) return;
    const name = el.value.slice(open.brace + 1, at);
    if (el.value[open.brace] !== "{" || at <= open.brace || /[\s{}]/.test(name)) setOpen(null);
  };
  const keyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (open?.brace != null) {
      const move = (d: number) => {
        if (!keys.length) return;
        e.preventDefault();
        setSelected(keys[(keys.indexOf(current) + d + keys.length) % keys.length]!);
      };
      if (e.key === "ArrowDown") return move(1);
      if (e.key === "ArrowUp") return move(-1);
      if ((e.key === "Enter" || e.key === "Tab") && !e.shiftKey && current) { e.preventDefault(); return insert(current); }
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return close(false); }
    }
    onKeyDown?.(e);
  };

  const shared = "col-start-1 row-start-1 w-full whitespace-pre-wrap break-words rounded-md border px-3 py-1.5 text-sm leading-[1.55]";
  return (
    <div className={cn("grid min-w-0 gap-1", className)}>
      <Popover open={open !== null} onOpenChange={(o) => !o && close()}>
        <div className="flex items-start gap-1">
          <PopoverAnchor asChild>
            <div className="grid min-w-0 flex-1">
              {/* The copy under the field: same box and type, the text transparent, the references marked. */}
              <div aria-hidden="true" className={cn(shared, "pointer-events-none border-transparent text-transparent")}>
                <TokenMarks text={value} values={values} />{"​"}
              </div>
              <textarea ref={area} aria-label={ariaLabel} value={value} placeholder={placeholder} readOnly={readOnly} maxLength={maxLength} rows={1}
                autoFocus={autoFocus} aria-invalid={invalid || unknown.length > 0 || undefined} spellCheck
                className={cn(shared, "field-sizing-content min-h-9 resize-none border-input bg-transparent shadow-xs outline-none transition-[color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-foreground")}
                onChange={(e) => {
                  const el = e.target;
                  const at = el.selectionStart;
                  onChange(el.value);
                  setCaret(at);
                  // A "{" just typed opens the list; it is replaced by the chosen value.
                  if (!readOnly && el.value.length === value.length + 1 && el.value[at - 1] === "{") show({ brace: at - 1, at });
                  else follow(el);
                }}
                onSelect={(e) => follow(e.currentTarget)}
                onKeyDown={keyDown} />
            </div>
          </PopoverAnchor>
          {!readOnly && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={tv.insert} className="mt-0.5 text-muted-foreground hover:text-foreground"
                  onClick={() => show({ brace: null, at: area.current?.selectionStart ?? value.length })}>
                  <Braces />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{tv.insertHint}</TooltipContent>
            </Tooltip>
          )}
        </div>
        <PopoverContent align="start" className="w-[min(26rem,90vw)] p-0" onOpenAutoFocus={(e) => { if (open?.brace != null) e.preventDefault(); }}
          onCloseAutoFocus={(e) => e.preventDefault()}>
          <Command label={tv.insert} loop shouldFilter={false} value={current} onValueChange={setSelected}>
            {open?.brace == null && (
              <CommandInput autoFocus placeholder={tv.search} value={search} onValueChange={setSearch}
                onKeyDown={(e) => {
                  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
                  if (e.key === "Tab" && current) { e.preventDefault(); insert(current); }
                }} />
            )}
            <CommandList className="max-h-72">
              <CommandEmpty>{tv.none}</CommandEmpty>
              {groups.map(({ g, items }) => (
                <CommandGroup key={g.id} heading={g.name}>
                  {items.map((v) => (
                    <CommandItem key={v.key} value={v.key} onSelect={() => insert(v.key)}>
                      <span className="min-w-0 flex-1 truncate">{label(v.key)}</span>
                      <span className="shrink-0 font-mono text-2xs text-muted-foreground">{`{${v.key}}`}</span>
                      <span className="w-16 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{tokenText(v)}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {used.length > 0 && (
        <span className="text-xs text-muted-foreground">
          <span aria-hidden="true">→ </span><span className="sr-only">{tv.reads} </span>{resolveTokens(value, values)}
        </span>
      )}
      {unknown.length > 0 && <span className="text-xs font-medium text-foreground" role="alert">{tv.unknown(unknown.map((k) => `{${k}}`).join(", "))}</span>}
      {footer}
    </div>
  );
}
