import { deriveParts, sampleSwissWorkshop } from "@timbr/engine";

const result = deriveParts(
  {
    schemaVersion: 2,
    cabinets: [
      {
        id: "c1",
        name: "Hall cabinet",
        width: 1200, height: 900, depth: 450,
        columns: [
          { id: "left", root: { id: "n", front: { kind: "hinged_left" }, elements: [{ id: "s", type: "shelf" }] } },
          { id: "right", width: 500, root: { id: "n", elements: [{ id: "d", type: "drawers", count: 3 }] } },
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
