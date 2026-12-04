import { createQuote, sampleSwissWorkshop } from "@craft/engine";

const quote = createQuote(
  {
    schemaVersion: 1,
    cabinets: [{ id: "c1", width: 800, height: 2000, depth: 400, columns: [{ sections: [{ kind: "open", shelves: 4 }] }] }],
  },
  sampleSwissWorkshop,
  { market: "CH", channel: "b2c", now: new Date() },
);

for (const l of quote.costLines) {
  console.log(l.category.padEnd(9), l.label.padEnd(40), `${l.quantity} ${l.unit} × ${l.unitCost}`, "=", l.total.toFixed(2));
}
console.log("cost", quote.totalCost.toFixed(2), quote.costCurrency, "·", quote.weightKg, "kg");
if (quote.price) {
  const { net, vat, gross, currency } = quote.price;
  console.log(`net ${net.toFixed(2)} + VAT ${vat.toFixed(2)} = ${gross.toFixed(2)} ${currency}`);
} else {
  console.log("needs review:", quote.messages.filter((m) => m.level === "blocking").map((m) => m.code));
}

export { quote };
