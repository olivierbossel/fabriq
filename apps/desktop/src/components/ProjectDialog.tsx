import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { InfoTip } from "./InfoTip";
import { useI18n } from "../i18n";

export interface Details {
  name: string;
  customer: string;
  notes: string;
}

/**
 * A project's name, customer and notes in a dialog: creating a project (primary action) or editing one.
 * The name is required; errors from the store are shown in the dialog.
 */
export function ProjectDialog({ open, onOpenChange, title, description, submitLabel, primary, initial, onSubmit }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  submitLabel: string;
  /** Creating a project is the screen's primary action; editing is not. */
  primary?: boolean;
  initial: Details;
  onSubmit: (d: Details) => Promise<void>;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(initial);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();
  useEffect(() => {
    if (open) {
      setDraft(initial);
      setInvalid(false);
      setError(null);
    }
    // Reset when opened, not when the parent re-renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit = async () => {
    if (!draft.name.trim()) return setInvalid(true);
    setBusy(true);
    try {
      await onSubmit(draft);
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" closeLabel={t.shell.close}>
        <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <DialogHeader>
            <div className="flex items-center gap-2">
              <DialogTitle>{title}</DialogTitle>
              {description && <InfoTip label={title}>{description}</InfoTip>}
            </div>
            {description && <DialogDescription className="sr-only">{description}</DialogDescription>}
          </DialogHeader>
          <div className="grid gap-1">
            <Label htmlFor={`${id}-name`}>{t.projects.name}</Label>
            <Input id={`${id}-name`} value={draft.name} autoFocus aria-invalid={invalid || undefined} aria-describedby={invalid ? `${id}-err` : undefined}
              onChange={(e) => { setDraft({ ...draft, name: e.target.value }); if (e.target.value.trim()) setInvalid(false); }} />
            {invalid && <span id={`${id}-err`} className="text-xs font-medium text-foreground" role="alert">{t.projects.nameRequired}</span>}
          </div>
          <div className="grid gap-1">
            <Label htmlFor={`${id}-customer`}>{t.projects.customer}</Label>
            <Input id={`${id}-customer`} value={draft.customer} onChange={(e) => setDraft({ ...draft, customer: e.target.value })} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor={`${id}-notes`}>{t.projects.notes}</Label>
            <Textarea id={`${id}-notes`} rows={3} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
          </div>
          {error && <p className="text-xs font-medium text-foreground" role="alert">{t.projects.error(error)}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t.projects.cancel}</Button>
            <Button type="submit" variant={primary ? "default" : "outline"} disabled={busy}>{submitLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
