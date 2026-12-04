import { ENGINE_VERSION, sampleSwissWorkshop } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { localCalibrationStore, type CalibrationRunInput } from "./store";

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}
const input = (version: number): CalibrationRunInput => ({
  profileSource: "published", profileVersion: version, engineVersion: ENGINE_VERSION, profileId: sampleSwissWorkshop.id, profileName: sampleSwissWorkshop.name,
  profile: sampleSwissWorkshop, jobs: [], results: [],
});

describe("calibration runs in the browser", () => {
  it("stores runs, lists them newest first and keeps them apart from the caller's objects", async () => {
    let t = 0;
    const store = localCalibrationStore(memory(), () => new Date(Date.UTC(2026, 0, 1, 0, 0, t++)));
    const i = input(1);
    const a = await store.create(i);
    i.profileVersion = 9;
    const b = await store.create(input(2));
    expect(a.profileVersion).toBe(1);
    expect((await store.list()).map((r) => r.id)).toEqual([b.id, a.id]);
    expect((await store.list())[1]).toEqual(a);
  });

  it("deletes a run and checks new ones", async () => {
    const store = localCalibrationStore(memory());
    const a = await store.create(input(1));
    expect(await store.remove(a.id)).toBe(true);
    expect(await store.remove(a.id)).toBe(false);
    expect(await store.list()).toEqual([]);
    await expect(store.create({ ...input(1), profileSource: "x" as never })).rejects.toThrow();
    await expect(store.create({ ...input(1), engineVersion: " " })).rejects.toThrow();
  });

  it("refuses a document from a newer version", async () => {
    const s = memory();
    s.setItem("timbr.calibration", JSON.stringify({ schemaVersion: 99, runs: [] }));
    await expect(localCalibrationStore(s).list()).rejects.toThrow(/newer version/);
  });
});
