import type { EngineMessage, PartRole } from "@timbr/engine";

type Params = EngineMessage["params"];
type Code = EngineMessage["code"];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * English UI text: the reference dictionary. Every other language must provide the same keys
 * (the `Messages` type enforces it). Engine codes are translated here; the engine never returns text.
 */
export const en = {
  nav: {
    label: "Main",
    projects: "Projects",
    profile: "Company profile",
    models: "AI models",
    settings: "Settings",
  },
  rail: {
    profileVersion: (v: string | number) => `profile v${v}`,
    sampleData: "sample data, uncalibrated",
  },

  project: {
    columns: (n: number) => plural(n, "column", "columns"),
    blocking: (n: number) => `${n} blocking`,
    warnings: (n: number) => plural(n, "warning", "warnings"),
    showing: " · showing",
    noWarnings: "No warnings",
    readDrawing: "Read drawing",
    readDrawingHint: "Comes with drawing intake (AI models)",
    createQuote: "Create quote",
    resolveBlocking: "Resolve the blocking checks first",
    drawing: "Drawing",
    elevationCaption: "Front elevation · from the design · mm",
    partsList: "Parts list",
    checks: "Checks",
    productionCost: "Production cost",
    net: (channel: string, coefficient: number) => `Net (${channel} × ${coefficient})`,
    vat: (rate: string) => `VAT ${rate}`,
    totalInclVat: "Total incl. VAT",
    noPrice: "No price: the design needs review",
    market: "Market",
    channel: "Channel",
    engine: (v: string) => `engine ${v}`,
  },

  projects: {
    title: "Projects",
    intro: "Each project keeps its design and every quote created from it.",
    storedDesktop: "Stored on this computer.",
    storedBrowser: "Browser preview: projects are kept in this browser only.",
    head: { name: "Project", customer: "Customer", quotes: "Quotes", changed: "Changed" },
    actions: "Actions",
    open: (name: string) => `Open ${name}`,
    edit: "Edit",
    duplicate: "Duplicate",
    delete: "Delete",
    save: "Save",
    cancel: "Cancel",
    name: "Name",
    customer: "Customer",
    notes: "Notes",
    copyName: (name: string) => `${name} (copy)`,
    confirmDelete: (quotes: number) =>
      quotes === 0 ? "Delete this project?" : quotes === 1 ? "Delete this project and its quote?" : `Delete this project and its ${quotes} quotes?`,
    empty: "No project yet. Create one to start quoting.",
    new: "New project",
    create: "Create project",
    newHint: "A new project starts from the sample design until designs can be edited.",
    nameRequired: "Enter a name.",
    error: (e: string) => `Projects could not be loaded or saved: ${e}`,
    back: "Projects",
  },

  quotes: {
    title: "Quotes",
    button: (n: number) => `Quotes · ${n}`,
    intro: "Each quote is kept as it was computed. Opening one shows its own parts and prices, even if the profile or the engine has changed since.",
    none: "No quote yet. Quotes created from the project are stored here.",
    head: { number: "No.", date: "Date", total: "Total incl. VAT", market: "Market", channel: "Channel", versions: "Engine · profile" },
    number: (n: number) => `Quote ${n}`,
    open: (n: number) => `Open quote ${n}`,
    noPrice: "No price",
    versions: (engine: string, profile: string, version: number) => `engine ${engine} · ${profile} v${version}`,
    saved: (n: number) => `Quote ${n} saved`,
    saving: "Saving…",
    saveError: (e: string) => `The quote could not be saved: ${e}`,
    readOnly: (date: string) => `Stored ${date} · read-only`,
  },

  elevation: {
    aria: (w: number, h: number, cols: number) => `Front elevation, ${w} by ${h} millimetres, ${plural(cols, "column", "columns")}`,
  },

  boards: {
    inUse: "Boards in use",
    sheets: (n: number) => plural(n, "sheet", "sheets"),
    sheetsUsed: (pct: number) => `sheets ${pct} % used`,
  },

  parts: {
    none: "No parts",
    lines: (n: number) => `${n} lines`,
    linesOf: (shown: number, total: number) => `${shown} of ${total} lines`,
    parts: (n: number) => plural(n, "part", "parts"),
    head: { part: "Part", board: "Board", length: "Length", width: "Width", qty: "Qty", scale: "Length to scale", edges: "Edges" },
    edgesAll: "all",
    /** Edge sides: length 1/2, width 1/2. */
    side: { length1: "L1", length2: "L2", width1: "W1", width2: "W2" },
  },

  role: {
    side: "Side",
    top: "Top",
    bottom: "Bottom",
    upright: "Upright",
    fixed_shelf: "Shelf, fixed",
    adjustable_shelf: "Shelf, adjustable",
    back: "Back",
    plinth: "Plinth",
    door: "Door",
    drawer_front: "Drawer front",
    drawer_side: "Drawer side",
    drawer_box_end: "Drawer front/back",
    drawer_bottom: "Drawer bottom",
  } satisfies Record<PartRole, string> as Record<PartRole, string>,

  /** Full text of an engine message. */
  message: {
    dimensions_overflow: (p) => `Given ${p.axis}s exceed the ${p.available} mm available`,
    dimensions_adjusted: (p) => `${p.axis === "width" ? "Width" : "Height"} adjusted from ${p.from} to ${p.to} mm to fill the space`,
    invalid_dimension: (p) => `Computed size ${p.length} × ${p.width} mm is not possible`,
    part_exceeds_sheet: (p) => `Larger than the ${p.sheetLength} × ${p.sheetWidth} mm usable sheet`,
    part_exceeds_machine: (p) => `Too large for machine ${p.machineId}`,
    part_too_small: (p) => `Too small for machine ${p.machineId}`,
    shelf_span_exceeded: (p) => `Span ${p.span} mm over ${p.max} mm: may sag`,
    door_too_wide: (p) => `Leaf ${p.width} mm wider than ${p.max} mm recommended`,
    door_too_tall: (p) => `Leaf ${p.height} mm taller than the hinge table (${p.max} mm)`,
    drawer_front_too_small: (p) => `Front ${p.height} mm under the ${p.min} mm minimum`,
    no_slide_fits: (p) => `No slide fits in ${p.available} mm (shortest ${p.shortest} mm)`,
    no_back_stability: () => "No back panel: check stability",
  } satisfies Record<Code, (p: Params) => string> as Record<Code, (p: Params) => string>,

  /** Short flag shown in a part row. */
  flag: {
    dimensions_overflow: "overflow",
    dimensions_adjusted: "adjusted",
    invalid_dimension: "invalid",
    part_exceeds_sheet: "over sheet",
    part_exceeds_machine: "over machine",
    part_too_small: "too small",
    shelf_span_exceeded: "may sag",
    door_too_wide: "too wide",
    door_too_tall: "too tall",
    drawer_front_too_small: "too low",
    no_slide_fits: "no slide",
    no_back_stability: "back",
  } satisfies Record<Code, string> as Record<Code, string>,

  profile: {
    title: "Company profile",
    boards: "Boards",
    inUse: "Profile in use",
    workshop: "Workshop",
    version: "Version",
    machines: "Machines",
    hardware: "Hardware items",
    markets: "Markets",
    intro:
      "Your machines and hourly rates, boards and sheet prices, edge bands, hardware, construction standards and sales coefficients will be edited here. Every quote records the profile version it was priced with.",
    meanwhile: "Until then, quotes use the sample Swiss workshop profile. Its numbers are placeholders, not prices to send to a customer.",
  },

  models: {
    title: "AI models",
    status: "Status",
    configured: "Configured models",
    none: "None",
    intake: "Drawing intake",
    notYet: "Not available yet",
    intro:
      "Reading a scanned drawing into a cabinet design will use an AI model that you choose here: a cloud service with your own key, or a model running locally on this computer.",
    engineChecks: "The model only proposes a design. The engine checks it and computes every part and price.",
  },

  ai: {
    providers: "Providers",
    kind: "Provider type",
    location: { cloud: "Cloud", local: "On this computer", custom: "Custom endpoint" },
    add: "Add provider",
    noProviders: "No provider yet. Add a cloud service with your own key, or a model server running on this computer (Ollama, LM Studio, llama.cpp).",
    name: "Name",
    baseUrl: "Address",
    key: "API key",
    keySaved: "key saved",
    keyMissing: "no key",
    keyPlaceholder: "Paste the key",
    replaceKey: "Paste a new key to replace it",
    saveKey: "Save key",
    removeKey: "Remove key",
    keyStore: "Kept in the system keychain. The key never leaves this computer except to this provider.",
    keyBrowser: "Browser preview: the key is kept for this session only.",
    test: "Test connection",
    testing: "Connecting…",
    modelCount: (n: number) => plural(n, "model available", "models available"),
    noModels: "The provider reports no model.",
    remove: "Remove",
    confirmRemove: "Remove this provider and its key?",
    cancel: "Cancel",
    model: "Model",
    checks: "Checks",
    check: "Check",
    checking: "Checking…",
    recheck: "Check again",
    notChecked: "not checked",
    checkedOn: (date: string) => `Checked ${date}`,
    passed: "passed",
    failed: "failed",
    capability: { text: "text", json: "JSON", vision: "image" } as Record<"text" | "json" | "vision", string>,
    tasks: "Tasks",
    task: {
      drawing_intake: { name: "Drawing intake", purpose: "Reads a scanned drawing into a cabinet design." },
      extraction: { name: "Document extraction", purpose: "Reads price lists and past quotes into data." },
    },
    needs: (caps: string) => `Needs: ${caps}.`,
    provider: "Provider",
    choose: "Choose…",
    testFirst: "Test the connection to list models",
    ready: "Ready",
    reason: {
      no_route: "No model chosen.",
      no_model: "Choose a model.",
      provider_missing: "The provider was removed.",
      missing_key: "The provider has no key.",
      not_checked: "Check this model first.",
      capability_failed: (caps: string) => `The model failed: ${caps}.`,
    },
    saveError: (e: string) => `Settings could not be saved: ${e}`,
  },

  settings: {
    title: "Settings",
    language: "Language",
    languageHint: "The language of the interface. Quotes and parts keep their numbers; only the words change.",
    about: "About",
    application: "Application",
    engine: "Calculation engine",
    intro: "Units and data location will be set here.",
    traceBefore: "Every quote stores the engine version that computed it, so a result can always be traced back to ",
    traceAfter: ".",
  },
};

export type Messages = typeof en;
