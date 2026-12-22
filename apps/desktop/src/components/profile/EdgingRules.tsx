import { BUILT_IN_EDGING, EDGE_SIDES, edgingRule, type EdgeChoice, type PartRole } from "@timbr/engine";
import { RotateCcw } from "lucide-react";
import { Fragment } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useI18n } from "../../i18n";
import { choiceOf, choiceValue, EDGING_GROUPS, sameChoice, sideFamily } from "../../lib/edge-sides";
import { resetEdgingRule, setEdgingRule } from "../../lib/profile-edit";
import { EdgePicture } from "../edging/EdgePicture";
import { useEditing } from "./editing";
import { Group } from "./fields";
import { ListAction } from "./ItemTable";

/** The band choices of an edge: none, the carcass and front bands (by what they are now), then every band of the profile. */
export function useEdgeChoices() {
  const { t } = useI18n();
  const e = t.edging;
  const { profile } = useEditing();
  const c = profile.construction;
  return [
    { value: "none", label: e.none },
    { value: "carcass", label: e.carcassBand, detail: c.carcassEdgeId },
    { value: "front", label: e.frontBand, detail: c.frontEdgeId },
    ...profile.edgeBands.map((b) => ({ value: choiceValue({ band: b.id }), label: b.id, detail: b.name })),
  ];
}

/** The edge names over each group's columns; each cell also says its own. */
const GROUP_FAMILY = { carcass: "standing", shelves: "lying", fronts: "other", drawers: "other", unit: "other" } as const;

/** The workshop's edging rules: per kind of piece, the band on each of its four edges. */
export function EdgingRules() {
  const { t } = useI18n();
  const e = t.edging;
  const { profile, edit, readOnly } = useEditing();
  const choices = useEdgeChoices();
  const rules = profile.construction.edging ?? {};
  // The profile may be mid-edit; what is shown is the rule as the engine reads it.
  const ruleOf = (role: PartRole) => edgingRule(role, { construction: { ...profile.construction, edging: rules } } as Parameters<typeof edgingRule>[1]);
  return (
    <Group title={e.title} hint={e.hint}>
      <div role="table" aria-label={e.title} className="grid grid-cols-[minmax(8rem,1fr)_repeat(4,minmax(7rem,1fr))_auto] items-center gap-x-2 gap-y-1.5 text-sm">
        {(Object.keys(EDGING_GROUPS) as (keyof typeof EDGING_GROUPS)[]).map((g) => (
          <Fragment key={g}>
            <div role="row" className="contents text-xs font-medium text-muted-foreground">
              <span role="columnheader" className="mt-3 truncate text-foreground">{e.groups[g]}</span>
              {EDGE_SIDES.map((s) => <span role="columnheader" key={s} className="mt-3 truncate px-1">{e.sides[GROUP_FAMILY[g]][s]}</span>)}
              <span className="mt-3" />
            </div>
            {EDGING_GROUPS[g].map((role) => {
              const rule = ruleOf(role);
              const names = e.sides[sideFamily(role)];
              const piece = t.role[role];
              const changed = EDGE_SIDES.some((s) => !sameChoice(rule[s], BUILT_IN_EDGING[role][s]));
              const banded = Object.fromEntries(EDGE_SIDES.map((s) => [s, rule[s] !== "none"])) as Record<(typeof EDGE_SIDES)[number], boolean>;
              const shown = EDGE_SIDES.filter((s) => banded[s]).map((s) => names[s]).join(", ");
              return (
                <div role="row" key={role} aria-label={piece} className="contents">
                  <span role="rowheader" className="flex min-w-0 items-center gap-2">
                    <EdgePicture banded={banded} label={e.piece.picture(piece, shown)} />
                    <span className="truncate">{piece}</span>
                  </span>
                  {EDGE_SIDES.map((s) => (
                    <span role="cell" key={s} className="min-w-0">
                      <Select value={choiceValue(rule[s])} disabled={readOnly}
                        onValueChange={(v) => {
                          const next: EdgeChoice = choiceOf(v);
                          // The built-in choice is stored as nothing: the rule then follows the app's.
                          edit((p) => setEdgingRule(p, role, s, sameChoice(next, BUILT_IN_EDGING[role][s]) ? undefined : next));
                        }}>
                        <SelectTrigger size="sm" aria-label={e.cell(piece, names[s])} className="w-full min-w-0" data-tip={names[s]}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {choices.map((c) => (
                            <SelectItem key={c.value} value={c.value} textValue={c.label}>
                              {c.label}{c.detail && <span className="text-muted-foreground in-data-[slot=select-value]:hidden">{c.detail}</span>}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </span>
                  ))}
                  <span role="cell" className="flex justify-end">
                    {changed && !readOnly && <ListAction icon={<RotateCcw />} label={e.reset} onClick={() => edit((p) => resetEdgingRule(p, role))} />}
                  </span>
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
    </Group>
  );
}
