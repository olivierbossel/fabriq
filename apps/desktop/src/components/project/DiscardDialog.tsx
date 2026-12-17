import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useI18n } from "../../i18n";

/** Before a project goes back to its last save. */
export function DiscardDialog({ name, open, onClose, onDiscard }: { name: string; open: boolean; onClose: () => void; onDiscard: () => void }) {
  const { t } = useI18n();
  const s = t.files.saving;
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{s.discardTitle}</AlertDialogTitle>
          <AlertDialogDescription>{s.discardText(name)}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t.projects.cancel}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDiscard}>{s.discardConfirm}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
