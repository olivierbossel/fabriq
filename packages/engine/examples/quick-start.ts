import { deriveParts, sampleSwissWorkshop } from "@timbr/engine";

const result = deriveParts(
  {
    schemaVersion: 1,
    cabinets: [
      {
        id: "c1",
        name: "Hall cabinet",
        width: 1200, height: 900, depth: 450,
        columns: [
          { sections: [{ kind: "door", door: "left", shelves: 1 }] },
          { width: 500, sections: [{ kind: "drawers", drawers: 3 }] },
        ],
      },
    ],
  },
  sampleSwissWorkshop,
);

for (const p of result.parts) {
  console.log(p.id, p.role, `${p.quantity} × ${p.length} × ${p.width} × ${p.thickness}`, p.boardId);
}
console.log(result.hardware.map((h) => `${h.quantity} × ${h.hardwareId}`).join(", "));
console.log(result.manufacturable ? "manufacturable" : result.messages.filter((m) => m.level === "blocking"));

export { result };
