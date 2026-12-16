import { Eye } from "lucide-react";
import { useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";

/** In the project's top bar while someone else has it open: who, and Edit anyway (their computer was left on, or crashed). */
export function ReadOnlyBadge({ by, onEdit }: { by: string; onEdit: () => Promise<void> }) {
  const { t } = useI18n();
  const p = t.workspace.project;
  const [asking, setAsking] = useState(false);
  return (
    <div role="status" className="flex h-9 min-w-0 shrink items-center gap-1 rounded-md border border-dashed border-faint pr-1 pl-2.5 text-sm">
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="flex min-w-0 items-center gap-1.5" tabIndex={0}><Eye aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" /><span className="truncate">{p.readOnly(by)}</span></span>
        </TooltipTrigger>
        <TooltipContent className="max-w-72">{p.hint}</TooltipContent>
      </Tooltip>
      <Button variant="ghost" size="sm" className="h-7 shrink-0" onClick={() => setAsking(true)}>{p.edit}</Button>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{p.editTitle}</AlertDialogTitle>
            <AlertDialogDescription>{p.editHint(by)}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.workspace.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void onEdit()}>{p.edit}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
