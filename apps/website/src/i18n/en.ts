/**
 * English: the reference dictionary. Every other language has exactly the same keys (test/i18n.test.ts).
 * Rules: only what the app does today; no customers, figures or testimonials; "Fabriq" everywhere.
 */
const en = {
  meta: {
    title: "Fabriq: from a drawing to the parts you cut",
    description: "Desktop app for panel-furniture workshops: Fabriq reads your customer's drawing, builds the furniture with your workshop's standards, and gives you the parts list, the cutting plan and the production files.",
  },
  nav: {
    features: "Features",
    download: "Download",
    changelog: "Changelog",
    contact: "Contact",
    menu: "Menu",
    close: "Close",
    skip: "Skip to content",
    language: "Language",
    theme: "Colour theme",
    light: "Light",
    dark: "Dark",
    home: "Fabriq home",
  },
  common: {
    free: "Free during the pilot",
    systems: "macOS · Windows · Linux",
    downloadFor: (os: string) => `Download for ${os}`,
    downloadFabriq: "Download Fabriq",
    allSystems: "All systems",
    bookDemo: "Book a demo",
    learnMore: "See this feature",
    demoNote: "Screens of the app, with a made-up demo project.",
    os: { mac: "macOS", windows: "Windows", linux: "Linux" },
  },
  titleBlock: {
    product: "Product",
    for: "For",
    forValue: "Panel-furniture workshops",
    systems: "Systems",
    price: "Price",
    version: "Version",
    languages: "Languages",
    languagesValue: "English, Français, Deutsch, Italiano",
  },
  home: {
    headline: "From a drawing to the parts you cut.",
    pitch: "Fabriq reads your customer's drawing, builds the furniture with your workshop's own standards, and gives you the parts list, the cutting plan and the production files.",
    heroDimension: "The Design step, at work",
    heroAlt: "Fabriq's Design step: the front elevation of a wall unit with its dimensions, and the same unit in 3D.",
    heroCallouts: {
      a: { title: "Your standards", text: "Boards, gaps, fittings and limits come from your workshop's profile, not from a generic catalogue." },
      b: { title: "Edit the real thing", text: "Click a niche, drag a board, type a size: the elevation, the 3D view and the parts follow." },
    },
    stepsTitle: "A project in four steps",
    stepsIntro: "Each project goes the same way, and you can go back to any step at any time.",
    steps: {
      drawing: { label: "Drawing", title: "The AI reads the drawing", text: "Drop a scan, a photo or a PDF. An AI model of your choice proposes a design; you check what it read, say what to change, and confirm." },
      design: { label: "Design", title: "Build it in your standards", text: "The front elevation is the editing surface, with the 3D view beside it. Every board follows your construction rules." },
      render: { label: "Render", title: "Pictures for your client", text: "Place the furniture in a room, choose the light, and render a picture your client can understand." },
      build: { label: "Build", title: "Parts, plan and files", text: "Parts list, hardware, cutting plan, and files for the office and the machines: PDF, CSV, Excel, STEP." },
    },
    dataTitle: "Your data, your AI",
    dataText: "Projects, drawings and your workshop's numbers stay on your computer or on your own shared folder. You choose the AI model that reads drawings: a cloud service with your own key, or a model that runs on your computer.",
    dataPoints: [
      "No account, no Fabriq server: the app works offline.",
      "Cloud AI services (Anthropic, OpenAI, Mistral, Google, Mammouth AI) with your own keys, kept in the system's keychain.",
      "Local models downloaded in one click and run on your computer.",
      "The AI proposes, the engine decides: every part and size comes from Fabriq's own rules, the same every time.",
    ],
    dataAlt: "Settings, AI models: models that read drawings, downloaded to the computer.",
    videosTitle: "See it move",
    videos: {
      steps: { title: "From the design to the cutting plan", alt: "A recording of Fabriq going from the Design step to the scene, the render and the cutting plan." },
      fronts: { title: "Fronts that open without colliding", alt: "A recording of the 3D view: doors and drawers open, then close." },
    },
    videoPlay: "Play",
    videoPause: "Pause",
    featuresTitle: "Everything it does",
    faqTitle: "Questions",
    faq: [
      { q: "Which computers does Fabriq run on?", a: "Macs with Apple Silicon, Windows 10 and 11 (64-bit), and Linux (64-bit, best effort). The interface is in English, French, German and Italian." },
      { q: "Does it work without an internet connection?", a: "Yes. Only cloud AI services, downloads of local models and update checks need a connection. Designs, parts lists, cutting plans and exports work offline." },
      { q: "Which AI does it use, and who pays for it?", a: "The one you choose. Fabriq sells no AI service: use a cloud service with your own key (Anthropic, OpenAI, Mistral, Google, Mammouth AI), billed by that service, or download a model that runs on your computer at no cost." },
      { q: "Where do my customers' drawings go?", a: "Only to the AI service you chose for reading drawings, when you ask for a reading. With a model on your computer, they do not leave it. Fabriq itself has no server." },
      { q: "Can I trust the parts list?", a: "The AI only proposes a design; every part, size and fitting is computed by Fabriq's engine from your profile, the same way every time. As in any workshop, check the list and the files before you cut, all the more during the pilot." },
      { q: "Does it send programs to my CNC?", a: "Fabriq writes woodWOP MPR, bSolid CIX and DXF programs per part. They have not been validated on a machine yet: check them in your machine's software before running them." },
      { q: "How much does it cost?", a: "Fabriq is free during the pilot." },
      { q: "How do updates work?", a: "When a new version is published, Fabriq offers to install it; your work is saved first." },
    ],
    closeTitle: "Try it on your next drawing.",
    closeText: "Fabriq is free during the pilot. Download it for your system, or ask us for a demo with one of your own drawings.",
  },
  features: {
    title: "Features",
    intro: "What Fabriq does today, shown with the app's own screens.",
    items: {
      drawing: {
        nav: "Drawing reading",
        title: "The drawing, read by the AI you choose",
        summary: "A scan, a photo or a PDF becomes a design to check: you see what was read, say what to change, and confirm.",
        intro: "Drop the customer's drawing on a project. The AI model you chose for this task reads it into a design in Fabriq's format, which the engine checks before you see it. Nothing is taken as fact: the review shows the drawing beside what was read, and you decide.",
        plates: {
          reading: {
            dimension: "Reading a drawing",
            alt: "The drawing conversion: the scanned sideboard drawing on the left, the sideboard read from it in 3D, and the versions on the right.",
            callouts: {
              a: { title: "The drawing", text: "Scans, photos and PDFs, with the zoom and the page beside the result." },
              b: { title: "What was read", text: "The furniture in 3D, from the engine: the same rules as a design made by hand." },
              c: { title: "Say what to change", text: "Write what is wrong; each new reading is a version you can compare." },
            },
          },
          rules: {
            dimension: "Drawing rules",
            alt: "Company profile, Drawing rules: rules such as the depth of kitchen base units, each switched on or off.",
            callouts: {
              a: { title: "Your habits, written once", text: "\"Base units are 575 mm deep unless the drawing says otherwise.\" Every reading follows them." },
              b: { title: "Rule packs", text: "Start from a general pack or Swiss kitchens, then switch rules off or word them your way." },
            },
          },
        },
        points: [
          "Instructions before the reading: \"oak fronts, one shelf\".",
          "Several cabinets on one drawing, placed side by side.",
          "The room can be read from a sketch too, in the Scene step.",
          "Works with cloud services and with local models that read images.",
        ],
      },
      design: {
        nav: "Design editor",
        title: "Edit the furniture, not a form",
        summary: "The front elevation is the editing surface, with the 3D view beside it. Every change follows your construction rules.",
        intro: "Click a niche to add shelves, drawers, doors or a rail. Drag uprights and boards; they snap to the 32 mm system and to equal shares. Type an exact size when you have one. The 3D view, the parts and the checks follow every change.",
        plates: {
          editor: {
            dimension: "The Design step",
            alt: "The Design step: the elevation of a wall unit with dimensions and plus buttons around it, the inspector on the left and the 3D view on the right.",
            callouts: {
              a: { title: "The elevation", text: "Click a niche or a piece; drag boards; the dimensions are always in view." },
              b: { title: "Add a cabinet", text: "The + on each side adds a cabinet left, right, above or below." },
              c: { title: "Live 3D", text: "Lit materials, handles and glass, with camera presets." },
            },
          },
          fronts: {
            dimension: "Fronts open",
            alt: "The 3D view with doors and drawers open.",
            callouts: {
              a: { title: "Fronts that never collide", text: "Doors open to their hinge angle and drawers by their runner length; a front in the way gives way." },
              b: { title: "One click", text: "Open fronts, hide fronts, exploded view." },
            },
          },
          keyboard: {
            dimension: "Keyboard first",
            alt: "The command palette open over the Design step, listing steps and commands with their keys.",
            callouts: {
              a: { title: "Every command, one search away", text: "Projects, steps, commands and settings, with their keys shown." },
            },
          },
        },
        points: [
          "Shelves (fixed, adjustable, glass), drawers, inner drawers, pull-outs, rails, lift-up and drop-down fronts.",
          "Colours and handles by piece, by kind or by cabinet, with your profile's defaults.",
          "Undo and redo for every change, and a history of the project.",
          "Live checks that point at the piece they are about.",
        ],
      },
      render: {
        nav: "Scene and render",
        title: "A picture your client understands",
        summary: "Put the furniture in a room, set the light and the camera, and render it.",
        intro: "The Scene step places the furniture in a room: from presets, from the room's real plan, or read from a sketch. The Render step sets the light and the camera, and makes a path-traced picture on your graphics card, with a fast preview while you set it up.",
        plates: {
          render: {
            dimension: "The Render step",
            alt: "The Render step: environment choices on the left and a living room with the wall unit, a plant and a lamp.",
            callouts: {
              a: { title: "Light", text: "Four environments, from morning to evening, turned and dimmed as you like." },
              b: { title: "The room, staged", text: "Books, plants and boxes on the shelves for the picture only, never in the parts." },
              c: { title: "Path traced", text: "Draft to best quality, up to 3840 px, saved with the project." },
            },
          },
          scene: {
            dimension: "The Scene step",
            alt: "The Scene step: room settings on the left, the wall unit in a living room on the right.",
            callouts: {
              a: { title: "The room", text: "Walls, floor, window and door; kitchen, living room, bedroom and more." },
              b: { title: "Objects", text: "Furniture and objects around the unit, added, turned or hidden." },
            },
          },
          plan: {
            dimension: "Room plan",
            alt: "The room plan: a rectangle of walls with their lengths and a window.",
            callouts: {
              a: { title: "The real room", text: "Draw the plan, type the wall lengths, place windows and doors." },
            },
          },
        },
        points: [
          "A client sheet in PDF with the pictures and the decors, without prices.",
          "Saved views to render the same angles again after a change.",
          "Fronts closed, open, or set one by one for the picture.",
        ],
      },
      build: {
        nav: "Parts and exports",
        title: "The parts list you would have cut",
        summary: "Parts, hardware, cutting plan and files for the office and the machines, from the same design.",
        intro: "The Build step lists every part with its board, size and grain, and every fitting with where it goes. The cutting plan packs the parts on your sheets with your saw's kerf and trims. Exports take the same build, so the list, the plan and the files always agree.",
        plates: {
          parts: {
            dimension: "The parts list",
            alt: "The Build step: the front view of the wall unit and the parts list with boards, lengths, widths and quantities.",
            callouts: {
              a: { title: "Boards in use", text: "Area, sheets and use for each board, as they will be ordered." },
              b: { title: "Every part", text: "Length, width, grain direction and quantity, in millimetres." },
            },
          },
          sheets: {
            dimension: "The cutting plan",
            alt: "The cutting plan: the parts packed on sheets of each board, with their sizes.",
            callouts: {
              a: { title: "Packed for the saw", text: "Guillotine cuts on your sheet sizes, with kerf, trims and recut limits." },
              b: { title: "Offcuts", text: "What is left on each sheet, with its size." },
            },
          },
          hardware: {
            dimension: "Hardware",
            alt: "The Hardware tab: hinges, drawer runners, shelf supports and connectors with their quantities.",
            callouts: {
              a: { title: "Every fitting", text: "Hinges, runners, shelf supports, connectors and handles, by cabinet and by piece." },
            },
          },
          export: {
            dimension: "Exports",
            alt: "The Export menu: client sheet PDF, cut list CSV, cut list Excel, 3D model STEP and cutting plan PDF.",
            callouts: {
              a: { title: "For the office and the workshop", text: "Client sheet and cutting plan in PDF, cut list in CSV and Excel, 3D model in STEP." },
            },
          },
        },
        points: [
          "STEP files with one solid per piece, for your CAD and CAM.",
          "Machine programs (woodWOP MPR, bSolid CIX, DXF layers) per part: not yet validated on a machine, so check them before you run them.",
          "Grain and textures shown on the 2D drawings and the cutting plan.",
        ],
      },
      data: {
        nav: "Your data, your AI",
        title: "Your data stays in your workshop",
        summary: "Local files, your own keys, the AI model you choose, cloud or local, and the knowledge of your workshop in one profile.",
        intro: "Fabriq has no server and no account. Projects are files on your computer or on your workshop's shared folder. Drawings go only to the AI service you chose for reading them, with your own key, or to no service at all when the model runs on your computer.",
        plates: {
          models: {
            dimension: "AI models",
            alt: "Settings, AI models, On this computer: models that read drawings, with their size and a download button.",
            callouts: {
              a: { title: "On this computer", text: "Models that read drawings, downloaded once, checked, and run locally." },
              b: { title: "Or a cloud service", text: "Anthropic, OpenAI, Mistral, Google, Mammouth AI or your own server, with your key." },
            },
          },
          profile: {
            dimension: "Company profile",
            alt: "Company profile, Boards: the workshop's boards with code, name, thickness, sheet size and waste.",
            callouts: {
              a: { title: "Your workshop, in one profile", text: "Machines, boards, edge bands, hardware, construction standards and drawing rules." },
              b: { title: "Versioned", text: "Every change is kept; a project knows which version built it." },
            },
          },
        },
        points: [
          "Keys for cloud services are kept in the system's keychain, never in a file.",
          "Each task (reading drawings, rooms, search) uses the model you set for it.",
          "Works offline; only cloud AI calls and update checks go out.",
          "Same input, same result: parts and sizes come from the engine, not from the AI.",
        ],
      },
      workspaces: {
        nav: "Workspaces",
        title: "One workshop, several computers",
        summary: "Projects, profile and settings shared through your own network folder, with history and offline work.",
        intro: "A workspace is a folder on your workshop's network share. Every computer that opens it sees the same projects, company profile and settings. A project being edited on one computer is read-only on the others, and every change is kept in the history.",
        plates: {
          projects: {
            dimension: "Projects",
            alt: "The Projects tab: the list of projects with their customer and last change.",
            callouts: {
              a: { title: "Projects as files", text: "Each project is a folder with its project file, its drawings and its renders." },
            },
          },
        },
        points: [
          "SMB shares with their login kept in the keychain.",
          "A project open on another computer is read-only here, until you choose to edit it anyway.",
          "Offline work, with a copy kept if two computers changed the same thing.",
          "History of the profile and the settings, with Restore.",
        ],
      },
      textures: {
        nav: "Textures",
        title: "Your decors, at their real size",
        summary: "Import manufacturers' decors and use them in the 3D view, the renders, the drawings and the cutting plan.",
        intro: "Import a decor as images or a zip: Fabriq finds its maps and its real size from the file names. It lies along each part's grain at real size, in the 3D view, the renders, the 2D drawings and the cutting plan.",
        plates: {
          drawings: {
            dimension: "Textures on the drawings",
            alt: "The Build step with textures on: wood grain on the fronts of the front view.",
            callouts: {
              a: { title: "Grain you can check", text: "The direction of the grain on every front, before anything is cut." },
            },
          },
          render: {
            dimension: "In the render",
            alt: "A rendered living room with the wall unit in a wood decor.",
            callouts: {
              a: { title: "The same decor everywhere", text: "From the board in your profile to the client's picture." },
            },
          },
        },
        points: [
          "Colour, normal, roughness, ambient occlusion and height maps, found from their names.",
          "A texture per board in the profile, or per piece in a project.",
          "Optional: browse mtextur.com inside Fabriq and import with one click (off until you accept its terms).",
          "Textures travel with the project file.",
        ],
      },
    },
  },
  download: {
    title: "Download Fabriq",
    intro: "Free during the pilot. Fabriq updates itself: when a new version is out, it offers to install it.",
    latest: (v: string) => `Version ${v}`,
    published: (d: string) => `published ${d}`,
    recommended: "For this computer",
    loading: "Looking for the latest version…",
    none: "No version is published yet. Ask us for early access.",
    failed: "The list of files could not be loaded.",
    allFiles: "All files on GitHub",
    systems: {
      mac: { name: "macOS", note: "Macs with Apple Silicon (M1 and later). Signed with our Developer ID and notarized by Apple." },
      windows: { name: "Windows", note: "Windows 10 or 11, 64-bit. At the first install, Windows may warn about a new app: choose More info, then Run anyway." },
      linux: { name: "Linux", note: "64-bit, best effort. AppImage for any distribution, or a .deb or .rpm package." },
    },
    files: {
      dmg: "Disk image (.dmg)",
      exe: "Installer (.exe)",
      msi: "Windows Installer (.msi)",
      appimage: "AppImage",
      deb: "Debian, Ubuntu (.deb)",
      rpm: "Fedora, openSUSE (.rpm)",
    },
    size: (mb: string) => `${mb} MB`,
    requirementsTitle: "What you need",
    requirements: [
      "A screen of at least 1280 × 720.",
      "An internet connection only for cloud AI models, downloads of local models and updates.",
      "AI models on your computer are verified on Macs with Apple Silicon; the app shows the size of each model before you download it.",
      "For path-traced renders: a graphics card with WebGPU.",
    ],
    licence: "By downloading Fabriq you accept its software licence.",
  },
  changelog: {
    title: "Changelog",
    intro: "What changed in each version of Fabriq.",
    released: (d: string) => `Released ${d}`,
  },
  contact: {
    title: "Contact",
    intro: "A question, a drawing you would like to try, or a demo for your workshop: write to us.",
    demoTitle: "Book a demo",
    demoText: "We show Fabriq on one of your own drawings, on a video call or in your workshop. Tick \"I'd like a demo\" and tell us when suits you.",
    name: "Name",
    workshop: "Workshop",
    email: "Email",
    message: "Message",
    messageHint: "What would you like to do with Fabriq?",
    demo: "I'd like a demo",
    send: "Send",
    sending: "Sending…",
    sent: "Thank you. Your message is on its way, and we will answer you by email.",
    sendAnother: "Send another message",
    errors: {
      name: "Enter your name.",
      email: "Enter an email address we can answer, like name@workshop.ch.",
      message: "Write a message of at least 10 characters.",
      captcha: "The spam check did not finish. Wait a moment, then send again.",
      server: "Your message could not be sent. Try again in a moment, or write to us directly by email.",
    },
    privacy: "We use what you send only to answer you. See the privacy policy.",
  },
  consent: {
    title: "Visit statistics",
    text: "May we count your visit with PostHog (hosted in the EU)? It tells us which pages are read. Nothing is stored before you agree.",
    accept: "Accept",
    refuse: "Refuse",
    change: "Cookie settings",
  },
  footer: {
    tagline: "Desktop app for panel-furniture workshops.",
    product: "Product",
    legal: "Legal",
    notice: "Legal notice",
    privacy: "Privacy policy",
    terms: "Terms of use",
    licence: "Software licence",
    thirdParty: "Third-party licences",
    rights: (year: number) => `© ${year} Fabriq Ltd`,
  },
  notFound: {
    title: "This page does not exist",
    text: "The address may have changed. Go back to the home page.",
    home: "Home page",
  },
  legal: {
    updated: (d: string) => `Last updated ${d}`,
    thirdParty: {
      title: "Third-party licences",
      intro: "Fabriq is built with open-source software. Thank you to the people who make it. This list is generated from the app's dependencies.",
      generated: (d: string) => `List generated ${d}`,
      other: "Bundled programs, fonts, assets and models",
      otherNotes: { bundled: "included in the app", downloaded: "downloaded when used", model: "local model, downloaded on request" },
      npm: "JavaScript packages",
      rust: "Rust crates",
      name: "Name",
      version: "Version",
      licence: "Licence",
    },
  },
};

export default en;
export type Dictionary = typeof en;
