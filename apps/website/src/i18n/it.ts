import type { Dictionary } from "./en";

/**
 * Italiano (Svizzera): stesse chiavi di en.ts. Termini allineati a quelli dell'app.
 */
const it: Dictionary = {
  meta: {
    title: "Fabriq: dal disegno ai pezzi da tagliare",
    description: "App desktop per le falegnamerie che lavorano il pannello: Fabriq legge il disegno del cliente, costruisce il mobile secondo gli standard della Sua falegnameria e Le fornisce la distinta di taglio, il piano di taglio e i file di produzione.",
  },
  nav: {
    features: "Funzioni",
    download: "Download",
    changelog: "Novità",
    contact: "Contatto",
    menu: "Menu",
    close: "Chiudi",
    skip: "Vai al contenuto",
    language: "Lingua",
    theme: "Tema colori",
    light: "Chiaro",
    dark: "Scuro",
    home: "Pagina iniziale di Fabriq",
  },
  common: {
    free: "Gratuito durante la fase pilota",
    systems: "macOS · Windows · Linux",
    downloadFor: (os: string) => `Scarica per ${os}`,
    downloadFabriq: "Scarica Fabriq",
    allSystems: "Tutti i sistemi",
    bookDemo: "Prenota una demo",
    learnMore: "Vedi questa funzione",
    demoNote: "Schermate dell'app, con un progetto dimostrativo inventato.",
    os: { mac: "macOS", windows: "Windows", linux: "Linux" },
  },
  titleBlock: {
    product: "Prodotto",
    for: "Per",
    forValue: "Falegnamerie del pannello",
    systems: "Sistemi",
    price: "Prezzo",
    version: "Versione",
    languages: "Lingue",
    languagesValue: "English, Français, Deutsch, Italiano",
  },
  home: {
    headline: "Dal disegno ai pezzi da tagliare.",
    pitch: "Fabriq legge il disegno del cliente, costruisce il mobile secondo gli standard della Sua falegnameria e Le fornisce la distinta di taglio, il piano di taglio e i file di produzione.",
    heroDimension: "La fase Progetto, all'opera",
    heroAlt: "La fase Progetto di Fabriq: la vista frontale di una parete attrezzata con le sue quote, e lo stesso mobile in 3D.",
    heroCallouts: {
      a: { title: "I Suoi standard", text: "Pannelli, fughe, ferramenta e limiti vengono dal profilo della Sua falegnameria, non da un catalogo generico." },
      b: { title: "Modificare il mobile vero", text: "Clicchi una nicchia, trascini un pannello, digiti una misura: la vista frontale, la vista 3D e i pezzi seguono." },
    },
    stepsTitle: "Un progetto in quattro fasi",
    stepsIntro: "Ogni progetto segue lo stesso percorso, e può tornare a qualsiasi fase in qualsiasi momento.",
    steps: {
      drawing: { label: "Disegno", title: "L'IA legge il disegno", text: "Trascini una scansione, una foto o un PDF. Un modello IA di Sua scelta propone una configurazione; Lei controlla cosa ha letto, dice cosa cambiare e conferma." },
      design: { label: "Progetto", title: "Costruito secondo i Suoi standard", text: "La vista frontale è la superficie di lavoro, con la vista 3D accanto. Ogni pannello segue le Sue regole di costruzione." },
      render: { label: "Rendering", title: "Immagini per il cliente", text: "Collochi il mobile in una stanza, scelga la luce e generi un'immagine che il cliente può capire." },
      build: { label: "Produzione", title: "Pezzi, piano e file", text: "Distinta di taglio, ferramenta, piano di taglio e file per l'ufficio e per le macchine: PDF, CSV, Excel, STEP." },
    },
    dataTitle: "I Suoi dati, la Sua IA",
    dataText: "Progetti, disegni e i dati della Sua falegnameria restano sul Suo computer o nella Sua cartella condivisa. Sceglie Lei il modello IA che legge i disegni: un servizio cloud con la Sua chiave, oppure un modello che gira sul Suo computer.",
    dataPoints: [
      "Nessun account, nessun server Fabriq: l'app funziona offline.",
      "Servizi IA cloud (Anthropic, OpenAI, Mistral, Google, Mammouth AI) con le Sue chiavi, conservate nel portachiavi del sistema.",
      "Modelli locali scaricati con un clic ed eseguiti sul Suo computer.",
      "L'IA propone, il motore decide: ogni pezzo e ogni misura vengono dalle regole di Fabriq, sempre uguali.",
    ],
    dataAlt: "Impostazioni, Modelli IA: modelli che leggono i disegni, scaricati sul computer.",
    videosTitle: "Guardi come funziona",
    videos: {
      steps: { title: "Dal progetto al piano di taglio", alt: "Una registrazione di Fabriq che passa dalla fase Progetto alla scena, al rendering e al piano di taglio." },
      fronts: { title: "Frontali che si aprono senza urtarsi", alt: "Una registrazione della vista 3D: ante e cassetti si aprono, poi si chiudono." },
    },
    videoPlay: "Riproduci",
    videoPause: "Pausa",
    featuresTitle: "Tutto ciò che fa",
    faqTitle: "Domande",
    faq: [
      { q: "Su quali computer funziona Fabriq?", a: "Mac con Apple Silicon, Windows 10 e 11 (64 bit) e Linux (64 bit, senza garanzia di pieno supporto). L'interfaccia è in inglese, francese, tedesco e italiano." },
      { q: "Funziona senza connessione a Internet?", a: "Sì. Solo i servizi IA cloud, il download dei modelli locali e la verifica degli aggiornamenti richiedono una connessione. Progetti, distinte di taglio, piani di taglio ed esportazioni funzionano offline." },
      { q: "Quale IA usa, e chi la paga?", a: "Quella che sceglie Lei. Fabriq non vende alcun servizio IA: usi un servizio cloud con la Sua chiave (Anthropic, OpenAI, Mistral, Google, Mammouth AI), fatturato da quel servizio, oppure scarichi un modello che gira sul Suo computer senza costi." },
      { q: "Dove finiscono i disegni dei miei clienti?", a: "Solo al servizio IA che ha scelto per la lettura dei disegni, quando chiede una lettura. Con un modello sul Suo computer, non lo lasciano. Fabriq stesso non ha alcun server." },
      { q: "Posso fidarmi della distinta di taglio?", a: "L'IA propone soltanto una configurazione; ogni pezzo, misura e ferramenta è calcolato dal motore di Fabriq a partire dal Suo profilo, sempre allo stesso modo. Come in ogni falegnameria, controlli la distinta e i file prima di tagliare, tanto più durante la fase pilota." },
      { q: "Invia programmi alla mia CNC?", a: "Fabriq scrive programmi woodWOP MPR, bSolid CIX e DXF per pezzo. Non sono ancora stati convalidati su una macchina: li controlli nel software della Sua macchina prima di eseguirli." },
      { q: "Quanto costa?", a: "Fabriq è gratuito durante la fase pilota." },
      { q: "Come funzionano gli aggiornamenti?", a: "Quando viene pubblicata una nuova versione, Fabriq propone di installarla; il Suo lavoro viene salvato prima." },
    ],
    closeTitle: "Lo provi sul Suo prossimo disegno.",
    closeText: "Fabriq è gratuito durante la fase pilota. Lo scarichi per il Suo sistema, oppure ci chieda una demo con uno dei Suoi disegni.",
  },
  features: {
    title: "Funzioni",
    intro: "Ciò che Fabriq fa oggi, mostrato con le schermate dell'app.",
    items: {
      drawing: {
        nav: "Lettura dei disegni",
        title: "Il disegno, letto dall'IA che sceglie Lei",
        summary: "Una scansione, una foto o un PDF diventa una configurazione da controllare: vede cosa è stato letto, dice cosa cambiare e conferma.",
        intro: "Trascini il disegno del cliente su un progetto. Il modello IA che ha scelto per questa attività lo legge in una configurazione nel formato di Fabriq, che il motore controlla prima che Lei la veda. Nulla è dato per certo: la revisione mostra il disegno accanto a ciò che è stato letto, e decide Lei.",
        plates: {
          reading: {
            dimension: "Lettura di un disegno",
            alt: "La conversione del disegno: a sinistra il disegno scansionato di una credenza, al centro la credenza letta in 3D, a destra le versioni.",
            callouts: {
              a: { title: "Il disegno", text: "Scansioni, foto e PDF, con lo zoom e la pagina accanto al risultato." },
              b: { title: "Ciò che è stato letto", text: "Il mobile in 3D, dal motore: le stesse regole di un progetto fatto a mano." },
              c: { title: "Dica cosa cambiare", text: "Scriva cosa non va; ogni nuova lettura è una versione che può confrontare." },
            },
          },
          rules: {
            dimension: "Regole di lettura",
            alt: "Profilo aziendale, Regole di lettura: regole come la profondità delle basi della cucina, ognuna attivata o disattivata.",
            callouts: {
              a: { title: "Le Sue abitudini, scritte una volta", text: "«Le basi sono profonde 575 mm, salvo diversa indicazione sul disegno.» Ogni lettura le segue." },
              b: { title: "Pacchetti di regole", text: "Parta da un pacchetto generale o da Cucine Svizzere, poi disattivi regole o le formuli a modo Suo." },
            },
          },
        },
        points: [
          "Istruzioni prima della lettura: «frontali in rovere, un ripiano».",
          "Più carcasse su un solo disegno, affiancate.",
          "Anche la stanza può essere letta da uno schizzo, nella fase Scena.",
          "Funziona con i servizi cloud e con i modelli locali che leggono immagini.",
        ],
      },
      design: {
        nav: "Editor del progetto",
        title: "Modificare il mobile, non un formulario",
        summary: "La vista frontale è la superficie di lavoro, con la vista 3D accanto. Ogni modifica segue le Sue regole di costruzione.",
        intro: "Clicchi una nicchia per aggiungere ripiani, cassetti, ante o un'asta appendiabiti. Trascini montanti e pannelli; si agganciano al sistema 32 mm e a parti uguali. Digiti una misura esatta quando ce l'ha. La vista 3D, i pezzi e i controlli seguono ogni modifica.",
        plates: {
          editor: {
            dimension: "La fase Progetto",
            alt: "La fase Progetto: la vista frontale di una parete attrezzata con le quote e i pulsanti più tutt'intorno, l'ispettore a sinistra e la vista 3D a destra.",
            callouts: {
              a: { title: "La vista frontale", text: "Clicchi una nicchia o un elemento; trascini i pannelli; le quote sono sempre visibili." },
              b: { title: "Aggiungere una carcassa", text: "Il + su ogni lato aggiunge una carcassa a sinistra, a destra, sopra o sotto." },
              c: { title: "3D in tempo reale", text: "Materiali illuminati, maniglie e vetro, con inquadrature predefinite." },
            },
          },
          fronts: {
            dimension: "Apri frontali",
            alt: "La vista 3D con ante e cassetti aperti.",
            callouts: {
              a: { title: "Frontali che non si urtano mai", text: "Le ante si aprono fino all'angolo della cerniera e i cassetti secondo la lunghezza della guida; un frontale d'intralcio cede il passo." },
              b: { title: "Un clic", text: "Apri frontali, nascondi frontali, vista esplosa." },
            },
          },
          keyboard: {
            dimension: "Prima la tastiera",
            alt: "La ricerca dei comandi aperta sopra la fase Progetto, con fasi e comandi e i relativi tasti.",
            callouts: {
              a: { title: "Ogni comando, a una ricerca di distanza", text: "Progetti, fasi, comandi e impostazioni, con i loro tasti in vista." },
            },
          },
        },
        points: [
          "Ripiani (fissi, regolabili, in vetro), cassetti, cassetti interni, estraibili, aste appendiabiti, ribalte verso l'alto e verso il basso.",
          "Colori e maniglie per elemento, per tipo o per carcassa, con i valori predefiniti del Suo profilo.",
          "Annulla e ripeti per ogni modifica, e una cronologia del progetto.",
          "Controlli in tempo reale che indicano l'elemento a cui si riferiscono.",
        ],
      },
      render: {
        nav: "Scena e rendering",
        title: "Un'immagine che il cliente capisce",
        summary: "Collochi il mobile in una stanza, regoli luce e inquadratura, e generi il rendering.",
        intro: "La fase Scena colloca il mobile in una stanza: da modelli predefiniti, dalla pianta reale della stanza, oppure letta da uno schizzo. La fase Rendering regola la luce e l'inquadratura e genera un'immagine in path tracing sulla Sua scheda grafica, con un'anteprima rapida mentre la imposta.",
        plates: {
          render: {
            dimension: "La fase Rendering",
            alt: "La fase Rendering: la scelta dell'ambiente a sinistra e un soggiorno con la parete attrezzata, una pianta e una lampada.",
            callouts: {
              a: { title: "Luce", text: "Quattro ambienti, dal mattino alla sera, ruotati e attenuati a piacere." },
              b: { title: "La stanza, allestita", text: "Libri, piante e scatole sui ripiani solo per l'immagine, mai nei pezzi." },
              c: { title: "Path tracing", text: "Da bozza a qualità massima, fino a 3840 px, salvato con il progetto." },
            },
          },
          scene: {
            dimension: "La fase Scena",
            alt: "La fase Scena: le impostazioni della stanza a sinistra, la parete attrezzata in un soggiorno a destra.",
            callouts: {
              a: { title: "La stanza", text: "Pareti, pavimento, finestra e porta; cucina, soggiorno, camera da letto e altro." },
              b: { title: "Oggetti", text: "Mobili e oggetti attorno al mobile, aggiunti, ruotati o nascosti." },
            },
          },
          plan: {
            dimension: "Pianta della stanza",
            alt: "La pianta della stanza: un rettangolo di pareti con le loro lunghezze e una finestra.",
            callouts: {
              a: { title: "La stanza reale", text: "Disegni la pianta, digiti le lunghezze delle pareti, posizioni finestre e porte." },
            },
          },
        },
        points: [
          "Una scheda cliente in PDF con le immagini e i decori, senza prezzi.",
          "Viste salvate per rifare il rendering dalle stesse angolazioni dopo una modifica.",
          "Frontali chiusi, aperti o regolati uno per uno per l'immagine.",
        ],
      },
      build: {
        nav: "Pezzi ed esportazioni",
        title: "La distinta che avrebbe tagliato Lei",
        summary: "Pezzi, ferramenta, piano di taglio e file per l'ufficio e per le macchine, dallo stesso progetto.",
        intro: "La fase Produzione elenca ogni pezzo con il suo pannello, la misura e la venatura, e ogni elemento di ferramenta con la sua posizione. Il piano di taglio dispone i pezzi sulle Sue lastre con lo spessore di taglio e i rifili della Sua sezionatrice. Le esportazioni partono dalla stessa costruzione, quindi distinta, piano e file corrispondono sempre.",
        plates: {
          parts: {
            dimension: "La distinta di taglio",
            alt: "La fase Produzione: la vista frontale della parete attrezzata e la distinta di taglio con pannelli, lunghezze, larghezze e quantità.",
            callouts: {
              a: { title: "Pannelli utilizzati", text: "Superficie, lastre e utilizzo per ogni pannello, come verranno ordinati." },
              b: { title: "Ogni pezzo", text: "Lunghezza, larghezza, senso della venatura e quantità, in millimetri." },
            },
          },
          sheets: {
            dimension: "Il piano di taglio",
            alt: "Il piano di taglio: i pezzi disposti sulle lastre di ogni pannello, con le loro misure.",
            callouts: {
              a: { title: "Pronto per la sezionatrice", text: "Tagli passanti sui formati delle Sue lastre, con spessore di taglio, rifili e limiti di ripresa." },
              b: { title: "Ritagli", text: "Ciò che resta su ogni lastra, con la sua misura." },
            },
          },
          hardware: {
            dimension: "Ferramenta",
            alt: "La scheda Ferramenta: cerniere, guide per cassetti, reggipiani e giunzioni con le loro quantità.",
            callouts: {
              a: { title: "Ogni elemento di ferramenta", text: "Cerniere, guide, reggipiani, giunzioni e maniglie, per carcassa e per elemento." },
            },
          },
          export: {
            dimension: "Esportazioni",
            alt: "Il menu Esporta: scheda cliente PDF, distinta di taglio CSV, distinta di taglio Excel, modello 3D STEP e piano di taglio PDF.",
            callouts: {
              a: { title: "Per l'ufficio e per l'officina", text: "Scheda cliente e piano di taglio in PDF, distinta di taglio in CSV ed Excel, modello 3D in STEP." },
            },
          },
        },
        points: [
          "File STEP con un solido per pezzo, per il Suo CAD e CAM.",
          "Programmi macchina (woodWOP MPR, bSolid CIX, livelli DXF) per pezzo: non ancora convalidati su una macchina, quindi li controlli prima di eseguirli.",
          "Venatura e texture visibili sui disegni 2D e sul piano di taglio.",
        ],
      },
      data: {
        nav: "I Suoi dati, la Sua IA",
        title: "I Suoi dati restano nella Sua falegnameria",
        summary: "File locali, le Sue chiavi, il modello IA che sceglie, cloud o locale, e il sapere della Sua falegnameria in un unico profilo.",
        intro: "Fabriq non ha né server né account. I progetti sono file sul Suo computer o nella cartella condivisa della Sua falegnameria. I disegni vanno solo al servizio IA che ha scelto per leggerli, con la Sua chiave, oppure a nessun servizio quando il modello gira sul Suo computer.",
        plates: {
          models: {
            dimension: "Modelli IA",
            alt: "Impostazioni, Modelli IA, Su questo computer: modelli che leggono i disegni, con la loro dimensione e un pulsante di download.",
            callouts: {
              a: { title: "Su questo computer", text: "Modelli che leggono i disegni, scaricati una volta, verificati ed eseguiti in locale." },
              b: { title: "Oppure un servizio cloud", text: "Anthropic, OpenAI, Mistral, Google, Mammouth AI o il Suo server, con la Sua chiave." },
            },
          },
          profile: {
            dimension: "Profilo aziendale",
            alt: "Profilo aziendale, Pannelli: i pannelli della falegnameria con codice, nome, spessore, formato della lastra e sfrido.",
            callouts: {
              a: { title: "La Sua falegnameria, in un profilo", text: "Macchine, pannelli, bordi, ferramenta, standard di costruzione e regole di lettura." },
              b: { title: "Con versioni", text: "Ogni modifica è conservata; un progetto sa quale versione l'ha costruito." },
            },
          },
        },
        points: [
          "Le chiavi dei servizi cloud sono conservate nel portachiavi del sistema, mai in un file.",
          "Ogni attività (lettura dei disegni, stanze, ricerca) usa il modello che ha impostato per essa.",
          "Funziona offline; escono solo le chiamate all'IA cloud e la verifica degli aggiornamenti.",
          "Stessi dati, stesso risultato: pezzi e misure vengono dal motore, non dall'IA.",
        ],
      },
      workspaces: {
        nav: "Aree di lavoro",
        title: "Una falegnameria, più computer",
        summary: "Progetti, profilo e impostazioni condivisi tramite la Sua cartella di rete, con cronologia e lavoro offline.",
        intro: "Un'area di lavoro è una cartella sulla condivisione di rete della Sua falegnameria. Ogni computer che la apre vede gli stessi progetti, lo stesso profilo aziendale e le stesse impostazioni. Un progetto in modifica su un computer è in sola lettura sugli altri, e ogni modifica è conservata nella cronologia.",
        plates: {
          projects: {
            dimension: "Progetti",
            alt: "La scheda Progetti: l'elenco dei progetti con il cliente e l'ultima modifica.",
            callouts: {
              a: { title: "Progetti come file", text: "Ogni progetto è una cartella con il suo file di progetto, i suoi disegni e i suoi rendering." },
            },
          },
        },
        points: [
          "Condivisioni SMB con le credenziali conservate nel portachiavi.",
          "Un progetto aperto su un altro computer è in sola lettura qui, finché non sceglie di modificarlo comunque.",
          "Lavoro offline, con una copia conservata se due computer hanno modificato la stessa cosa.",
          "Cronologia del profilo e delle impostazioni, con Ripristina.",
        ],
      },
      textures: {
        nav: "Texture",
        title: "I Suoi decori, in grandezza reale",
        summary: "Importi i decori dei produttori e li usi nella vista 3D, nei rendering, nei disegni e nel piano di taglio.",
        intro: "Importi un decoro come immagini o come zip: Fabriq ne trova le mappe e la grandezza reale dai nomi dei file. Segue la venatura di ogni pezzo in grandezza reale, nella vista 3D, nei rendering, nei disegni 2D e nel piano di taglio.",
        plates: {
          drawings: {
            dimension: "Texture sui disegni",
            alt: "La fase Produzione con le texture attive: venatura del legno sui frontali della vista frontale.",
            callouts: {
              a: { title: "Una venatura che può controllare", text: "Il senso della venatura su ogni frontale, prima di tagliare qualsiasi cosa." },
            },
          },
          render: {
            dimension: "Nel rendering",
            alt: "Un soggiorno renderizzato con la parete attrezzata in un decoro legno.",
            callouts: {
              a: { title: "Lo stesso decoro ovunque", text: "Dal pannello nel Suo profilo all'immagine per il cliente." },
            },
          },
        },
        points: [
          "Mappe di colore, normali, rugosità, occlusione ambientale e altezza, riconosciute dai loro nomi.",
          "Una texture per pannello nel profilo, o per elemento in un progetto.",
          "Facoltativo: sfogli mtextur.com dentro Fabriq e importi con un clic (disattivato finché non ne accetta le condizioni).",
          "Le texture viaggiano con il file del progetto.",
        ],
      },
    },
  },
  download: {
    title: "Scarica Fabriq",
    intro: "Gratuito durante la fase pilota. Fabriq si aggiorna da solo: quando esce una nuova versione, propone di installarla.",
    latest: (v: string) => `Versione ${v}`,
    published: (d: string) => `pubblicata il ${d}`,
    recommended: "Per questo computer",
    loading: "Ricerca dell'ultima versione…",
    none: "Non è ancora stata pubblicata alcuna versione. Ci chieda un accesso anticipato.",
    failed: "Non è stato possibile caricare l'elenco dei file.",
    allFiles: "Tutti i file su GitHub",
    systems: {
      mac: { name: "macOS", note: "Mac con Apple Silicon (M1 e successivi). Firmato con il nostro Developer ID e notarizzato da Apple." },
      windows: { name: "Windows", note: "Windows 10 o 11, 64 bit. Alla prima installazione, Windows può avvisare che si tratta di una nuova app: scelga Ulteriori informazioni, poi Esegui comunque." },
      linux: { name: "Linux", note: "64 bit, senza garanzia di pieno supporto. AppImage per qualsiasi distribuzione, oppure un pacchetto .deb o .rpm." },
    },
    files: {
      dmg: "Immagine disco (.dmg)",
      exe: "Programma di installazione (.exe)",
      msi: "Windows Installer (.msi)",
      appimage: "AppImage",
      deb: "Debian, Ubuntu (.deb)",
      rpm: "Fedora, openSUSE (.rpm)",
    },
    size: (mb: string) => `${mb} MB`,
    requirementsTitle: "Cosa serve",
    requirements: [
      "Uno schermo di almeno 1280 × 720.",
      "Una connessione a Internet solo per i modelli IA cloud, il download dei modelli locali e gli aggiornamenti.",
      "I modelli IA sul computer sono verificati sui Mac con Apple Silicon; l'app mostra la dimensione di ogni modello prima del download.",
      "Per i rendering in path tracing: una scheda grafica con WebGPU.",
    ],
    licence: "Scaricando Fabriq accetta la sua licenza software.",
  },
  changelog: {
    title: "Novità",
    intro: "Cosa è cambiato in ogni versione di Fabriq.",
    released: (d: string) => `Pubblicata il ${d}`,
  },
  contact: {
    title: "Contatto",
    intro: "Una domanda, un disegno che vorrebbe provare o una demo per la Sua falegnameria: ci scriva.",
    demoTitle: "Prenota una demo",
    demoText: "Le mostriamo Fabriq su uno dei Suoi disegni, in videochiamata o nella Sua falegnameria. Spunti «Desidero una demo» e ci dica quando Le conviene.",
    name: "Nome",
    workshop: "Falegnameria",
    email: "E-mail",
    message: "Messaggio",
    messageHint: "Cosa vorrebbe fare con Fabriq?",
    demo: "Desidero una demo",
    send: "Invia",
    sending: "Invio in corso…",
    sent: "Grazie. Il Suo messaggio è in viaggio e Le risponderemo per e-mail.",
    sendAnother: "Invia un altro messaggio",
    errors: {
      name: "Inserisca il Suo nome.",
      email: "Inserisca un indirizzo e-mail a cui possiamo rispondere, come nome@falegnameria.ch.",
      message: "Scriva un messaggio di almeno 10 caratteri.",
      captcha: "Il controllo antispam non è terminato. Attenda un momento, poi invii di nuovo.",
      server: "Non è stato possibile inviare il Suo messaggio. Riprovi tra un momento, oppure ci scriva direttamente per e-mail.",
    },
    privacy: "Usiamo ciò che ci invia solo per risponderLe. Veda l'informativa sulla privacy.",
  },
  consent: {
    title: "Statistiche delle visite",
    text: "Possiamo contare la Sua visita con PostHog (ospitato nell'UE)? Ci dice quali pagine vengono lette. Nulla viene memorizzato prima del Suo consenso.",
    accept: "Accetta",
    refuse: "Rifiuta",
    change: "Impostazioni cookie",
  },
  footer: {
    tagline: "App desktop per le falegnamerie del pannello.",
    product: "Prodotto",
    legal: "Informazioni legali",
    notice: "Note legali",
    privacy: "Informativa sulla privacy",
    terms: "Condizioni d'uso",
    licence: "Licenza software",
    thirdParty: "Licenze di terze parti",
    rights: (year: number) => `© ${year} Fabriq Ltd`,
  },
  notFound: {
    title: "Questa pagina non esiste",
    text: "L'indirizzo potrebbe essere cambiato. Torni alla pagina iniziale.",
    home: "Pagina iniziale",
  },
  legal: {
    updated: (d: string) => `Ultimo aggiornamento: ${d}`,
    thirdParty: {
      title: "Licenze di terze parti",
      intro: "Fabriq è costruito con software open source. Grazie a chi lo realizza. Questo elenco è generato dalle dipendenze dell'applicazione.",
      generated: (d: string) => `Elenco generato il ${d}`,
      other: "Programmi, caratteri, risorse e modelli inclusi",
      otherNotes: { bundled: "incluso nell'applicazione", downloaded: "scaricato all'uso", model: "modello locale, scaricato su richiesta" },
      npm: "Pacchetti JavaScript",
      rust: "Crate Rust",
      name: "Nome",
      version: "Versione",
      licence: "Licenza",
    },
  },
};

export default it;
