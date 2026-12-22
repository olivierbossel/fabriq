import { THICKNESS_KINDS, type ThicknessKind } from "@timbr/engine";
import { useI18n } from "../../i18n";
import { setThickness } from "../../lib/profile-edit";
import { kindBase, thicknessChoices } from "../../lib/thicknesses";
import type { Choice } from "../Field";
import { useEditing } from "./editing";
import { FieldGrid, Group, Pick } from "./fields";

/**
 * The workshop's thickness of each kind of piece: its board's, or another of the same panel. One the profile has no
 * board for adds the generic panel.
 */
export function Thicknesses() {
  const { t } = useI18n();
  const th = t.thickness;
  const { profile, edit } = useEditing();
  const set = profile.construction.thicknesses ?? {};
  const choicesOf = (kind: ThicknessKind): Choice[] => {
    const base = kindBase(profile, kind);
    if (!base) return [{ value: "", label: "" }];
    return [
      { value: "", label: th.board(base.thickness) },
      ...thicknessChoices(profile, base).filter((c) => c.mm !== base.thickness).map((c) => ({ value: String(c.mm), label: c.adds ? th.adds(c.mm, c.adds) : th.mm(c.mm) })),
    ];
  };
  return (
    <Group title={th.title} hint={th.hint}>
      <div role="group" aria-label={th.title}>
        <FieldGrid min="10rem">
          {THICKNESS_KINDS.map((kind) => (
            <Pick key={kind} path={`construction.thicknesses.${kind}`} label={th.kinds[kind]} value={set[kind] === undefined ? "" : String(set[kind])} choices={choicesOf(kind)}
              onChange={(v) => edit((p) => setThickness(p, kind, v === "" ? undefined : Number(v), t.panels.types))} />
          ))}
        </FieldGrid>
      </div>
    </Group>
  );
}
