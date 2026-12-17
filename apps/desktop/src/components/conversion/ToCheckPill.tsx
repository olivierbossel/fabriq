import { Check, ListChecks } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useI18n } from "../../i18n";
import { pathText } from "../../lib/labels";
import { InfoTip } from "../InfoTip";
import { Notice, noticeBody } from "../project/Notices";

/**
 * The Design step's count of values still to check from the meuble's conversion (DESIGN.md: Values to check in
 * Design): a dashed notice over the work, which can be closed; it opens the list, each with its confirm control.
 */
export function ToCheckPill({ paths, onConfirm, onClose }: { paths: readonly string[]; onConfirm: (path: string) => void; onClose: () => void }) {
  const { t } = useI18n();
  const d = t.conversion.design;
  if (!paths.length) return null;
  return (
    <Notice onClose={onClose}>
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className={noticeBody}><ListChecks aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />{d.toCheck(paths.length)}</button>
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="grid w-80 gap-2 p-4"
        // The first confirm control takes the focus (not the info tip, which would open its tooltip).
        onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).querySelector<HTMLElement>("[data-confirm]")?.focus(); }}>
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold">{d.toCheck(paths.length)}</h2>
          <InfoTip label={d.toCheck(paths.length)}>{d.toCheckHint}</InfoTip>
        </div>
        <ul className="grid gap-0.5">
          {paths.map((p) => (
            <li key={p} className="flex items-center gap-2 rounded-md py-1 pr-1 pl-0 text-sm">
              <span className="min-w-0 flex-1 truncate" data-tip={pathText(t, p)}>{pathText(t, p) || p}</span>
              <button type="button" data-confirm aria-label={t.editor.confirmGuess(pathText(t, p))} data-tip={t.editor.confirm} onClick={() => onConfirm(p)}
                className="grid size-7 shrink-0 place-items-center rounded-md border border-dashed border-faint text-foreground outline-hidden hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                <Check className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
    </Notice>
  );
}
