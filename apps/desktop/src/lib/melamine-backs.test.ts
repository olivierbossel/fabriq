import { sampleSwissWorkshop } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { HARDBOARD_BACK, MELAMINE_BACK, MELAMINE_BACKS_KEY, publishMelamineBacks, withMelamineBacks } from "./melamine-backs";
import type { ProfileStore, ProfileVersion } from "./profiles";

const names = { melamine: "White melamine", mdf: "MDF", plywood: "Plywood", hdf: "Hardboard", compact: "Compact" };

describe("8 mm melamine backs", () => {
  it("replace the sample's hardboard backs, and only those; drawer bottoms keep it", () => {
    expect(sampleSwissWorkshop.construction.backBoardId).toBe(HARDBOARD_BACK);
    const p = withMelamineBacks(sampleSwissWorkshop, names);
    expect(p.construction.backBoardId).toBe(MELAMINE_BACK);
    expect(p.construction.drawerBottomBoardId).toBe(HARDBOARD_BACK);
    expect(p.boards.find((b) => b.id === MELAMINE_BACK)).toMatchObject({ thickness: 8, name: "White melamine" });
    expect(withMelamineBacks(p, names)).toBe(p);
    const own = { ...sampleSwissWorkshop, construction: { ...sampleSwissWorkshop.construction, backBoardId: "W1000-16" } };
    expect(withMelamineBacks(own, names)).toBe(own);
  });

  it("are put in use once per device, with the edits waiting too", async () => {
    let current: ProfileVersion = { version: 1, profile: sampleSwissWorkshop } as ProfileVersion;
    let draft = { profile: sampleSwissWorkshop, basedOn: 1 };
    const store = {
      current: async () => current,
      getDraft: async () => draft,
      publish: async (profile: ProfileVersion["profile"]) => (current = { ...current, version: current.version + 1, profile }),
      saveDraft: async (profile: ProfileVersion["profile"], basedOn: number) => { draft = { profile, basedOn }; },
    } as unknown as ProfileStore;
    const kept = new Map<string, string>();
    const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
    const v = await publishMelamineBacks(store, names, storage);
    expect(v?.profile.construction.backBoardId).toBe(MELAMINE_BACK);
    expect(draft.profile.construction.backBoardId).toBe(MELAMINE_BACK);
    expect(kept.get(MELAMINE_BACKS_KEY)).toBe("1");
    // A later choice of the hardboard stays.
    current = { ...current, profile: sampleSwissWorkshop };
    expect(await publishMelamineBacks(store, names, storage)).toBeNull();
    expect(current.profile.construction.backBoardId).toBe(HARDBOARD_BACK);
  });
});
