import { cabinetY, createBuild, setCabinetSize, setPieceEdges, parseProfile, resolveHandle, sampleSwissWorkshop, setHandleOffset, unitSource, type Clip, type Design } from "@timbr/engine";
import { describe, expect, it, vi } from "vitest";
import { en } from "../../i18n/en";
import { sampleDesign } from "../../sample-project";
import { duplicateCabinet } from "../design-edit";
import { grainTarget } from "../editor/grain";
import { selectionOfPath } from "../editor/selection";
import { editorTargets } from "../editor/hits";
import { putWorktop } from "../editor/unit-pieces";
import { designMenu, type DesignHit, type DesignMenuContext } from "./design";
import { hitInCabinet, hitOfPiece, hitOfSource } from "./design-hit";
import { tidy, type MenuEntry, type MenuItem } from "./types";

const profile = parseProfile(sampleSwissWorkshop);
const id = sampleDesign.cabinets[0]!.id;
const two = duplicateCabinet(sampleDesign, 0).design as Design;
const build = (d: Design) => createBuild(d, profile);

function menu(design: Design, hit: DesignHit, more: Partial<DesignMenuContext> = {}) {
  const b = build(design);
  const ctx: DesignMenuContext = {
    t: en, design, profile, build: b, whole: true, hasGlass: true, clip: null,
    command: (cid) => ({ id: cid, label: cid }), titleOf: (s) => s.kind,
    target: grainTarget(b, profile, "piece" in hit ? hit.piece ?? null : null, null), texture: { own: false },
    apply: vi.fn(), selectTrim: vi.fn(), removeTrim: vi.fn(), showCabinet: vi.fn(), showPart: vi.fn(), openHandles: vi.fn(), groupTexture: vi.fn(), openEdges: vi.fn(), openPanel: vi.fn(), copied: vi.fn(), ...more,
  };
  const spec = designMenu(ctx, hit);
  const find = (...path: string[]): MenuItem | undefined => {
    let list: readonly MenuEntry[] = spec.items;
    let at: MenuItem | undefined;
    for (const p of path) {
      at = tidy(list).find((x): x is MenuItem => x !== "-" && x.id === p);
      list = at?.children ?? [];
    }
    return at;
  };
  return { ctx, spec, find, applied: () => (ctx.apply as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as Design };
}

const opening = (d: Design, k = 0) => editorTargets(build(d).cabinets[0]!).openings[k]!;
const niche = (d: Design, k = 0): DesignHit => ({ kind: "niche", opening: opening(d, k), at: 200, u: 50 });

describe("the menu of a cabinet", () => {
  it("adds one on each side", () => {
    for (const [side, kind] of [["left", "free_form"], ["right", "bookcase"], ["above", "doors"]]) {
      const m = menu(sampleDesign, { kind: "cabinet", cabinetId: id });
      m.find("add", `add.${side}`, `add.${side}.${kind}`)!.run!();
      expect(m.applied().cabinets).toHaveLength(2);
      expect(m.applied().cabinets[side === "left" ? 1 : 0]!.id).toBe(id);
    }
  });
  it("greys what is impossible and says why: above when taken, deleting the last one", () => {
    const m = menu(sampleDesign, { kind: "cabinet", cabinetId: id });
    m.find("add", "add.above", "add.above.open")!.run!();
    expect(menu(m.applied(), { kind: "cabinet", cabinetId: id }).find("add", "add.above")!.reason).toBe(en.cm.refused.taken);
    expect(m.find("deleteCabinet")!.reason).toBe(en.ed.menu.lastCabinet);
    expect(menu(two, { kind: "cabinet", cabinetId: id }).find("deleteCabinet")!.reason).toBeUndefined();
  });
  it("offers a filler only where there is a gap to close", () => {
    const m = menu(two, { kind: "cabinet", cabinetId: id });
    expect(JSON.stringify(m.spec.items)).not.toContain("filler.right");
    const side = tidy(m.spec.items).flatMap((x) => (x !== "-" ? x.children ?? [] : [])).find((x): x is MenuItem => !!x && x !== "-" && x.id === "filler.left")!;
    side.run!();
    expect(m.applied().trims).toEqual([expect.objectContaining({ kind: "filler", cabinet: id, side: "left", width: 50 })]);
  });
  it("offers a move only where there is a neighbour, and pasting only with a copy", () => {
    const m = menu(two, { kind: "cabinet", cabinetId: id });
    expect(m.find("move-1")).toBeUndefined();
    m.find("move1")!.run!();
    expect(m.applied().cabinets.map((c) => c.id)).toEqual([two.cabinets[1]!.id, id]);
    expect(m.find("pasteCabinet")).toBeUndefined();
    const clip: Clip = { kind: "cabinet", cabinet: sampleDesign.cabinets[0]! };
    const p = menu(two, { kind: "cabinet", cabinetId: id }, { clip });
    p.find("pasteCabinet")!.run!();
    expect(p.applied().cabinets).toHaveLength(3);
  });
  it("places a cabinet in depth, with its position checked, and every floor cabinet at once", () => {
    const other = two.cabinets[1]!.id;
    const shallow = setCabinetSize(two, other, "depth", 300) as Design;
    const m = menu(shallow, { kind: "cabinet", cabinetId: other });
    expect(m.find("depth", "depth.front")!.checked).toBe(true);
    expect(m.find("depth", "depth.back")!.checked).toBe(false);
    m.find("depth", "depth.back")!.run!();
    const back = m.applied();
    expect(back.cabinets[1]!.depthPosition).toBe("back");
    expect(cabinetY(back, back.cabinets[1]!)).toBe(shallow.cabinets[0]!.depth - 300);
    expect(menu(back, { kind: "cabinet", cabinetId: other }).find("depth", "depth.back")!.checked).toBe(true);
    const all = menu(back, { kind: "cabinet", cabinetId: id });
    all.find("depth", "depth.allFront")!.run!();
    expect(all.applied().cabinets.map((c) => c.depthPosition)).toEqual([undefined, undefined]);
    expect(menu(sampleDesign, { kind: "cabinet", cabinetId: id }).find("depth", "depth.allBack")).toBeUndefined();
  });
});

describe("the menu of a niche", () => {
  it("fills it at the height pointed at", () => {
    const empty: Design = { ...sampleDesign, cabinets: [{ id, width: 800, height: 2000, depth: 400, columns: [{ id: "col0", root: { id: "sec0" } }] }] };
    const m = menu(empty, niche(empty));
    m.find("add.shelves", "adj")!.run!();
    expect(m.applied().cabinets[0]!.columns[0]!.root.elements).toEqual([expect.objectContaining({ type: "shelf" })]);
    expect(m.find("empty")).toBeUndefined();
    expect(m.find("merge")).toBeUndefined();
    expect(m.find("copyNiche")).toBeUndefined();
  });
  it("has no second door behind a door", () => {
    const d: Design = { ...sampleDesign, cabinets: [{ id, width: 600, height: 2000, depth: 400, columns: [{ id: "col0", root: { id: "sec0", front: { kind: "hinged_left" } } }] }] };
    expect(menu(d, niche(d)).find("add.doors")!.reason).toBe(en.ed.add.hasFront);
  });
});

describe("the menu of a piece", () => {
  it("changes a door's type, with the one it has marked", () => {
    const door = build(sampleDesign).parts.find((p) => p.role === "door")!;
    const m = menu(sampleDesign, hitOfSource(sampleDesign, build(sampleDesign), door.sources[0]!));
    const kinds = m.find("frontKind")!.children as MenuItem[];
    expect(kinds.filter((k) => k.checked)).toHaveLength(1);
    kinds.find((k) => k.id === "lift_up")!.run!();
    expect(JSON.stringify(m.applied())).toContain("lift_up");
    expect(m.find("cabinet", "duplicate")).toBeDefined();
  });
  it("gives the grain of all the fronts the icon of the grain of one", () => {
    const door = build(sampleDesign).parts.find((p) => p.role === "door")!;
    const m = menu(sampleDesign, hitOfSource(sampleDesign, build(sampleDesign), door.sources[0]!, { source: door.sources[0]!, role: "door" }));
    const all = (list: readonly MenuEntry[]): MenuItem[] => tidy(list).flatMap((x) => (x === "-" ? [] : [x, ...all(x.children ?? [])]));
    const [one, every] = ["turnGrain", "turnFronts"].map((cid) => all(m.spec.items).find((x) => x.id === cid));
    expect(every?.icon).toBeDefined();
    expect(every?.icon).toBe(one?.icon);
  });
  it("puts a moved handle back to its preset, and offers it only when the handle was moved", () => {
    const door = build(sampleDesign).parts.find((p) => p.role === "door")!;
    const hit = hitOfSource(sampleDesign, build(sampleDesign), door.sources[0]!);
    expect(menu(sampleDesign, hit).find("resetHandle")).toBeUndefined();
    const ref = selectionOfPath(sampleDesign, door.sources[0]!)!.ref;
    const moved = setHandleOffset(sampleDesign, ref, { x: 25, z: -60 }, "element", profile);
    const m = menu(moved, hitOfSource(moved, build(moved), door.sources[0]!));
    m.find("resetHandle")!.run!();
    const h = resolveHandle(m.applied(), ref, profile)!.handle;
    expect(h.kind === "model" && h.offset).toBeFalsy();
  });
  it("lets a door at a rounded corner stop following the curve and follow it again, even where it is round inside", () => {
    const table = (method: "block" | "bent", front: Record<string, unknown> = {}): Design => ({
      schemaVersion: 2,
      cabinets: [{ id: "c1", width: 1000, height: 800, depth: 350, base: { kind: "none" }, back: { kind: "none" }, corners: { topLeft: { radius: method === "block" ? 40 : 100, method } },
        columns: [{ id: "col0", root: { id: "sec0", front: { kind: "hinged_left", ...front } } }] }],
    } as Design);
    const doorHit = (d: Design) => { const b = build(d); return hitOfSource(d, b, b.parts.find((p) => p.role === "door")!.sources[0]!); };
    const block = table("block");
    const m = menu(block, doorHit(block));
    expect(m.find("followCurve")).toBeUndefined();
    m.find("unfollowCurve")!.run!();
    const square = m.applied();
    expect(square.cabinets[0]!.columns[0]!.root.front!.followCurve).toBe(false);
    const back = menu(square, doorHit(square));
    expect(back.find("unfollowCurve")).toBeUndefined();
    back.find("followCurve")!.run!();
    expect(back.applied().cabinets[0]!.columns[0]!.root.front!).not.toHaveProperty("followCurve");
    const bent = table("bent");
    // Round inside too: still possible (an inset door is warned about by the engine).
    const atBent = menu(bent, doorHit(bent));
    expect(atBent.find("unfollowCurve")!.reason).toBeUndefined();
    atBent.find("unfollowCurve")!.run!();
    expect(atBent.applied().cabinets[0]!.columns[0]!.root.front!.followCurve).toBe(false);
    // A door far from any curve has neither.
    const plain = menu(sampleDesign, doorHit(sampleDesign));
    expect(plain.find("followCurve") ?? plain.find("unfollowCurve")).toBeUndefined();
  });
  it("opens the edges of a piece, and gives them back to the rules when it has its own", () => {
    const side = { source: `${id}/sideL`, role: "side" as const };
    const hit = hitOfPiece(sampleDesign, build(sampleDesign), side, null);
    const m = menu(sampleDesign, hit);
    expect(m.find("followRules")).toBeUndefined();
    m.find("edges")!.run!();
    expect(m.ctx.openEdges).toHaveBeenCalledWith([side]);
    const own = setPieceEdges(sampleDesign, [side], { length2: "front" });
    const o = menu(own, hitOfPiece(own, build(own), side, null));
    o.find("followRules")!.run!();
    expect(o.applied().cabinets[0]!.edges).toBeUndefined();
  });

  it("puts a plinth front with the fronts, with the carcass or set back, the choice it has ticked; not a worktop", () => {
    const of = (d: Design) => {
      const b = build(d);
      return menu(d, hitOfSource(d, b, unitSource(b.cabinets[0]!.plinthId!)));
    };
    const m = of(two);
    m.find("depth", "depth.fronts")!.run!();
    expect(m.applied().cabinets.map((c) => c.base?.align)).toEqual(["fronts", "fronts"]);
    const now = of(m.applied());
    expect(["fronts", "carcass", "set"].map((k) => now.find("depth", `depth.${k}`)!.checked)).toEqual([true, false, false]);
    now.find("depth", "depth.set")!.run!();
    expect(now.applied().cabinets.map((c) => c.base)).toEqual(two.cabinets.map((c) => ({ ...c.base, kind: "plinth", setback: 30 })));
    const put = putWorktop(two, id, profile, build(two));
    expect(menu(put.design, hitOfSource(put.design, build(put.design), unitSource(put.id!))).find("depth")).toBeUndefined();
  });

  it("cuts a worktop after a cabinet it runs over, and belongs to none", () => {
    const put = putWorktop(two, id, profile, build(two));
    const m = menu(put.design, hitOfSource(put.design, build(put.design), unitSource(put.id!)));
    expect(m.find("cabinet")).toBeUndefined();
    m.find("cut", `cut.${id}`)!.run!();
    expect(m.applied().trims!.filter((t) => t.kind === "worktop")).toHaveLength(2);
  });
});

describe("what was pointed at", () => {
  const b = build(sampleDesign);
  it("is the niche in front of a back, with the back beside it", () => {
    const o = opening(sampleDesign);
    const back = b.layout.parts.find((p) => p.role === "back")!;
    const hit = hitOfPiece(sampleDesign, b, { source: back.source, role: "back" }, { x: o.x + o.w / 2, y: 100, z: o.z + o.h / 2 });
    expect(hit).toMatchObject({ kind: "niche", opening: { path: o.path }, board: { role: "back" } });
  });
  it("is the side itself from outside, and has the niche at hand from inside", () => {
    const side = { source: `${id}/sideL`, role: "side" as const };
    const o = opening(sampleDesign);
    expect(hitOfPiece(sampleDesign, b, side, { x: -12, y: 100, z: o.z + 50 })).not.toHaveProperty("niche");
    expect(hitOfPiece(sampleDesign, b, side, { x: o.x + 5, y: 100, z: o.z + 50 })).toMatchObject({ kind: "piece", niche: { opening: { path: o.path } } });
  });
  it("is the cabinet where there is no niche", () => {
    expect(hitInCabinet(b, id, 2, 5, 3)).toEqual({ kind: "cabinet", cabinetId: id });
  });
});
