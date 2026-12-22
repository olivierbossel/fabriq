import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { turnPart } from "../src/grain.ts";
import {
  carryPieces, deriveParts, layoutParts, machineParts, mirrorCabinet, parseDesign, parseProfile, prunePieces, createBuild, sampleSwissWorkshop, setTurned, sideDirection, templateDesign, TEMPLATE_IDS,
  toCabinet, withoutPieces, type CompanyProfileInput, type Design, type PartLine, type PieceRef, type PlacedPart,
} from "../src/index.ts";
import { profileWith } from "./helpers.ts";
import { PROPERTY_TIMEOUT, runs } from "./property.ts";

const profile = parseProfile(sampleSwissWorkshop);
/** Doors on the left and right, a double door, drawers, shelves and an open column. */
const unit = () => parseDesign({ schemaVersion: 1, cabinets: [{ id: "c1", width: 2400, height: 2000, depth: 420, columns: [
  { sections: [{ kind: "door", door: "left", shelves: 2 }, { kind: "drawers", drawers: 3, height: 600 }] },
  { sections: [{ kind: "open", shelves: 3 }] },
  { sections: [{ kind: "door", door: "double", shelves: 1 }, { kind: "door", door: "right", shelves: 1 }] },
] }] });
const derive = (d: Design, p = profile) => deriveParts(d, p);
const placed = (d: Design) => layoutParts(derive(d), profile).parts;
const all = (d: Design, p = profile): PieceRef[] => derive(d, p).parts.flatMap((x) => x.sources.map((source) => ({ source, role: x.role })));
const line = (d: Design, role: string, source?: string, p = profile) => derive(d, p).parts.find((x) => x.role === role && (!source || x.sources.includes(source)))!;
const strip = (p: PartLine) => ({ ...p, id: "" });
/** To 0.1 mm, with the halves of both frames on the same side. */
const r1 = (v: number) => Math.round(v * 10 + 0.01) / 10 + 0;

const DESIGNS: Array<[string, Design]> = [
  ["sample", unit()],
  ...TEMPLATE_IDS.map((id): [string, Design] => [id, parseDesign(templateDesign(id))]),
];

/** All the pieces but the plinth front and the rear plinth board: turned, they come in shorter lengths (their own tests). */
const cabinetPieces = (d: Design) => all(d).filter((p) => !p.source.startsWith("@unit/") && !p.source.endsWith("/plinthRear"));

/** Every operation of a build in the furniture's coordinates, by piece, whatever the frame it is written in. */
function holes(d: Design, p = profile) {
  const m = machineParts(derive(d, p), p);
  return m.pieces.map((pm) => {
    const at = (x: number, y: number, z = 0) => toCabinet(pm.frame, [x, y, z]).map(r1).join(",");
    const ops = pm.operations.map((o) => {
      if (o.kind === "bore") return `bore ${o.purpose} ${o.diameter}x${o.depth} ${at(o.x, o.y, o.z)} > ${sideDirection(pm.frame, o.side).map(r1).join(",")}`;
      if (o.kind === "cutout") return `cutout ${at(o.x, o.y)} ${[o.width, o.height].sort((a, b) => a - b).join("x")}`;
      return `${o.kind} ${[at(o.x1, o.y1), at(o.x2, o.y2)].sort().join(" - ")}`;
    });
    return `${pm.piece.role} ${pm.piece.source} ${[pm.piece.x, pm.piece.y, pm.piece.z].map(r1)}: ${ops.sort().join("; ")}`;
  }).sort();
}
const box = (p: PlacedPart) => [p.cabinetId, p.role, p.source, p.x, p.y, p.z, p.dx, p.dy, p.dz].join("|");

describe("turning the grain", () => {
  it("swaps a door's length and width with its edges, and keeps it apart from the others", () => {
    const d = unit();
    const door = line(d, "door");
    const source = door.sources[0]!;
    const next = setTurned(d, [{ source, role: "door" }], true);
    const turned = line(next, "door", source);
    expect([turned.length, turned.width]).toEqual([door.width, door.length]);
    expect(turned.edges).toEqual({ length1: door.edges.width1, length2: door.edges.width2, width1: door.edges.length1, width2: door.edges.length2 });
    expect(turned).toMatchObject({ turned: true, grain: "length", sources: [source], quantity: 1 });
    const others = derive(next).parts.filter((p) => p.role === "door" && p !== turned && !p.turned);
    expect(others.reduce((n, p) => n + p.quantity, 0)).toBe(derive(d).parts.filter((p) => p.role === "door").reduce((n, p) => n + p.quantity, 0) - 1);
  });

  it("tells a drawer's front from its box, which share a path", () => {
    const d = unit();
    const front = line(d, "drawer_front");
    const next = setTurned(d, [{ source: front.sources[0]!, role: "drawer_front" }], true);
    expect(line(next, "drawer_front", front.sources[0]).turned).toBe(true);
    for (const role of ["drawer_side", "drawer_box_end", "drawer_bottom"]) {
      expect(strip(line(next, role, front.sources[0]))).toEqual(strip(line(d, role, front.sources[0])));
    }
  });

  it("turned twice, is the same design and the same part", () => {
    for (const [, d] of DESIGNS) {
      expect(setTurned(setTurned(d, all(d), true), all(d), false)).toEqual(d);
      for (const p of derive(d).parts) expect(turnPart(turnPart(p))).toEqual(p);
    }
    expect(setTurned(DESIGNS[0]![1], all(DESIGNS[0]![1]), false)).toBe(DESIGNS[0]![1]);
  });

  it.each(DESIGNS)("%s: every piece turned stays where it was, with its holes", (_, d) => {
    const next = setTurned(d, cabinetPieces(d), true);
    expect(derive(next).parts.some((p) => p.turned)).toBe(true);
    expect(placed(next).map(box).sort()).toEqual(placed(d).map(box).sort());
    expect(holes(next)).toEqual(holes(d));
    // The frame still lies on the piece: every hole within its turned length and width.
    for (const pm of machineParts(derive(next), profile).pieces) {
      const s = { x: pm.piece.dx, y: pm.piece.dy, z: pm.piece.dz };
      for (const o of pm.operations) if (o.kind === "bore") {
        expect(o.x).toBeGreaterThanOrEqual(-0.02);
        expect(o.x).toBeLessThanOrEqual(s[pm.piece.axes.length] + 0.02);
        expect(o.y).toBeGreaterThanOrEqual(-0.02);
        expect(o.y).toBeLessThanOrEqual(s[pm.piece.axes.width] + 0.02);
      }
    }
  });

  it("keeps the furniture for any choice of turned pieces", () => {
    const d = DESIGNS[0]![1];
    const pieces = cabinetPieces(d);
    const before = holes(d);
    fc.assert(fc.property(fc.subarray(pieces), (some: PieceRef[]) => {
      expect(holes(setTurned(d, some, true))).toEqual(before);
    }), runs(30));
  }, PROPERTY_TIMEOUT);

  it("lays the length along the piece's old width in the layout", () => {
    const d = unit();
    const source = line(d, "door").sources[0]!;
    const at = (x: Design) => placed(x).find((p) => p.source === source && p.role === "door")!.axes;
    expect(at(setTurned(d, [{ source, role: "door" }], true))).toEqual({ length: at(d).width, width: at(d).length, thickness: at(d).thickness });
  });

  it("gives the same checks on sizes: a door's height stays its height", () => {
    const d = unit();
    const sizes = (x: Design) => createBuild(x, sampleSwissWorkshop).messages.filter((m) => m.code !== "part_exceeds_sheet").map((m) => `${m.code} ${JSON.stringify(m.params)}`).sort();
    expect([...new Set(sizes(setTurned(d, all(d), true)))]).toEqual([...new Set(sizes(d))]);
  });

  it("says when a turned piece no longer fits the sheet, even on a board without grain", () => {
    const tall = parseDesign({ schemaVersion: 1, cabinets: [{ id: "c1", width: 600, height: 2400, depth: 600, columns: [{ sections: [{ kind: "open", shelves: 1 }] }] }] });
    const d = setTurned(tall, [{ source: "c1/sideL", role: "side" }], true);
    const over = (x: Design) => createBuild(x, sampleSwissWorkshop).messages.filter((m) => m.code === "part_exceeds_sheet");
    expect(over(tall)).toEqual([]);
    expect(over(d)).toHaveLength(1);
  });

  it("leaves glass and a sloped top as they are", () => {
    const glass: CompanyProfileInput = profileWith((p) => { for (const b of p.boards) b.kind = "glass"; });
    const d = unit();
    expect(derive(setTurned(d, all(d), true), parseProfile(glass)).parts.some((p) => p.turned)).toBe(false);
    const sloped = parseDesign({ schemaVersion: 1, cabinets: [{ id: "c1", width: 900, height: 2000, depth: 500, slope: { low: "left", height: 1400 }, columns: [{ sections: [{ kind: "open", shelves: 1 }] }] }] } as never);
    const parts = derive(setTurned(sloped, all(sloped), true)).parts;
    expect(parts.find((p) => p.role === "top")!.turned).toBeUndefined();
    expect(parts.find((p) => p.role === "side")!.turned).toBe(true);
    const cut = (x: Design) => derive(x).parts.find((p) => p.role === "back")?.cuts?.map((c) => c.at);
    expect(cut(sloped)).toBeDefined();
    expect(cut(setTurned(sloped, all(sloped), true))).not.toEqual(cut(sloped));
  });

  it("turns the pieces of the unit: a filler, a fascia and a plinth in lengths the sheet's width takes", () => {
    const d = unit();
    const cab = d.cabinets[0]!.id;
    const withTrims: Design = { ...d, trims: [{ id: "f1", kind: "fascia", from: cab, height: 100 }, { id: "g1", kind: "filler", cabinet: cab, side: "left", width: 40 }] };
    const refs = all(withTrims).filter((p) => p.source.startsWith("@unit/"));
    expect(new Set(refs.map((r) => r.role))).toEqual(new Set(["fascia", "filler", "plinth"]));
    const next = setTurned(withTrims, refs, true);
    expect(next.trims!.every((t) => t.turned)).toBe(true);
    const { parts } = derive(next);
    const b = (p: PartLine) => profile.boards.find((x) => x.id === p.boardId)!;
    for (const p of parts.filter((x) => x.sources[0]!.startsWith("@unit/"))) {
      expect(p.turned).toBe(true);
      expect(p.width).toBeLessThanOrEqual(b(p).sheetWidth - 2 * b(p).sheetTrim);
    }
    expect(parseDesign(JSON.parse(JSON.stringify(next)))).toEqual(next);
  });

  it("follows a mirrored cabinet", () => {
    const d = unit();
    const cab = d.cabinets[0]!.id;
    const next = mirrorCabinet(setTurned(d, [{ source: `${cab}/sideL`, role: "side" }], true), cab, profile);
    expect(next.cabinets[0]!.turned).toEqual([{ source: "sideR", role: "side" }]);
  });

  it("drops the pieces that are gone, and carries the others over a rework", () => {
    const d = unit();
    const next = setTurned(d, [line(d, "door"), line(d, "side")].map((p) => ({ source: p.sources[0]!, role: p.role })), true);
    expect(prunePieces(next, derive(next).parts)).toBe(next);
    expect(prunePieces(next, derive(next).parts.filter((p) => p.role !== "door")).cabinets.flatMap((c) => c.turned ?? []).map((t) => t.role)).toEqual(["side"]);
    expect(withoutPieces(next)).toEqual(d);
    expect(carryPieces(next, d)).toEqual(next);
  });
});
