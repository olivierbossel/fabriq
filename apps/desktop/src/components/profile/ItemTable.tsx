import { Copy, Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { useEditing } from "./editing";

export interface Column<T> {
  head: string;
  cell: (row: T, index: number) => ReactNode;
  /** Numbers are right-aligned. */
  numeric?: boolean;
  /** Hidden in a narrow section panel (container query). */
  wide?: boolean;
  className?: string;
}

/** A quiet action of a list (Add, Duplicate, Remove), with the reason in a tooltip when it is unavailable. */
export function ListAction({ icon, label, onClick, disabledReason }: { icon: ReactNode; label: string; onClick: () => void; disabledReason?: string | null | undefined }) {
  const button = (
    // A disabled button fires no pointer events: an unavailable action stays focusable and explains why.
    <Button type="button" variant="ghost" size="xs" aria-disabled={disabledReason ? true : undefined}
      className={cn("text-muted-foreground hover:text-foreground", disabledReason && "cursor-not-allowed opacity-50 hover:bg-transparent hover:text-muted-foreground")}
      onClick={disabledReason ? undefined : onClick}>
      {icon}
      {label}
    </Button>
  );
  if (!disabledReason) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent className="max-w-72">{disabledReason}</TooltipContent>
    </Tooltip>
  );
}

/**
 * A list of profile items as a table of their main columns, with the selected item's full form under it
 * (master–detail). Add, Duplicate and Remove act on the selection; Remove may be blocked with a reason.
 */
export function ItemTable<T>({ label, rows, columns, selected, onSelect, codeOf, problemsOf, onAdd, onDuplicate, onRemove, removeBlocked, detail, actions }: {
  label: string;
  rows: readonly T[];
  columns: Column<T>[];
  selected: number;
  onSelect: (i: number) => void;
  codeOf: (row: T) => string;
  problemsOf: (i: number) => number;
  onAdd: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  removeBlocked: string | null;
  detail: ReactNode;
  /** More list actions after Add, Duplicate and Remove. */
  actions?: ReactNode;
}) {
  const { t } = useI18n();
  const { readOnly } = useEditing();
  const pe = t.profileEditor;
  return (
    <div className="@container/items grid gap-5">
      <div className="-mx-3 overflow-hidden">
        {!readOnly && (
          <div className="flex items-center gap-1 px-1 pb-1.5">
            <ListAction icon={<Plus />} label={pe.add} onClick={onAdd} />
            {rows.length > 0 && <ListAction icon={<Copy />} label={pe.duplicate} onClick={onDuplicate} />}
            {rows.length > 0 && <ListAction icon={<Trash2 />} label={pe.remove} onClick={onRemove} disabledReason={removeBlocked} />}
            {actions}
            {removeBlocked && <span className="ml-auto hidden min-w-0 truncate pr-2 text-2xs text-muted-foreground @[36rem]/items:block" data-tip-cut={removeBlocked}>{removeBlocked}</span>}
          </div>
        )}
        {rows.length === 0 ? (
          <p className="px-3 py-2 text-muted-foreground">{pe.noItems}</p>
        ) : (
          <table className="w-full border-collapse" aria-label={label}>
            <thead>
              <tr className="border-b border-border-soft text-left text-xs text-muted-foreground">
                {columns.map((c, k) => (
                  <th key={k} scope="col" className={cn("px-2.5 py-2 font-medium first:pl-3 last:pr-3", c.numeric && "text-right", c.wide && "hidden @[34rem]/items:table-cell", c.className)}>{c.head}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => {
                const problems = problemsOf(i);
                const on = i === selected;
                return (
                  <tr key={i} tabIndex={0} aria-selected={on} aria-label={pe.selectRow(codeOf(row) || String(i + 1))}
                    onClick={() => onSelect(i)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(i); }
                      else if (e.key === "ArrowDown" && i < rows.length - 1) { e.preventDefault(); onSelect(i + 1); (e.currentTarget.nextElementSibling as HTMLElement | null)?.focus(); }
                      else if (e.key === "ArrowUp" && i > 0) { e.preventDefault(); onSelect(i - 1); (e.currentTarget.previousElementSibling as HTMLElement | null)?.focus(); }
                    }}
                    className={cn("cursor-pointer border-t border-border-soft outline-hidden transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                      on ? "bg-primary-soft" : "hover:bg-accent")}>
                    {columns.map((c, k) => (
                      <td key={k} className={cn("px-2.5 py-2.5 first:pl-3 last:pr-3", c.numeric && "text-right tabular-nums", c.wide && "hidden @[34rem]/items:table-cell", c.className)}>
                        {k === 0 ? (
                          <span className="flex min-w-0 items-center gap-1.5">
                            {c.cell(row, i)}
                            {problems > 0 && <span className="shrink-0 rounded-full border border-foreground/40 px-1.5 text-2xs leading-5 font-semibold" data-tip={pe.problemsTitle(problems)}>{problems}</span>}
                          </span>
                        ) : c.cell(row, i)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {rows.length > 0 && detail}
    </div>
  );
}

/** Actions at the end of an inline-edited row: duplicate and remove. */
export function RowActions({ onDuplicate, onRemove, removeBlocked, code }: { onDuplicate?: () => void; onRemove: () => void; removeBlocked?: string | null; code: string }) {
  const { t } = useI18n();
  const { readOnly } = useEditing();
  const pe = t.profileEditor;
  if (readOnly) return null;
  const icon = (label: string, child: ReactNode, onClick: (() => void) | undefined, reason?: string | null) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon-xs" aria-label={`${label} · ${code}`} aria-disabled={reason ? true : undefined}
          className={cn("text-muted-foreground hover:text-foreground", reason && "cursor-not-allowed opacity-50 hover:bg-transparent")}
          onClick={reason ? undefined : onClick}>
          {child}
        </Button>
      </TooltipTrigger>
      <TooltipContent className="max-w-72">{reason ?? label}</TooltipContent>
    </Tooltip>
  );
  return (
    <span className="flex justify-end">
      {onDuplicate && icon(pe.duplicate, <Copy />, onDuplicate)}
      {icon(pe.remove, <Trash2 />, onRemove, removeBlocked)}
    </span>
  );
}
