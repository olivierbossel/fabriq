import { useMemo } from "react";
import { useI18n } from "../../i18n";
import { COUNTED_ROLES, leavesAt, withPieceCount, withRoleModel } from "../../lib/hardware-edit";
import { InfoTip } from "../InfoTip";
import { useEditor } from "../editor/context";
import { groupModel, groupsOf, MAX, pickable, ruleText } from "./groups";
import { CountField, ModelField } from "./HardwareField";

/**
 * The fittings of one cabinet, in Design's side panel (the cabinet's Hardware panel): per role its count and its model
 * for this cabinet only (the furniture's model, with the Default badge, until one is chosen here), and the count of
 * each counted piece (hinges per leaf, feet, wall hangers) with its rule.
 */
export function CabinetHardware({ cabinetId }: { cabinetId: string }) {
  const api = useEditor();
  const { t } = useI18n();
  const h = t.hw;
  const { design, build, profile } = api;
  const groups = useMemo(
    () => groupsOf(t, build.hardware.filter((l) => l.cabinetId === cabinetId), design, build.cabinets),
    [t, build.hardware, build.cabinets, design, cabinetId],
  );
  const cab = design.cabinets.find((c) => c.id === cabinetId);
  if (!cab) return null;
  if (groups.length === 0) return <p className="text-sm text-muted-foreground">{h.emptyHint}</p>;

  return (
    <div className="grid gap-5">
      {groups.map((g) => {
        const count = (
          <>
            <span className="tabular-nums text-foreground">{h.quantity(g.quantity)}</span>
            <InfoTip label={h.roles[g.key]}>{ruleText(t, profile, g.key)}</InfoTip>
          </>
        );
        const role = g.key;
        return (
          <section key={g.key} className="grid gap-2">
            {pickable(role) ? (
              <ModelField role={role} label={h.roles[role]} aside={count} value={cab.hardware?.[role]} inherited={g.ids[0]}
                onChange={(id) => api.apply(withRoleModel(design, role, id, cabinetId))} />
            ) : (
              <div className="grid gap-1.5">
                <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">{h.roles[g.key]}<span className="ml-auto flex items-center gap-1">{count}</span></span>
                <p className="truncate text-sm">{groupModel(t, profile, g)}</p>
              </div>
            )}
            {pickable(role) && COUNTED_ROLES.has(role) && g.pieces.map((p) => {
              // Hinges are counted per leaf (a pair of doors shows the count of one). The label drops the cabinet's name.
              const leaves = /hinge/i.test(role) ? leavesAt(design, p.source) : 1;
              return (
                <CountField key={p.source} label={p.label.split(" · ").slice(1).join(" · ") || p.label} value={p.quantity / leaves} rule={p.rule !== undefined ? p.rule / leaves : undefined}
                  max={MAX[role] ?? 8} onChange={(n) => {
                    const next = withPieceCount(design, role, p.source, n);
                    if (next) api.apply(next);
                  }} />
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
