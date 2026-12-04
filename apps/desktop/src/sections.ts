export const SECTIONS = [
  { id: "projects", label: "Projects" },
  { id: "profile", label: "Company profile" },
  { id: "models", label: "AI models" },
  { id: "settings", label: "Settings" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];
