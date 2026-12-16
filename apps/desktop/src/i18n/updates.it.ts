import type { updatesEn } from "./updates.en";

/** Aggiornamenti dell’app. */
export const updatesIt: typeof updatesEn = {
  title: "Aggiornamenti",
  version: (v) => `Fabriq ${v} è installato.`,
  check: "Cerca aggiornamenti",
  checking: "Ricerca di aggiornamenti…",
  current: (v) => `Fabriq ${v} è la versione più recente.`,
  available: (v) => `Fabriq ${v} è disponibile`,
  install: "Installa e riavvia",
  later: "Più tardi",
  retry: "Riprova",
  downloading: (v, percent) => `Download di Fabriq ${v}…${percent === null ? "" : ` ${percent}%`}`,
  installing: (v) => `Installazione di Fabriq ${v}…`,
  restarts: "Il tuo lavoro è salvato. Fabriq si riavvia da solo.",
  notNow: "Non ancora installato",
  installFailed: (v) => `Fabriq ${v} non è stato installato`,
  downloadPage: "Pagina di download",
  block: {
    failed: "L’ultima modifica non è stata salvata. Salvala, poi riprova.",
    invalid: "Il progetto ha un problema: l’ultima modifica non è salvata. Correggilo, poi riprova.",
    conversion: "Una conversione di disegno è aperta. Convalidala o scartala, poi riprova.",
    render: "Un rendering è in corso. Riprova quando è finito.",
  },
  error: {
    network: "Il server degli aggiornamenti non risponde. Controlla la connessione e riprova.",
    platform: "La nuova versione non è ancora disponibile per questo computer.",
    signature: "Il file scaricato non è una versione autentica di Fabriq: non è stato installato.",
    busy: "Un aggiornamento è già in preparazione.",
    failed: "Qualcosa è andato storto. Scarica la nuova versione e installala a mano.",
  },
};
