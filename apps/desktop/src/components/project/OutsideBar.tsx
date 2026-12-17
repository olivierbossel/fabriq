import { ChevronUp, FolderInput, FolderOutput } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";
import { IconButton } from "../shell/TopBar";

/**
 * Under the top bar of a project that is not in the workspace (DESIGN.md: Outside the workspace): what it means, where
 * its file is, and how to add it. It folds to a badge in the bar; it never goes away.
 */
export function OutsideBar({ path, onAdd, onFold }: { path: string; onAdd: () => void; onFold: () => void }) {
  const { t } = useI18n();
  const o = t.files.outside;
  return (
    <section aria-label={o.label} className="flex min-h-11 shrink-0 items-center gap-3 border-b border-warn-border bg-warn-soft py-1 pr-3 pl-5 text-sm text-warn-foreground">
      <FolderOutput aria-hidden="true" className="size-4 shrink-0" />
      <p className="shrink-0 font-medium">{o.text}</p>
      <p className="min-w-0 flex-1 truncate text-xs" data-tip-cut={path}>{path}</p>
      <Button variant="outline" size="sm" className="shrink-0" onClick={onAdd}><FolderInput />{o.add}</Button>
      <IconButton label={o.fold} className="size-8 text-warn-foreground" onClick={onFold}><ChevronUp /></IconButton>
    </section>
  );
}

/** The bar folded, in the top bar; a click shows it again. */
export function OutsideBadge({ path, onShow }: { path: string; onShow: () => void }) {
  const { t } = useI18n();
  const o = t.files.outside;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="outline" aria-label={o.label} onClick={onShow} className="shrink-0 border-warn-border bg-warn-soft text-warn-foreground"><FolderOutput />{o.badge}</Button>
      </TooltipTrigger>
      <TooltipContent className="max-w-72 [overflow-wrap:anywhere]">{o.text}<br />{path}</TooltipContent>
    </Tooltip>
  );
}
