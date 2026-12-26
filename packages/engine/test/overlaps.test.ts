import { describe, expect, it } from "vitest";
import type { Design } from "../src/design.ts";
import {
  addCabinetBeside, alignDepths, cabinetDepth, cabinetEdges, setCabinetEdge, dragCabinet, slideCabinet, setDepthPosition, setUnitPieceDepth, BELOW_TEMPLATE_IDS, addCabinetFromTemplate, cabinetOverlaps, freePlace, keepApart, moveCabinet, parseDesign, parseProfile, pasteCabinet, removeCabinet, resolvedCabinetOf, sampleSwissWorkshop, separate,
  setCabinetSize, setCabinetWidth, setFiller, updateCabinet, wallUnitsFollow,
} from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const cab = (id: string, width: number, height: number, x?: number, more: object = {}) =>
  ({ id, width, height, depth: x === undefined ? 560 : 320, columns: [{ id: "col0", root: { id: "sec0" } }], ...(x === undefined ? {} : { placement: { x, y: 0, z: 1559 } }), ...more });
const design = (...cabinets: object[]): Design => parseDesign({ schemaVersion: 2, cabinets });
const xs = (d: Design) => d.cabinets.filter((c) => c.placement).map((c) => c.placement!.x);

/** Two wall units inside tall ones, over a run with room for two above the base unit at its end. */
const broken = () => design(cab("tall", 1200, 2279), cab("niche", 600, 2279), cab("base", 1800, 870), cab("w1", 600, 720, 600), cab("w2", 600, 720, 1200), cab("w3", 600, 720, 3000));

describe("cabinets in the same place", () => {
  it("finds a wall unit inside a tall one, not one beside or over another", () => {
    expect(cabinetOverlaps(broken(), profile)).toEqual([["w1", "tall"], ["w2", "niche"]]);
    expect(cabinetOverlaps(design(cab("tall", 1200, 2279), cab("base", 600, 870), cab("w", 600, 720, 1200)), profile)).toEqual([]);
    // Sides a little off are still side by side.
    expect(cabinetOverlaps(design(cab("tall", 1200, 2279), cab("base", 600, 870), cab("w", 600, 720, 1197)), profile)).toEqual([]);
  });

  it("lets a unit stand on a low column of a stepped cabinet", () => {
    const stepped = { ...cab("s", 1200, 2000), columns: [{ id: "a", root: { id: "n" } }, { id: "b", height: 900, root: { id: "n" } }] };
    const on = (x: number) => cabinetOverlaps(design(stepped, cab("u", 500, 600, x, { placement: { x, y: 0, z: 900 } })), profile).length;
    expect(on(640)).toBe(0);
    expect(on(100)).toBe(1);
  });

  it("finds one turned in the room where its turn puts it", () => {
    const turned = (x: number) => cabinetOverlaps(design(cab("a", 1000, 900), cab("b", 1000, 900, undefined, { placement: { x, y: 0, rotation: 90 } })), profile).length;
    // Turned a quarter, it stands to the left of its corner.
    expect(turned(1400)).toBe(1);
    expect(turned(1600)).toBe(0);
  });
});

describe("a free place", () => {
  it("is the closest one over the furniture, against a side", () => {
    expect(freePlace(broken(), "w1", profile)).toBe(1800);
    expect(freePlace(broken(), "w3", profile)).toBe(3000);
    expect(freePlace(broken(), "w1", profile, 2300)).toBe(2300);
    expect(freePlace(broken(), "w1", profile, 2380, 40)).toBe(2400);
  });

  it("is null when the furniture has none at that height", () => {
    expect(freePlace(design(cab("tall", 1200, 2279), cab("base", 500, 870), cab("w", 600, 720, 0)), "w", profile)).toBeNull();
  });

  it("separates every cabinet of an old project", () => {
    const r = separate(broken(), profile);
    expect(r.moved).toEqual(["w1", "w2"]);
    expect(xs(r.design)).toEqual([1800, 2400, 3000]);
    expect(cabinetOverlaps(r.design, profile)).toEqual([]);
  });
});

describe("an edit never puts a cabinet inside another one", () => {
  const ok = () => design(cab("tall", 600, 2279), cab("b1", 600, 870), cab("b2", 1200, 870), cab("w1", 600, 720, 600), cab("w2", 600, 720, 1200));

  it("moves the wall unit over a base unit that becomes tall", () => {
    const r = keepApart(ok(), updateCabinet(ok(), "b1", { height: 2279 }), profile);
    expect(r.moved).toEqual(["w1"]);
    expect(xs(r.design)).toEqual([1800, 1200]);
  });

  it("moves the neighbour of one that gets wider, and the one placed by the edit itself", () => {
    expect(xs(keepApart(ok(), updateCabinet(ok(), "w1", { width: 700 }), profile).design)).toEqual([600, 1300]);
    const typed = keepApart(ok(), updateCabinet(ok(), "w1", { placement: { x: 100, y: 0, z: 1559 } }), profile);
    expect(xs(typed.design)).toEqual([600, 1200]);
  });

  it("sends one with no place left to the right end, and leaves what was already so", () => {
    const full = design(cab("b1", 600, 870), cab("w1", 600, 720, 0));
    const r = keepApart(full, updateCabinet(full, "b1", { height: 2279 }), profile);
    expect(r).toMatchObject({ moved: [], ended: ["w1"] });
    expect(xs(r.design)).toEqual([600]);
    const old = broken();
    const same = keepApart(old, updateCabinet(old, "base", { depth: 500 }), profile);
    expect(same).toMatchObject({ moved: [], ended: [] });
    expect(xs(same.design)).toEqual(xs(old));
  });

  it("deleting a base unit or a tall one never slides a tall one under a wall unit", () => {
    const d = design(cab("t1", 600, 2279), cab("b1", 600, 870), cab("t2", 600, 2279), cab("t3", 600, 2279), cab("w1", 600, 720, 600));
    for (const id of ["t1", "b1", "t2", "t3"]) {
      const r = edit(d, removeCabinet(d, id, profile)!.design);
      expect(cabinetOverlaps(r.design, profile), id).toEqual([]);
      expect(r.ended, id).toEqual(id === "b1" ? ["w1"] : []);
      expect(r.design.cabinets, id).toHaveLength(4);
    }
    expect(xs(edit(d, removeCabinet(d, "b1", profile)!.design).design)).toEqual([1800]);
  });

  it("pushes a floor cabinet with a place of its own, and the wall unit over it", () => {
    const own = (id: string, x: number, rotation?: number) => cab(id, 600, 870, undefined, { placement: { x, y: 0, ...(rotation ? { rotation } : {}) } });
    const d = design(own("a", 0), own("b", 600), own("c", 1200), cab("w", 600, 720, 600));
    const r = edit(d, updateCabinet(d, "a", { width: 900 }));
    expect(r.ended).toEqual([]);
    expect(xs(r.design)).toEqual([0, 900, 1500, 900]);
    // A turned one (it stands to the left of its corner) keeps its turn.
    const t = design(own("a", 0), own("b", 1200, 90));
    const q = edit(t, updateCabinet(t, "a", { width: 1000 }));
    expect(cabinetOverlaps(q.design, profile)).toEqual([]);
    expect(q.design.cabinets[1]!.placement).toMatchObject({ rotation: 90 });
  });
});

const edit = (before: Design, after: Design) => keepApart(before, wallUnitsFollow(before, after), profile);

describe("whatever the edits", () => {
  it("no two cabinets end up in the same place, and none is lost", () => {
    // Numbers that look random and are the same at each run.
    let seed = 20261217;
    const rnd = (n: number) => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) % n;
    };
    const pick = <T,>(list: readonly T[]) => list[rnd(list.length)]!;
    const done: Record<string, number> = {};
    const ended = { n: 0 };
    for (let run = 0; run < 330; run++) {
      const own = run % 3;
      const floor: object[] = [];
      const walls: object[] = [];
      let x = 0;
      for (let i = 0; i < 5; i++) {
        const width = pick([600, 900, 1200]);
        const tall = rnd(2) === 1;
        const fixed = own === 1 || (own === 2 && i % 2 === 1);
        const turned = fixed && run % 5 === 0 && i === 4;
        floor.push(cab(`f${i}`, width, tall ? 2279 : 870, undefined, fixed ? { placement: { x: turned ? x + 560 : x, y: 0, ...(turned ? { rotation: 90 } : {}) } } : {}));
        if (!tall && !turned) walls.push(cab(`w${i}`, width, 720, x));
        x += width;
      }
      let d = design(...floor, ...walls);
      expect(cabinetOverlaps(d, profile)).toEqual([]);
      for (let k = 0; k < 10; k++) {
        const c = pick(d.cabinets);
        const ops: Record<string, () => Design> = {
          delete: () => removeCabinet(d, c.id, profile)?.design ?? d,
          width: () => setCabinetWidth(d, c.id, pick([500, 800, 1500]), "proportional", profile),
          height: () => setCabinetSize(d, c.id, "height", pick([870, 2279])),
          move: () => moveCabinet(d, c.id, pick([1, -1])),
          add: () => addCabinetFromTemplate(d, pick(["bookcase", "sideboard"]), c.id).design,
          paste: () => pasteCabinet(d, d.cabinets.map((y) => resolvedCabinetOf(d, y.id, profile)!), profile, pick(d.cabinets).id, { kind: "cabinet", cabinet: c }).design,
          filler: () => setFiller(d, c.id, pick(["left", "right"]), pick([0, 100])),
          below: () => addCabinetBeside(d, d.cabinets.map((y) => resolvedCabinetOf(d, y.id, profile)!), profile, c.id, "below", pick(BELOW_TEMPLATE_IDS)).design,
          place: () => (c.placement ? updateCabinet(d, c.id, { placement: { ...c.placement, x: rnd(4000) } }) : d),
          drag: () => dragCabinet(d, profile, c.id, { x: rnd(3000) - 1500, y: rnd(800) - 400, z: rnd(1600) - 800 }, { tolerance: pick([0, 40]) }).design,
          piece: () => {
            const built = d.cabinets.map((y) => resolvedCabinetOf(d, y.id, profile)!);
            const ids = [...(d.trims ?? []).map((t) => t.id), ...built.flatMap((y) => y.plinthFront?.id ?? [])];
            return ids.length ? setUnitPieceDepth(d, built, profile, pick(ids), pick(["fronts", 0, 60] as const)) : d;
          },
          slide: () => {
            const s = cabinetDepth(d, c.id, profile);
            return s ? slideCabinet(d, c.id, pick([s.min, s.max, ...s.stops, Math.min(s.max, s.min + rnd(600))])) : d;
          },
          edge: () => {
            const side = pick(["front", "back"] as const);
            const e = cabinetEdges(d, c.id, profile)[side];
            return e ? setCabinetEdge(d, c.id, side, pick([e.min, e.max, Math.min(e.max, e.min + rnd(600))])) : d;
          },
          depth: () => (rnd(3) === 0 ? alignDepths(d, pick(["front", "back"] as const)) : setDepthPosition(setCabinetSize(d, c.id, "depth", pick([320, 560, 650])), c.id, pick(["front", "back", { setBack: pick([0, 150, 400]) }] as const))),
        };
        const op = pick(Object.keys(ops));
        const next = ops[op]!();
        const r = edit(d, next);
        done[op] = (done[op] ?? 0) + 1;
        ended.n += r.ended.length;
        expect(cabinetOverlaps(r.design, profile), `run ${run}, ${op} ${c.id}`).toEqual([]);
        expect(r.design.cabinets.map((y) => y.id)).toEqual(next.cabinets.map((y) => y.id));
        d = r.design;
      }
    }
    expect(Math.min(...Object.values(done))).toBeGreaterThan(200);
    expect(ended.n).toBeGreaterThan(20);
  });
});
