import type { Dictionary } from "./en";

/**
 * Français (Suisse romande). Mêmes clés que en.ts.
 * Typographie : espace insécable (\u00a0) avant ; : ! ? %, dans « », et entre un nombre et « mm ».
 */
const fr: Dictionary = {
  meta: {
    title: "Fabriq\u00a0: du plan aux pièces à débiter",
    description: "Application de bureau pour les ateliers de meubles en panneaux\u00a0: Fabriq lit le plan de votre client, construit le meuble selon les standards de votre atelier, et vous donne la liste de débit, le plan de débit et les fichiers de fabrication.",
  },
  nav: {
    features: "Fonctions",
    download: "Télécharger",
    changelog: "Nouveautés",
    contact: "Contact",
    menu: "Menu",
    close: "Fermer",
    skip: "Aller au contenu",
    language: "Langue",
    theme: "Thème de couleurs",
    light: "Clair",
    dark: "Sombre",
    home: "Accueil Fabriq",
  },
  common: {
    free: "Gratuit pendant la phase pilote",
    systems: "macOS · Windows · Linux",
    downloadFor: (os: string) => `Télécharger pour ${os}`,
    downloadFabriq: "Télécharger Fabriq",
    allSystems: "Tous les systèmes",
    bookDemo: "Demander une démo",
    learnMore: "Voir cette fonction",
    demoNote: "Écrans de l’app, avec un projet de démonstration fictif.",
    os: { mac: "macOS", windows: "Windows", linux: "Linux" },
  },
  titleBlock: {
    product: "Produit",
    for: "Pour",
    forValue: "Ateliers de meubles en panneaux",
    systems: "Systèmes",
    price: "Prix",
    version: "Version",
    languages: "Langues",
    languagesValue: "English, Français, Deutsch, Italiano",
  },
  home: {
    headline: "Du plan aux pièces à débiter.",
    pitch: "Fabriq lit le plan de votre client, construit le meuble selon les standards de votre atelier, et vous donne la liste de débit, le plan de débit et les fichiers de fabrication.",
    heroDimension: "L’étape Conception, au travail",
    heroAlt: "L’étape Conception de Fabriq\u00a0: l’élévation d’un meuble mural avec ses cotes, et le même meuble en 3D.",
    heroCallouts: {
      a: { title: "Vos standards", text: "Panneaux, jeux, quincaillerie et limites viennent du profil de votre atelier, pas d’un catalogue générique." },
      b: { title: "Modifier le vrai meuble", text: "Cliquez une niche, faites glisser un panneau, saisissez une cote\u00a0: l’élévation, la vue 3D et les pièces suivent." },
    },
    stepsTitle: "Un projet en quatre étapes",
    stepsIntro: "Chaque projet suit le même chemin, et vous pouvez revenir à n’importe quelle étape à tout moment.",
    steps: {
      drawing: { label: "Plan", title: "L’IA lit le plan", text: "Déposez un scan, une photo ou un PDF. Un modèle d’IA de votre choix propose une conception\u00a0; vous contrôlez ce qu’il a lu, dites ce qu’il faut changer, et validez." },
      design: { label: "Conception", title: "Construit selon vos standards", text: "L’élévation est la surface de travail, avec la vue 3D à côté. Chaque panneau suit vos règles de construction." },
      render: { label: "Rendu", title: "Des images pour votre client", text: "Placez le meuble dans une pièce, choisissez la lumière, et faites un rendu que votre client comprend." },
      build: { label: "Fabrication", title: "Pièces, plan et fichiers", text: "Liste de débit, quincaillerie, plan de débit, et fichiers pour le bureau et les machines\u00a0: PDF, CSV, Excel, STEP." },
    },
    dataTitle: "Vos données, votre IA",
    dataText: "Les projets, les plans et les chiffres de votre atelier restent sur votre ordinateur ou dans votre propre dossier partagé. Vous choisissez le modèle d’IA qui lit les plans\u00a0: un service en ligne avec votre propre clé, ou un modèle qui tourne sur votre ordinateur.",
    dataPoints: [
      "Pas de compte, pas de serveur Fabriq\u00a0: l’app fonctionne hors ligne.",
      "Services d’IA en ligne (Anthropic, OpenAI, Mistral, Google, Mammouth AI) avec vos propres clés, gardées dans le trousseau du système.",
      "Modèles locaux téléchargés en un clic et exécutés sur votre ordinateur.",
      "L’IA propose, le moteur décide\u00a0: chaque pièce et chaque cote viennent des règles de Fabriq, toujours les mêmes.",
    ],
    dataAlt: "Réglages, Modèles d’IA\u00a0: des modèles qui lisent les plans, téléchargés sur l’ordinateur.",
    videosTitle: "En mouvement",
    videos: {
      steps: { title: "De la conception au plan de débit", alt: "Un enregistrement de Fabriq qui passe de l’étape Conception à la scène, au rendu et au plan de débit." },
      fronts: { title: "Des façades qui s’ouvrent sans se heurter", alt: "Un enregistrement de la vue 3D\u00a0: les portes et les tiroirs s’ouvrent, puis se ferment." },
    },
    videoPlay: "Lire",
    videoPause: "Pause",
    featuresTitle: "Tout ce qu’il fait",
    faqTitle: "Questions",
    faq: [
      { q: "Sur quels ordinateurs Fabriq fonctionne-t-il\u00a0?", a: "Les Mac avec Apple Silicon, Windows 10 et 11 (64 bits), et Linux (64 bits, sans garantie). L’interface est en anglais, français, allemand et italien." },
      { q: "Fonctionne-t-il sans connexion internet\u00a0?", a: "Oui. Seuls les services d’IA en ligne, le téléchargement des modèles locaux et la recherche de mises à jour demandent une connexion. Conceptions, listes de débit, plans de débit et exports fonctionnent hors ligne." },
      { q: "Quelle IA utilise-t-il, et qui la paie\u00a0?", a: "Celle que vous choisissez. Fabriq ne vend aucun service d’IA\u00a0: utilisez un service en ligne avec votre propre clé (Anthropic, OpenAI, Mistral, Google, Mammouth AI), facturé par ce service, ou téléchargez un modèle qui tourne sur votre ordinateur, sans frais." },
      { q: "Où vont les plans de mes clients\u00a0?", a: "Seulement au service d’IA que vous avez choisi pour lire les plans, quand vous demandez une lecture. Avec un modèle sur votre ordinateur, ils n’en sortent pas. Fabriq lui-même n’a pas de serveur." },
      { q: "Puis-je me fier à la liste de débit\u00a0?", a: "L’IA ne fait que proposer une conception\u00a0; chaque pièce, cote et ferrure est calculée par le moteur de Fabriq à partir de votre profil, toujours de la même façon. Comme dans tout atelier, contrôlez la liste et les fichiers avant de débiter, d’autant plus pendant la phase pilote." },
      { q: "Envoie-t-il des programmes à ma CNC\u00a0?", a: "Fabriq écrit des programmes woodWOP MPR, bSolid CIX et DXF par pièce. Ils n’ont pas encore été validés sur une machine\u00a0: contrôlez-les dans le logiciel de votre machine avant de les lancer." },
      { q: "Combien coûte-t-il\u00a0?", a: "Fabriq est gratuit pendant la phase pilote." },
      { q: "Comment se font les mises à jour\u00a0?", a: "Quand une nouvelle version est publiée, Fabriq propose de l’installer\u00a0; votre travail est d’abord enregistré." },
    ],
    closeTitle: "Essayez-le sur votre prochain plan.",
    closeText: "Fabriq est gratuit pendant la phase pilote. Téléchargez-le pour votre système, ou demandez-nous une démo avec l’un de vos propres plans.",
  },
  features: {
    title: "Fonctions",
    intro: "Ce que Fabriq fait aujourd’hui, montré avec les écrans de l’app.",
    items: {
      drawing: {
        nav: "Lecture des plans",
        title: "Le plan, lu par l’IA que vous choisissez",
        summary: "Un scan, une photo ou un PDF devient une conception à contrôler\u00a0: vous voyez ce qui a été lu, dites ce qu’il faut changer, et validez.",
        intro: "Déposez le plan du client sur un projet. Le modèle d’IA que vous avez choisi pour cette tâche le lit et en fait une conception au format de Fabriq, que le moteur contrôle avant que vous la voyiez. Rien n’est pris pour acquis\u00a0: la vérification montre le plan à côté de ce qui a été lu, et c’est vous qui décidez.",
        plates: {
          reading: {
            dimension: "Lecture d’un plan",
            alt: "La conversion du plan\u00a0: le plan scanné d’un buffet à gauche, le buffet lu en 3D, et les versions à droite.",
            callouts: {
              a: { title: "Le plan", text: "Scans, photos et PDF, avec le zoom et la page à côté du résultat." },
              b: { title: "Ce qui a été lu", text: "Le meuble en 3D, calculé par le moteur\u00a0: les mêmes règles qu’une conception faite à la main." },
              c: { title: "Dites ce qu’il faut changer", text: "Écrivez ce qui ne va pas\u00a0; chaque nouvelle lecture est une version que vous pouvez comparer." },
            },
          },
          rules: {
            dimension: "Règles de lecture",
            alt: "Profil de l’entreprise, Règles de lecture\u00a0: des règles comme la profondeur des meubles bas de cuisine, chacune activée ou non.",
            callouts: {
              a: { title: "Vos habitudes, écrites une fois", text: "«\u00a0Les meubles bas font 575\u00a0mm de profondeur, sauf si le plan dit autre chose.\u00a0» Chaque lecture les suit." },
              b: { title: "Packs de règles", text: "Partez d’un pack général ou des cuisines suisses, puis désactivez des règles ou formulez-les à votre façon." },
            },
          },
        },
        points: [
          "Des consignes avant la lecture\u00a0: «\u00a0façades en chêne, une tablette\u00a0».",
          "Plusieurs caissons sur un même plan, placés côte à côte.",
          "La pièce peut aussi être lue d’après un croquis, dans l’étape Scène.",
          "Fonctionne avec les services en ligne et avec les modèles locaux qui lisent les images.",
        ],
      },
      design: {
        nav: "Éditeur de conception",
        title: "Modifiez le meuble, pas un formulaire",
        summary: "L’élévation est la surface de travail, avec la vue 3D à côté. Chaque modification suit vos règles de construction.",
        intro: "Cliquez une niche pour ajouter des tablettes, des tiroirs, des portes ou une tringle. Faites glisser montants et panneaux\u00a0; ils s’accrochent au système 32\u00a0mm et aux parts égales. Saisissez une cote exacte quand vous en avez une. La vue 3D, les pièces et les contrôles suivent chaque modification.",
        plates: {
          editor: {
            dimension: "L’étape Conception",
            alt: "L’étape Conception\u00a0: l’élévation d’un meuble mural avec ses cotes et des boutons plus autour, l’inspecteur à gauche et la vue 3D à droite.",
            callouts: {
              a: { title: "L’élévation", text: "Cliquez une niche ou un élément\u00a0; faites glisser les panneaux\u00a0; les cotes restent toujours visibles." },
              b: { title: "Ajouter un caisson", text: "Le + de chaque côté ajoute un caisson à gauche, à droite, au-dessus ou au-dessous." },
              c: { title: "3D en direct", text: "Matières éclairées, poignées et verre, avec des points de vue prédéfinis." },
            },
          },
          fronts: {
            dimension: "Façades ouvertes",
            alt: "La vue 3D avec les portes et les tiroirs ouverts.",
            callouts: {
              a: { title: "Des façades qui ne se heurtent jamais", text: "Les portes s’ouvrent selon l’angle de leurs charnières et les tiroirs selon la longueur de leurs coulisses\u00a0; une façade qui gêne cède la place." },
              b: { title: "Un clic", text: "Ouvrir les façades, masquer les façades, vue éclatée." },
            },
          },
          keyboard: {
            dimension: "Le clavier d’abord",
            alt: "La fenêtre Recherche et commandes ouverte sur l’étape Conception, avec les étapes et les commandes et leurs raccourcis.",
            callouts: {
              a: { title: "Chaque commande, à une recherche près", text: "Projets, étapes, commandes et réglages, avec leurs raccourcis affichés." },
            },
          },
        },
        points: [
          "Tablettes (fixes, mobiles, en verre), tiroirs, tiroirs intérieurs, tablettes coulissantes, tringles, abattants relevables et abattants.",
          "Couleurs et poignées par élément, par type ou par caisson, avec les valeurs par défaut de votre profil.",
          "Annuler et rétablir pour chaque modification, et un historique du projet.",
          "Des contrôles en direct qui désignent l’élément concerné.",
        ],
      },
      render: {
        nav: "Scène et rendu",
        title: "Une image que votre client comprend",
        summary: "Placez le meuble dans une pièce, réglez la lumière et la caméra, et faites le rendu.",
        intro: "L’étape Scène place le meuble dans une pièce\u00a0: à partir de modèles, du plan réel de la pièce, ou lue d’après un croquis. L’étape Rendu règle la lumière et la caméra, et calcule une image en lancer de rayons sur votre carte graphique, avec un aperçu rapide pendant les réglages.",
        plates: {
          render: {
            dimension: "L’étape Rendu",
            alt: "L’étape Rendu\u00a0: les choix d’environnement à gauche et un séjour avec le meuble mural, une plante et une lampe.",
            callouts: {
              a: { title: "Lumière", text: "Quatre environnements, du matin au soir, à tourner et à atténuer à votre guise." },
              b: { title: "La pièce, mise en scène", text: "Livres, plantes et boîtes sur les tablettes, seulement pour l’image, jamais dans les pièces." },
              c: { title: "Lancer de rayons", text: "De l’ébauche à la meilleure qualité, jusqu’à 3840\u00a0px, enregistré avec le projet." },
            },
          },
          scene: {
            dimension: "L’étape Scène",
            alt: "L’étape Scène\u00a0: les réglages de la pièce à gauche, le meuble mural dans un séjour à droite.",
            callouts: {
              a: { title: "La pièce", text: "Murs, sol, fenêtre et porte\u00a0; cuisine, séjour, chambre et d’autres encore." },
              b: { title: "Objets", text: "Meubles et objets autour du meuble, ajoutés, tournés ou masqués." },
            },
          },
          plan: {
            dimension: "Plan de la pièce",
            alt: "Le plan de la pièce\u00a0: un rectangle de murs avec leurs longueurs et une fenêtre.",
            callouts: {
              a: { title: "La vraie pièce", text: "Dessinez le plan, saisissez la longueur des murs, placez fenêtres et portes." },
            },
          },
        },
        points: [
          "Une fiche client en PDF avec les images et les décors, sans les prix.",
          "Des vues enregistrées pour refaire le rendu des mêmes angles après une modification.",
          "Façades fermées, ouvertes, ou réglées une à une pour l’image.",
        ],
      },
      build: {
        nav: "Pièces et exports",
        title: "La liste de débit que vous auriez faite",
        summary: "Pièces, quincaillerie, plan de débit et fichiers pour le bureau et les machines, à partir de la même conception.",
        intro: "L’étape Fabrication liste chaque pièce avec son panneau, ses dimensions et son sens du fil, et chaque ferrure avec son emplacement. Le plan de débit place les pièces sur vos panneaux bruts avec le trait de scie et le délignage de votre scie. Les exports partent de la même fabrication\u00a0: la liste, le plan et les fichiers concordent toujours.",
        plates: {
          parts: {
            dimension: "La liste de débit",
            alt: "L’étape Fabrication\u00a0: la vue de face du meuble mural et la liste de débit avec les panneaux, les longueurs, les largeurs et les quantités.",
            callouts: {
              a: { title: "Panneaux utilisés", text: "Surface, panneaux bruts et taux d’utilisation pour chaque panneau, tels qu’ils seront commandés." },
              b: { title: "Chaque pièce", text: "Longueur, largeur, sens du fil et quantité, en millimètres." },
            },
          },
          sheets: {
            dimension: "Le plan de débit",
            alt: "Le plan de débit\u00a0: les pièces placées sur les panneaux bruts de chaque panneau, avec leurs dimensions.",
            callouts: {
              a: { title: "Prêt pour la scie", text: "Coupes guillotine sur vos formats de panneaux, avec trait de scie, délignage et limite de recoupes." },
              b: { title: "Chutes", text: "Ce qui reste sur chaque panneau, avec ses dimensions." },
            },
          },
          hardware: {
            dimension: "Quincaillerie",
            alt: "L’onglet Quincaillerie\u00a0: charnières, coulisses, taquets et connecteurs avec leurs quantités.",
            callouts: {
              a: { title: "Chaque ferrure", text: "Charnières, coulisses, taquets, connecteurs et poignées, par caisson et par élément." },
            },
          },
          export: {
            dimension: "Exports",
            alt: "Le menu Exporter\u00a0: fiche client PDF, liste de débit CSV, liste de débit Excel, modèle 3D STEP et plan de débit PDF.",
            callouts: {
              a: { title: "Pour le bureau et l’atelier", text: "Fiche client et plan de débit en PDF, liste de débit en CSV et Excel, modèle 3D en STEP." },
            },
          },
        },
        points: [
          "Des fichiers STEP avec un volume par pièce, pour votre CAO et votre FAO.",
          "Des programmes machine (woodWOP MPR, bSolid CIX, calques DXF) par pièce\u00a0: pas encore validés sur une machine, contrôlez-les donc avant de les lancer.",
          "Le fil et les textures affichés sur les dessins 2D et le plan de débit.",
        ],
      },
      data: {
        nav: "Vos données, votre IA",
        title: "Vos données restent dans votre atelier",
        summary: "Des fichiers locaux, vos propres clés, le modèle d’IA que vous choisissez, en ligne ou local, et le savoir de votre atelier dans un profil.",
        intro: "Fabriq n’a ni serveur ni compte. Les projets sont des fichiers sur votre ordinateur ou dans le dossier partagé de votre atelier. Les plans vont seulement au service d’IA que vous avez choisi pour les lire, avec votre propre clé, ou à aucun service quand le modèle tourne sur votre ordinateur.",
        plates: {
          models: {
            dimension: "Modèles d’IA",
            alt: "Réglages, Modèles d’IA, Sur cet ordinateur\u00a0: des modèles qui lisent les plans, avec leur taille et un bouton de téléchargement.",
            callouts: {
              a: { title: "Sur cet ordinateur", text: "Des modèles qui lisent les plans, téléchargés une fois, vérifiés, et exécutés en local." },
              b: { title: "Ou un service en ligne", text: "Anthropic, OpenAI, Mistral, Google, Mammouth AI ou votre propre serveur, avec votre clé." },
            },
          },
          profile: {
            dimension: "Profil de l’entreprise",
            alt: "Profil de l’entreprise, Panneaux\u00a0: les panneaux de l’atelier avec code, nom, épaisseur, format et chute.",
            callouts: {
              a: { title: "Votre atelier, dans un profil", text: "Machines, panneaux, chants, quincaillerie, standards de construction et règles de lecture." },
              b: { title: "Versionné", text: "Chaque modification est gardée\u00a0; un projet sait quelle version l’a construit." },
            },
          },
        },
        points: [
          "Les clés des services en ligne sont gardées dans le trousseau du système, jamais dans un fichier.",
          "Chaque tâche (lecture des plans, plans de pièce, recherche) utilise le modèle que vous lui avez attribué.",
          "Fonctionne hors ligne\u00a0; seuls les appels aux IA en ligne et la recherche de mises à jour sortent.",
          "Mêmes données, même résultat\u00a0: les pièces et les cotes viennent du moteur, pas de l’IA.",
        ],
      },
      workspaces: {
        nav: "Espaces de travail",
        title: "Un atelier, plusieurs ordinateurs",
        summary: "Projets, profil et réglages partagés par votre propre dossier réseau, avec historique et travail hors ligne.",
        intro: "Un espace de travail est un dossier sur le partage réseau de votre atelier. Chaque ordinateur qui l’ouvre voit les mêmes projets, le même profil de l’entreprise et les mêmes réglages. Un projet en cours de modification sur un ordinateur est en lecture seule sur les autres, et chaque modification est gardée dans l’historique.",
        plates: {
          projects: {
            dimension: "Projets",
            alt: "L’onglet Projets\u00a0: la liste des projets avec leur client et leur dernière modification.",
            callouts: {
              a: { title: "Des projets en fichiers", text: "Chaque projet est un dossier avec son fichier de projet, ses plans et ses rendus." },
            },
          },
        },
        points: [
          "Partages SMB, avec leurs identifiants gardés dans le trousseau.",
          "Un projet ouvert sur un autre ordinateur est ici en lecture seule, jusqu’à ce que vous choisissiez de le modifier quand même.",
          "Travail hors ligne, avec une copie gardée si deux ordinateurs ont changé la même chose.",
          "Historique du profil et des réglages, avec Restaurer.",
        ],
      },
      textures: {
        nav: "Textures",
        title: "Vos décors, à leur taille réelle",
        summary: "Importez les décors des fabricants et utilisez-les dans la vue 3D, les rendus, les dessins et le plan de débit.",
        intro: "Importez un décor en images ou en zip\u00a0: Fabriq trouve ses cartes et sa taille réelle d’après les noms des fichiers. Il suit le sens du fil de chaque pièce, à taille réelle, dans la vue 3D, les rendus, les dessins 2D et le plan de débit.",
        plates: {
          drawings: {
            dimension: "Textures sur les dessins",
            alt: "L’étape Fabrication avec les textures\u00a0: le fil du bois sur les façades de la vue de face.",
            callouts: {
              a: { title: "Un fil que vous pouvez contrôler", text: "Le sens du fil sur chaque façade, avant toute coupe." },
            },
          },
          render: {
            dimension: "Dans le rendu",
            alt: "Le rendu d’un séjour avec le meuble mural dans un décor bois.",
            callouts: {
              a: { title: "Le même décor partout", text: "Du panneau de votre profil à l’image pour le client." },
            },
          },
        },
        points: [
          "Cartes de couleur, de normales, de rugosité, d’occlusion ambiante et de hauteur, trouvées d’après leur nom.",
          "Une texture par panneau dans le profil, ou par élément dans un projet.",
          "En option\u00a0: parcourez mtextur.com dans Fabriq et importez en un clic (désactivé tant que vous n’avez pas accepté ses conditions).",
          "Les textures voyagent avec le fichier de projet.",
        ],
      },
    },
  },
  download: {
    title: "Télécharger Fabriq",
    intro: "Gratuit pendant la phase pilote. Fabriq se met à jour tout seul\u00a0: quand une nouvelle version sort, il propose de l’installer.",
    latest: (v: string) => `Version ${v}`,
    published: (d: string) => `publiée le ${d}`,
    recommended: "Pour cet ordinateur",
    loading: "Recherche de la dernière version…",
    none: "Aucune version n’est encore publiée. Demandez-nous un accès anticipé.",
    failed: "La liste des fichiers n’a pas pu être chargée.",
    allFiles: "Tous les fichiers sur GitHub",
    systems: {
      mac: { name: "macOS", note: "Mac avec Apple Silicon (M1 et plus récents). Signé avec notre Developer ID et notarié par Apple." },
      windows: { name: "Windows", note: "Windows 10 ou 11, 64 bits. À la première installation, Windows peut avertir d’une nouvelle app\u00a0: choisissez Informations complémentaires, puis Exécuter quand même." },
      linux: { name: "Linux", note: "64 bits, sans garantie. AppImage pour toute distribution, ou un paquet .deb ou .rpm." },
    },
    files: {
      dmg: "Image disque (.dmg)",
      exe: "Programme d’installation (.exe)",
      msi: "Windows Installer (.msi)",
      appimage: "AppImage",
      deb: "Debian, Ubuntu (.deb)",
      rpm: "Fedora, openSUSE (.rpm)",
    },
    size: (mb: string) => `${mb}\u00a0Mo`,
    requirementsTitle: "Ce qu’il vous faut",
    requirements: [
      "Un écran d’au moins 1280\u00a0×\u00a0720.",
      "Une connexion internet seulement pour les modèles d’IA en ligne, le téléchargement des modèles locaux et les mises à jour.",
      "Les modèles d’IA sur votre ordinateur sont vérifiés sur les Mac avec Apple Silicon\u00a0; l’app affiche la taille de chaque modèle avant le téléchargement.",
      "Pour les rendus en lancer de rayons\u00a0: une carte graphique compatible WebGPU.",
    ],
    licence: "En téléchargeant Fabriq, vous acceptez sa licence logicielle.",
  },
  changelog: {
    title: "Nouveautés",
    intro: "Ce qui a changé dans chaque version de Fabriq.",
    released: (d: string) => `Publiée le ${d}`,
  },
  contact: {
    title: "Contact",
    intro: "Une question, un plan que vous aimeriez essayer, ou une démo pour votre atelier\u00a0: écrivez-nous.",
    demoTitle: "Demander une démo",
    demoText: "Nous vous montrons Fabriq sur l’un de vos propres plans, en visioconférence ou dans votre atelier. Cochez «\u00a0Je souhaite une démo\u00a0» et dites-nous quand cela vous convient.",
    name: "Nom",
    workshop: "Atelier",
    email: "E-mail",
    message: "Message",
    messageHint: "Que souhaitez-vous faire avec Fabriq\u00a0?",
    demo: "Je souhaite une démo",
    send: "Envoyer",
    sending: "Envoi…",
    sent: "Merci. Votre message est en route, et nous vous répondrons par e-mail.",
    sendAnother: "Envoyer un autre message",
    errors: {
      name: "Indiquez votre nom.",
      email: "Indiquez une adresse e-mail à laquelle nous pouvons répondre, comme nom@atelier.ch.",
      message: "Écrivez un message d’au moins 10\u00a0caractères.",
      captcha: "Le contrôle anti-spam n’est pas terminé. Attendez un instant, puis renvoyez.",
      server: "Votre message n’a pas pu être envoyé. Réessayez dans un instant, ou écrivez-nous directement par e-mail.",
    },
    privacy: "Nous utilisons ce que vous envoyez seulement pour vous répondre. Voir la politique de confidentialité.",
  },
  consent: {
    title: "Statistiques de visite",
    text: "Pouvons-nous compter votre visite avec PostHog (hébergé dans l’UE)\u00a0? Cela nous dit quelles pages sont lues. Rien n’est enregistré avant votre accord.",
    accept: "Accepter",
    refuse: "Refuser",
    change: "Réglages des cookies",
  },
  footer: {
    tagline: "Application de bureau pour les ateliers de meubles en panneaux.",
    product: "Produit",
    legal: "Informations légales",
    notice: "Mentions légales",
    privacy: "Politique de confidentialité",
    terms: "Conditions d’utilisation",
    licence: "Licence logicielle",
    thirdParty: "Licences de tiers",
    rights: (year: number) => `© ${year} Fabriq Ltd`,
  },
  notFound: {
    title: "Cette page n’existe pas",
    text: "L’adresse a peut-être changé. Retournez à la page d’accueil.",
    home: "Page d’accueil",
  },
  legal: {
    updated: (d: string) => `Dernière mise à jour\u00a0: ${d}`,
    thirdParty: {
      title: "Licences tierces",
      intro: "Fabriq est construit avec des logiciels libres. Merci à celles et ceux qui les font. Cette liste est générée à partir des dépendances de l'application.",
      generated: (d: string) => `Liste générée le ${d}`,
      other: "Programmes, polices, ressources et modèles inclus",
      otherNotes: { bundled: "inclus dans l'application", downloaded: "téléchargé à l'utilisation", model: "modèle local, téléchargé sur demande" },
      npm: "Paquets JavaScript",
      rust: "Crates Rust",
      name: "Nom",
      version: "Version",
      licence: "Licence",
    },
  },
};

export default fr;
