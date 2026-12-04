import type { EngineMessage, PartRole } from "@timbr/engine";

/** UI text for engine codes. The engine returns codes and parameters only; text lives here (i18n later). */
export const ROLE_LABEL: Record<PartRole, string> = {
  side: "Side",
  top: "Top",
  bottom: "Bottom",
  upright: "Upright",
  fixed_shelf: "Shelf, fixed",
  adjustable_shelf: "Shelf, adjustable",
  back: "Back",
  plinth: "Plinth",
  door: "Door",
  drawer_front: "Drawer front",
  drawer_side: "Drawer side",
  drawer_box_end: "Drawer front/back",
  drawer_bottom: "Drawer bottom",
};

const p = (m: EngineMessage, k: string) => m.params[k];

export function messageText(m: EngineMessage): string {
  switch (m.code) {
    case "dimensions_overflow":
      return `Given ${p(m, "axis")}s exceed the ${p(m, "available")} mm available`;
    case "dimensions_adjusted":
      return `${p(m, "axis") === "width" ? "Width" : "Height"} adjusted from ${p(m, "from")} to ${p(m, "to")} mm to fill the space`;
    case "invalid_dimension":
      return `Computed size ${p(m, "length")} × ${p(m, "width")} mm is not possible`;
    case "part_exceeds_sheet":
      return `Larger than the ${p(m, "sheetLength")} × ${p(m, "sheetWidth")} mm usable sheet`;
    case "part_exceeds_machine":
      return `Too large for machine ${p(m, "machineId")}`;
    case "part_too_small":
      return `Too small for machine ${p(m, "machineId")}`;
    case "shelf_span_exceeded":
      return `Span ${p(m, "span")} mm over ${p(m, "max")} mm: may sag`;
    case "door_too_wide":
      return `Leaf ${p(m, "width")} mm wider than ${p(m, "max")} mm recommended`;
    case "door_too_tall":
      return `Leaf ${p(m, "height")} mm taller than the hinge table (${p(m, "max")} mm)`;
    case "drawer_front_too_small":
      return `Front ${p(m, "height")} mm under the ${p(m, "min")} mm minimum`;
    case "no_slide_fits":
      return `No slide fits in ${p(m, "available")} mm (shortest ${p(m, "shortest")} mm)`;
    case "no_back_stability":
      return "No back panel: check stability";
  }
}

/** Short flag shown in a part row. */
export const MESSAGE_FLAG: Record<EngineMessage["code"], string> = {
  dimensions_overflow: "overflow",
  dimensions_adjusted: "adjusted",
  invalid_dimension: "invalid",
  part_exceeds_sheet: "over sheet",
  part_exceeds_machine: "over machine",
  part_too_small: "too small",
  shelf_span_exceeded: "may sag",
  door_too_wide: "too wide",
  door_too_tall: "too tall",
  drawer_front_too_small: "too low",
  no_slide_fits: "no slide",
  no_back_stability: "back",
};
