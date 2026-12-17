import { cabinetOverlaps, meubleDesign, migrateDesign, parseDesign, parseProfile, projectOf, sampleSwissWorkshop, withValueAtPath, type DesignInput, type DesignV1Input } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { localProjectStore, memoryAssetBlobs, type ProjectStore } from "../projects";
import { commitConversion, recordAsset, writeRecord, type CommitDeps } from "./commit";
import { parseRecord, RECORD_MEDIA_TYPE, toCheck, toRecord, withConfirmed } from "./record";
import { conversionReducer as reduce, initialConversion, type ConversionAction, type ConversionState } from "./session";

const profile = parseProfile(sampleSwissWorkshop);
const v1: DesignV1Input = {
  schemaVersion: 1,
  cabinets: [{ id: "c1", name: "Sideboard", width: 1200, height: 800, depth: 450, columns: [{ sections: [{ kind: "drawers", drawers: 3 }] }] }],
};
const d1: DesignInput = migrateDesign(v1);
const DRAWERS = "cabinets.0.columns.0.root.elements.0.count";
const run = (s: ConversionState, ...a: ConversionAction[]) => a.reduce(reduce, s);
const session = run(initialConversion, { type: "reading", started: 0, rework: false },
  { type: "read", design: d1, notes: ["n"], uncertain: ["cabinets.0.depth", DRAWERS], at: 1, model: "m" });
const drawing = (text = "png") => ({ name: "tall-unit.png", mediaType: "image/png", bytes: new TextEncoder().encode(text) });

function setup() {
  const mem = new Map<string, string>();
  const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
  let n = 0;
  const store = localProjectStore(storage, () => new Date(), () => `p${++n}`, memoryAssetBlobs());
  const deps: CommitDeps = { store, save: (id, design) => store.update(id, { design }) };
  return { store, deps };
}

const bookcase: DesignInput = withValueAtPath(d1, "cabinets.0.name", "Bookcase")!;

async function existing(store: ProjectStore) {
  return store.create({ name: "Dupont kitchen", customer: "Dupont", notes: "", design: projectOf(bookcase, "Bookcase") });
}

describe("commitConversion", () => {
  it("adds the version as a new meuble with its drawing and record", async () => {
    const { store, deps } = setup();
    const p = await existing(store);
    const r = await commitConversion(deps, { target: { kind: "add", projectId: p.id }, session, kept: 1, drawing: drawing(), meubleName: "Tall unit", profile });
    const after = (await store.get(p.id))!;
    expect(after.design.meubles.map((m) => m.name)).toEqual(["Bookcase", "Tall unit"]);
    expect(r).toMatchObject({ projectId: p.id, projectName: "Dupont kitchen", meubleName: "Tall unit" });
    const assets = await store.listAssets(p.id);
    expect(assets.map((a) => [a.role, a.meubleId])).toEqual([["source", r.meubleId], ["other", r.meubleId]]);
    expect(after.design.meubles[1]!.sourceAssetSha).toBe(assets[0]!.sha256);
    const rec = parseRecord(await store.readAsset(p.id, recordAsset(assets, r.meubleId)!.sha256));
    expect(rec).toMatchObject({ kept: 1, source: assets[0]!.sha256, fileName: "tall-unit.png" });
  });

  it("creates a new project with the version as its only meuble", async () => {
    const { store, deps } = setup();
    const r = await commitConversion(deps, { target: { kind: "new", name: "tall-unit", customer: "Muller", notes: "" }, session, kept: 1, drawing: drawing(), meubleName: "Tall unit", profile });
    const p = (await store.get(r.projectId))!;
    expect(p).toMatchObject({ name: "tall-unit", customer: "Muller" });
    expect(p.design.meubles).toHaveLength(1);
    expect((await store.listAssets(p.id)).map((a) => a.role)).toEqual(["source", "other"]);
  });

  it("updates a meuble: same count, name and defaults kept, record and drawing replaced", async () => {
    const { store, deps } = setup();
    const p = await existing(store);
    const id = p.design.meubles[0]!.id;
    await commitConversion(deps, { target: { kind: "update", projectId: p.id, meubleId: id }, session, kept: 1, drawing: drawing("a"), meubleName: "x", profile });
    const wider = run(session, { type: "edit", design: withValueAtPath(d1, "cabinets.0.width", 1500)!, at: 2 });
    await commitConversion(deps, { target: { kind: "update", projectId: p.id, meubleId: id }, session: wider, kept: 2, drawing: drawing("b"), meubleName: "x", profile });
    const after = (await store.get(p.id))!;
    expect(after.design.meubles).toHaveLength(1);
    expect(after.design.meubles[0]!.name).toBe("Bookcase");
    expect(meubleDesign(after.design, id).cabinets[0]!.width).toBe(1500);
    const assets = await store.listAssets(p.id);
    expect(assets.filter((a) => a.mediaType === RECORD_MEDIA_TYPE)).toHaveLength(1);
    expect(assets.filter((a) => a.role === "source")).toHaveLength(1);
    expect(parseRecord(await store.readAsset(p.id, recordAsset(assets, id)!.sha256))!.kept).toBe(2);
  });

  it("builds the unit without two cabinets read in the same place, and keeps the reading in the record", async () => {
    const { store, deps } = setup();
    const box = (id: string, height: number, x?: number) => ({ id, width: 600, height, depth: 400, columns: [{ id: "a", root: { id: "r" } }], ...(x === undefined ? {} : { placement: { x, y: 0, z: 1400 } }) });
    const read: DesignInput = { schemaVersion: 2, cabinets: [box("t", 2200), box("b", 800), box("w1", 600, 0), box("w2", 600, 100)] };
    const s = run(initialConversion, { type: "reading", started: 0, rework: false }, { type: "read", design: read, notes: [], uncertain: [], at: 1, model: "m" });
    const r = await commitConversion(deps, { target: { kind: "new", name: "n", customer: "", notes: "" }, session: s, kept: 1, drawing: drawing(), meubleName: "U", profile });
    const built = meubleDesign((await store.get(r.projectId))!.design, r.meubleId);
    expect(cabinetOverlaps(parseDesign(built), profile)).toEqual([]);
    expect(built.cabinets).toHaveLength(4);
    expect([...r.apart.moved, ...r.apart.ended].sort()).toEqual(["w1", "w2"]);
    const rec = parseRecord(await store.readAsset(r.projectId, recordAsset(await store.listAssets(r.projectId), r.meubleId)!.sha256))!;
    expect(JSON.stringify(rec)).toContain('"x":100');
  });

  it("updates a meuble whose trims refer to cabinets the reading does not have", async () => {
    const { store, deps } = setup();
    const p = await existing(store);
    const id = p.design.meubles[0]!.id;
    const m = p.design.meubles[0]!;
    const c10 = { ...m.cabinets[0]!, id: "c10" };
    const withTrim = { ...p.design, meubles: [{ ...m, cabinets: [...m.cabinets, c10], trims: [{ id: "f", kind: "filler" as const, cabinet: "c10", side: "left" as const, width: 40 }] }] };
    await store.update(p.id, { design: withTrim });
    await commitConversion(deps, { target: { kind: "update", projectId: p.id, meubleId: id }, session, kept: 1, drawing: drawing("a"), meubleName: "x", profile });
    const after = (await store.get(p.id))!.design.meubles[0]!;
    expect(after.cabinets.map((c) => c.id)).toEqual(["c1"]);
    expect(after).not.toHaveProperty("trims");
    expect(after.name).toBe("Bookcase");
  });

  it("removes what it added when storing fails", async () => {
    const { store } = setup();
    const p = await existing(store);
    const deps: CommitDeps = { store, save: async () => { throw new Error("disk full"); } };
    await expect(commitConversion(deps, { target: { kind: "add", projectId: p.id }, session, kept: 1, drawing: drawing(), meubleName: "T", profile })).rejects.toThrow("disk full");
    expect(await store.listAssets(p.id)).toEqual([]);
    expect((await store.get(p.id))!.design.meubles).toHaveLength(1);

    await expect(commitConversion(deps, { target: { kind: "new", name: "n", customer: "", notes: "" }, session, kept: 1, drawing: drawing(), meubleName: "T", profile })).rejects.toThrow();
    expect((await store.list()).map((x) => x.name)).toEqual(["Dupont kitchen"]);
  });

  it("refuses an unknown version or project", async () => {
    const { deps } = setup();
    await expect(commitConversion(deps, { target: { kind: "add", projectId: "nope" }, session, kept: 1, drawing: drawing(), meubleName: "T", profile })).rejects.toThrow();
    await expect(commitConversion(deps, { target: { kind: "new", name: "n", customer: "", notes: "" }, session, kept: 7, drawing: drawing(), meubleName: "T", profile })).rejects.toThrow();
  });
});

describe("values to check", () => {
  const record = toRecord(session, { source: "s", fileName: "f.png", kept: 1 });

  it("are the kept version's guesses not changed since", () => {
    expect(toCheck(record, d1)).toEqual(["cabinets.0.depth", DRAWERS]);
    expect(toCheck(record, withValueAtPath(d1, "cabinets.0.depth", 600)!)).toEqual([DRAWERS]);
  });

  it("confirming removes the mark and is kept in the record", async () => {
    const r = withConfirmed(record, [DRAWERS]);
    expect(toCheck(r, d1)).toEqual(["cabinets.0.depth"]);
    expect(withConfirmed(r, ["other"])).toBe(r);
    const { store } = setup();
    const p = await existing(store);
    const id = p.design.meubles[0]!.id;
    await writeRecord(store, p.id, id, record);
    await writeRecord(store, p.id, id, r);
    const assets = await store.listAssets(p.id);
    expect(assets).toHaveLength(1);
    expect(toCheck(parseRecord(await store.readAsset(p.id, assets[0]!.sha256))!, d1)).toEqual(["cabinets.0.depth"]);
  });
});
