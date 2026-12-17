import { useRef } from "react";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useI18n } from "../../i18n";

export type LeaveAnswer = "save" | "discard" | "cancel";

/** Before leaving a project with unsaved changes. Enter saves, Esc stays. */
export function LeaveDialog({ name, open, invalid, onAnswer }: { name: string; open: boolean; /** The design cannot be saved. */ invalid: boolean; onAnswer: (a: LeaveAnswer) => void }) {
  const { t } = useI18n();
  const s = t.files.saving;
  const save = useRef<HTMLButtonElement>(null);
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && onAnswer("cancel")}>
      <AlertDialogContent onOpenAutoFocus={(e) => {
        if (invalid) return;
        e.preventDefault();
        save.current?.focus();
      }}>
        <AlertDialogHeader>
          <AlertDialogTitle>{s.leaveTitle(name)}</AlertDialogTitle>
          <AlertDialogDescription>{invalid ? s.invalid : s.leaveText}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="ghost" className="sm:mr-auto" onClick={() => onAnswer("discard")}>{s.dontSave}</Button>
          <AlertDialogCancel>{t.projects.cancel}</AlertDialogCancel>
          <Button ref={save} disabled={invalid} onClick={() => onAnswer("save")}>{t.files.save}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
