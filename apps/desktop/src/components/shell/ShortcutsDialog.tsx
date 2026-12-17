import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useI18n } from "../../i18n";
import { useShortcutStore, type ActiveShortcut, type Scope, type ShortcutGroup } from "../../lib/shortcuts";
import { Keys } from "./Keys";

const SCOPES: readonly Scope[] = ["tool", "overlay", "step", "screen", "global"];
const GROUPS: readonly ShortcutGroup[] = ["steps", "view", "selection", "add", "edit", "tools", "render", "file", "goTo", "general"];

/**
 * ⌘?: the shortcuts active now, by scope (this step, this screen, the overlay's tab, everywhere) and group, each with its key caps. What a
 * screen or step does not offer is not listed; commands without a key stay in the command palette.
 */
export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useI18n();
  const k = t.keys;
  const store = useShortcutStore();
  const [query, setQuery] = useState("");
  // Read when the dialog opens: what the screen offered just before.
  const snapshot = useMemo(() => (open ? { list: store.active().filter((s) => s.keys.length > 0), contexts: store.contexts() } : null), [open, store]);
  const q = query.trim().toLowerCase();
  const shown = (snapshot?.list ?? []).filter((s) => !q || s.label.toLowerCase().includes(q) || k.groups[s.group].toLowerCase().includes(q));
  const contexts = snapshot?.contexts ?? {};
  const heading = (contexts.overlay ? [contexts.overlay] : [contexts.screen, contexts.step]).filter(Boolean).join(" › ");

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setQuery(""); }}>
      <DialogContent className="flex max-h-[min(44rem,calc(100vh-4rem))] flex-col gap-4 sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{k.title}{heading && <span className="font-normal text-muted-foreground"> · {heading}</span>}</DialogTitle>
          <DialogDescription>{k.hint}</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={k.filter} aria-label={k.filter} className="pl-9" />
        </div>
        <div className="-mx-6 min-h-0 flex-1 overflow-auto px-6">
          {shown.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">{k.none}</p>
          ) : (
            <div className="grid gap-6 pb-1">
              {SCOPES.map((scope) => {
                const inScope = shown.filter((s) => s.scope === scope);
                if (!inScope.length) return null;
                const title = scope === "global" ? k.scopes.global : contexts[scope] ?? k.scopes[scope];
                return (
                  <section key={scope} aria-label={title} className="grid gap-3">
                    <h3 className="text-base font-semibold">{title}</h3>
                    <div className="gap-x-8 sm:columns-2">
                      {GROUPS.map((g) => <Group key={g} title={k.groups[g]} items={inScope.filter((s) => s.group === g)} />)}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Group({ title, items }: { title: string; items: ActiveShortcut[] }) {
  if (!items.length) return null;
  return (
    <div className="mb-4 grid break-inside-avoid content-start gap-1">
      <h4 className="text-xs font-medium text-muted-foreground">{title}</h4>
      <ul className="grid">
        {items.map((s) => (
          <li key={s.id} className="flex min-h-8 items-center gap-3 border-b border-border-soft py-1 last:border-0">
            <span className="min-w-0 flex-1 truncate" data-tip-cut={s.label}>{s.label}</span>
            <Keys keys={s.keys} />
          </li>
        ))}
      </ul>
    </div>
  );
}
