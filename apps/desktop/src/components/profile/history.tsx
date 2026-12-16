import { diffProfiles } from "@timbr/engine";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import type { Profile } from "../../lib/profile-edit";
import { changeRows } from "../../lib/profile-labels";

/** Field-level changes from `before` to `after`, as a table: what, before, after. `also`: what else changed, by name. */
export function ChangesView({ before, after, title, empty, also = [] }: { before: Profile | null; after: Profile; title: string; empty: string; also?: string[] }) {
  const { t, intl } = useI18n();
  const pe = t.profileEditor;
  const currency = after.pricing?.costCurrency ?? "";
  const rows = useMemo(() => (before ? changeRows(t, intl, diffProfiles(before, after), currency) : []), [t, intl, before, after, currency]);
  return (
    <div className="grid gap-2">
      <p className="text-xs font-semibold text-muted-foreground">{title}</p>
      {!before || rows.length + also.length === 0 ? (
        <p className="text-muted-foreground">{before ? empty : pe.changes.first}</p>
      ) : (
        <div className="overflow-hidden rounded-lg border">
          <table className="w-full border-collapse">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th scope="col" className="py-1.5 pr-2 pl-3 font-medium">{pe.changes.headWhat}</th>
                <th scope="col" className="px-2 py-1.5 text-right font-medium">{pe.changes.headBefore}</th>
                <th scope="col" className="py-1.5 pr-3 pl-2 text-right font-medium">{pe.changes.headAfter}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-border-soft align-top">
                  <td className="py-1.5 pr-2 pl-3">
                    <span className="mr-1.5">{r.what}</span>
                    {r.kind !== "changed" && <Badge variant="outline" className="px-1.5 py-0 text-2xs font-normal text-muted-foreground">{r.kind === "added" ? pe.changes.added : pe.changes.removed}</Badge>}
                  </td>
                  <td className={cn("px-2 py-1.5 text-right tabular-nums text-muted-foreground", r.kind === "removed" && "line-through")}>{r.before}</td>
                  <td className="py-1.5 pr-3 pl-2 text-right font-medium tabular-nums">{r.after}</td>
                </tr>
              ))}
              {also.map((what) => (
                <tr key={what} className="border-t border-border-soft">
                  <td className="py-1.5 pr-2 pl-3">{what}</td>
                  <td />
                  <td className="py-1.5 pr-3 pl-2 text-right font-medium">{t.workspace.settingChanged}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
