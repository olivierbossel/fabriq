---
version: 1
slug: "src-pages-lang-index-astro"
primary_target: "src/pages/[lang]/index.astro"
related_targets: ["src/pages"]
---

# Home page (and the site's shared composition)

Scope: `src/pages/[lang]/index.astro` and the feature, download and changelog pages that reuse its parts. Visitor mode: Persuade (feature pages: Persuade; changelog and legal pages: Read).

Audience and job: workshop owners, estimators and joiners deciding whether Fabriq can turn their customers' drawings into parts lists and production files with their own standards. Action: download for their system (the button picks it), or contact / book a demo. Proof: real captures of the app only; no testimonials, customers or figures exist.

## Direction contract

THESIS: The site is a technical drawing of the app. Each screenshot is a plate on the app's blue drawing grid, measured by dimension lines, with lettered callouts on leader lines pointing at what that part of the screen does; the facts of the product live in a drawing's title block. It refuses the split hero with a floating device mockup and the row of three equal icon cards.

OWN-WORLD: Canvas ground #f3f7ff under the app's 24 px grid in ink at 7.5 %; drawing ink #33435e and dimension grey #637188 for thin 1 px lines with tick ends; one accent, the app's ink blue #034fc3, for callout letters, leader dots and the primary action; white plates with 1 px #dbe2ee borders and the app's soft panel shadow. Public Sans: 800 for headlines at large sizes with tight tracking, 600 caps at 12 px for callout labels, tabular numbers in dimensions. Dark theme from the app's dark tokens.

STORY: In one screen the visitor reads what Fabriq is (from a drawing to the parts you cut), sees it at work, and finds the download in the title block. Scrolling, the four steps of a project each get a plate with two or three callouts, then "Your data, your AI", videos, the feature pages, the FAQ, and a closing title block with the download.

FIRST VIEWPORT: Nav on the grid. Headline top left, 60 px, up to two lines. A large Design-step screenshot below it, about 64 % of the width, with a dimension line above it naming the step. Right column: the short pitch, then callouts A and B whose leaders reach into the screenshot. Title block bottom right: product, systems, "Free during the pilot", and the download button for the visitor's system as its last row.

FORM: technical drawing with dimension lines, callouts and title block; position 3 of my ordered list; seed:e1345a3784f26076.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Signature interaction: hovering or focusing a callout lights its leader and outlines the region of the screenshot it points at; on narrow screens callouts become a numbered list under the plate with the letters kept on the image. Motion: leaders draw in once when a plate enters the view (stroke-dashoffset, 400 ms, ease-out), nothing under reduced motion.

Unresolved: real publisher details (Fabriq Ltd address etc.), PostHog and Resend keys.
