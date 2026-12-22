import { describe, expect, it } from "vitest";
import {
  addCabinetFromTemplate, addColumnAt, cabinetNodes, addElementAt, deriveParts, equaliseColumns, frontSpan, lookup, merge, moveCutout, nudge, nudgeUpright, parseDesign,
  parseProfile, remove, resolveHandle, resolveMaterial, resolvedCabinetOf, resolvedNodeOf, sampleSwissWorkshop, setCabinetWidth, setColumnWidth,
  setFront, setHandle, setHandleOffset, setMaterial, setSpan, split, splitAt, templateDesign, setNodeSize, mirrorCabinet, templateCabinet, TEMPLATE_IDS,
  type Design, type DesignRef,
} from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const OAK = { boardId: "H1145-19" };

/** Two columns: `a` split in three (bottom, middle, top), `b` one compartment with two shelves. */
function base(): Design {
  return parseDesign({
    schemaVersion: 2,
    cabinets: [{
      id: "c1", width: 1000, height: 2000, depth: 500,
      columns: [
        { id: "a", root: { id: "r", split: { along: "height", children: [
          { id: "lo", size: 600, front: { kind: "hinged_left" } },
          { id: "mid", elements: [{ id: "shelf0", type: "shelf" }] },
          { id: "up", size: 400 },
        ] } } },
        { id: "b", root: { id: "r", elements: [{ id: "shelf0", type: "shelf" }, { id: "shelf1", type: "shelf" }] } },
      ],
    }],
  });
}
const ref = (columnId: string, nodeId?: string, extra: Partial<DesignRef> = {}): DesignRef => ({ cabinetId: "c1", columnId, ...(nodeId ? { nodeId } : {}), ...extra });
const node = (d: Design, r: DesignRef) => resolvedNodeOf(d, r, profile)!;
/** The design stays valid and derives. */
const valid = (d: Design) => {
  expect(parseDesign(d)).toEqual(d);
  expect(() => deriveParts(d, profile)).not.toThrow();
};

describe("elements", () => {
  it("adds an adjustable shelf snapped to the hole pitch", () => {
    const d = base();
    const r = addElementAt(d, ref("b", "r"), { type: "shelf" }, 500, profile);
    expect(r.ref).toEqual(ref("b", "r", { elementId: "shelf2" }));
    expect(lookup(r.design, r.ref!).element).toMatchObject({ type: "shelf", at: 512 });
    expect(d.cabinets[0]!.columns[1]!.root.elements).toHaveLength(2); // input untouched
    valid(r.design);
  });

  it("a full-depth fixed shelf splits the compartment instead", () => {
    const r = addElementAt(base(), ref("b", "r"), { type: "shelf", mount: "fixed" }, 900, profile);
    const col = r.design.cabinets[0]!.columns[1]!;
    expect(col.root.split?.along).toBe("height");
    expect(col.root.split!.children.map((c) => c.size)).toEqual([890.5, undefined]);
    valid(r.design);
  });

  it("drawers added below shelves get their own compartment; the shelf in their band goes", () => {
    const r = addElementAt(base(), ref("b", "r"), { type: "drawers", count: 2 }, 600, profile);
    const hit = lookup(r.design, r.ref!);
    expect(hit.element?.type).toBe("drawers");
    expect(hit.hit!.node.elements).toHaveLength(1);
    expect(hit.hit!.parent!.split!.children[1]!.elements!.map((e) => e.id)).toEqual(["shelf1"]);
    valid(r.design);
  });

  it("drawers at a height remove the shelves in their band and keep the others where they were", () => {
    const d = parseDesign({
      schemaVersion: 2,
      cabinets: [{ id: "c1", width: 600, height: 2000, depth: 500, columns: [{ id: "a", root: { id: "r", elements: [
        { id: "s1", type: "shelf", at: 384 }, { id: "s2", type: "shelf", at: 1216 }, { id: "rail0", type: "rail", at: 1700 }, { id: "back0", type: "back" },
      ] } }] }],
    });
    const before = node(d, ref("a", "r"));
    const floor = before.z;
    const r = addElementAt(d, ref("a", "r"), { type: "drawers", count: 2 }, 600, profile);
    valid(r.design);
    const lower = lookup(r.design, r.ref!);
    expect(lower.element?.type).toBe("drawers");
    expect(lower.hit!.node.elements!.map((e) => e.type)).toEqual(["drawers"]);
    const upper = lower.hit!.parent!.split!.children[1]!;
    expect(upper.elements!.map((e) => e.id)).toEqual(["s2", "rail0", "back0"]);
    // Same height from the floor as before.
    const up = node(r.design, ref("a", upper.id));
    const s2 = up.elements.find((e) => e.id === "s2")!;
    expect("z" in s2 && s2.z - floor).toBeCloseTo(1216, 0);
  });

  it("evenly spread shelves are pinned where they stood", () => {
    const d = base();
    const shelves = node(d, ref("b", "r")).elements.map((e) => ("z" in e ? e.z : 0));
    const r = addElementAt(d, ref("b", "r"), { type: "drawers", count: 1 }, 300, profile);
    const upper = lookup(r.design, r.ref!).hit!.parent!.split!.children[1]!;
    const after = node(r.design, ref("b", upper.id)).elements.map((e) => ("z" in e ? e.z : 0));
    expect(after).toEqual(shelves.map((z) => expect.closeTo(z, 0)));
  });

  it("drawers for the whole niche replace its shelves and rails, and keep its back", () => {
    const d = parseDesign({
      schemaVersion: 2,
      cabinets: [{ id: "c1", width: 600, height: 800, depth: 500, columns: [{ id: "a", root: { id: "r", elements: [
        { id: "shelf0", type: "shelf" }, { id: "shelf1", type: "shelf" }, { id: "back0", type: "back" },
      ] } }] }],
    });
    const r = addElementAt(d, ref("a", "r"), { type: "drawers", count: 3 }, undefined, profile);
    valid(r.design);
    expect(lookup(r.design, ref("a", "r")).hit!.node.elements!.map((e) => e.type)).toEqual(["back", "drawers"]);
    expect(r.ref?.elementId).toBeDefined();
  });

  it("nudges adjustable shelves by whole pitches and keeps them inside", () => {
    let d = addElementAt(base(), ref("b", "r"), { type: "shelf" }, 320, profile).design;
    d = nudge(d, ref("b", "r", { elementId: "shelf2" }), 10, profile);
    expect(lookup(d, ref("b", "r", { elementId: "shelf2" })).element).toMatchObject({ at: 352 });
    d = nudge(d, ref("b", "r", { elementId: "shelf2" }), -5000, profile);
    expect(lookup(d, ref("b", "r", { elementId: "shelf2" })).element).toMatchObject({ at: 0 });
  });

  it("removes an element, a front, a compartment, a column and a cabinet", () => {
    const d = base();
    expect(lookup(remove(d, ref("b", "r", { elementId: "shelf0" }), profile), ref("b", "r")).hit!.node.elements!.map((e) => e.id)).toEqual(["shelf1"]);
    expect(lookup(remove(d, ref("a", "lo", { front: true }), profile), ref("a", "lo")).hit!.node.front).toBeUndefined();
    const merged = remove(d, ref("a", "mid"), profile);
    expect(merged.cabinets[0]!.columns[0]!.root.split!.children.map((c) => c.id)).toEqual(["lo", "mid"]);
    expect(remove(d, ref("a"), profile).cabinets[0]!.columns.map((c) => c.id)).toEqual(["b"]);
    expect(remove(d, { cabinetId: "c1" }, profile)).toBe(d); // the last cabinet stays
    valid(merged);
  });
});

describe("splits and merges", () => {
  it("splits in equal parts and keeps the content on the first", () => {
    const d = base();
    const r = split(d, ref("b", "r"), "width", 3, profile);
    const root = r.design.cabinets[0]!.columns[1]!.root;
    const kids = root.split!.children;
    expect(kids).toHaveLength(3);
    const widths = node(r.design, ref("b", root.id)).split!.children.map((c) => c.width);
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(0.2);
    valid(r.design);
  });

  it("splitting inside a split along the same axis adds siblings and keeps the others where they are", () => {
    const d = base();
    const before = node(d, ref("a", "lo"));
    const r = splitAt(d, ref("a", "mid"), "height", 300, profile);
    const kids = r.design.cabinets[0]!.columns[0]!.root.split!.children;
    expect(kids.map((c) => c.id)).toEqual(["lo", "mid", "sec0", "up"]);
    expect(node(r.design, ref("a", "lo")).height).toBe(before.height);
    expect(node(r.design, ref("a", "up")).height).toBe(node(d, ref("a", "up")).height);
    expect(node(r.design, ref("a", "mid")).height).toBe(290.5);
    valid(r.design);
  });

  it("merge undoes a split and moves the elements of the upper part up", () => {
    const d = base();
    const s = splitAt(d, ref("b", "r"), "height", 1000, profile);
    const m = merge(s.design, ref("b", "r"), profile);
    expect(m.cabinets[0]!.columns[1]!.root.split).toBeUndefined();
    expect(resolvedCabinetOf(m, "c1", profile)!.columns[1]!.root.height).toBe(resolvedCabinetOf(d, "c1", profile)!.columns[1]!.root.height);
    valid(m);
  });

  it("rejects sizes that do not fit", () => {
    const d = base();
    expect(splitAt(d, ref("a", "up"), "height", 5, profile).design).toBe(d);
    expect(split(d, ref("a", "up"), "height", 1000, profile).design).toBe(d);
  });

  it("moves the board between two compartments", () => {
    const d = nudge(base(), ref("a", "lo"), 50, profile);
    expect(node(d, ref("a", "lo")).height).toBe(node(base(), ref("a", "lo")).height + 50);
    expect(node(d, ref("a", "up")).height).toBe(node(base(), ref("a", "up")).height);
  });
});

describe("fronts and spans", () => {
  it("sets a front and clears fronts below it", () => {
    const d = setFront(base(), ref("a", "r"), { kind: "double" });
    expect(lookup(d, ref("a", "lo")).hit!.node.front).toBeUndefined();
    expect(lookup(d, ref("a", "r")).hit!.node.front?.kind).toBe("double");
    // A front inside a compartment that has one is refused.
    expect(setFront(d, ref("a", "mid"), { kind: "panel" })).toBe(d);
    valid(d);
  });

  it("stretches a door over its neighbours and back", () => {
    const d = base();
    expect(frontSpan(d, ref("a", "lo", { front: true }))).toEqual({ parent: "r", first: 0, last: 0, slots: 3 });
    const two = setSpan(d, ref("a", "lo", { front: true }), 0, 1, profile);
    expect(frontSpan(two.design, two.ref!)).toMatchObject({ first: 0, last: 1, slots: 3 });
    const door = deriveParts(two.design, profile).parts.find((p) => p.role === "door")!;
    expect(door.length).toBeGreaterThan(node(d, ref("a", "lo")).height + node(d, ref("a", "mid")).height);
    // Every opening keeps its height.
    for (const id of ["lo", "mid", "up"]) expect(node(two.design, ref("a", id)).height).toBe(node(d, ref("a", id)).height);
    const all = setSpan(two.design, two.ref!, 0, 2, profile);
    expect(lookup(all.design, ref("a", "r")).hit!.node.front?.kind).toBe("hinged_left");
    const back = setSpan(all.design, all.ref!, 2, 2, profile);
    expect(lookup(back.design, ref("a", "up")).hit!.node.front?.kind).toBe("hinged_left");
    valid(two.design);
    valid(back.design);
  });
});

describe("columns and widths", () => {
  const widths = (d: Design) => resolvedCabinetOf(d, "c1", profile)!.columns.map((c) => c.width);

  it("sets a column width in proportion or on the last column; the cabinet keeps its width", () => {
    const d = base();
    const p = setColumnWidth(d, ref("a"), 400, "proportional", profile);
    expect(widths(p)).toEqual([400, 1000 - 57 - 400]);
    const three = addColumnAt(d, "c1", 1, profile).design;
    const last = setColumnWidth(three, ref("a"), 300, "last", profile);
    const [w0, w1, w2] = widths(three);
    const got = widths(last);
    expect(got.slice(0, 2)).toEqual([300, w1]);
    expect(got[2]).toBeCloseTo(w2! + w0! - 300, 5);
    expect(resolvedCabinetOf(last, "c1", profile)!.width).toBe(1000);
  });

  it("changes the cabinet width", () => {
    const d = setCabinetWidth(base(), "c1", 1200, "last", profile);
    expect(widths(d)).toEqual([471.5, 671.5]);
    expect(widths(setCabinetWidth(base(), "c1", 1200, "proportional", profile))).toEqual([571.5, 571.5]);
  });

  it("moves an upright and equalises", () => {
    const d = nudgeUpright(base(), "c1", 1, 100, profile);
    expect(widths(d)).toEqual([571.5, 371.5]);
    expect(widths(equaliseColumns(d, "c1"))).toEqual([471.5, 471.5]);
  });

  it("the + on an upright splits the column to its right", () => {
    const r = addColumnAt(base(), "c1", 1, profile);
    expect(r.ref).toEqual({ cabinetId: "c1", columnId: "col0" });
    expect(r.design.cabinets[0]!.columns.map((c) => c.id)).toEqual(["a", "b", "col0"]);
    const w = widths(r.design);
    expect(w[0]).toBe(471.5);
    expect(w[1]! + w[2]! + 19).toBeCloseTo(471.5, 5);
    valid(r.design);
  });

  it("adds a cabinet from a template", () => {
    const r = addCabinetFromTemplate(base(), "bookcase");
    expect(r.design.cabinets.map((c) => c.id)).toEqual(["c1", "c2"]);
    valid(r.design);
  });
});

describe("materials and handles", () => {
  it("resolves along element, compartment, column, cabinet, design and profile, with the source", () => {
    let d = base();
    const shelf = ref("b", "r", { elementId: "shelf0" });
    expect(resolveMaterial(d, shelf, profile)).toMatchObject({ boardId: "W1000-19", source: { level: "profile" }, inherited: true });
    d = { ...d, defaults: { materials: { carcass: OAK } } };
    expect(resolveMaterial(d, shelf, profile)).toMatchObject({ boardId: "H1145-19", source: { level: "design", slot: "carcass" } });
    d = setMaterial(d, ref("b"), { boardId: "W1000-19" }, "element", "shelf");
    expect(resolveMaterial(d, shelf, profile)).toMatchObject({ boardId: "W1000-19", source: { level: "column", id: "b", slot: "shelf" } });
    d = setMaterial(d, shelf, { boardId: "H1145-19", finish: { tint: "#aa8855" } }, "element");
    expect(resolveMaterial(d, shelf, profile)).toEqual({ boardId: "H1145-19", finish: { tint: "#aa8855" }, source: { level: "element", id: "shelf0", slot: "shelf" }, inherited: false });
    // The derived part follows the resolved board.
    expect(deriveParts(d, profile).parts.find((p) => p.sources.includes("c1/b/r/shelf0"))!.boardId).toBe("H1145-19");
  });

  it("applies to one, to every one of the type, or to the whole cabinet", () => {
    const d = setMaterial(base(), ref("b", "r", { elementId: "shelf0" }), OAK, "element");
    const type = setMaterial(d, ref("b", "r", { elementId: "shelf1" }), { boardId: "W1000-19" }, "type");
    // Type: the cabinet's shelf slot, own values cleared.
    expect(lookup(type, ref("b", "r", { elementId: "shelf0" })).element).not.toHaveProperty("material");
    expect(type.cabinets[0]!.materials).toEqual({ shelf: { boardId: "W1000-19" } });
    const cab = setMaterial(d, ref("a", "lo", { front: true }), OAK, "cabinet");
    expect(cab.cabinets[0]!.materials).toEqual({ carcass: OAK, shelf: OAK, front: OAK });
    const parts = deriveParts(cab, profile).parts;
    expect(parts.filter((p) => ["side", "door", "adjustable_shelf"].includes(p.role)).every((p) => p.boardId === "H1145-19")).toBe(true);
    expect(parts.find((p) => p.role === "back")!.boardId).toBe("HDF-3");
  });

  it("handles: one front, a family, or the cabinet", () => {
    let d = setFront(base(), ref("b", "r"), { kind: "hinged_right" });
    d = setHandle(d, ref("a", "lo", { front: true }), { kind: "push" }, "element");
    expect(resolveHandle(d, ref("a", "lo", { front: true }), profile)).toMatchObject({ handle: { kind: "push" }, inherited: false });
    expect(resolveHandle(d, ref("b", "r", { front: true }), profile)!.handle.kind).toBe("model");
    const fam = setHandle(d, ref("a", "lo", { front: true }), { kind: "none" }, "type");
    expect(resolveHandle(fam, ref("b", "r", { front: true }), profile)!.handle.kind).toBe("none");
    const all = setHandle(d, ref("a", "lo", { front: true }), { kind: "predrill" }, "cabinet");
    expect(resolveHandle(all, ref("a", "lo", { front: true }), profile)).toMatchObject({ handle: { kind: "predrill" }, source: { level: "cabinet" } });
    const hw = deriveParts(all, profile).hardware;
    expect(hw.find((h) => h.hardwareId === "handle-160")).toBeUndefined();
  });
});

describe("handle offsets", () => {
  const lo = ref("a", "lo", { front: true });
  const br = ref("b", "r", { front: true });
  const knob = { kind: "model" as const, style: "knob" as const, finish: "black" };
  const setup = () => setHandle(setFront(base(), ref("b", "r"), { kind: "hinged_right" }), lo, knob, "element");
  const offsetOf = (d: Design, r: DesignRef) => {
    const h = resolveHandle(d, r, profile)!.handle;
    return h.kind === "model" || h.kind === "predrill" ? h.offset : undefined;
  };

  it("moves one handle, keeping its model, style and finish", () => {
    const d = setHandleOffset(setup(), lo, { x: 20, z: -50 }, "element", profile);
    expect(resolveHandle(d, lo, profile)!.handle).toEqual({ ...knob, offset: { x: 20, z: -50 } });
    expect(offsetOf(d, br)).toBeUndefined();
  });

  it("moves every door of the cabinet, each keeping its own model", () => {
    const d = setHandleOffset(setup(), lo, { z: 100 }, "type", profile);
    expect(resolveHandle(d, lo, profile)!.handle).toEqual({ ...knob, offset: { z: 100 } });
    expect(resolveHandle(d, br, profile)!.handle).toMatchObject({ kind: "model", offset: { z: 100 } });
  });

  it("moves every handle of the cabinet, and leaves push to open alone", () => {
    let d = setFront(setup(), ref("a", "up"), { kind: "hinged_left" });
    d = setHandle(d, ref("a", "up", { front: true }), { kind: "push" }, "element");
    d = setHandleOffset(d, lo, { x: 15 }, "cabinet", profile);
    expect(offsetOf(d, lo)).toEqual({ x: 15 });
    expect(offsetOf(d, br)).toEqual({ x: 15 });
    expect(resolveHandle(d, ref("a", "up", { front: true }), profile)!.handle).toEqual({ kind: "push" });
    // A front added later inherits it from the cabinet.
    const later = setFront(d, ref("a", "mid"), { kind: "hinged_right" });
    expect(offsetOf(later, ref("a", "mid", { front: true }))).toEqual({ x: 15 });
  });

  it("moves every handle of the design, and puts them back", () => {
    const two: Design = { ...setup(), cabinets: [...setup().cabinets, templateCabinet("sideboard", "c2")] };
    const d = setHandleOffset(two, lo, { z: -40 }, "design", profile);
    expect(d.defaults?.handle).toMatchObject({ offset: { z: -40 } });
    const fronts = deriveParts(d, profile).cabinets.flatMap((c) => resolvedNodesOfCabinet(c));
    expect(fronts.length).toBeGreaterThan(2);
    for (const h of fronts) if (h.kind === "model") expect(h.offset).toEqual({ z: -40 });
    const back = setHandleOffset(d, lo, undefined, "design", profile);
    expect(JSON.stringify(back)).not.toContain("offset");
    // Putting back adds no handle where there was none.
    expect(setHandleOffset(two, lo, undefined, "design", profile)).toEqual(two);
  });
});

/** Every resolved handle of a cabinet's fronts and drawers. */
function resolvedNodesOfCabinet(c: ReturnType<typeof deriveParts>["cabinets"][number]) {
  return cabinetNodes(c).flatMap((n) => [...(n.front ? [n.front.handle] : []), ...n.elements.flatMap((e) => (e.type === "drawers" ? [e.handle] : []))]);
}

describe("templates", () => {
  it("a template design has one cabinet c1", () => {
    expect(templateDesign("wardrobe").cabinets.map((c) => c.id)).toEqual(["c1"]);
  });
});

describe("templates without glass", () => {
  const noGlass = parseProfile({ ...sampleSwissWorkshop, boards: sampleSwissWorkshop.boards.filter((b) => b.kind !== "glass"), construction: { ...sampleSwissWorkshop.construction, glassBoardId: undefined } });
  it.each(TEMPLATE_IDS)("%s has no glass and no blocking message on a profile without glass", (id) => {
    const design = templateDesign(id, { glass: false });
    expect(JSON.stringify(design)).not.toContain('"glass":true');
    const r = deriveParts(design, noGlass);
    expect(r.messages.filter((m) => m.level === "blocking")).toEqual([]);
  });
  it("keeps glass by default", () => {
    expect(JSON.stringify(templateCabinet("sideboard", "c1"))).toContain('"glass":true');
  });
  it("adds a cabinet without glass", () => {
    const r = addCabinetFromTemplate(base(), "tv_unit", undefined, undefined, { glass: false });
    expect(JSON.stringify(r.design.cabinets[1])).not.toContain('"glass":true');
  });
});

describe("compartment size", () => {
  it("sets a middle compartment's height, its upper neighbour takes the difference", () => {
    const d = base();
    const before = node(d, ref("a", "up")).height;
    const next = setNodeSize(d, ref("a", "mid"), 500, profile);
    expect(node(next, ref("a", "mid")).height).toBeCloseTo(500, 1);
    expect(node(next, ref("a", "lo")).height).toBeCloseTo(600, 1);
    expect(node(next, ref("a", "up")).height).toBeCloseTo(before + node(d, ref("a", "mid")).height - 500, 1);
    valid(next);
  });
  it("sets the last compartment through the board below it", () => {
    const next = setNodeSize(base(), ref("a", "up"), 300, profile);
    expect(node(next, ref("a", "up")).height).toBeCloseTo(300, 1);
    expect(node(next, ref("a", "lo")).height).toBeCloseTo(600, 1);
  });
  it("leaves a root or an impossible size alone", () => {
    const d = base();
    expect(setNodeSize(d, ref("b", "r"), 300, profile)).toBe(d);
    expect(setNodeSize(d, ref("a", "lo"), 5000, profile)).toBe(d);
  });
});

describe("mirror", () => {
  const sided = (): Design => parseDesign({
    schemaVersion: 2,
    cabinets: [{
      id: "c1", width: 1200, height: 800, depth: 400, fillers: { left: 30 }, top: { kind: "board", overhang: { right: 20 } },
      columns: [
        { id: "a", width: 400, root: { id: "r", front: { kind: "hinged_left" } } },
        { id: "b", root: { id: "r", split: { along: "width", children: [
          { id: "x", size: 200, elements: [{ id: "cutout0", type: "cutout", panel: "back", shape: "round", width: 60, u: 50, v: 300 }] },
          { id: "y", front: { kind: "hinged_right" } },
        ] } } },
      ],
    }],
  });
  it("reverses columns, swaps hinges, fillers and overhangs, and measures back cut-outs from the other side", () => {
    const m = mirrorCabinet(sided(), "c1", profile);
    const cab = m.cabinets[0]!;
    expect(cab.columns.map((c) => c.id)).toEqual(["b", "a"]);
    expect(cab.columns[1]!.root.front?.kind).toBe("hinged_right");
    expect(cab.columns[0]!.root.split!.children.map((c) => c.id)).toEqual(["y", "x"]);
    expect(cab.columns[0]!.root.split!.children[0]!.front?.kind).toBe("hinged_left");
    const cut = cab.columns[0]!.root.split!.children[1]!.elements![0]!;
    expect(cut.type === "cutout" && cut.u).toBe(150);
    expect(m.trims).toEqual([{ id: "c1-fillerL", kind: "filler", cabinet: "c1", side: "right", width: 30 }]);
    expect(cab.top?.overhang).toEqual({ left: 20 });
    valid(m);
  });
  it("mirroring twice gives the design back", () => {
    const d = sided();
    expect(mirrorCabinet(mirrorCabinet(d, "c1", profile), "c1", profile)).toEqual(d);
  });
  it("keeps the parts", () => {
    const d = sided();
    const count = (x: Design) => deriveParts(x, profile).parts.reduce((n, p) => n + p.quantity, 0);
    expect(count(mirrorCabinet(d, "c1", profile))).toBe(count(d));
  });
});

describe("moving a hole", () => {
  const hole = { type: "cutout", panel: "back", shape: "round", width: 60, u: 100, v: 100 } as const;
  it("moves in its niche, and into a niche of another column with a free id", () => {
    const one = addElementAt(base(), ref("a", "mid"), hole, undefined, profile);
    const two = addElementAt(one.design, ref("b", "r"), hole, undefined, profile);
    const near = moveCutout(two.design, one.ref!, ref("a", "mid"), 150.04, 220);
    expect(near.ref).toEqual(one.ref);
    expect(lookup(near.design, near.ref!).element).toMatchObject({ u: 150, v: 220, width: 60 });
    const far = moveCutout(two.design, one.ref!, ref("b", "r"), 200, 300);
    expect(far.ref!.columnId).toBe("b");
    expect(far.ref!.elementId).not.toBe(two.ref!.elementId);
    expect(lookup(far.design, far.ref!).element).toMatchObject({ type: "cutout", u: 200, v: 300 });
    expect(lookup(far.design, two.ref!).element).toMatchObject({ u: 100, v: 100 }); // the hole already there stays
    expect(node(far.design, ref("a", "mid")).elements.map((e) => e.type)).toEqual(["shelf"]);
    valid(far.design);
  });
  it("leaves the design alone for another element, or a place divided in compartments", () => {
    const one = addElementAt(base(), ref("a", "mid"), hole, undefined, profile);
    expect(moveCutout(one.design, ref("b", "r", { elementId: "shelf0" }), ref("a", "lo"), 10, 10).design).toBe(one.design);
    expect(moveCutout(one.design, one.ref!, ref("a", "r"), 10, 10).design).toBe(one.design);
  });
});
