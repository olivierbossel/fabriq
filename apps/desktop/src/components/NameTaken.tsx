import { useI18n } from "../i18n";

/** Under a name field: another project has this name, with a way to go to that one. */
export function NameTaken({ id, action, onOpen }: { id: string; action?: string; onOpen: () => void }) {
  const { t } = useI18n();
  return (
    <span className="flex flex-wrap items-center gap-x-2 text-xs font-medium text-foreground">
      <span id={id} role="alert">{t.projects.nameTaken}</span>
      <button type="button" onClick={onOpen} className="rounded-sm underline underline-offset-2 outline-hidden hover:text-primary focus-visible:ring-2 focus-visible:ring-ring">{action ?? t.projects.openTaken}</button>
    </span>
  );
}
