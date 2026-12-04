---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: []
---

# App shell (desktop)

> Superseded in part by the `redesign-ui-shadcn` change (floating panels on a grey ground, sidebar, canvas and inspector, light and dark themes). DESIGN.md is the current reference; the contract below records the first direction.

Scope: the application shell of timbr (rail navigation, top bar, work areas) and the Projects working screen it frames. Mode: Operate.

Audience and job: workshop staff at a desk compare a scanned drawing with the derived parts list and the quote; long sessions of dense numeric work. Constraints: offline, desktop window 960 to 1920 px wide, FR/DE/IT/EN later, WCAG 2.2 AA.

## Direction contract

THESIS: Materials are the system's colour. Every board is a coded decor chip that travels with each part, cost line and later 3D face; the shell refuses the grey SaaS sidebar with one blue accent.
OWN-WORLD: Anthracite rail (#33373a) like a sample card's printed backing, warm stone ground (#e7e4dd), off-white sheets (#fbfaf7) for work areas, decor chips in real board colours with their printed codes, one forest accent (#2f6b4f) for selection and the primary action; amber and red only for warning and blocking. Workhorse grotesk (Public Sans) with tabular figures everywhere.
STORY: The user sees which project is open, what the drawing says, which parts it makes from which boards, what needs attention, and what it costs, then creates the quote.
FIRST VIEWPORT: Rail left (brand, Projects, Company profile, AI models, Settings, profile footer). Top bar: project name, size summary, warning pill, Read drawing, Create quote (primary). Work area: drawing sheet left at full height; parts list right, opened by the board chip legend with sheet fill, guide words, then rows with chip, dimensions, quantity, to-scale length bar, edges. Bottom strip: cost, net, VAT, total.
FORM: Decor Sample Fan, candidate 3 of 7 (seed:e607c6f5ef9c0f95). Raises: one tabular voice (Datamatics); one chip form at four sizes (Bitmap specimen); guide words (Lexicon); to-scale length bars (Labanotation); one drawing owns its area (Vertical feed); sheet capacity budget (J-card).
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
