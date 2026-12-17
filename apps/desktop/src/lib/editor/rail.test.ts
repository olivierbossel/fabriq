import { createBuild, parseDesign, parseProfile, sampleSwissWorkshop, type DesignInput } from "@timbr/engine";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { frontMotions, moveKindOf, sceneHandles } from "./motion";
import { boxOBB, frontList, furnitureBoxes, obbOverlap, poseOBB, resolveOpenFronts, toggleFront } from "./open-fronts";
import { sceneFittings } from "./scene-fittings";

const profile = parseProfile(sampleSwissWorkshop);

/** A wardrobe with a rail, and what else is in its compartment. */
function wardrobe(kind: "fixed" | "fold_down" | "pull_out", o: { front?: object; more?: object[]; at?: number; width?: number; height?: number; depth?: number; rotation?: 90 } = {}) {
  const b = createBuild(parseDesign({
    schemaVersion: 2, id: "d", name: "Wardrobe", currency: "CHF",
    cabinets: [{
      id: "c1", width: o.width ?? 1000, height: o.height ?? 2200, depth: o.depth ?? 600, ...(o.rotation ? { placement: { x: 0, y: 0, z: 0, rotation: o.rotation } } : {}),
      columns: [{ id: "a", root: { id: "n", ...(o.front ? { front: o.front } : {}), elements: [{ id: "r", type: "rail", kind, ...(o.at ? { at: o.at } : {}) }, ...(o.more ?? [])] } }],
    }],
  } as unknown as DesignInput), profile, { nesting: false });
  const motions = frontMotions(b.cabinets, b.layout);
  const handles = sceneHandles(b.cabinets, b.layout);
  const source = [...b.cabinets[0]!.columns[0]!.root.elements].find((e) => e.type === "rail")!.path;
  const open = (list: "all" | string[]) => resolveOpenFronts({ layout: b.layout, cabinets: b.cabinets, motions, handles, open: list });
  return { b, motions, handles, source, open, list: frontList(b.cabinets, b.layout, motions, handles) };
}

describe("clothes rails that open", () => {
  it("turns a fold-down rail down to the front, and slides a pull-out one; a fixed one stays", () => {
    const lift = wardrobe("fold_down");
    const m = lift.motions.get(lift.source)!;
    const tube = m.boxes![0]!;
    const down = poseOBB(boxOBB(tube.center, tube.center), m).c;
    expect(tube.center[1] - down[1]).toBeGreaterThan(300); // lower
    expect(down[2]).toBeGreaterThan(0); // out of the cabinet, whose front is at 0
    expect(lift.open([lift.source]).amounts.get(lift.source)).toBe(1);

    const out = wardrobe("pull_out");
    expect(out.motions.get(out.source)).toMatchObject({ kind: "slide" });
    expect(out.open([out.source]).amounts.get(out.source)).toBe(1);

    expect(wardrobe("fixed").motions.size).toBe(0);
    // Like the doors, not in a cabinet turned in the room.
    expect(wardrobe("fold_down", { rotation: 90 }).motions.size).toBe(0);
  });

  it.each(["fold_down", "pull_out"] as const)("a %s rail is listed, and opens the door in front of it first", (kind) => {
    const w = wardrobe(kind, { front: { kind: "double" } });
    const info = w.list.find((f) => f.source === w.source)!;
    expect(info).toMatchObject({ kind: "rail", ordinal: 1, column: 0 });
    expect(info.behind).toHaveLength(2);
    const r = w.open([w.source]);
    expect(r.amounts.get(w.source)).toBeGreaterThan(0.5);
    expect(r.auto.size).toBe(2);
    expect(moveKindOf(w.motions.get(w.source)!)).toBe("slide"); // waits for the doors, as a drawer does
    // A door shut takes the rail in with it.
    expect(toggleFront([{ source: info.behind[0]!, amount: 1 }, { source: w.source, amount: 1 }], info.behind[0]!, true, w.list)).toEqual([]);
  });

  it("keeps a lift's arms above the shelf under it, so that it opens over it", () => {
    const w = wardrobe("fold_down", { more: [{ id: "s", type: "shelf", at: 1300 }] });
    const shelf = w.b.layout.parts.find((p) => p.role.endsWith("_shelf"))!;
    const m = w.motions.get(w.source)!;
    expect(m.kind === "turn" && m.pivot[1]).toBeGreaterThan(shelf.z + shelf.dz);
    expect(w.open([w.source]).amounts.get(w.source)).toBeGreaterThan(0);
  });

  it("moves with the rail what is fixed to it, and leaves its runner and cases in the cabinet", () => {
    for (const [kind, still] of [["fold_down", 2], ["pull_out", 1]] as const) {
      const w = wardrobe(kind);
      const solids = sceneFittings(w.b, profile).filter((f) => f.source === w.source);
      expect(solids.filter((f) => f.fixed)).toHaveLength(still);
      expect(solids.filter((f) => f.hangs)).toHaveLength(kind === "fold_down" ? 1 : 0);
    }
  });

  it("opens in any compartment, without going through anything", () => {
    fc.assert(fc.property(
      fc.constantFrom("fold_down" as const, "pull_out" as const), fc.integer({ min: 400, max: 1200 }), fc.integer({ min: 700, max: 2400 }), fc.integer({ min: 350, max: 700 }),
      fc.constantFrom(undefined, "hinged_left", "double"),
      (kind, width, height, depth, front) => {
        const w = wardrobe(kind, { width, height, depth, ...(front ? { front: { kind: front } } : {}) });
        for (const r of [w.open([w.source]), w.open("all")]) {
          expect(r.amounts.get(w.source)).toBeGreaterThan(0);
          const { fronts, still } = furnitureBoxes(w.b.layout, w.motions, w.handles);
          const posed = [...fronts].map(([s, l]) => [s, l.map((o) => poseOBB(o, r.motions.get(s)!))] as const);
          const rail = posed.find(([s]) => s === w.source)![1];
          const others = [...still, ...posed.filter(([s]) => s !== w.source).flatMap(([, l]) => l)];
          expect(rail.some((a) => others.some((o) => obbOverlap(a, o)))).toBe(false);
        }
      },
    ), { numRuns: 60, seed: 20261217 });
  });
});
