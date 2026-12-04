import type { DesignInput } from "@timbr/engine";

/** Demonstration project shipped with the app. Synthetic: no real customer. */
export const sampleProject: { name: string; customer: string; design: DesignInput } = {
  name: "Living-room wall unit",
  customer: "Sample project",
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
