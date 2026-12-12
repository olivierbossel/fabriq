import type { Build, CompanyProfile, Design } from "@timbr/engine";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";
import { groupModel, groupsOf, ruleText } from "./groups";

/**
 * The fittings to order and fit, in Build's inspector (the Hardware tab): per role its model and total, then each piece
 * with its count, "rule N" where it was changed. The whole unit, or one cabinet when the 2D view shows one. Read only:
 * models and counts are chosen in Design and in the Hardware step.
 */
export function HardwareSummary({ build, design, profile, cabinetId }: {
  build: Build;
  design: Design;
  profile: CompanyProfile;
  /** One cabinet's fittings; all of them when null. */
  cabinetId: string | null;
}) {
  const { t } = useI18n();
  const h = t.hw;
  const groups = useMemo(
    () => groupsOf(t, cabinetId === null ? build.hardware : build.hardware.filter((l) => l.cabinetId === cabinetId), design, build.cabinets),
    [t, build.hardware, build.cabinets, design, cabinetId],
  );
  if (groups.length === 0) {
    return <p className="px-6 py-4 text-xs text-muted-foreground">{h.emptyHint}</p>;
  }
  const total = groups.reduce((n, g) => n + g.quantity, 0);
  return (
    <div className="grid gap-4 px-6 py-4">
      <p className="text-xs text-muted-foreground">{h.pieces(total)}</p>
      {groups.map((g) => (
        <section key={g.key} aria-label={h.roles[g.key]} className="grid gap-1">
          <div className="flex items-baseline gap-2">
            <Tooltip>
              <TooltipTrigger asChild><h3 className="shrink-0 text-sm font-medium">{h.roles[g.key]}</h3></TooltipTrigger>
              <TooltipContent className="max-w-xs">{ruleText(t, profile, g.key)}</TooltipContent>
            </Tooltip>
            <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{groupModel(t, profile, g)}</span>
            <span className="shrink-0 text-sm font-medium tabular-nums">{h.quantity(g.quantity)}</span>
          </div>
          <ul className="grid">
            {g.pieces.map((p) => (
              <li key={p.source} className="flex h-7 items-center gap-2 pl-3 text-xs text-muted-foreground">
                <span className="min-w-0 flex-1 truncate">{p.label}</span>
                {p.rule !== undefined && p.rule !== p.quantity && (
                  <Tooltip>
                    <TooltipTrigger asChild><Badge variant="outline" className="shrink-0 text-2xs">{h.rule(p.rule)}</Badge></TooltipTrigger>
                    <TooltipContent>{h.ruleHint}</TooltipContent>
                  </Tooltip>
                )}
                <span className="shrink-0 tabular-nums">{p.quantity}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
