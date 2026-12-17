import { useCallback, useState, type ReactNode } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "../../i18n";

/** A question asked with a promise: `ask` shows it, the answer closes it. One at a time. */
export function useQuestion<Q, A>() {
  const [asked, setAsked] = useState<{ question: Q; answer: (a: A) => void } | null>(null);
  const ask = useCallback((question: Q) => new Promise<A>((resolve) => setAsked({
    question,
    answer: (a) => {
      setAsked(null);
      resolve(a);
    },
  })), []);
  return { asked, ask };
}

/** Yes or no, with the words of the caller. */
export function ConfirmDialog({ title, text, confirm, destructive = false, onAnswer }: { title: string; text: ReactNode; confirm: string; destructive?: boolean; onAnswer: (yes: boolean) => void }) {
  const { t } = useI18n();
  return (
    <AlertDialog open onOpenChange={(o) => !o && onAnswer(false)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t.projects.cancel}</AlertDialogCancel>
          <AlertDialogAction variant={destructive ? "destructive" : "default"} onClick={() => onAnswer(true)}>{confirm}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export interface SameQuestion {
  name: string;
  /** When each was last changed. */
  workspaceAt: string;
  fileAt: string;
  /** Who has the workspace's project open: it cannot be updated then. */
  openedBy: string | null;
  /** The workspace's project has changes still to save, which the file's content replaces. */
  unsaved: boolean;
  /** The other way: work on the file where it is, or add it as a project of its own. */
  other: "separate" | "new";
}
export type SameAnswer = "update" | "other" | "cancel";

/** A file, or a project outside the workspace, that is of a project the workspace has too. */
export function SameProjectDialog({ question: q, onAnswer }: { question: SameQuestion; onAnswer: (a: SameAnswer) => void }) {
  const { t, intl } = useI18n();
  const s = t.files.same;
  const date = (at: string) => new Date(at).toLocaleString(intl, { dateStyle: "medium", timeStyle: "short" });
  const ahead = Date.parse(q.fileAt) - Date.parse(q.workspaceAt);
  const row = (label: string, at: string, newer: boolean) => (
    <div className="flex items-center gap-3 px-3 py-2">
      <dt className="w-36 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-2">{date(at)}{newer && <Badge variant="secondary" className="px-1.5 py-0 text-2xs leading-5">{s.newer}</Badge>}</dd>
    </div>
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onAnswer("cancel")}>
      <DialogContent className="sm:max-w-lg" closeLabel={t.shell.close}>
        <DialogHeader>
          <DialogTitle>{s.title(q.name)}</DialogTitle>
          <DialogDescription>{q.openedBy ? s.busy(q.openedBy) : <>{s.updateHint}{q.unsaved ? ` ${s.replaces}` : ""}</>}</DialogDescription>
        </DialogHeader>
        <dl className="divide-y divide-border-soft rounded-md border text-sm">
          {row(s.inWorkspace, q.workspaceAt, ahead <= -1000)}
          {row(s.file, q.fileAt, ahead >= 1000)}
        </dl>
        {/* One under the other: the labels are long in every language. */}
        <DialogFooter className="sm:flex-col">
          <Button disabled={!!q.openedBy} onClick={() => onAnswer("update")}>{s.update}</Button>
          <Button variant="outline" onClick={() => onAnswer("other")}>{q.other === "separate" ? s.separate : s.addNew}</Button>
          <Button variant="ghost" onClick={() => onAnswer("cancel")}>{t.projects.cancel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
