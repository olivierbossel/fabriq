import { parseProfile, sampleSwissWorkshop, STANDARD_BOARDS } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { en } from "../i18n/en";
import { fr } from "../i18n/fr";
import { boardGroups, boardsForSlot } from "./editor/finish";
import { publishGenericPanels, withGenericPanels } from "./generic-panels";
import { profileProblems } from "./profile-edit";
import { localProfileStore } from "./profiles";

const names = en.panels.types;
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("generic panels in the profile", () => {
  it("adds the ticked ones once, named in the interface's language, and the profile stays valid", () => {
    const all = withGenericPanels(sampleSwissWorkshop, fr.panels.types);
    // HDF-3 is already in the sample's list.
    expect(all.boards).toHaveLength(sampleSwissWorkshop.boards.length + STANDARD_BOARDS.length - 1);
    expect(all.boards.find((b) => b.id === "MEL-19")).toMatchObject({ name: "Aggloméré mélaminé", generic: "melamine", thickness: 19, sheetPrice: 0 });
    expect(all.boards.find((b) => b.id === "HDF-3")).toEqual(sampleSwissWorkshop.boards.find((b) => b.id === "HDF-3"));
    expect(profileProblems(all)).toEqual([]);
    expect(withGenericPanels(all, names)).toBe(all);
    expect(withGenericPanels(sampleSwissWorkshop, names, new Set(["PLY-18"])).boards.slice(sampleSwissWorkshop.boards.length).map((b) => b.id)).toEqual(["PLY-18"]);
    expect(withGenericPanels(sampleSwissWorkshop, names, new Set())).toBe(sampleSwissWorkshop);
  });

  it("puts them in use, and in the edits still waiting", async () => {
    const store = localProfileStore(memory());
    await store.seed(sampleSwissWorkshop, "");
    await store.saveDraft({ ...sampleSwissWorkshop, name: "Edited" }, 1);
    const v = await publishGenericPanels(store, names, new Set(["MEL-19"]));
    expect(v!.version).toBe(2);
    expect((await store.current())!.profile.boards.slice(-1)[0]!.id).toBe("MEL-19");
    const draft = (await store.getDraft())!;
    expect([draft.profile.name, draft.profile.boards.slice(-1)[0]!.id, draft.basedOn]).toEqual(["Edited", "MEL-19", 2]);
    expect(await publishGenericPanels(store, names, new Set(["MEL-19"]))).toBeNull();
  });

  it("come first in the panel picker, by type then thickness", () => {
    const groups = boardGroups(boardsForSlot(parseProfile(withGenericPanels(sampleSwissWorkshop, names)).boards, "front"));
    expect(groups.map((g) => g.kind)).toEqual(["generic", "chipboard", "hdf"]);
    expect(groups[0]!.boards.slice(0, 3).map((b) => b.id)).toEqual(["MEL-8", "MEL-10", "MEL-16"]);
    expect(groups[0]!.boards.some((b) => b.kind === "glass")).toBe(false);
  });
});
