import { createBuild, faceUv, parseProfile, sampleSwissWorkshop, setTurned, textureMapping, type Design, type DesignInput, type Finish, type PartRole, type PieceRef, type Texture } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../../sample-project";
import { ARROW, arrowIn, arrowStrokes, besideArrow, flatFill, flatFills, flatPieces, lineGrain, sheetFill, type TextureOf } from "./flat";
import { finishOfDesign } from "./service";

const profile = parseProfile(sampleSwissWorkshop);
const oak = profile.boards.find((b) => b.grain)!;
const white = profile.boards.find((b) => !b.grain && b.kind === "chipboard")!;
const glass = profile.boards.find((b) => b.kind === "glass")!;
const none: TextureOf = () => null;
const library = (grain: Texture["grain"], tint?: string): TextureOf => () => ({ tile: { width: 2800, height: 2070 }, grain, defaults: tint ? { tint } : {} });
const decor = (more: Finish = {}): Finish => ({ textureId: "tex_0123456789ab", ...more });

const layoutOf = (d: DesignInput | Design) => createBuild(d, profile).layout;
const axisOf = (d: DesignInput | Design, role: PartRole) => {
  const layout = layoutOf(d);
  return flatPieces(layout).bySource.get(layout.parts.find((p) => p.role === role)!.source)!.axis;
};
const turned = (role: PartRole) => {
  const pieces: PieceRef[] = layoutOf(sampleDesign).parts.filter((p) => p.role === role).map((p) => ({ source: p.source, role }));
  return setTurned(sampleDesign, pieces, true);
};

describe("the grain of a piece on the front view", () => {
  it("follows the piece's length, and turns with it", () => {
    for (const [role, usual, other] of [
      ["door", "upright", "across"], ["drawer_front", "across", "upright"], ["plinth", "across", "upright"], ["back", "across", "upright"],
      ["side", "upright", "depth"], ["fixed_shelf", "across", "depth"],
    ] as const) {
      const now = axisOf(sampleDesign, role);
      expect([usual, other], role).toContain(now);
      expect(axisOf(turned(role), role), role).toBe(now === usual ? other : usual);
    }
    expect(axisOf(sampleDesign, "door")).toBe("upright");
    expect(axisOf(sampleDesign, "drawer_front")).toBe("across");
    expect(axisOf(sampleDesign, "side")).toBe("upright");
    expect(axisOf(sampleDesign, "fixed_shelf")).toBe("across");
  });

  it("is seen from the cabinet's own front when the cabinet is turned in the room", () => {
    const input = sampleDesign.cabinets[0]!;
    for (const rotation of [0, 90, 180, 270] as const) {
      const d = { ...sampleDesign, cabinets: [{ ...input, placement: { x: 500, y: 300, rotation } }] } as Design;
      expect([axisOf(d, "drawer_front"), axisOf(d, "fixed_shelf"), axisOf(d, "door")], String(rotation)).toEqual(["across", "across", "upright"]);
    }
  });

  it("takes a drawer's front, not its box, for what is seen", () => {
    const layout = layoutOf(sampleDesign);
    const drawer = layout.parts.find((p) => p.role === "drawer_front")!;
    expect(flatPieces(layout).bySource.get(drawer.source)!.role).toBe("drawer_front");
  });
});

describe("the grain from the side and from above", () => {
  it("runs along the direction each view sees, with no arrow where it runs away from the viewer", () => {
    const layout = layoutOf(sampleDesign);
    const grainOf = (role: PartRole, view: "front" | "side" | "top") => {
      const boards = profile.boards.map((b) => ({ ...b, grain: true }));
      const f = flatFills(layout, boards, () => undefined, none, view)(layout.parts.find((p) => p.role === role)!.source, 400, 400)!;
      return f.arrow ? f.grain : null;
    };
    expect([grainOf("side", "front"), grainOf("side", "side"), grainOf("side", "top")]).toEqual(["vertical", "vertical", null]);
    expect([grainOf("fixed_shelf", "front"), grainOf("fixed_shelf", "side"), grainOf("fixed_shelf", "top")]).toEqual(["horizontal", null, "horizontal"]);
  });
});

describe("what a piece is filled with", () => {
  const size = { w: 400, h: 700 };

  it("a texture lies as in 3D: the image's axes follow the same mapping", () => {
    for (const grain of ["horizontal", "vertical", "none"] as const) {
      for (const rotation of [undefined, 90] as const) {
        const finish = decor(rotation ? { rotation } : {});
        const m = textureMapping({ width: 2800, height: 2070 }, grain, finish);
        for (const along of ["vertical", "horizontal"] as const) {
          const t = flatFill({ along, ...size, board: white, finish, textureOf: library(grain) }).texture!;
          // Going up the drawing: along the length of an upright piece, across a lying one. In 3D it moves over the image's height (v) or width (u).
          const [u] = along === "vertical" ? faceUv(1, 0, m) : faceUv(0, 1, m);
          expect(t.turned, `${grain} ${rotation ?? 0} ${along}`).toBe(u !== 0);
          expect([t.width, t.height]).toEqual([2800, 2070]);
        }
      }
    }
  });

  it("shows the grain of the image: along the piece, across it when the finish turns it, none without one", () => {
    const f = (finish: Finish, grain: Texture["grain"], board = white) => flatFill({ along: "vertical", ...size, board, finish, textureOf: library(grain) });
    expect(f(decor(), "horizontal")).toMatchObject({ grain: "vertical", arrow: true });
    expect(f(decor({ rotation: 90 }), "horizontal")).toMatchObject({ grain: "horizontal", arrow: true });
    expect(f(decor(), "none")).toMatchObject({ grain: null, arrow: false });
    expect(f(decor(), "none", oak)).toMatchObject({ grain: "vertical", arrow: true });
    expect(f(decor({ scale: 0.5 }), "horizontal").texture).toMatchObject({ width: 1400, height: 1035 });
  });

  it("takes the finish's tint, else the texture's own", () => {
    const tint = (finish: Finish) => flatFill({ along: "vertical", ...size, board: white, finish, textureOf: library("none", "#eeeeee") }).texture!.tint;
    expect(tint(decor())).toBe("#eeeeee");
    expect(tint(decor({ tint: "#123456" }))).toBe("#123456");
  });

  it("without an image: the colour, and the grain of a board that has one", () => {
    const f = (board: typeof oak, finish?: Finish) => flatFill({ along: "vertical", ...size, board, finish, textureOf: none });
    expect(f(oak)).toEqual({ color: oak.color, grain: "vertical", arrow: true });
    expect(f(white)).toEqual({ color: white.color, grain: null, arrow: false });
    expect(f(oak, decor())).toEqual({ color: oak.color, grain: "vertical", arrow: true });
    expect(f(white, decor({ grain: true }))).toMatchObject({ grain: "vertical" });
    expect(f(glass, decor())).toMatchObject({ grain: null, arrow: false });
    expect(f(oak, { tint: "#101010" }).color).toBe("#101010");
  });

  it("a grain running away from the viewer follows the longer side, without an arrow", () => {
    expect(flatFill({ along: null, w: 800, h: 19, board: oak, finish: undefined, textureOf: none })).toMatchObject({ grain: "horizontal", arrow: false });
    expect(flatFill({ along: null, w: 19, h: 800, board: oak, finish: undefined, textureOf: none })).toMatchObject({ grain: "vertical", arrow: false });
  });

  it("finds each piece of the drawing by its source, with the finish of the design", () => {
    const build = createBuild(sampleDesign, profile);
    const fills = flatFills(build.layout, profile.boards, finishOfDesign(sampleDesign, profile), none);
    const door = build.layout.parts.find((p) => p.role === "door")!;
    expect(fills(door.source, 400, 700)).toMatchObject({ grain: "vertical" });
    expect(fills("gone", 1, 1)).toBeNull();
    const { byKey } = flatPieces(build.layout);
    const grain = (role: PartRole) => lineGrain(byKey, build.parts.find((p) => p.role === role)!, profile.boards, finishOfDesign(sampleDesign, profile), none);
    expect([grain("door"), grain("drawer_front"), grain("side")]).toEqual(["upright", "across", null]);
  });

  it("a sheet shows the decor its pieces are cut in, along its length", () => {
    expect(sheetFill(white, undefined, none)).toEqual({ color: white.color, grain: null, arrow: false });
    expect(sheetFill(oak, undefined, none)).toMatchObject({ grain: "horizontal", arrow: true });
    expect(sheetFill(white, "oak", none)).toMatchObject({ grain: "horizontal", texture: { id: "oak", turned: true } });
    const own = { ...white, finish: decor({ scale: 2 }) };
    expect(sheetFill(own, undefined, library("horizontal")).texture).toMatchObject({ width: 5600, turned: false });
    expect(sheetFill(own, own.finish.textureId, library("horizontal")).texture).toMatchObject({ width: 5600 });
    expect(sheetFill(own, "walnut", library("horizontal")).texture).toMatchObject({ id: "walnut", width: 1830 });
  });
});

describe("the arrow", () => {
  it("lies along the grain in the lower left corner, and only where it has room", () => {
    expect(arrowIn({ x: 0, y: 0, w: 100, h: 200 }, "vertical")).toEqual({ x1: ARROW.inset, y1: 192, x2: ARROW.inset, y2: 172 });
    expect(arrowIn({ x: 10, y: 0, w: 100, h: 20 }, "horizontal")).toEqual({ x1: 18, y1: 12, x2: 38, y2: 12 });
    expect(arrowIn({ x: 0, y: 0, w: 100, h: 5 }, "horizontal")).toBeNull();
    expect(arrowIn({ x: 0, y: 0, w: 30, h: 200 }, "horizontal")).toBeNull();
    expect(arrowIn({ x: 0, y: 0, w: 60, h: 20 }, "horizontal", 14)).toEqual({ x1: 22, y1: 12, x2: 42, y2: 12 });
    expect(arrowIn({ x: 0, y: 0, w: 40, h: 20 }, "horizontal", 14)).toBeNull();
    expect(arrowStrokes({ x1: 0, y1: 0, x2: 20, y2: 0 })).toHaveLength(5);
  });

  it("the name of a small piece makes room for the arrow: up, else to the right, else there is no arrow", () => {
    const at = (w: number, h: number) => arrowIn({ x: 0, y: 0, w, h }, "horizontal")!;
    expect(besideArrow({ w: 300, h: 200 }, { w: 60, h: 29 }, at(300, 200))).toEqual({ dx: 0, dy: 0 });
    expect(besideArrow({ w: 80, h: 48 }, { w: 78, h: 29 }, at(80, 48))).toEqual({ dx: 0, dy: -3.5 });
    expect(besideArrow({ w: 66, h: 26 }, { w: 29, h: 15 }, at(66, 26))).toEqual({ dx: 14.5, dy: 0 });
    expect(besideArrow({ w: 40, h: 20 }, { w: 29, h: 15 }, at(40, 20))).toBeNull();
  });
});
