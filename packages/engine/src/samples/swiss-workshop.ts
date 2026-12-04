import type { CompanyProfileInput } from "../profile.ts";

/**
 * Sample profile of a fictional Swiss workshop ("Atelier Demo Sàrl").
 * EVERY NUMBER IS A PLACEHOLDER to be calibrated with a real workshop. Do not quote real customers with it.
 * Money in CHF excl. VAT, lengths in mm, times in minutes.
 */
export const sampleSwissWorkshop: CompanyProfileInput = {
  id: "atelier-demo",
  name: "Atelier Demo Sàrl (sample, uncalibrated)",
  version: 1,
  machines: [
    {
      id: "saw", name: "Panel saw", kind: "panel_saw", hourlyRate: 95,
      maxPartLength: 3100, maxPartWidth: 2100, minPartLength: 60, minPartWidth: 30,
      perPartMin: 0.5, perMeterMin: 0.2, perOperationMin: 0, kerf: 4.4,
    },
    {
      id: "bander", name: "Edge bander", kind: "edge_bander", hourlyRate: 110,
      minPartLength: 120, minPartWidth: 40,
      perPartMin: 0, perMeterMin: 0.12, perOperationMin: 0.4,
    },
    { id: "cnc", name: "CNC drilling", kind: "cnc", hourlyRate: 120, perPartMin: 0.8, perMeterMin: 0, perOperationMin: 0.05 },
    { id: "assembly", name: "Bench assembly and packing", kind: "assembly", hourlyRate: 85, perPartMin: 1.5, perMeterMin: 0, perOperationMin: 0 },
  ],
  boards: [
    { id: "W1000-19", name: "Premium white", kind: "chipboard", supplierRef: "W1000 ST9", color: "#f3f1ea", thickness: 19, sheetLength: 2800, sheetWidth: 2070, sheetPrice: 78, wasteFactor: 0.15, grain: false, densityKgM3: 650 },
    { id: "H1145-19", name: "Bardolino oak", kind: "chipboard", supplierRef: "H1145 ST10", color: "#b8895a", thickness: 19, sheetLength: 2800, sheetWidth: 2070, sheetPrice: 96, wasteFactor: 0.2, grain: true, densityKgM3: 650 },
    { id: "W1000-16", name: "White, drawer boxes", kind: "chipboard", supplierRef: "W1000 ST9", color: "#f3f1ea", thickness: 16, sheetLength: 2800, sheetWidth: 2070, sheetPrice: 66, wasteFactor: 0.15, grain: false, densityKgM3: 650 },
    { id: "HDF-3", name: "Raw hardboard", kind: "hdf", supplierRef: "HDF raw", color: "#8a6a4c", thickness: 3, sheetLength: 2800, sheetWidth: 2070, sheetPrice: 22, wasteFactor: 0.1, grain: false, densityKgM3: 850 },
  ],
  edgeBands: [
    { id: "ABS-W1000-1", name: "ABS 1 mm W1000", thickness: 1, pricePerMeter: 0.55 },
    { id: "ABS-W1000-2", name: "ABS 2 mm W1000", thickness: 2, pricePerMeter: 0.95 },
  ],
  hardware: [
    { id: "hinge-110", name: "Concealed hinge 110°, soft close", kind: "hinge", unitPrice: 4.8, mountMin: 1.5 },
    { id: "pin-5", name: "Shelf pin 5 mm", kind: "shelf_pin", unitPrice: 0.12, mountMin: 0.1 },
    { id: "cam-dowel", name: "Cam connector + dowel", kind: "connector", unitPrice: 0.45, mountMin: 0.4 },
    { id: "foot-adj", name: "Adjustable foot 100 mm", kind: "foot", unitPrice: 2.1, mountMin: 0.5 },
    { id: "handle-160", name: "Bar handle 160 mm", kind: "handle", unitPrice: 6.5, mountMin: 1 },
    { id: "slide-300", name: "Full-extension slide 300 (pair)", kind: "slide", unitPrice: 38, mountMin: 6, slideLength: 300 },
    { id: "slide-350", name: "Full-extension slide 350 (pair)", kind: "slide", unitPrice: 39.5, mountMin: 6, slideLength: 350 },
    { id: "slide-400", name: "Full-extension slide 400 (pair)", kind: "slide", unitPrice: 41, mountMin: 6, slideLength: 400 },
    { id: "slide-450", name: "Full-extension slide 450 (pair)", kind: "slide", unitPrice: 42.5, mountMin: 6, slideLength: 450 },
    { id: "slide-500", name: "Full-extension slide 500 (pair)", kind: "slide", unitPrice: 44, mountMin: 6, slideLength: 500 },
    { id: "slide-550", name: "Full-extension slide 550 (pair)", kind: "slide", unitPrice: 46, mountMin: 6, slideLength: 550 },
  ],
  construction: {
    carcassBoardId: "W1000-19",
    frontBoardId: "W1000-19",
    backBoardId: "HDF-3",
    drawerBoxBoardId: "W1000-16",
    drawerBottomBoardId: "HDF-3",
    carcassEdgeId: "ABS-W1000-1",
    frontEdgeId: "ABS-W1000-2",
    back: { type: "inset", grooveDepth: 8, insetFromRear: 10 },
    base: { type: "plinth", height: 80 },
    doorGap: 3,
    adjustableShelf: { widthClearance: 2, frontSetback: 20, holePitch: 32 },
    maxShelfSpan: 800,
    maxDoorWidth: 600,
    hingeTable: [
      { maxDoorHeight: 900, count: 2 },
      { maxDoorHeight: 1600, count: 3 },
      { maxDoorHeight: 2000, count: 4 },
      { maxDoorHeight: 2400, count: 5 },
    ],
    hingeId: "hinge-110",
    shelfPinId: "pin-5",
    connectorId: "cam-dowel",
    connectorsPerJoint: 2,
    handleId: "handle-160",
    drawer: { minFrontHeight: 90, boxWidthDeduction: 42, boxHeightDeduction: 40, rearClearance: 10 },
  },
  pricing: {
    costCurrency: "CHF",
    perOrderFixed: 60,
    perCabinetFixed: 25,
    channels: { b2c: 2.1, pro: 1.8 },
    markets: [
      { code: "CH", name: "Switzerland", currency: "CHF", fxFromCost: 1, vatRate: 0.081, rounding: 0.05 },
      { code: "FR", name: "France", currency: "EUR", fxFromCost: 1.06, vatRate: 0.2, rounding: 0.01 },
      { code: "DE", name: "Germany", currency: "EUR", fxFromCost: 1.06, vatRate: 0.19, rounding: 0.01 },
    ],
  },
  // Material from the optimised cutting plan; offcuts of at least 600 × 300 mm go back to stock at half their value.
  nesting: { mode: "optimised", minOffcutLength: 600, minOffcutWidth: 300, offcutCredit: 0.5 },
  // Fictional address and the example QR-IBAN of the Swiss Payment Standards: replace them with the workshop's own.
  contact: {
    street: "Rue de l'Atelier", buildingNumber: "12", postalCode: "1003", town: "Lausanne", country: "CH",
    phone: "+41 21 555 01 23", email: "devis@atelier-demo.example", website: "atelier-demo.example", vatNumber: "CHE-123.456.789 TVA",
  },
  payment: { iban: "CH44 3199 9123 0008 8901 2", reference: "creditor" },
  documents: {
    quoteValidityDays: 30,
    conditions: {
      en: "Prices in the currency shown, VAT included. Delivery and installation are not included unless stated. Payment within 30 days of delivery, net. This quote is based on the dimensions given; final dimensions are confirmed on site.",
      fr: "Prix dans la monnaie indiquée, TVA comprise. Livraison et pose non comprises sauf mention contraire. Paiement à 30 jours net dès la livraison. Ce devis repose sur les dimensions communiquées\u00a0; les dimensions définitives sont confirmées sur place.",
      de: "Preise in der angegebenen Währung, inkl. MWST. Lieferung und Montage nicht inbegriffen, sofern nicht anders vermerkt. Zahlung innert 30 Tagen nach Lieferung, netto. Diese Offerte beruht auf den angegebenen Massen; die definitiven Masse werden vor Ort bestätigt.",
      it: "Prezzi nella valuta indicata, IVA inclusa. Consegna e montaggio non inclusi salvo indicazione contraria. Pagamento a 30 giorni netto dalla consegna. La presente offerta si basa sulle misure indicate; le misure definitive sono confermate sul posto.",
    },
    qrBill: true,
  },
};
