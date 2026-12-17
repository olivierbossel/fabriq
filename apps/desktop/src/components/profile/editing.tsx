import type { Board, InputIssue } from "@timbr/engine";
import { createContext, useContext } from "react";
import type { Profile } from "../../lib/profile-edit";
import type { Made } from "../../lib/history-store";
import { Chip } from "../Chip";
import type { Choice } from "../Field";

/** What every field of the profile editor needs: the profile shown, its problems and how to change it. */
export interface ProfileEditing {
  profile: Profile;
  issues: InputIssue[];
  /** Applies a pure edit to the profile being edited; what was recorded, for a message that offers to undo it. Never called while read-only. */
  edit: (f: (p: Profile) => Profile) => Made | null;
  readOnly: boolean;
  currency: string;
}

export const EditingContext = createContext<ProfileEditing | null>(null);

export function useEditing(): ProfileEditing {
  const ctx = useContext(EditingContext);
  if (!ctx) throw new Error("useEditing outside the profile editor");
  return ctx;
}

/** Choices of a kind enum from its translated names. */
export const kindChoices = (names: Record<string, string>, values: readonly string[]): Choice[] =>
  values.map((v) => ({ value: v, label: names[v] ?? v }));

/** Board choices with their decor chip. */
export const boardChoices = (boards: ReadonlyArray<Pick<Board, "id" | "name" | "thickness" | "color" | "finish">>): Choice[] =>
  boards.map((b) => ({ value: b.id, label: `${b.id} · ${b.name}`, before: <Chip color={b.color} textureId={b.finish?.textureId} /> }));
