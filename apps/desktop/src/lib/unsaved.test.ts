import { projectOf } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../sample-project";
import { localProjectStore } from "./projects";
import { forgetUnsaved, isRecovered, isUnsaved, watched } from "./unsaved";

const storage = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("unsaved changes", () => {
  it("are known as soon as the store has them, whichever screen made them", async () => {
    const s = watched(localProjectStore(storage()));
    const p = await s.create({ name: "Kitchen", customer: "", notes: "", design: projectOf(sampleDesign, "A") });
    expect(isUnsaved(p)).toBe(false);
    const { sha256 } = await s.addAsset(p.id, { name: "a.png", mediaType: "image/png", role: "render", bytes: new Uint8Array([1]) });
    expect(isUnsaved(p)).toBe(true);
    await s.removeAsset(p.id, sha256);
    expect(isUnsaved(p)).toBe(false);
    await s.update(p.id, { design: projectOf(sampleDesign, "B") });
    expect(isUnsaved(p)).toBe(true);
    await s.save(p.id);
    expect(isUnsaved({ ...p, unsaved: true })).toBe(false);
    forgetUnsaved(p.id);
    expect(isUnsaved({ ...p, unsaved: true })).toBe(true);
  });

  it("are recovered when this window did not make them", async () => {
    const disk = storage();
    const before = localProjectStore(disk);
    const a = await before.create({ name: "A", customer: "", notes: "", design: projectOf(sampleDesign, "A") });
    const b = await before.create({ name: "B", customer: "", notes: "", design: projectOf(sampleDesign, "B") });
    await before.update(a.id, { design: projectOf(sampleDesign, "A2") });
    const s = watched(localProjectStore(disk));
    expect(isRecovered((await s.get(a.id))!)).toBe(true);
    await s.update(b.id, { design: projectOf(sampleDesign, "B2") });
    expect(isRecovered((await s.get(b.id))!)).toBe(false);
  });
});
