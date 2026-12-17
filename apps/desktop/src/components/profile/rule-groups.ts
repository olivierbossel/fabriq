import type { IntakeRuleGroupInput } from "@timbr/engine";
import { useMemo } from "react";
import type { Messages } from "../../i18n";
import { GENERAL_GROUP, withEveryRuleGrouped } from "../../lib/intake-rules";
import { useEditing } from "./editing";

/** The profile being edited with every rule in a group, and edits that keep it so. */
export function useGroupedRules() {
  const editing = useEditing();
  const profile = useMemo(() => withEveryRuleGrouped(editing.profile), [editing.profile]);
  const edit: typeof editing.edit = (f) => editing.edit((p) => withEveryRuleGrouped(f(withEveryRuleGrouped(p))));
  return { ...editing, profile, edit };
}

/** A group's name: its own, else the usual name of the group new rules go to. */
export function ruleGroupName(t: Messages, g: IntakeRuleGroupInput): string {
  return g.label?.trim() || (g.id === GENERAL_GROUP ? t.profileEditor.rules.groups.general : t.profileEditor.rules.groups.unnamed);
}

/** A pack's own texts; none for one this version of the application does not know. */
export const packText = (t: Messages, id: string) => (t.rulePacks.packs as Record<string, Messages["rulePacks"]["packs"][keyof Messages["rulePacks"]["packs"]] | undefined>)[id];
