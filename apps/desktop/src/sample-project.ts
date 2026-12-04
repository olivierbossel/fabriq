import type { ProjectInput } from "./lib/projects";

/**
 * Demonstration project shipped with the app and added to the store on first start. Synthetic: no real customer.
 * Its design is also the starting design of new projects, which the design editor then changes.
 */
export const sampleProject: ProjectInput = {
  name: "Living-room wall unit",
  customer: "Sample project",
  notes: "",
  design: {
    schemaVersion: 1,
    cabinets: [
      {
        id: "c1",
        name: "Wall unit",
        width: 2400,
        height: 2000,
        depth: 420,
        frontBoardId: "H1145-19",
        columns: [
          { sections: [{ kind: "door", door: "double", shelves: 1, height: 720 }, { kind: "open", shelves: 2 }] },
          { width: 600, sections: [{ kind: "drawers", drawers: 3, height: 720 }, { kind: "open", shelves: 2 }] },
          { sections: [{ kind: "door", door: "double", shelves: 1, height: 720 }, { kind: "open", shelves: 2 }] },
        ],
      },
    ],
  },
};
