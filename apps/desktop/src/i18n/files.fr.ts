import type { filesEn } from "./files.en";

/** Non-breaking space, before ":" and "?" as French typography wants. */
const _ = " ";

/** Fichiers de projet `.timbr` (français). */
export const filesFr: typeof filesEn = {
  menu: "Fichier",
  menuFor: (name: string) => `Fichier${_}: ${name}`,
  save: "Enregistrer",
  saveAs: "Enregistrer sous…",
  download: "Télécharger le .timbr",
  open: "Ouvrir…",
  recent: "Fichiers récents",
  noRecent: "Aucun fichier récent",
  showInFinder: "Afficher dans le Finder",
  showInFolder: "Afficher dans le dossier",
  browserHint: `Aperçu navigateur${_}: Télécharger donne un fichier .timbr; Ouvrir… en fait un nouveau projet.`,
  saving: {
    saved: "Enregistré",
    saving: "Enregistrement…",
    hint: "Enregistrer les modifications",
    savedHint: "Aucune modification à enregistrer",
    invalid: `Le meuble n’est pas valide${_}: il ne peut pas être enregistré ainsi.`,
    failed: "Des modifications n’ont pas pu être gardées. Réessayez.",
    discard: "Annuler les modifications…",
    discardTitle: `Annuler les modifications${_}?`,
    discardText: (name: string) => `${name} revient à son dernier enregistrement.`,
    discardConfirm: "Revenir en arrière",
    recovered: "Modifications non enregistrées récupérées",
    badge: "Non enregistré",
    badgeHint: "Ce projet a des modifications non enregistrées.",
  },
  savedTo: (name: string) => `Enregistré dans ${name}`,
  downloaded: (name: string) => `${name} téléchargé`,
  opened: (name: string) => `${name} ouvert`,
  openFailed: (name: string, reason: string) => `Impossible d’ouvrir ${name}. ${reason}`,
  saveFailed: (reason: string) => `Enregistrement impossible. ${reason}`,
  keepsFile: "Son fichier .timbr est conservé.",
  missing: {
    badge: "Fichier introuvable",
    title: "Fichier introuvable",
    hint: `Le fichier a été déplacé, renommé ou supprimé. Retrouvez-le pour continuer, ou retirez le projet de la liste${_}: aucun fichier n’est supprimé.`,
    locate: "Retrouver…",
    remove: "Retirer de la liste",
  },
  source: {
    tab: "Source",
    alt: (name: string) => `Dessin source ${name}`,
    caption: (name: string) => `Source · ${name}`,
    unreadable: (name: string) => `Impossible d’afficher ${name}.`,
  },
  errors: {
    invalid: "Ce fichier n’est pas un projet Fabriq, ou il est endommagé.",
    newer: "Ce fichier a été enregistré par une version plus récente de Fabriq. Mettez Fabriq à jour pour l’ouvrir.",
    tooLarge: "Ce fichier est trop volumineux pour être ouvert.",
    asset: "Un dessin de ce fichier manque ou est endommagé.",
    notFound: "Le fichier n’est plus là.",
    other: (message: string) => message,
  },
  palette: { open: "Ouvrir un fichier de projet…", save: "Enregistrer le projet", saveAs: "Enregistrer le projet sous…", recent: "Fichiers récents" },
};
