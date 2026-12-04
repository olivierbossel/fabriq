/** Main sections; their names come from `t.nav[id]`. */
export const SECTIONS = [
  { id: "projects" },
  { id: "profile" },
  { id: "models" },
  { id: "settings" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];
