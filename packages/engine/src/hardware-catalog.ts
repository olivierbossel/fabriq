import type { CompanyProfile, Construction, Hardware } from "./profile.ts";

/**
 * Hardware roles: what a fitting does in a cabinet. A design can choose the model of each role for the whole furniture
 * (`defaults.hardware`) or one cabinet (`cabinet.hardware`); the workshop's construction gives the rest.
 */
export const HARDWARE_ROLES = [
  "hinge", "wideHinge", "glassHinge", "slide", "liftUp", "dropDown", "pushLatch", "shelfPin", "connector", "foot",
  "wallHanger", "panelClip", "rail", "railFoldDown", "railPullOut",
] as const;
export type HardwareRole = (typeof HARDWARE_ROLES)[number];

/** The kind of item each role takes. */
export const ROLE_KIND: Record<HardwareRole, Hardware["kind"]> = {
  hinge: "hinge", wideHinge: "hinge", glassHinge: "hinge", slide: "slide", liftUp: "other", dropDown: "other", pushLatch: "other",
  shelfPin: "shelf_pin", connector: "connector", foot: "foot", wallHanger: "other", panelClip: "other", rail: "other",
  railFoldDown: "other", railPullOut: "other",
};

/** The workshop's model for a role (its construction settings). Slides have none: they are picked by length. */
export function roleDefault(c: Construction, role: HardwareRole): string | undefined {
  switch (role) {
    case "hinge": return c.hingeId;
    case "wideHinge": return c.fittings?.wideHinge;
    case "glassHinge": return c.fittings?.glassHinge;
    case "slide": return undefined;
    case "liftUp": return c.fittings?.liftUpStay;
    case "dropDown": return c.fittings?.dropDownStay;
    case "pushLatch": return c.fittings?.pushLatch;
    case "shelfPin": return c.shelfPinId;
    case "connector": return c.connectorId;
    case "foot": return c.footId;
    case "wallHanger": return c.fittings?.wallHanger;
    case "panelClip": return c.fittings?.panelClip;
    case "rail": return c.fittings?.rail;
    case "railFoldDown": return c.fittings?.railFoldDown;
    case "railPullOut": return c.fittings?.railPullOut;
  }
}

/** Prefix of the standard catalog's ids. */
export const STANDARD_PREFIX = "std:";

type Entry = Omit<Hardware, "unitPrice" | "mountMin"> & { role: HardwareRole };
const item = (e: Entry): Hardware => ({ unitPrice: 0, mountMin: 0, ...e });

const hinge = (brand: string, series: string, key: string, angle: number, softClose: boolean, role: HardwareRole = "hinge") =>
  item({ id: `${STANDARD_PREFIX}${key}`, name: `${brand} ${series} ${angle}°`, kind: "hinge", brand, series, role, angle, softClose });

/** One slide per length of a series: 270 to 600 mm (or the given lengths), in steps of 50. */
const slides = (brand: string, series: string, key: string, runner: NonNullable<Hardware["runner"]>, maxLoadKg: number, lengths = [270, 300, 350, 400, 450, 500, 550, 600]) =>
  lengths.map((len) => item({
    id: `${STANDARD_PREFIX}${key}-${len}`, name: `${brand} ${series} ${len} mm`, kind: "slide", brand, series, role: "slide",
    slideLength: len, runner, softClose: runner === "soft_close", maxLoadKg,
  }));

const lift = (brand: string, series: string, key: string, liftType: NonNullable<Hardware["liftType"]>, role: HardwareRole = "liftUp") =>
  item({ id: `${STANDARD_PREFIX}${key}`, name: `${brand} ${series}`, kind: "other", brand, series, role, liftType, softClose: true });

const other = (key: string, name: string, kind: Hardware["kind"], role: HardwareRole, brand?: string, series?: string) =>
  item({ id: `${STANDARD_PREFIX}${key}`, name, kind, role, ...(brand ? { brand } : {}), ...(series ? { series } : {}) });

/**
 * Industry-standard hardware the workshop can choose from without adding it to its catalog first: the main ranges of
 * Blum, Hettich and Grass, and generic parts. No prices or order references (the workshop adds its own by adding the
 * item to its profile under the same id). All hinges are 35 mm cup hinges, drilled as the profile's machining says.
 */
export const STANDARD_HARDWARE: readonly Hardware[] = [
  // Hinges
  hinge("Blum", "CLIP top", "blum-cliptop-110", 110, false),
  hinge("Blum", "CLIP top BLUMOTION", "blum-cliptop-110-bm", 110, true),
  hinge("Blum", "CLIP top BLUMOTION", "blum-cliptop-155-bm", 155, true, "wideHinge"),
  hinge("Blum", "CLIP top glass door", "blum-cliptop-glass-94", 94, false, "glassHinge"),
  hinge("Hettich", "Sensys", "hettich-sensys-110", 110, false),
  hinge("Hettich", "Sensys Silent System", "hettich-sensys-110-silent", 110, true),
  hinge("Hettich", "Sensys Silent System", "hettich-sensys-165-silent", 165, true, "wideHinge"),
  hinge("Hettich", "Sensys glass door", "hettich-sensys-glass-110", 110, true, "glassHinge"),
  hinge("Grass", "Tiomos", "grass-tiomos-110", 110, true),
  hinge("Grass", "Tiomos", "grass-tiomos-160", 160, true, "wideHinge"),
  // Runners and drawer systems
  ...slides("Blum", "MOVENTO", "blum-movento", "soft_close", 40),
  ...slides("Blum", "TANDEM", "blum-tandem", "soft_close", 30),
  ...slides("Blum", "LEGRABOX", "blum-legrabox", "soft_close", 40),
  ...slides("Blum", "TANDEMBOX", "blum-tandembox", "soft_close", 30),
  ...slides("Blum", "MOVENTO TIP-ON BLUMOTION", "blum-movento-tipon", "push", 40),
  ...slides("Hettich", "Actro 5D", "hettich-actro", "soft_close", 40),
  ...slides("Hettich", "Quadro", "hettich-quadro", "soft_close", 30),
  ...slides("Hettich", "AvanTech YOU", "hettich-avantech", "soft_close", 40),
  ...slides("Hettich", "ArciTech", "hettich-arcitech", "soft_close", 40),
  ...slides("Grass", "Dynapro", "grass-dynapro", "soft_close", 40),
  ...slides("Grass", "Nova Pro Scala", "grass-novapro", "soft_close", 40),
  ...slides("Grass", "Vionaro", "grass-vionaro", "soft_close", 40),
  ...slides("Generic", "ball-bearing runner", "generic-ball", "standard", 35),
  // Lift systems and flap stays
  lift("Blum", "AVENTOS HK-XS", "blum-aventos-hkxs", "stay"),
  lift("Blum", "AVENTOS HK top", "blum-aventos-hk", "stay"),
  lift("Blum", "AVENTOS HF top", "blum-aventos-hf", "bifold"),
  lift("Blum", "AVENTOS HL top", "blum-aventos-hl", "parallel"),
  lift("Blum", "AVENTOS HS top", "blum-aventos-hs", "up_over"),
  lift("Hettich", "Lift Advanced HKS", "hettich-lift-hks", "stay"),
  lift("Hettich", "WingLine L", "hettich-wingline", "bifold"),
  lift("Grass", "Kinvaro T-slim", "grass-kinvaro-tslim", "stay"),
  lift("Grass", "Kinvaro F-20", "grass-kinvaro-f20", "bifold"),
  lift("Generic", "flap stay", "generic-flap-stay", "stay", "dropDown"),
  lift("Blum", "drop-down flap stay", "blum-flap-stay", "stay", "dropDown"),
  // Push to open
  other("blum-tipon", "Blum TIP-ON", "other", "pushLatch", "Blum", "TIP-ON"),
  other("hettich-push", "Hettich Push to open", "other", "pushLatch", "Hettich", "Push to open"),
  other("grass-tipmatic", "Grass Tipmatic", "other", "pushLatch", "Grass", "Tipmatic"),
  // Generic parts
  other("shelf-pin-5", "Shelf pin 5 mm", "shelf_pin", "shelfPin"),
  other("cam-15", "Cam connector 15 mm with bolt", "connector", "connector"),
  other("dowel-8x35", "Dowel 8 × 35 mm", "connector", "connector"),
  other("foot-adjustable", "Adjustable foot", "foot", "foot"),
  other("wall-hanger", "Wall-unit hanger with rail", "other", "wallHanger"),
  other("panel-clip", "Fixed-panel clip", "other", "panelClip"),
  other("rail-oval", "Hanging rail with supports", "other", "rail"),
  other("rail-fold-down", "Fold-down wardrobe lift", "other", "railFoldDown"),
  other("rail-pull-out", "Pull-out clothes rail", "other", "railPullOut"),
];

const STANDARD = new Map(STANDARD_HARDWARE.map((h) => [h.id, h]));

/** A hardware item: the workshop's own (which may override a standard id), else the standard catalog's. */
export function hardwareOf(profile: Pick<CompanyProfile, "hardware">, id: string | undefined): Hardware | undefined {
  if (!id) return undefined;
  return profile.hardware.find((h) => h.id === id) ?? STANDARD.get(id);
}

/** The role of an item: its own, else the role its kind implies (a hinge, a foot…), else none. */
export function roleOf(h: Hardware): HardwareRole | undefined {
  if (h.role && (HARDWARE_ROLES as readonly string[]).includes(h.role)) return h.role as HardwareRole;
  const k: Partial<Record<Hardware["kind"], HardwareRole>> = { hinge: "hinge", slide: "slide", shelf_pin: "shelfPin", connector: "connector", foot: "foot" };
  return k[h.kind];
}

/** Items that can fill a role: the workshop's first, then the standard catalog's (hinges of any hinge role). */
export function hardwareFor(profile: Pick<CompanyProfile, "hardware">, role: HardwareRole): Hardware[] {
  const fits = (h: Hardware) => {
    const r = roleOf(h);
    if (ROLE_KIND[role] === "hinge") return h.kind === "hinge";
    return r === role || (r === undefined && h.kind === ROLE_KIND[role] && h.kind !== "other");
  };
  const own = profile.hardware.filter(fits);
  return [...own, ...STANDARD_HARDWARE.filter((h) => fits(h) && !own.some((o) => o.id === h.id))];
}
