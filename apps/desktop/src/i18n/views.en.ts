/** The cameras kept under a name, and rendering them all (English, the reference). */
export const viewsEn = {
  title: "Saved views",
  hint: "Each keeps its camera: where it stands, focal length, format and depth of field.",
  none: "No saved view.",
  save: "Save this view",
  name: "Name of the view",
  defaultName: (n: number) => `View ${n}`,
  go: (name: string) => `Go to ${name}`,
  more: (name: string) => `${name}: more`,
  rename: "Rename",
  update: "Update to this view",
  remove: "Remove",
  renderAll: (n: number) => `Render all views (${n})`,
  renderAllHint: "One after the other, with these settings. Stop keeps those already made.",
  progress: (name: string, at: number, of: number) => `${name} · ${at} of ${of}`,
  saved: (n: number) => (n === 1 ? "1 render saved to the project" : `${n} renders saved to the project`),
};
export type ViewsMessages = typeof viewsEn;
