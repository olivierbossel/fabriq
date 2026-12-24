import { meubleDesign, projectOf, removeMeuble, addMeuble, sampleSwissWorkshop, templateDesign, withMeubleDesign, type Design, type DesignInput, type ProjectDesignInput } from "@timbr/engine";
import { defaultPlacement, defaultScene, sceneSettings, type SceneSettings } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import { de } from "../i18n/de";
import { en } from "../i18n/en";
import { fr } from "../i18n/fr";
import { it as italian } from "../i18n/it";
import { isTarget, labelOf, profileChanges, typingKey } from "./history-labels";
import { changedValues, type Change, type Entry, type HistoryStep } from "./step-history";

const sampleProfile = sampleSwissWorkshop;
const context = (t = en) => ({ t, intl: "en-CH", unitName: (id: string) => `Unit ${id}` });
const entry = (step: HistoryStep, changes: Change[], note?: Entry["note"]): Entry => ({ id: 1, step, changes, key: null, at: 0, undone: false, note });
const base = projectOf(templateDesign("bookcase"), "Shelf unit");
const unit = base.meubles[0]!.id;
/** The name of an edit of the only unit. */
const edited = (edit: (d: Design) => void, before: ProjectDesignInput = base) => {
  const d = structuredClone(meubleDesign(before, unit)) as Design;
  edit(d);
  return labelOf(context(), entry("design", [{ path: ["design"], before, after: withMeubleDesign(before, unit, d as DesignInput) }]));
};

describe("names of the changes of the furniture", () => {
  it("a size of a cabinet, with its value", () => {
    const l = edited((d) => { d.cabinets[0]!.width = 1234; });
    expect(l.text).toMatch(/· Width: 1234 mm$/);
    expect(l.target).toMatchObject({ kind: "piece", unit, cabinet: base.meubles[0]!.cabinets[0]!.id });
  });

  it("a cabinet placed in depth", () => {
    expect(edited((d) => { d.cabinets[0]!.depthPosition = "back"; }).text).toMatch(/· Position in depth/);
  });

  it("the panel of a piece of the unit", () => {
    expect(edited((d) => { d.cabinets[0]!.base = { kind: "plinth", material: { boardId: "W1000-16" } }; }).text).toMatch(/Plinth front · Panel/);
  });

  it("a piece of the unit placed in depth", () => {
    expect(edited((d) => { d.cabinets[0]!.base = { ...d.cabinets[0]!.base, kind: "plinth", align: "fronts" }; }).text).toMatch(/Plinth front · Position in depth/);
    const before = withMeubleDesign(base, unit, { ...meubleDesign(base, unit), trims: [{ id: "f", kind: "fascia", from: base.meubles[0]!.cabinets[0]!.id, height: 100 }] } as DesignInput);
    expect(edited((d) => { Object.assign(d.trims![0]!, { depth: 30 }); }, before).text).toMatch(/Fascia · Position in depth/);
  });

  it("the thickness of a kind of piece", () => {
    expect(edited((d) => { d.cabinets[0]!.thicknesses = { top: 22 }; }).text).toMatch(/· Thickness · Top/);
  });

  it("the rounded corners of a cabinet", () => {
    expect(edited((d) => { d.cabinets[0]!.corners = { topLeft: { radius: 60 } }; }).text).toMatch(/· Corners/);
    expect(edited((d) => { d.cabinets[0]!.planCorners = { frontLeft: { radius: 60 } }; }).text).toMatch(/· Corners/);
    expect(edited((d) => { d.cabinets[0]!.sideCorners = { topFront: { radius: 60 } }; }).text).toMatch(/· Corners/);
  });

  it("the edges of a piece", () => {
    expect(edited((d) => { d.cabinets[0]!.edges = [{ source: "sideL", role: "side", edges: { length2: "front" } }]; }).text).toMatch(/· Edges/);
  });

  it("a shelf added, moved and deleted, with the piece to light", () => {
    const shelf = { id: "new", type: "shelf", fixed: true, at: 300 };
    const into = (d: Design) => {
      let n = d.cabinets[0]!.columns[0]!.root;
      while (n.split) n = n.split.children[0]!;
      return n;
    };
    const put = (d: Design, s: object) => { const n = into(d); n.elements = [...(n.elements ?? []).filter((e) => e.id !== "new"), s as never]; };
    const more = edited((d) => put(d, shelf));
    expect(more.text).toBe("Shelf added");
    expect(more.target).toMatchObject({ source: expect.stringMatching(/\/new$/) as string });
    const d = structuredClone(meubleDesign(base, unit)) as Design;
    put(d, shelf);
    const withShelf = withMeubleDesign(base, unit, d as DesignInput);
    expect(edited((x) => put(x, { ...shelf, at: 400 }), withShelf).text).toBe("Shelf moved");
    expect(edited((x) => { into(x).elements = into(x).elements!.filter((e) => e.id !== "new"); }, withShelf).text).toBe("Shelf deleted");
  });

  it("how the sheets are cut", () => {
    const l = labelOf(context(), entry("build", [{ path: ["design"], before: base, after: { ...base, cutting: { maxRecuts: 0 } } }]));
    expect(l).toEqual({ text: "Sawing changed", target: null });
  });

  it("units added, renamed and deleted", () => {
    const two = addMeuble(base, templateDesign("bookcase"), "Desk").project;
    const name = (before: ProjectDesignInput, after: ProjectDesignInput) => labelOf(context(), entry("scene", [{ path: ["design"], before, after }])).text;
    expect(name(base, two)).toBe("Desk added");
    expect(name(two, removeMeuble(two, two.meubles[1]!.id)!)).toBe("Desk deleted");
    expect(name(base, { ...base, meubles: [{ ...base.meubles[0]!, name: "Hall" }] })).toBe("Renamed: Hall");
  });

  it("a drawing read into the project", () => {
    expect(labelOf(context(), entry("design", [{ path: ["design"], before: base, after: base }], "drawing")).text).toBe("Drawing read");
  });

  it("lights both leaves of a pair, and nothing beside", () => {
    const door = { kind: "piece", unit, source: "c/a/n/door" } as const;
    expect(["c/a/n/door", "c/a/n/doorL", "c/a/n/doorR", "c/a/n/door/handle"].every((s) => isTarget(door, s))).toBe(true);
    expect(isTarget(door, "c/a/n2/door")).toBe(false);
    expect(isTarget(null, "c")).toBe(false);
  });
});

describe("names of the changes of the scene", () => {
  const s = sceneSettings(defaultScene());
  const name = (after: Partial<SceneSettings>, before: SceneSettings = s, t = en) => labelOf(context(t), entry("scene", changedValues(before, { ...before, ...after })));
  it("says what changed, and to what", () => {
    expect(name({ room: { ...s.room, wallColor: "#123456" } }).text).toBe("Wall colour changed");
    expect(name({ environment: { ...s.environment, rotation: 45 } }).text).toMatch(/: 45°$/);
    expect(name({ decor: !s.decor }).text).toMatch(/(shown|hidden)$/);
    expect(name({ camera: { ...s.camera, preset: "free", free: { position: [1, 2, 3], target: [0, 0, 0] } } }).text).toBe("Camera moved");
  });
  it("names the unit moved, and its place to light", () => {
    const before = { ...s, placements: { A: defaultPlacement() } };
    expect(name({ placements: { A: { ...defaultPlacement(), x: 10, y: 5 } } }, before)).toEqual({ text: "Unit A moved", target: { kind: "unit", unit: "A" } });
  });
  it("has a name in every language", () => {
    for (const t of [en, fr, de, italian]) expect(name({ room: { ...s.room, window: !s.room.window } }, s, t as typeof en).text.length).toBeGreaterThan(3);
  });
});

describe("names of the changes of the profile", () => {
  const label = (after: object) => labelOf(context(), entry("profile", [{ path: ["profile"], before: sampleProfile, after }])).text;
  it("the section and the item", () => {
    const [first, ...rest] = sampleProfile.boards;
    expect(label({ ...sampleProfile, boards: rest })).toBe(`Boards · ${first!.name} deleted`);
    expect(label({ ...sampleProfile, boards: [{ ...first!, name: "Oak" }, ...rest] })).toBe("Boards · Oak changed");
  });
  it("typing in one field is one step; adding or removing is not", () => {
    const [first, ...rest] = sampleProfile.boards;
    const key = (after: object) => typingKey(profileChanges(sampleProfile, after));
    expect(key({ ...sampleProfile, boards: [{ ...first!, name: "Oak" }, ...rest] })).toBe("boards/0/name");
    expect(key({ ...sampleProfile, boards: rest })).toBeNull();
    expect(key({ ...sampleProfile, version: 99 })).toBeNull();
  });
});
