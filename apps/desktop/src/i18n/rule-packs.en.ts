import type { SwissRuleKey, SwissValueKey } from "@timbr/ai";

/** Texts of a pack: its name, where it comes from, its rules (values named without the pack's prefix) and its values' names. */
interface PackText<R extends string, V extends string> {
  title: string;
  menu: string;
  hint: string;
  source: (sheet: string) => string;
  rule: Record<R, string>;
  value: Record<V, string>;
}

/** Packs of rules (DESIGN.md: Rule packs): the interface's words, then the texts of each pack. */
export const rulePacksEn = {
  button: "Rule packs…",
  there: "Applied: change the size system or the rules",
  locked: "Kept up to date with Fabriq. Turn off the rules you don't want, or copy one to your rules to word it differently.",
  system: "Size system",
  pick: "Choose a size system to see its rules.",
  rules: "Rules",
  valuesHint: "They come with the pack, in Values, where you can change their figures.",
  kept: "changed by you",
  values: "Values",
  builtin: "Standard values that follow the system",
  builtinHint: "They are the AI's defaults for what a drawing doesn't say. Values you changed yourself stay.",
  step: (ids: string) => `Turn off ${ids}, which sizes units in round steps instead of following this system`,
  over: (on: number, max: number) => `${on} rules on, ${max} at most are used: the last of these rules will be left out.`,
  sheet: (s: string) => `Sheet ${s}`,
  cancel: "Cancel",
  include: (text: string) => `Use: ${text}`,
  applied: (name: string) => `${name} applied`,
  updated: (name: string) => `${name} updated`,
  apply: "Apply",
  update: "Update",
  changeSystem: "Size system…",
  noSystem: "Choose a size system to use this pack.",
  remove: "Remove the pack",
  removeHint: "Your own rules stay. Those that use its values get the figures instead.",
  removed: (name: string) => `${name} removed`,
  undo: "Undo",
  fresh: "New",
  freshHint: "Added by an update of Fabriq since you last looked",
  freshCount: (n: number) => `${n} new`,
  markSeen: "Mark as seen",
  copy: "Copy to my rules",
  copyHint: "Makes a copy you can edit in your rules, and turns this one off",
  copied: (id: string) => `Copied to your rules as ${id}`,
  unknown: (id: string) => `“${id}”: this pack needs a newer Fabriq`,
  packs: {
    swiss: {
      title: "Swiss kitchens",
      menu: "Cuisine Suisse technical manual (05/2023)",
      hint: "Industry rules from the Cuisine Suisse technical manual (05/2023), for all your furniture. The AI follows them when a drawing doesn't say otherwise. Your own rules and your habits come first.",
      source: (s: string) => `Cuisine Suisse manual, ${s}`,
      rule: {
        base_widths: "A base unit's width that is not written takes the nearest of {base_widths}; {module} is the most common.",
        wall_widths: "A wall unit's width that is not written takes the nearest of {wall_widths}.",
        tall_widths: "A tall unit's width that is not written takes the nearest of {tall_widths}.",
        end_panels_extra: "Standard unit widths never include visible end panels or fillers: these are added to them.",
        height_grid: "Above the plinth, unit and front heights that are not written are multiples of {height_step}.",
        top_drawer: "The top drawer front of a base unit is {top_drawer_height} high; the other fronts are multiples of {height_step}.",
        tall_height: "A tall unit whose height is neither written nor deducible is {tall_unit_height} high above its plinth.",
        tall_height_range: "A tall unit whose height is neither written nor deducible is {tall_total_min} to {tall_total_max} high, plinth included, by its proportions.",
        tops_aligned: "Wall units and the tall units beside them end at the same height, unless drawn otherwise.",
        wall_gap: "The gap between the worktop and the wall units is {wall_gap}, when no written size gives it.",
        plinth_range: "A plinth height estimated from the drawing stays between {plinth_min} and {plinth_max}.",
        plinth_minimum: "A plinth height estimated from the drawing is at least {plinth_min}.",
        plinth_setback: "A recessed plinth is set back {plinth_setback} from the front of the unit.",
        plinth_flush: "A plinth drawn in line with the fronts is flush: its setback is 0.",
        worktop_overhang: "A worktop sticks out {worktop_overhang} at the front of the units.",
        worktop_flush: "A worktop drawn in line with the fronts is flush: it sticks out {worktop_flush} at most.",
        worktop_range: "A worktop thickness estimated from the drawing stays between {worktop_min} and {worktop_max}.",
        worktop_depth: "When the only depth given is the worktop's ({worktop_depth}), the units under it are {kitchen_depth} deep.",
        oven_niche: "The opening of a built-in oven is {oven_niche_height} high, in a unit {appliance_width} wide.",
        compact_niche: "The opening of a compact appliance (steamer, microwave) is {compact_niche_height} high.",
        appliance_width: "A unit for a dishwasher or a built-in fridge is {appliance_width} wide.",
        raised_dishwasher: "A dishwasher in a tall unit is raised: its bottom is {raised_dishwasher_min} to {raised_dishwasher_max} above the floor.",
        hob_clearance: "A unit or a hood above a hob is at least {hob_clearance} over it; a hood above a gas hob at least {gas_hood_clearance}.",
        hood_width: "A wall unit holding a hood is at least as wide as the hob under it.",
      },
      value: {
        base_widths: "Base unit widths", wall_widths: "Wall unit widths", tall_widths: "Tall unit widths", height_step: "Height step", top_drawer_height: "Top drawer front height",
        tall_unit_height: "Tall unit height, above the plinth", tall_total_min: "Tall unit height, smallest", tall_total_max: "Tall unit height, largest", wall_gap: "Worktop to wall unit gap",
        plinth_min: "Plinth height, smallest", plinth_max: "Plinth height, largest", plinth_setback: "Plinth setback", worktop_overhang: "Worktop front overhang", worktop_flush: "Flush worktop overhang, largest",
        worktop_min: "Worktop thickness, smallest", worktop_max: "Worktop thickness, largest", worktop_depth: "Worktop depth", appliance_width: "Appliance unit width", oven_niche_height: "Oven opening height",
        compact_niche_height: "Compact appliance opening height", raised_dishwasher_min: "Raised dishwasher, lowest", raised_dishwasher_max: "Raised dishwasher, highest", hob_clearance: "Clearance above a hob",
        gas_hood_clearance: "Hood clearance above a gas hob",
      },
    } satisfies PackText<SwissRuleKey, SwissValueKey>,
  },
};
