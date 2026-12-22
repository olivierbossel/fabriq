import type { Dictionary } from "./en";

/**
 * Deutsch (Schweiz): gleiche Schlüssel wie en.ts. Schweizer Schreibweise (ss, kein ß),
 * Schreinervokabular und Begriffe der App (Plan, Entwurf, Szene, Rendering, Fertigung; Tablar, Zuschnitt).
 */
const de: Dictionary = {
  meta: {
    title: "Fabriq: von der Zeichnung zu den Teilen, die Sie zuschneiden",
    description: "Desktop-App für Schreinereien im Plattenmöbelbau: Fabriq liest die Zeichnung Ihrer Kundschaft, konstruiert das Möbel nach den Standards Ihrer Werkstatt und liefert Ihnen Stückliste, Zuschnittplan und Fertigungsdateien.",
  },
  nav: {
    features: "Funktionen",
    download: "Download",
    changelog: "Änderungen",
    contact: "Kontakt",
    menu: "Menü",
    close: "Schliessen",
    skip: "Zum Inhalt springen",
    language: "Sprache",
    theme: "Farbschema",
    light: "Hell",
    dark: "Dunkel",
    home: "Fabriq Startseite",
  },
  common: {
    free: "Kostenlos während der Pilotphase",
    systems: "macOS · Windows · Linux",
    downloadFor: (os: string) => `Für ${os} herunterladen`,
    downloadFabriq: "Fabriq herunterladen",
    allSystems: "Alle Systeme",
    bookDemo: "Demo vereinbaren",
    learnMore: "Diese Funktion ansehen",
    demoNote: "Bildschirme der App, mit einem erfundenen Demoprojekt.",
    os: { mac: "macOS", windows: "Windows", linux: "Linux" },
  },
  titleBlock: {
    product: "Produkt",
    for: "Für",
    forValue: "Schreinereien im Plattenmöbelbau",
    systems: "Systeme",
    price: "Preis",
    version: "Version",
    languages: "Sprachen",
    languagesValue: "English, Français, Deutsch, Italiano",
  },
  home: {
    headline: "Von der Zeichnung zu den Teilen, die Sie zuschneiden.",
    pitch: "Fabriq liest die Zeichnung Ihrer Kundschaft, konstruiert das Möbel nach den eigenen Standards Ihrer Werkstatt und liefert Ihnen Stückliste, Zuschnittplan und Fertigungsdateien.",
    heroDimension: "Der Schritt Entwurf bei der Arbeit",
    heroAlt: "Der Schritt Entwurf in Fabriq: die Frontansicht einer Wohnwand mit ihren Massen und dasselbe Möbel in 3D.",
    heroCallouts: {
      a: { title: "Ihre Standards", text: "Platten, Fugen, Beschläge und Grenzwerte kommen aus dem Profil Ihrer Werkstatt, nicht aus einem allgemeinen Katalog." },
      b: { title: "Am Möbel selbst arbeiten", text: "Eine Öffnung anklicken, eine Platte ziehen, ein Mass eingeben: Frontansicht, 3D-Ansicht und Teile folgen." },
    },
    stepsTitle: "Ein Projekt in vier Schritten",
    stepsIntro: "Jedes Projekt läuft gleich ab, und Sie können jederzeit zu jedem Schritt zurück.",
    steps: {
      drawing: { label: "Plan", title: "Die KI liest die Zeichnung", text: "Legen Sie einen Scan, ein Foto oder ein PDF ab. Ein KI-Modell Ihrer Wahl schlägt eine Konstruktion vor; Sie prüfen, was es gelesen hat, sagen, was zu ändern ist, und bestätigen." },
      design: { label: "Entwurf", title: "Nach Ihren Standards konstruieren", text: "Die Frontansicht ist die Arbeitsfläche, die 3D-Ansicht steht daneben. Jede Platte folgt Ihren Konstruktionsregeln." },
      render: { label: "Rendering", title: "Bilder für Ihre Kundschaft", text: "Stellen Sie das Möbel in einen Raum, wählen Sie das Licht und rendern Sie ein Bild, das Ihre Kundschaft versteht." },
      build: { label: "Fertigung", title: "Teile, Plan und Dateien", text: "Stückliste, Beschläge, Zuschnittplan und Dateien für Büro und Maschinen: PDF, CSV, Excel, STEP." },
    },
    dataTitle: "Ihre Daten, Ihre KI",
    dataText: "Projekte, Zeichnungen und die Zahlen Ihrer Werkstatt bleiben auf Ihrem Computer oder in Ihrem eigenen freigegebenen Ordner. Sie wählen das KI-Modell, das die Zeichnungen liest: einen Cloud-Dienst mit Ihrem eigenen Schlüssel oder ein Modell, das auf Ihrem Computer läuft.",
    dataPoints: [
      "Kein Konto, kein Fabriq-Server: Die App funktioniert offline.",
      "Cloud-KI-Dienste (Anthropic, OpenAI, Mistral, Google, Mammouth AI) mit Ihren eigenen Schlüsseln, im Schlüsselbund des Systems gespeichert.",
      "Lokale Modelle, mit einem Klick heruntergeladen und auf Ihrem Computer ausgeführt.",
      "Die KI schlägt vor, die Engine entscheidet: Jedes Teil und jedes Mass kommt aus den eigenen Regeln von Fabriq, jedes Mal gleich.",
    ],
    dataAlt: "Einstellungen, KI-Modelle: Modelle, die Zeichnungen lesen, auf den Computer heruntergeladen.",
    videosTitle: "In Bewegung sehen",
    videos: {
      steps: { title: "Vom Entwurf zum Zuschnittplan", alt: "Eine Aufnahme von Fabriq: vom Schritt Entwurf zur Szene, zum Rendering und zum Zuschnittplan." },
      fronts: { title: "Fronten, die ohne Kollision öffnen", alt: "Eine Aufnahme der 3D-Ansicht: Türen und Schubladen öffnen sich und schliessen sich wieder." },
    },
    videoPlay: "Abspielen",
    videoPause: "Pause",
    featuresTitle: "Alles, was Fabriq kann",
    faqTitle: "Fragen",
    faq: [
      { q: "Auf welchen Computern läuft Fabriq?", a: "Auf Macs mit Apple Silicon, Windows 10 und 11 (64 Bit) und Linux (64 Bit, ohne Gewähr). Die Oberfläche gibt es auf Englisch, Französisch, Deutsch und Italienisch." },
      { q: "Funktioniert es ohne Internetverbindung?", a: "Ja. Nur Cloud-KI-Dienste, das Herunterladen lokaler Modelle und die Suche nach Updates brauchen eine Verbindung. Entwürfe, Stücklisten, Zuschnittpläne und Exporte funktionieren offline." },
      { q: "Welche KI wird verwendet, und wer bezahlt sie?", a: "Die, die Sie wählen. Fabriq verkauft keinen KI-Dienst: Verwenden Sie einen Cloud-Dienst mit Ihrem eigenen Schlüssel (Anthropic, OpenAI, Mistral, Google, Mammouth AI), abgerechnet von diesem Dienst, oder laden Sie kostenlos ein Modell herunter, das auf Ihrem Computer läuft." },
      { q: "Wohin gehen die Zeichnungen meiner Kundschaft?", a: "Nur an den KI-Dienst, den Sie für das Einlesen von Zeichnungen gewählt haben, und nur wenn Sie ein Einlesen starten. Mit einem Modell auf Ihrem Computer verlassen sie diesen nicht. Fabriq selbst hat keinen Server." },
      { q: "Kann ich mich auf die Stückliste verlassen?", a: "Die KI schlägt nur eine Konstruktion vor; jedes Teil, jedes Mass und jeder Beschlag wird von der Engine von Fabriq aus Ihrem Profil berechnet, jedes Mal auf dieselbe Weise. Wie in jeder Werkstatt: Prüfen Sie Liste und Dateien vor dem Zuschnitt, erst recht während der Pilotphase." },
      { q: "Sendet Fabriq Programme an meine CNC?", a: "Fabriq schreibt Programme in woodWOP MPR, bSolid CIX und DXF pro Teil. Sie wurden noch nicht auf einer Maschine validiert: Prüfen Sie sie in der Software Ihrer Maschine, bevor Sie sie ausführen." },
      { q: "Was kostet es?", a: "Fabriq ist während der Pilotphase kostenlos." },
      { q: "Wie funktionieren Updates?", a: "Wenn eine neue Version veröffentlicht ist, bietet Fabriq an, sie zu installieren; Ihre Arbeit wird vorher gespeichert." },
    ],
    closeTitle: "Probieren Sie es mit Ihrer nächsten Zeichnung.",
    closeText: "Fabriq ist während der Pilotphase kostenlos. Laden Sie es für Ihr System herunter, oder bitten Sie uns um eine Demo mit einer Ihrer eigenen Zeichnungen.",
  },
  features: {
    title: "Funktionen",
    intro: "Was Fabriq heute kann, gezeigt mit den Bildschirmen der App.",
    items: {
      drawing: {
        nav: "Zeichnungen einlesen",
        title: "Die Zeichnung, gelesen von der KI Ihrer Wahl",
        summary: "Ein Scan, ein Foto oder ein PDF wird zu einer Konstruktion, die Sie prüfen: Sie sehen, was gelesen wurde, sagen, was zu ändern ist, und bestätigen.",
        intro: "Legen Sie die Zeichnung der Kundschaft auf ein Projekt. Das KI-Modell, das Sie für diese Aufgabe gewählt haben, liest sie in eine Konstruktion im Format von Fabriq ein, die die Engine prüft, bevor Sie sie sehen. Nichts wird als gegeben übernommen: Die Überprüfung zeigt die Zeichnung neben dem Gelesenen, und Sie entscheiden.",
        plates: {
          reading: {
            dimension: "Eine Zeichnung einlesen",
            alt: "Die Umwandlung der Zeichnung: links die gescannte Zeichnung eines Sideboards, das daraus gelesene Sideboard in 3D und rechts die Versionen.",
            callouts: {
              a: { title: "Die Zeichnung", text: "Scans, Fotos und PDFs, mit Zoom und Seite neben dem Ergebnis." },
              b: { title: "Was gelesen wurde", text: "Das Möbel in 3D, aus der Engine: dieselben Regeln wie bei einer von Hand erstellten Konstruktion." },
              c: { title: "Sagen, was zu ändern ist", text: "Schreiben Sie, was nicht stimmt; jedes neue Einlesen ist eine Version, die Sie vergleichen können." },
            },
          },
          rules: {
            dimension: "Leseregeln",
            alt: "Firmenprofil, Leseregeln: Regeln wie die Tiefe von Küchenunterschränken, jede ein- oder ausgeschaltet.",
            callouts: {
              a: { title: "Ihre Gewohnheiten, einmal aufgeschrieben", text: "«Unterschränke sind 575 mm tief, wenn die Zeichnung nichts anderes sagt.» Jedes Einlesen folgt ihnen." },
              b: { title: "Regelpakete", text: "Beginnen Sie mit einem allgemeinen Paket oder mit Schweizer Küchen, schalten Sie dann Regeln aus oder formulieren Sie sie auf Ihre Art." },
            },
          },
        },
        points: [
          "Anweisungen vor dem Einlesen: «Fronten Eiche, ein Tablar».",
          "Mehrere Korpusse auf einer Zeichnung, nebeneinander platziert.",
          "Auch der Raum lässt sich aus einer Skizze einlesen, im Schritt Szene.",
          "Funktioniert mit Cloud-Diensten und mit lokalen Modellen, die Bilder lesen.",
        ],
      },
      design: {
        nav: "Entwurfseditor",
        title: "Das Möbel bearbeiten, nicht ein Formular",
        summary: "Die Frontansicht ist die Arbeitsfläche, die 3D-Ansicht steht daneben. Jede Änderung folgt Ihren Konstruktionsregeln.",
        intro: "Klicken Sie eine Öffnung an, um Tablare, Schubladen, Türen oder eine Stange hinzuzufügen. Ziehen Sie Seiten und Platten; sie rasten im 32-mm-System und in gleichen Teilen ein. Geben Sie ein genaues Mass ein, wenn Sie eines haben. 3D-Ansicht, Teile und Prüfungen folgen jeder Änderung.",
        plates: {
          editor: {
            dimension: "Der Schritt Entwurf",
            alt: "Der Schritt Entwurf: die Frontansicht einer Wohnwand mit Massen und Plus-Schaltflächen ringsum, links der Inspektor und rechts die 3D-Ansicht.",
            callouts: {
              a: { title: "Die Frontansicht", text: "Eine Öffnung oder ein Element anklicken; Platten ziehen; die Masse bleiben immer sichtbar." },
              b: { title: "Einen Korpus hinzufügen", text: "Das + auf jeder Seite fügt einen Korpus links, rechts, oben oder unten hinzu." },
              c: { title: "3D in Echtzeit", text: "Beleuchtete Materialien, Griffe und Glas, mit vordefinierten Kameraansichten." },
            },
          },
          fronts: {
            dimension: "Fronten öffnen",
            alt: "Die 3D-Ansicht mit offenen Türen und Schubladen.",
            callouts: {
              a: { title: "Fronten, die nie kollidieren", text: "Türen öffnen bis zum Winkel ihres Scharniers, Schubladen um die Länge ihres Auszugs; eine Front, die im Weg ist, weicht aus." },
              b: { title: "Ein Klick", text: "Fronten öffnen, Fronten ausblenden, Explosionsansicht." },
            },
          },
          keyboard: {
            dimension: "Tastatur zuerst",
            alt: "Suche und Befehle, geöffnet über dem Schritt Entwurf, mit Schritten und Befehlen samt ihren Tasten.",
            callouts: {
              a: { title: "Jeder Befehl, eine Suche entfernt", text: "Projekte, Schritte, Befehle und Einstellungen, mit ihren Tasten." },
            },
          },
        },
        points: [
          "Tablare (fest, verstellbar, Glas), Schubladen, Innenschubladen, Auszüge, Stangen, Hochklappen und Klappen.",
          "Farben und Griffe pro Element, pro Art oder pro Korpus, mit den Standardwerten Ihres Profils.",
          "Rückgängig und Wiederholen für jede Änderung, und ein Verlauf des Projekts.",
          "Prüfungen in Echtzeit, die auf das betroffene Element zeigen.",
        ],
      },
      render: {
        nav: "Szene und Rendering",
        title: "Ein Bild, das Ihre Kundschaft versteht",
        summary: "Stellen Sie das Möbel in einen Raum, richten Sie Licht und Kamera ein und rendern Sie es.",
        intro: "Der Schritt Szene stellt das Möbel in einen Raum: aus Vorlagen, aus dem echten Raumplan oder aus einer Skizze eingelesen. Der Schritt Rendering legt Licht und Kamera fest und erstellt auf Ihrer Grafikkarte ein Bild mit Pathtracing, mit einer schnellen Vorschau während der Einrichtung.",
        plates: {
          render: {
            dimension: "Der Schritt Rendering",
            alt: "Der Schritt Rendering: links die Wahl der Umgebung, rechts ein Wohnzimmer mit der Wohnwand, einer Pflanze und einer Lampe.",
            callouts: {
              a: { title: "Licht", text: "Vier Umgebungen, von morgens bis abends, nach Belieben gedreht und gedimmt." },
              b: { title: "Der Raum, in Szene gesetzt", text: "Bücher, Pflanzen und Boxen auf den Tablaren, nur für das Bild, nie in den Teilen." },
              c: { title: "Pathtracing", text: "Von Entwurf bis zur besten Qualität, bis 3840 px, mit dem Projekt gespeichert." },
            },
          },
          scene: {
            dimension: "Der Schritt Szene",
            alt: "Der Schritt Szene: links die Einstellungen des Raums, rechts die Wohnwand in einem Wohnzimmer.",
            callouts: {
              a: { title: "Der Raum", text: "Wände, Boden, Fenster und Tür; Küche, Wohnzimmer, Schlafzimmer und mehr." },
              b: { title: "Objekte", text: "Möbel und Gegenstände rund um das Möbel, hinzugefügt, gedreht oder ausgeblendet." },
            },
          },
          plan: {
            dimension: "Raumplan",
            alt: "Der Raumplan: ein Rechteck aus Wänden mit ihren Längen und einem Fenster.",
            callouts: {
              a: { title: "Der echte Raum", text: "Zeichnen Sie den Plan, geben Sie die Wandlängen ein, setzen Sie Fenster und Türen." },
            },
          },
        },
        points: [
          "Ein Kundenblatt als PDF mit den Bildern und den Dekoren, ohne Preise.",
          "Gespeicherte Ansichten, um nach einer Änderung dieselben Blickwinkel erneut zu rendern.",
          "Fronten geschlossen, offen oder für das Bild einzeln eingestellt.",
        ],
      },
      build: {
        nav: "Teile und Exporte",
        title: "Die Stückliste, die Sie zugeschnitten hätten",
        summary: "Teile, Beschläge, Zuschnittplan und Dateien für Büro und Maschinen, aus derselben Konstruktion.",
        intro: "Der Schritt Fertigung listet jedes Teil mit Platte, Mass und Faserrichtung auf, und jeden Beschlag mit seinem Einbauort. Der Zuschnittplan verteilt die Teile auf Ihre Platten, mit der Schnittbreite und der Besäumung Ihrer Säge. Die Exporte verwenden dieselbe Konstruktion, deshalb stimmen Liste, Plan und Dateien immer überein.",
        plates: {
          parts: {
            dimension: "Die Stückliste",
            alt: "Der Schritt Fertigung: die Frontansicht der Wohnwand und die Stückliste mit Platten, Längen, Breiten und Mengen.",
            callouts: {
              a: { title: "Verwendete Platten", text: "Fläche, Platten und Ausnutzung pro Plattenmaterial, so wie sie bestellt werden." },
              b: { title: "Jedes Teil", text: "Länge, Breite, Faserrichtung und Menge, in Millimetern." },
            },
          },
          sheets: {
            dimension: "Der Zuschnittplan",
            alt: "Der Zuschnittplan: die Teile auf die Platten jedes Materials verteilt, mit ihren Massen.",
            callouts: {
              a: { title: "Für die Säge verteilt", text: "Durchgehende Schnitte auf Ihren Plattenformaten, mit Schnittbreite, Besäumung und Grenzen für Nachschnitte." },
              b: { title: "Reststücke", text: "Was auf jeder Platte übrig bleibt, mit seinem Mass." },
            },
          },
          hardware: {
            dimension: "Beschläge",
            alt: "Der Tab Beschläge: Scharniere, Auszüge, Tablarträger und Verbinder mit ihren Mengen.",
            callouts: {
              a: { title: "Jeder Beschlag", text: "Scharniere, Auszüge, Tablarträger, Verbinder und Griffe, pro Korpus und pro Element." },
            },
          },
          export: {
            dimension: "Exporte",
            alt: "Das Menü Exportieren: Kundenblatt PDF, Zuschnittliste CSV, Zuschnittliste Excel, 3D-Modell STEP und Zuschnittplan PDF.",
            callouts: {
              a: { title: "Für Büro und Werkstatt", text: "Kundenblatt und Zuschnittplan als PDF, Zuschnittliste als CSV und Excel, 3D-Modell als STEP." },
            },
          },
        },
        points: [
          "STEP-Dateien mit einem Volumenkörper pro Element, für Ihr CAD und CAM.",
          "Maschinenprogramme (woodWOP MPR, bSolid CIX, DXF-Layer) pro Teil: noch nicht auf einer Maschine validiert, prüfen Sie sie deshalb vor dem Ausführen.",
          "Faser und Texturen auf den 2D-Zeichnungen und im Zuschnittplan dargestellt.",
        ],
      },
      data: {
        nav: "Ihre Daten, Ihre KI",
        title: "Ihre Daten bleiben in Ihrer Werkstatt",
        summary: "Lokale Dateien, Ihre eigenen Schlüssel, das KI-Modell Ihrer Wahl, in der Cloud oder lokal, und das Wissen Ihrer Werkstatt in einem Profil.",
        intro: "Fabriq hat keinen Server und kein Konto. Projekte sind Dateien auf Ihrem Computer oder im freigegebenen Ordner Ihrer Werkstatt. Zeichnungen gehen nur an den KI-Dienst, den Sie für das Einlesen gewählt haben, mit Ihrem eigenen Schlüssel, oder an gar keinen Dienst, wenn das Modell auf Ihrem Computer läuft.",
        plates: {
          models: {
            dimension: "KI-Modelle",
            alt: "Einstellungen, KI-Modelle, Auf diesem Computer: Modelle, die Zeichnungen lesen, mit ihrer Grösse und einer Schaltfläche zum Herunterladen.",
            callouts: {
              a: { title: "Auf diesem Computer", text: "Modelle, die Zeichnungen lesen: einmal heruntergeladen, geprüft und lokal ausgeführt." },
              b: { title: "Oder ein Cloud-Dienst", text: "Anthropic, OpenAI, Mistral, Google, Mammouth AI oder Ihr eigener Server, mit Ihrem Schlüssel." },
            },
          },
          profile: {
            dimension: "Firmenprofil",
            alt: "Firmenprofil, Platten: die Platten der Werkstatt mit Code, Name, Dicke, Format und Verschnitt.",
            callouts: {
              a: { title: "Ihre Werkstatt, in einem Profil", text: "Maschinen, Platten, Kanten, Beschläge, Konstruktionsstandards und Leseregeln." },
              b: { title: "Versioniert", text: "Jede Änderung wird behalten; ein Projekt weiss, mit welcher Version es konstruiert wurde." },
            },
          },
        },
        points: [
          "Schlüssel für Cloud-Dienste werden im Schlüsselbund des Systems gespeichert, nie in einer Datei.",
          "Jede Aufgabe (Zeichnungen einlesen, Räume, Suche) verwendet das Modell, das Sie dafür festgelegt haben.",
          "Funktioniert offline; nur Cloud-KI-Aufrufe und die Suche nach Updates gehen nach aussen.",
          "Gleiche Eingabe, gleiches Ergebnis: Teile und Masse kommen aus der Engine, nicht aus der KI.",
        ],
      },
      workspaces: {
        nav: "Arbeitsbereiche",
        title: "Eine Werkstatt, mehrere Computer",
        summary: "Projekte, Profil und Einstellungen, geteilt über Ihren eigenen Netzwerkordner, mit Verlauf und Offline-Arbeit.",
        intro: "Ein Arbeitsbereich ist ein Ordner auf der Netzwerkfreigabe Ihrer Werkstatt. Jeder Computer, der ihn öffnet, sieht dieselben Projekte, dasselbe Firmenprofil und dieselben Einstellungen. Ein Projekt, das auf einem Computer bearbeitet wird, ist auf den anderen schreibgeschützt, und jede Änderung bleibt im Verlauf erhalten.",
        plates: {
          projects: {
            dimension: "Projekte",
            alt: "Der Tab Projekte: die Liste der Projekte mit ihrer Kundschaft und der letzten Änderung.",
            callouts: {
              a: { title: "Projekte als Dateien", text: "Jedes Projekt ist ein Ordner mit seiner Projektdatei, seinen Zeichnungen und seinen Renderings." },
            },
          },
        },
        points: [
          "SMB-Freigaben, deren Anmeldung im Schlüsselbund gespeichert ist.",
          "Ein auf einem anderen Computer geöffnetes Projekt ist hier schreibgeschützt, bis Sie sich entscheiden, es trotzdem zu bearbeiten.",
          "Offline-Arbeit, mit einer aufbewahrten Kopie, wenn zwei Computer dasselbe geändert haben.",
          "Verlauf des Profils und der Einstellungen, mit Wiederherstellen.",
        ],
      },
      textures: {
        nav: "Texturen",
        title: "Ihre Dekore, in echter Grösse",
        summary: "Importieren Sie Herstellerdekore und verwenden Sie sie in der 3D-Ansicht, in den Renderings, auf den Zeichnungen und im Zuschnittplan.",
        intro: "Importieren Sie ein Dekor als Bilder oder als Zip: Fabriq erkennt seine Maps und seine echte Grösse an den Dateinamen. Es liegt in echter Grösse entlang der Faser jedes Teils, in der 3D-Ansicht, in den Renderings, auf den 2D-Zeichnungen und im Zuschnittplan.",
        plates: {
          drawings: {
            dimension: "Texturen auf den Zeichnungen",
            alt: "Der Schritt Fertigung mit eingeschalteten Texturen: Holzmaserung auf den Fronten der Frontansicht.",
            callouts: {
              a: { title: "Faser, die Sie prüfen können", text: "Die Faserrichtung auf jeder Front, bevor etwas zugeschnitten wird." },
            },
          },
          render: {
            dimension: "Im Rendering",
            alt: "Ein gerendertes Wohnzimmer mit der Wohnwand in einem Holzdekor.",
            callouts: {
              a: { title: "Überall dasselbe Dekor", text: "Von der Platte in Ihrem Profil bis zum Bild für die Kundschaft." },
            },
          },
        },
        points: [
          "Farb-, Normal-, Rauheits-, Okklusions- und Höhen-Maps, an ihren Namen erkannt.",
          "Eine Textur pro Platte im Profil oder pro Element in einem Projekt.",
          "Optional: mtextur.com direkt in Fabriq durchsuchen und mit einem Klick importieren (ausgeschaltet, bis Sie dessen Nutzungsbedingungen akzeptieren).",
          "Texturen reisen mit der Projektdatei mit.",
        ],
      },
    },
  },
  download: {
    title: "Fabriq herunterladen",
    intro: "Kostenlos während der Pilotphase. Fabriq aktualisiert sich selbst: Wenn eine neue Version erscheint, bietet es an, sie zu installieren.",
    latest: (v: string) => `Version ${v}`,
    published: (d: string) => `veröffentlicht am ${d}`,
    recommended: "Für diesen Computer",
    loading: "Neueste Version wird gesucht…",
    none: "Noch ist keine Version veröffentlicht. Fragen Sie uns nach einem frühen Zugang.",
    failed: "Die Liste der Dateien konnte nicht geladen werden.",
    allFiles: "Alle Dateien auf GitHub",
    systems: {
      mac: { name: "macOS", note: "Macs mit Apple Silicon (M1 und neuer). Mit unserer Developer ID signiert und von Apple beglaubigt (notarisiert)." },
      windows: { name: "Windows", note: "Windows 10 oder 11, 64 Bit. Bei der ersten Installation kann Windows vor einer neuen App warnen: Wählen Sie «Weitere Informationen», dann «Trotzdem ausführen»." },
      linux: { name: "Linux", note: "64 Bit, ohne Gewähr. AppImage für jede Distribution oder ein .deb- oder .rpm-Paket." },
    },
    files: {
      dmg: "Disk-Image (.dmg)",
      exe: "Installationsprogramm (.exe)",
      msi: "Windows Installer (.msi)",
      appimage: "AppImage",
      deb: "Debian, Ubuntu (.deb)",
      rpm: "Fedora, openSUSE (.rpm)",
    },
    size: (mb: string) => `${mb} MB`,
    requirementsTitle: "Was Sie brauchen",
    requirements: [
      "Einen Bildschirm mit mindestens 1280 × 720.",
      "Eine Internetverbindung nur für Cloud-KI-Modelle, das Herunterladen lokaler Modelle und Updates.",
      "KI-Modelle auf Ihrem Computer sind auf Macs mit Apple Silicon geprüft; die App zeigt die Grösse jedes Modells, bevor Sie es herunterladen.",
      "Für Renderings mit Pathtracing: eine Grafikkarte mit WebGPU.",
    ],
    licence: "Mit dem Herunterladen von Fabriq akzeptieren Sie seine Softwarelizenz.",
  },
  changelog: {
    title: "Änderungen",
    intro: "Was sich in jeder Version von Fabriq geändert hat.",
    released: (d: string) => `Veröffentlicht am ${d}`,
  },
  contact: {
    title: "Kontakt",
    intro: "Eine Frage, eine Zeichnung, die Sie ausprobieren möchten, oder eine Demo für Ihre Werkstatt: Schreiben Sie uns.",
    demoTitle: "Demo vereinbaren",
    demoText: "Wir zeigen Fabriq mit einer Ihrer eigenen Zeichnungen, per Videoanruf oder in Ihrer Werkstatt. Kreuzen Sie «Ich möchte eine Demo» an und sagen Sie uns, wann es Ihnen passt.",
    name: "Name",
    workshop: "Schreinerei",
    email: "E-Mail",
    message: "Nachricht",
    messageHint: "Was möchten Sie mit Fabriq machen?",
    demo: "Ich möchte eine Demo",
    send: "Senden",
    sending: "Wird gesendet…",
    sent: "Vielen Dank. Ihre Nachricht ist unterwegs, und wir antworten Ihnen per E-Mail.",
    sendAnother: "Eine weitere Nachricht senden",
    errors: {
      name: "Geben Sie Ihren Namen ein.",
      email: "Geben Sie eine E-Mail-Adresse ein, an die wir antworten können, zum Beispiel name@schreinerei.ch.",
      message: "Schreiben Sie eine Nachricht mit mindestens 10 Zeichen.",
      captcha: "Die Spam-Prüfung ist nicht abgeschlossen. Warten Sie einen Moment und senden Sie dann erneut.",
      server: "Ihre Nachricht konnte nicht gesendet werden. Versuchen Sie es in einem Moment erneut, oder schreiben Sie uns direkt per E-Mail.",
    },
    privacy: "Wir verwenden Ihre Angaben nur, um Ihnen zu antworten. Siehe Datenschutzerklärung.",
  },
  consent: {
    title: "Besuchsstatistik",
    text: "Dürfen wir Ihren Besuch mit PostHog (in der EU gehostet) zählen? So sehen wir, welche Seiten gelesen werden. Bevor Sie zustimmen, wird nichts gespeichert.",
    accept: "Akzeptieren",
    refuse: "Ablehnen",
    change: "Cookie-Einstellungen",
  },
  footer: {
    tagline: "Desktop-App für Schreinereien im Plattenmöbelbau.",
    product: "Produkt",
    legal: "Rechtliches",
    notice: "Impressum",
    privacy: "Datenschutzerklärung",
    terms: "Nutzungsbedingungen",
    licence: "Softwarelizenz",
    thirdParty: "Lizenzen Dritter",
    rights: (year: number) => `© ${year} Fabriq Ltd`,
  },
  notFound: {
    title: "Diese Seite gibt es nicht",
    text: "Die Adresse hat sich vielleicht geändert. Kehren Sie zur Startseite zurück.",
    home: "Startseite",
  },
  legal: {
    updated: (d: string) => `Zuletzt aktualisiert am ${d}`,
    thirdParty: {
      title: "Lizenzen Dritter",
      intro: "Fabriq ist mit Open-Source-Software gebaut. Danke an alle, die sie entwickeln. Diese Liste wird aus den Abhängigkeiten der App erzeugt.",
      generated: (d: string) => `Liste erzeugt am ${d}`,
      other: "Mitgelieferte Programme, Schriften, Inhalte und Modelle",
      otherNotes: { bundled: "in der App enthalten", downloaded: "bei Bedarf heruntergeladen", model: "lokales Modell, auf Wunsch heruntergeladen" },
      npm: "JavaScript-Pakete",
      rust: "Rust-Crates",
      name: "Name",
      version: "Version",
      licence: "Lizenz",
    },
  },
};

export default de;
