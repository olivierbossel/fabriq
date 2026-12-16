import type { updatesEn } from "./updates.en";

/** App-Updates. */
export const updatesDe: typeof updatesEn = {
  title: "Updates",
  version: (v) => `Timbr ${v} ist installiert.`,
  check: "Nach Updates suchen",
  checking: "Updates werden gesucht…",
  current: (v) => `Timbr ${v} ist die neueste Version.`,
  available: (v) => `Timbr ${v} ist verfügbar`,
  install: "Installieren und neu starten",
  later: "Später",
  retry: "Erneut versuchen",
  downloading: (v, percent) => `Timbr ${v} wird heruntergeladen…${percent === null ? "" : ` ${percent}\u202f%`}`,
  installing: (v) => `Timbr ${v} wird installiert…`,
  restarts: "Ihre Arbeit ist gespeichert. Timbr startet von selbst neu.",
  notNow: "Noch nicht installiert",
  installFailed: (v) => `Timbr ${v} wurde nicht installiert`,
  downloadPage: "Download-Seite",
  block: {
    failed: "Ihre letzte Änderung konnte nicht gespeichert werden. Speichern Sie sie und versuchen Sie es erneut.",
    invalid: "Der Entwurf hat ein Problem, seine letzte Änderung ist nicht gespeichert. Beheben Sie es und versuchen Sie es erneut.",
    conversion: "Eine Zeichnungsumwandlung ist offen. Übernehmen oder verwerfen Sie sie und versuchen Sie es erneut.",
    render: "Ein Rendering läuft. Versuchen Sie es erneut, wenn es fertig ist.",
  },
  error: {
    network: "Der Update-Server antwortet nicht. Prüfen Sie die Verbindung und versuchen Sie es erneut.",
    platform: "Die neue Version ist für diesen Computer noch nicht verfügbar.",
    signature: "Die heruntergeladene Datei ist keine echte Timbr-Version und wurde nicht installiert.",
    busy: "Ein Update wird bereits vorbereitet.",
    failed: "Etwas ist schiefgegangen. Laden Sie die neue Version herunter und installieren Sie sie von Hand.",
  },
};
