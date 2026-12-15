import { SUPPORTED_SCHEMA_VERSION, type Cabinet, type Compartment, type Design } from "./design.ts";

/**
 * Starting points for a new cabinet, as design v2 presets. They use only the design (no board of a particular
 * workshop), so the company profile decides boards, edges and hardware. Sizes are common ones; the user changes them.
 * Under-slope and under-stair shapes need sloped tops, which design v2 does not describe yet.
 */
export const TEMPLATE_IDS = ["wardrobe", "bookcase", "tv_unit", "desk", "sideboard", "free_form"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

type Preset = Omit<Cabinet, "id">;

const PRESETS: Record<TemplateId, () => Preset> = {
  /** Two columns behind double doors: hanging space under a hat shelf, and inner drawers under shelves. */
  wardrobe: () => ({
    name: "Wardrobe", width: 1600, height: 2300, depth: 600,
    columns: [
      { id: "col0", root: { id: "root", front: { kind: "double" }, split: { along: "height", children: [
        { id: "sec0", elements: [{ id: "rail0", type: "rail", kind: "fixed" }] },
        { id: "sec1", size: 380 },
      ] } } },
      { id: "col1", root: { id: "root", front: { kind: "double" }, split: { along: "height", children: [
        { id: "sec0", size: 520, elements: [{ id: "drawers", type: "drawers", count: 3, inner: true }] },
        { id: "sec1", elements: [{ id: "shelf0", type: "shelf" }, { id: "shelf1", type: "shelf" }, { id: "shelf2", type: "shelf" }, { id: "shelf3", type: "shelf" }] },
      ] } } },
    ],
  }),
  /** Open shelving, two columns with adjustable shelves. */
  bookcase: () => ({
    name: "Bookcase", width: 1600, height: 2000, depth: 350,
    columns: [0, 1].map((j) => ({
      id: `col${j}`,
      root: { id: "sec0", elements: [0, 1, 2, 3, 4].map((k) => ({ id: `shelf${k}`, type: "shelf" as const })) },
    })),
  }),
  /** Low unit on feet: two doors with a shelf, an open middle with a glass shelf and a cable hole in the back. */
  tv_unit: () => ({
    name: "TV unit", width: 1800, height: 500, depth: 450,
    base: { kind: "feet", height: 100 },
    handle: { kind: "push" },
    columns: [
      { id: "col0", root: { id: "sec0", front: { kind: "hinged_left" }, elements: [{ id: "shelf0", type: "shelf" }] } },
      { id: "col1", width: 700, root: { id: "sec0", elements: [
        { id: "shelf0", type: "shelf", glass: true },
        { id: "cutout0", type: "cutout", panel: "back", shape: "round", width: 60, u: 350, v: 280 },
      ] } },
      { id: "col2", root: { id: "sec0", front: { kind: "hinged_right" }, elements: [{ id: "shelf0", type: "shelf" }] } },
    ],
  }),
  /** A drawer pedestal and knee space under an overhanging top with a cable hole; a modesty panel at the back. */
  desk: () => ({
    name: "Desk", width: 1400, height: 750, depth: 600,
    base: { kind: "none" },
    top: { kind: "board", overhang: { front: 20 } },
    back: { kind: "none" },
    columns: [
      { id: "col0", width: 420, root: { id: "sec0", elements: [{ id: "drawers", type: "drawers", count: 3 }, { id: "back0", type: "back" }] } },
      { id: "col1", root: { id: "sec0", elements: [
        { id: "back0", type: "back" },
        { id: "cutout0", type: "cutout", panel: "top", shape: "round", width: 60, u: 860, v: 520 },
      ] } },
    ],
  }),
  /** Doors left and right (one in glass, with a glass shelf) around a stack of drawers, on a set-back plinth. */
  sideboard: () => ({
    name: "Sideboard", width: 1790, height: 850, depth: 450,
    base: { kind: "plinth", height: 80, setback: 30 },
    columns: [
      { id: "col0", root: { id: "sec0", front: { kind: "hinged_left" }, elements: [{ id: "shelf0", type: "shelf" }] } },
      { id: "col1", root: { id: "sec0", elements: [{ id: "drawers", type: "drawers", count: 4, runner: "soft_close" }] } },
      { id: "col2", root: { id: "sec0", front: { kind: "hinged_right", glass: true }, elements: [{ id: "shelf0", type: "shelf", glass: true }] } },
    ],
  }),
  /** An empty box with two columns, to build anything. */
  free_form: () => ({
    name: "Cabinet", width: 800, height: 1000, depth: 450,
    columns: [{ id: "col0", root: { id: "sec0" } }, { id: "col1", root: { id: "sec0" } }],
  }),
};

export interface TemplateOptions {
  /**
   * False when the workshop has no glass board: glass shelves become plain shelves and glass doors plain doors, so a
   * template never asks for a board the profile does not have. Default true.
   */
  glass?: boolean;
}

/** A new cabinet from a template, with the given id (and optionally a name). */
export function templateCabinet(template: TemplateId, id: string, name?: string, options: TemplateOptions = {}): Cabinet {
  const { name: preset, ...rest } = PRESETS[template]();
  const cabinet: Cabinet = { id, name: name ?? preset ?? template, ...rest };
  return options.glass === false ? withoutGlass(cabinet) : cabinet;
}

/** The cabinet with every glass shelf and glass front made of boards instead. */
export function withoutGlass(cabinet: Cabinet): Cabinet {
  const node = (n: Compartment): Compartment => {
    const out: Compartment = { ...n };
    if (out.front?.glass) {
      const { glass: _glass, ...front } = out.front;
      out.front = front;
    }
    if (out.elements) {
      out.elements = out.elements.map((e) => {
        if (e.type !== "shelf" || !e.glass) return e;
        const { glass: _glass, ...shelf } = e;
        return shelf;
      });
    }
    if (out.split) out.split = { ...out.split, children: out.split.children.map(node) };
    return out;
  };
  return { ...cabinet, columns: cabinet.columns.map((c) => ({ ...c, root: node(c.root) })) };
}

/** A new design holding one cabinet from a template. */
export function templateDesign(template: TemplateId, options: TemplateOptions = {}): Design {
  return { schemaVersion: SUPPORTED_SCHEMA_VERSION, cabinets: [templateCabinet(template, "c1", undefined, options)] };
}
