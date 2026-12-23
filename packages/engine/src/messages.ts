/** Every message code the engine can emit. Text lives in the UI (i18n), never in the engine. */
export type MessageCode =
  | "dimensions_overflow"
  | "dimensions_adjusted"
  | "invalid_dimension"
  | "part_exceeds_sheet"
  | "part_exceeds_machine"
  | "part_too_small"
  | "shelf_span_exceeded"
  | "door_too_wide"
  | "door_too_tall"
  | "drawer_front_too_small"
  | "no_slide_fits"
  | "no_back_stability"
  | "glass_too_large"
  | "glass_too_small"
  | "flap_too_small"
  | "flap_too_large"
  | "lift_up_above_cabinet"
  | "cutout_too_close"
  | "cutout_no_panel"
  | "overhang_exceeded"
  | "carcass_board_missing"
  | "no_glass_board"
  | "fitting_not_set"
  | "hinge_count_below_rule"
  | "column_exceeds_cabinet"
  | "column_sizes_with_overhang"
  | "column_depth_step_too_small"
  | "sloped_top_unsupported"
  | "sloped_top_height"
  | "sloped_top_too_steep"
  | "sloped_top_joints"
  | "corner_unsupported"
  | "corner_radius"
  | "corner_clash"
  | "front_in_curve"
  | "corner_joints"
  | "kerf_radius_tight"
  | "no_board_at_thickness";

export type MessageLevel = "info" | "warning" | "blocking";

export interface EngineMessage {
  code: MessageCode;
  level: MessageLevel;
  params: Record<string, string | number>;
  cabinetId: string;
  /** Merged part line id (for example "P03") when the message concerns a part. */
  partId?: string;
  /** Design path when the message concerns a design element, for example "c1/col0/sec2". */
  path?: string;
}

export function isManufacturable(messages: readonly EngineMessage[]): boolean {
  return !messages.some((m) => m.level === "blocking");
}
