import { diffProfiles } from "@timbr/engine";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import type { Profile } from "../../lib/profile-edit";
import { changeRows } from "../../lib/profile-labels";
import type { ProfileVersionSummary } from "../../lib/profiles";

/** Field-level changes from `before` to `after`, as a table: what, before, after. */
export function ChangesView({ before, after, title, empty }: { before: Profile | null; after: Profile; title: string; empty: string }) {
  const { t, intl } = useI18n();
  const pe = t.profileEditor;
  const currency = after.pricing?.costCurrency ?? "";
  const rows = useMemo(() => (before ? changeRows(t, intl, diffProfiles(before, after), currency) : []), [t, intl, before, after, currency]);
  return (
    <div className="grid gap-2">
      <p className="text-xs font-semibold text-muted-foreground">{title}</p>
      {!before || rows.length === 0 ? (
        <p className="text-muted-foreground">{before ? empty : pe.changes.first}</p>
      ) : (
        <div className="overflow-hidden rounded-lg border">
          <table className="w-full border-collapse">
            <thead>
              <tr className="text-left text-2xs text-muted-foreground">
                <th scope="col" className="py-1.5 pr-2 pl-3 font-semibold">{pe.changes.headWhat}</th>
                <th scope="col" className="px-2 py-1.5 text-right font-semibold">{pe.changes.headBefore}</th>
                <th scope="col" className="py-1.5 pr-3 pl-2 text-right font-semibold">{pe.changes.headAfter}</th>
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
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Published versions, newest first; a row opens the version read-only. */
export function VersionsView({ versions, current, opened, onOpen }: {
  versions: ProfileVersionSummary[];
  current: number;
  opened: number | null;
  onOpen: (version: number) => void;
}) {
  const { t, intl } = useI18n();
  const pe = t.profileEditor;
  const date = (iso: string) => new Date(iso).toLocaleString(intl, { dateStyle: "medium", timeStyle: "short" });
  return (
    <div className="@container/versions overflow-hidden rounded-lg border">
      <table className="w-full border-collapse">
        <thead>
          <tr className="text-left text-2xs text-muted-foreground">
            <th scope="col" className="py-1.5 pr-2 pl-3 font-semibold">{pe.versions.head.version}</th>
            <th scope="col" className="px-2 py-1.5 font-semibold">{pe.versions.head.date}</th>
            <th scope="col" className="px-2 py-1.5 font-semibold">{pe.versions.head.note}</th>
            <th scope="col" className="hidden py-1.5 pr-3 pl-2 font-semibold @[36rem]/versions:table-cell">{pe.versions.head.name}</th>
          </tr>
        </thead>
        <tbody>
          {versions.map((v) => (
            <tr key={v.version} tabIndex={0} aria-label={pe.versions.open(v.version)} aria-selected={opened === v.version}
              onClick={() => onOpen(v.version)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen(v.version))}
              className={cn("cursor-pointer border-t border-border-soft align-top outline-hidden transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                opened === v.version ? "bg-primary-soft" : "hover:bg-accent")}>
              <td className="py-1.5 pr-2 pl-3 whitespace-nowrap">
                <span className="font-semibold tabular-nums">v{v.version}</span>
                {v.version === current && <Badge variant="count" className="ml-1.5">{pe.versions.current}</Badge>}
              </td>
              <td className="px-2 py-1.5 whitespace-nowrap text-muted-foreground tabular-nums">{date(v.publishedAt)}</td>
              <td className="px-2 py-1.5">{v.note || <span className="text-faint">—</span>}</td>
              <td className="hidden py-1.5 pr-3 pl-2 text-muted-foreground @[36rem]/versions:table-cell">{v.name}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
