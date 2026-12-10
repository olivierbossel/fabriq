import { projectOf, type DesignInput } from "@timbr/engine";
import type { ProjectInput } from "./lib/projects";

/**
 * Demonstration project shipped with the app and added to the store on first start. Synthetic: no real customer.
 * Its one meuble (a version 2 design) is also the first meuble of new projects, which the design editor then changes.
 */
export const sampleDesign: DesignInput = {
  schemaVersion: 2,
  cabinets: [
    {
      id: "c1",
      name: "Wall unit",
      width: 2400,
      height: 2000,
      depth: 420,
      materials: { front: { boardId: "H1145-19" } },
      columns: [
        { id: "col0", root: { id: "root", split: { along: "height", children: [
          { id: "sec0", size: 720, front: { kind: "double" }, elements: [{ id: "shelf0", type: "shelf" }] },
          { id: "sec1", elements: [{ id: "shelf0", type: "shelf" }, { id: "shelf1", type: "shelf" }] },
        ] } } },
        { id: "col1", width: 600, root: { id: "root", split: { along: "height", children: [
          { id: "sec0", size: 720, elements: [{ id: "drawers", type: "drawers", count: 3 }] },
          { id: "sec1", elements: [{ id: "shelf0", type: "shelf" }, { id: "shelf1", type: "shelf" }] },
        ] } } },
        { id: "col2", root: { id: "root", split: { along: "height", children: [
          { id: "sec0", size: 720, front: { kind: "double" }, elements: [{ id: "shelf0", type: "shelf" }] },
          { id: "sec1", elements: [{ id: "shelf0", type: "shelf" }, { id: "shelf1", type: "shelf" }] },
        ] } } },
      ],
    },
  ],
};

export const sampleProject: ProjectInput = {
  name: "Living-room wall unit",
  customer: "Sample project",
  notes: "",
  design: projectOf(sampleDesign, "Wall unit"),
};
