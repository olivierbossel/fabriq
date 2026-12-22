/**
 * The feature pages: their order, their screens and where each lettered callout points on them, in % of the screen
 * (1440 × 900 captures). The words are in the dictionaries (features.items.<slug>.plates.<plate>.callouts.<id>).
 * `at` is the marker; `area`, when given, is the region outlined while its note is hovered or focused.
 */
export type Screen =
  | "design" | "design-open" | "palette" | "drawing" | "rules" | "render" | "scene" | "room-plan"
  | "build" | "build-sheets" | "build-3d" | "hardware" | "export" | "ai-models" | "boards" | "profile" | "projects" | "build-textures";

export interface Callout { id: string; at: [number, number]; area?: [number, number, number, number] }
export interface Plate { key: string; screen: Screen; callouts: Callout[] }
export interface Feature { slug: FeatureSlug; plates: Plate[]; video?: VideoName }

export type FeatureSlug = "drawing" | "design" | "render" | "build" | "data" | "workspaces" | "textures";
export type VideoName = "steps" | "open-fronts";

export const FEATURES: Feature[] = [
  {
    slug: "drawing",
    plates: [
      { key: "reading", screen: "drawing", callouts: [
        { id: "a", at: [15, 55], area: [1, 40, 33, 26] },
        { id: "b", at: [52, 52], area: [35, 33, 32, 40] },
        { id: "c", at: [92, 84], area: [85, 78, 14, 12] },
      ] },
      { key: "rules", screen: "rules", callouts: [
        { id: "a", at: [52, 43], area: [22, 40, 73, 8] },
        { id: "b", at: [41, 28], area: [37, 25, 9, 6] },
      ] },
    ],
  },
  {
    slug: "design",
    video: "open-fronts",
    plates: [
      { key: "editor", screen: "design", callouts: [
        { id: "a", at: [43, 62], area: [26, 30, 34, 50] },
        { id: "b", at: [60, 56] },
        { id: "c", at: [81, 52], area: [63, 30, 35, 55] },
      ] },
      { key: "fronts", screen: "design-open", callouts: [
        { id: "a", at: [82, 62], area: [63, 30, 35, 55] },
        { id: "b", at: [66, 97], area: [62, 94, 22, 6] },
      ] },
      { key: "keyboard", screen: "palette", callouts: [
        { id: "a", at: [50, 42], area: [32, 27, 36, 45] },
      ] },
    ],
  },
  {
    slug: "render",
    plates: [
      { key: "render", screen: "render", callouts: [
        { id: "a", at: [11, 33], area: [1, 21, 21, 24] },
        { id: "b", at: [62, 33], area: [42, 20, 34, 30] },
        { id: "c", at: [6, 79], area: [1, 76, 19, 6] },
      ] },
      { key: "scene", screen: "scene", callouts: [
        { id: "a", at: [12, 36], area: [1, 31, 21, 14] },
        { id: "b", at: [81, 55], area: [75, 37, 12, 37] },
      ] },
      { key: "plan", screen: "room-plan", callouts: [
        { id: "a", at: [63, 50], area: [15, 15, 49, 69] },
      ] },
    ],
  },
  {
    slug: "build",
    video: "steps",
    plates: [
      { key: "parts", screen: "build", callouts: [
        { id: "a", at: [78, 31], area: [69, 26, 30, 13] },
        { id: "b", at: [78, 64], area: [69, 45, 30, 48] },
      ] },
      { key: "sheets", screen: "build-sheets", callouts: [
        { id: "a", at: [10, 32], area: [1, 21, 44, 28] },
        { id: "b", at: [13, 74], area: [2, 67, 20, 13] },
      ] },
      { key: "hardware", screen: "hardware", callouts: [
        { id: "a", at: [80, 31], area: [69, 30, 30, 15] },
      ] },
      { key: "export", screen: "export", callouts: [
        { id: "a", at: [71, 21], area: [60, 8, 22, 30] },
      ] },
    ],
  },
  {
    slug: "data",
    plates: [
      { key: "models", screen: "ai-models", callouts: [
        { id: "a", at: [38, 33], area: [19, 27, 39, 34] },
        { id: "b", at: [34, 18], area: [29, 16, 10, 5] },
      ] },
      { key: "profile", screen: "boards", callouts: [
        { id: "a", at: [45, 36], area: [21, 30, 76, 66] },
        { id: "b", at: [86, 12], area: [84, 9, 4, 6] },
      ] },
    ],
  },
  {
    slug: "workspaces",
    plates: [
      { key: "projects", screen: "projects", callouts: [
        { id: "a", at: [15, 31], area: [4, 27, 93, 8] },
      ] },
    ],
  },
  {
    slug: "textures",
    plates: [
      { key: "drawings", screen: "build-textures", callouts: [
        { id: "a", at: [12, 73], area: [8, 59, 55, 28] },
      ] },
      { key: "render", screen: "render", callouts: [
        { id: "a", at: [55, 70], area: [42, 52, 36, 33] },
      ] },
    ],
  },
];

export const featureBySlug = (slug: string) => FEATURES.find((f) => f.slug === slug);

/** The hero of the home page: the Design step, with two callouts. */
export const HERO: Plate = {
  key: "hero",
  screen: "design-open",
  callouts: [
    { id: "a", at: [21.5, 22], area: [1, 15, 20, 45] },
    { id: "b", at: [43, 40], area: [26, 30, 34, 50] },
  ],
};
