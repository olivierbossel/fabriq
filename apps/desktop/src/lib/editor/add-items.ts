import { addElementAt, lookup, remove, setFront, split, splitAt, type CompanyProfile, type Design, type DesignRef, type FrontKind, type NewElement } from "@timbr/engine";
import type { PictureName } from "../../components/editor/pictures";
import type { Messages } from "../../i18n";
import type { OpeningTarget } from "./hits";
import type { Selection } from "./selection";

/** Height of one drawer front when drawers go into a tall niche. */
const DRAWER_HEIGHT = 180;

export interface AddItem {
  key: string;
  label: string;
  picture: PictureName;
  /** Why it cannot be added. */
  disabled?: string | undefined;
  run: () => { design: Design; select?: Selection } | null;
}

export interface AddGroup {
  id: "shelves" | "drawers" | "hanging" | "dividers" | "doors" | "flaps" | "back" | "cutouts";
  title: string;
  items: AddItem[];
}

/**
 * What can be added to a niche, by the editor tab it belongs to: the cards of a click and the right-click menu. Shelves,
 * rails and drawers land at height `at` in the niche; fronts cover it; a hole goes where it was pointed at.
 */
export function addItems({ design: d, profile: p, opening, at, u: clickU, thickness, hasGlass, t }: {
  design: Design;
  profile: CompanyProfile;
  opening: OpeningTarget;
  at: number;
  u: number;
  /** Of the cabinet's boards. */
  thickness: number;
  hasGlass: boolean;
  t: Messages;
}): { interior: AddGroup[]; fronts: AddGroup[]; back: AddGroup[] } {
  const a = t.ed.add;
  const ref = opening.ref;
  const noGlass = hasGlass ? undefined : a.noGlass;

  const element = (e: NewElement, h: number | undefined = at) => () => {
    const r = addElementAt(d, ref, e, h, p);
    if (r.design === d) return null;
    return { design: r.design, ...(r.ref ? { select: { kind: r.ref.elementId ? "element" : "compartment", ref: r.ref } as Selection } : {}) };
  };
  const drawers = (count: number) => () => {
    const r = addDrawers(d, ref, opening, at, count, thickness, p);
    return r ? { design: r.design, select: { kind: "element", ref: r.ref } as Selection } : null;
  };
  const front = (kind: FrontKind, glass = false) => () => {
    const next = setFront(d, ref, glass ? { kind, glass: true } : { kind });
    return next === d ? null : { design: next, select: { kind: "front", ref: { ...ref, front: true } } as Selection };
  };
  const node = lookup(d, ref).hit?.node;
  const ownBack = node?.elements?.find((e) => e.type === "back");
  const interior: AddGroup[] = [];
  const fronts: AddGroup[] = [];
  const back: AddGroup[] = [];
  interior.push({
    id: "shelves", title: a.shelves,
    items: [
      { key: "adj", label: a.shelfAdjustable, picture: "shelf_adjustable", run: element({ type: "shelf" }) },
      { key: "fixed", label: a.shelfFixed, picture: "shelf_fixed", run: element({ type: "shelf", mount: "fixed" }) },
      { key: "glass", label: a.shelfGlass, picture: "shelf_glass", disabled: noGlass, run: element({ type: "shelf", glass: true }) },
      { key: "half", label: a.shelfHalf, picture: "shelf_half", run: element({ type: "shelf", depth: "half" }) },
      { key: "pullout", label: a.pullout, picture: "pullout", run: element({ type: "pullout_shelf" }) },
    ],
  });
  interior.push({
    id: "drawers", title: a.drawers,
    items: [1, 2, 3].map((n) => ({ key: `dr${n}`, label: a.drawerCount(n), picture: `drawers_${n}` as PictureName, run: drawers(n) })),
  });
  interior.push({
    id: "hanging", title: a.hanging,
    items: [
      { key: "rail", label: a.railFixed, picture: "rail_fixed", run: element({ type: "rail", kind: "fixed" }) },
      { key: "lift", label: a.railFoldDown, picture: "rail_fold_down", run: element({ type: "rail", kind: "fold_down" }) },
      { key: "pull", label: a.railPullOut, picture: "rail_pull_out", run: element({ type: "rail", kind: "pull_out" }) },
    ],
  });
  interior.push({
    id: "dividers", title: a.dividers,
    items: [2, 3].map((n) => ({
      key: `div${n}`, label: a.niches(n), picture: `niches_${n}` as PictureName,
      run: () => {
        const r = split(d, ref, "width", n, p);
        return r.design === d ? null : { design: r.design, select: { kind: "compartment", ref } as Selection };
      },
    })),
  });
  const covered = opening.coveredBy ? a.hasFront : undefined;
  const door = (kind: FrontKind, label: string, picture: PictureName, glass = false): AddItem => ({
    key: `${kind}${glass ? "g" : ""}`, label, picture, disabled: covered ?? (glass ? noGlass : undefined), run: front(kind, glass),
  });
  fronts.push({
    id: "doors", title: a.doors,
    items: [
      door("hinged_left", t.ed.doorKinds.hinged_left, "hinged_left"),
      door("hinged_right", t.ed.doorKinds.hinged_right, "hinged_right"),
      door("double", t.ed.doorKinds.double, "double"),
      door("hinged_left", a.glassDoor, "glass_door", true),
      door("double", a.glassPair, "glass_pair", true),
    ],
  });
  fronts.push({
    id: "flaps", title: a.flaps,
    items: [
      door("lift_up", t.ed.doorKinds.lift_up, "lift_up"),
      door("drop_down", t.ed.doorKinds.drop_down, "drop_down"),
      door("panel", t.ed.doorKinds.panel, "panel"),
    ],
  });
  back.push({
    id: "back", title: a.back,
    items: [
      ownBack
        ? { key: "noback", label: a.noBack, picture: "back_none", run: () => ({ design: remove(d, { ...ref, elementId: ownBack.id }, p), select: { kind: "compartment", ref } }) }
        : { key: "back", label: a.backPanel, picture: "back_panel", run: element({ type: "back" }, undefined) },
    ],
  });
  const u = Math.round(Math.max(0, Math.min(opening.w, clickU)));
  back.push({
    id: "cutouts", title: a.cutouts,
    items: [
      { key: "round", label: a.holeRound, picture: "hole_round", run: element({ type: "cutout", panel: "back", shape: "round", width: 60, u, v: Math.round(at) }, undefined) },
      { key: "rect", label: a.holeRect, picture: "hole_rect", run: element({ type: "cutout", panel: "back", shape: "rect", width: 120, height: 80, u, v: Math.round(at) }, undefined) },
    ],
  });
  return { interior, fronts, back };
}

/**
 * Drawers at a clicked height. In a niche much taller than the drawers, the niche is split so the drawers take a band
 * of their own at the bottom (clicked in the lower half) or at the top; otherwise they fill the niche.
 */
export function addDrawers(design: Design, ref: DesignRef, o: Pick<OpeningTarget, "h">, at: number, count: number, thickness: number, profile: CompanyProfile): { design: Design; ref: DesignRef } | null {
  const band = count * DRAWER_HEIGHT;
  const { hit } = lookup(design, ref);
  const crowded = (hit?.node.elements ?? []).some((e) => e.type !== "back" && e.type !== "cutout");
  if (crowded || o.h < band * 1.6 + thickness) {
    // Below the click, with room for at least the smallest fronts; what stood in that band goes (engine rule).
    const cut = Math.max(at, count * profile.construction.drawer.minFrontHeight + thickness / 2);
    const r = addElementAt(design, ref, { type: "drawers", count }, crowded ? cut : undefined, profile);
    return r.design === design || !r.ref ? null : { design: r.design, ref: r.ref };
  }
  const low = at < o.h / 2;
  const cut = low ? band + thickness / 2 : o.h - band - thickness / 2;
  const s = splitAt(design, ref, "height", cut, profile, low ? { lowerFresh: true } : {});
  if (s.design === design || !s.ref) return null;
  let target: DesignRef = s.ref;
  if (!low) {
    const { hit: h2 } = lookup(s.design, s.ref);
    const kids = h2?.parent?.split?.children;
    const next = kids && h2 ? kids[h2.index + 1] : undefined;
    if (!next) return null;
    target = { ...s.ref, nodeId: next.id };
  }
  const r = addElementAt(s.design, target, { type: "drawers", count }, undefined, profile);
  return r.design === s.design || !r.ref ? null : { design: r.design, ref: r.ref };
}
