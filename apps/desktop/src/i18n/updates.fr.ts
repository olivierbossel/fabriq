import type { updatesEn } from "./updates.en";

/** Mises à jour de l’application. */
export const updatesFr: typeof updatesEn = {
  title: "Mises à jour",
  version: (v) => `Fabriq ${v} est installé.`,
  check: "Rechercher les mises à jour",
  checking: "Recherche de mises à jour…",
  current: (v) => `Fabriq ${v} est la dernière version.`,
  available: (v) => `Fabriq ${v} est disponible`,
  install: "Installer et redémarrer",
  later: "Plus tard",
  retry: "Réessayer",
  downloading: (v, percent) => `Téléchargement de Fabriq ${v}…${percent === null ? "" : ` ${percent}\u202f%`}`,
  installing: (v) => `Installation de Fabriq ${v}…`,
  restarts: "Votre travail est enregistré. Fabriq redémarre tout seul.",
  notNow: "Pas encore installé",
  installFailed: (v) => `Fabriq ${v} n’a pas été installé`,
  downloadPage: "Page de téléchargement",
  block: {
    failed: "Votre dernière modification n’a pas pu être enregistrée. Enregistrez-la, puis réessayez.",
    invalid: "La conception a un problème : sa dernière modification n’est pas enregistrée. Corrigez-la, puis réessayez.",
    conversion: "Une conversion de plan est ouverte. Validez-la ou abandonnez-la, puis réessayez.",
    render: "Un rendu est en cours. Réessayez quand il sera terminé.",
  },
  error: {
    network: "Le serveur de mises à jour ne répond pas. Vérifiez la connexion et réessayez.",
    platform: "La nouvelle version n’est pas encore disponible pour cet ordinateur.",
    signature: "Le fichier téléchargé n’est pas une version authentique de Fabriq : il n’a pas été installé.",
    busy: "Une mise à jour est déjà en préparation.",
    failed: "Un problème est survenu. Téléchargez la nouvelle version et installez-la à la main.",
  },
};
