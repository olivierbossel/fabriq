import type { ViewsMessages } from "./views.en";

export const viewsDe: ViewsMessages = {
  title: "Gespeicherte Ansichten",
  hint: "Jede behält ihre Kamera: Standort, Brennweite, Format und Schärfentiefe.",
  none: "Keine gespeicherte Ansicht.",
  save: "Diese Ansicht speichern",
  name: "Name der Ansicht",
  defaultName: (n) => `Ansicht ${n}`,
  go: (name) => `Zu ${name}`,
  more: (name) => `${name}: mehr`,
  rename: "Umbenennen",
  update: "Durch diese Ansicht ersetzen",
  remove: "Entfernen",
  renderAll: (n) => `Alle Ansichten rendern (${n})`,
  renderAllHint: "Nacheinander, mit diesen Einstellungen. Stopp behält die fertigen.",
  progress: (name, at, of) => `${name} · ${at} von ${of}`,
  saved: (n) => (n === 1 ? "1 Rendering im Projekt gespeichert" : `${n} Renderings im Projekt gespeichert`),
};
