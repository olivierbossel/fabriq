import type { DesignInput } from "@timbr/engine";
import { sampleProject } from "../../sample-project";

/**
 * The "Inner drawers" test project: the sample wall unit with, in column 1, a pair of doors over three inner drawers
 * (720 mm high) under a shelf; column 2 keeps its overlay drawers. The user's layout of the inner-drawer and
 * snap-back reports.
 */
export const innerDrawersDesign: DesignInput = {
  ...sampleProject.design,
  cabinets: [{ ...sampleProject.design.cabinets[0]!, columns: [
    { id: "col0", root: { id: "root", split: { along: "height", children: [
      { id: "sec0", size: 720, front: { kind: "double" }, elements: [{ id: "drawers", type: "drawers", count: 3, inner: true }] },
      { id: "sec1", elements: [{ id: "shelf0", type: "shelf" }] },
    ] } } },
    ...sampleProject.design.cabinets[0]!.columns.slice(1),
  ] }],
} as DesignInput;

/** Its fronts: the two leaves, the inner drawers (drawer2 is the top one) and the overlay drawers beside them. */
export const INNER = {
  doorL: "c1/col0/sec0/doorL",
  doorR: "c1/col0/sec0/doorR",
  drawers: ["c1/col0/sec0/drawer2", "c1/col0/sec0/drawer1", "c1/col0/sec0/drawer0"],
  beside: ["c1/col1/sec0/drawer2", "c1/col1/sec0/drawer1", "c1/col1/sec0/drawer0"],
} as const;
