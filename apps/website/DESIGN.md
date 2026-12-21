---
name: Fabriq website
description: The marketing site of Fabriq, drawn as a technical drawing of the app: plates, dimension lines, lettered callouts and a title block.
colors:
  ink: "#034fc3"
  background: "#f3f7ff"
  foreground: "#152238"
  card: "#ffffff"
  popover: "#ffffff"
  canvas: "#f3f7ff"
  grid: "rgb(3 79 195 / 0.075)"
  grid-strong: "rgb(3 79 195 / 0.13)"
  primary: "#034fc3"
  primary-foreground: "#ffffff"
  primary-soft: "#e4ecfa"
  primary-ink: "#023890"
  ring: "#4b7ed6"
  secondary: "#eff3fb"
  muted: "#ecf0f8"
  muted-foreground: "#546073"
  faint: "#647185"
  accent: "#e4ecfa"
  border: "#dbe2ee"
  border-soft: "#e9edf5"
  input: "#c9d2e1"
  destructive: "#b3362a"
  success: "#2f7a3e"
  drawing: "#33435e"
  dimension: "#637188"
  scale: "#c6cdd9"
  dark-background: "#061125"
  dark-foreground: "#e1e8f4"
  dark-card: "#0f1b30"
  dark-popover: "#152137"
  dark-canvas: "#0a162b"
  dark-grid: "rgb(140 180 255 / 0.065)"
  dark-grid-strong: "rgb(140 180 255 / 0.12)"
  dark-primary: "#306ace"
  dark-primary-soft: "#102d5e"
  dark-primary-ink: "#9dbbec"
  dark-ring: "#6e98e0"
  dark-secondary: "#19263c"
  dark-muted: "#152238"
  dark-muted-foreground: "#a3aec0"
  dark-faint: "#8792a5"
  dark-accent: "#1c2a40"
  dark-border: "#253450"
  dark-border-soft: "#19263c"
  dark-input: "#34425c"
  dark-destructive: "#e0675a"
  dark-success: "#6cc581"
  dark-drawing: "#c1cde0"
  dark-dimension: "#8f9bb0"
  dark-scale: "#415068"
typography:
  display:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3.75rem"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.03em"
    fontFeature: "\"ss01\""
  headline:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3.5rem"
    fontWeight: 800
    lineHeight: 1.04
    letterSpacing: "-0.03em"
  section:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 800
    lineHeight: 1.11
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.55
  lead:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.625
  body:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  prose:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.7
  dimension:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.25
    fontFeature: "\"tnum\""
  callout-letter:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  plate: "12px"
  xl: "14px"
  full: "999px"
spacing:
  grid: "24px"
  major-grid: "120px"
  gutter-mobile: "20px"
  gutter: "32px"
  note-gap: "18px"
  plate-gap: "56px"
  plate-stack: "96px"
  section: "112px"
  container: "1320px"
  side-column: "320px"
  title-block-column: "352px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.title}"
    rounded: "{rounded.md}"
    padding: "0 24px"
    height: "48px"
  button-outline:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "0 24px"
    height: "48px"
  button-outline-hover:
    backgroundColor: "{colors.accent}"
  title-block:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "0"
    padding: "8px 16px"
  plate-shot:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.plate}"
  callout-marker:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.callout-letter}"
    rounded: "{rounded.full}"
    size: "26px"
  callout-letter:
    textColor: "{colors.primary-ink}"
    typography: "{typography.callout-letter}"
    rounded: "{rounded.full}"
    size: "24px"
  callout-letter-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
  nav-link:
    textColor: "{colors.muted-foreground}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  nav-link-hover:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.foreground}"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
    height: "40px"
  download-card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.xl}"
    padding: "24px"
  badge-recommended:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.primary-ink}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
---

# Design System: Fabriq website

## Overview

**Creative North Star: "The Drawing Sheet"**

The site is a technical drawing of the app. Every screenshot is a plate laid on the app's blue drawing grid, named by a dimension line above it, with lettered markers on the capture joined by leader lines to short notes beside it. The product's facts (name, who it is for, systems, price, version) sit in a ruled title block, the way a drawing carries its own, and the download is that block's last row. The site never describes the app in adjectives where a capture can show it.

The site wears the app's visual world and does not restate it: the ink blue, its neutrals, Public Sans, the 24 px grid, the soft panel shadows, light and dark all come from `apps/desktop/DESIGN.md` and `apps/desktop/src/styles.css`. What is the site's own is the drawing composition (plates, dimension lines, callouts, leaders, title block, register lists ruled in drawing ink) and a handful of tokens tuned for a page that sits directly on the canvas rather than inside panels: the page background is the canvas colour itself, inputs and muted fills are a step darker than the app's, and a `success` green exists for the contact form's confirmation.

Density is calm and measured: one wide column of 1320 px, big gaps between plates (96 px), a 20 rem notes column, thin 1 px and 1.5 px lines. The only colour beyond the neutrals is the ink blue, and it marks what the visitor can act on or read next: callout markers, the active leader, the primary action, links.

**Key Characteristics:**
- Real captures of the app as plates, never mockups, illustrations or icon cards.
- Dimension lines with tick ends name every plate; callouts are lettered A, B, C from top to bottom of the capture.
- Leaders draw once on entry and light up with their region on hover or focus; under reduced motion they are simply there.
- A ruled title block, square-cornered with a 1.5 px drawing-ink frame, carries the product facts and the download.
- One accent (ink blue), Public Sans throughout, extra-bold tight headlines, tabular numbers wherever a value is measured.

## Colors

Cool blue-grey drawing paper with one ink: the app's palette, read as a drawing sheet.

### Primary
- **Drawing-Office Ink Blue** (`ink`, `primary`): callout markers and active letters, the active leader and dashed region outline, the primary download button, the recommended system's card ring, check marks in point lists. In dark mode it lifts to its 86 % mix with white (`dark-primary`).
- **Deep Ink** (`primary-ink`): link text and hover state of titles on light ground ("Learn more →", legal links, the current language), and the letter inside an inactive callout circle. Always the link colour, never body text.
- **Ink Wash** (`primary-soft`): the "Recommended" pill on the download page and the confirmation disc of the contact form.

### Neutral
- **Canvas Paper** (`background` = `canvas`): the page itself, under the drawing grid. Also the knockout behind a dimension label, so the line breaks around its text.
- **Plate White** (`card`, `popover`): plates, the title block, download cards, the contact form, the language and mobile menus, the consent banner. Bands such as "Your data, your AI" and the footer use it at 80 % / 70 % over the grid.
- **Night Slate** (`foreground`): headlines, note titles, values in the title block.
- **Slate Grey** (`muted-foreground`): body copy, pitches, note text, prose.
- **Faint Slate** (`faint`): the demo-project disclaimer under the hero, footer copyright, language codes in the menu.
- **Drawing Ink** (`drawing`): the 1.5 px rules that open a register or a section (title-block frame, top of the features register, changelog entries, step asides, the close), and table header rules in prose.
- **Dimension Grey** (`dimension`): dimension lines and their labels, leaders and their end dots at rest, list markers, inactive arrows, title-block keys.
- **Scale Grey** (`scale`): 1 px rows inside registers (title-block rows, data points, the features register) and the scrollbar thumb.
- **Plate Border** (`border`, `border-soft`): the 1 px edge of plates, cards, menus, the header and footer.
- **Field Edge** (`input`): text-field and outline-button borders.
- **Grid Ink** (`grid`, `grid-strong`): the ink blue at 7.5 % (24 px minor lines) and 13 % (120 px major lines).
- **Error Red** (`destructive`) and **Sent Green** (`success`): form errors and the failed-release message; the contact form's sent state.

### Named Rules
**The One Ink Rule.** Ink blue is the only hue. It goes on markers, active leaders, links and the primary action; everything that is drawn but not interactive is in drawing ink or dimension grey.

**The Three Line Weights Rule.** 1.5 px drawing ink opens a register or frames a title block; 1 px scale grey separates its rows; 1 px dimension grey draws dimensions and leaders. No other line colours.

## Typography

**Display Font:** Public Sans Variable (with Public Sans, ui-sans-serif, system-ui)
**Body Font:** the same
**Label/Mono Font:** none; numbers use Public Sans with tabular figures (`tabular` utility)

**Character:** One sober grotesque, the app's own, pushed to 800 with tight negative tracking for headlines and left at 400 for reading. Stylistic set 1 (`ss01`) is on for the whole page.

### Hierarchy
- **Display** (800, 2.5rem → 3rem at 640 px → 3.75rem at 1024 px, line-height 1.02, -0.03em): the home page's one headline, at most about two lines (max 24ch).
- **Headline** (800, 2.25rem → 3rem → 3.5rem, line-height about 1.04, -0.03em): the h1 of every other page (features, a feature, download, contact, changelog, legal at 3rem max).
- **Section** (800, 1.875rem → 2.25rem, -0.02em): section titles on the home page; the close's title goes one step up (2.25rem → 3rem, -0.03em).
- **Title** (700, 1.125–1.25rem): a step's title in a plate aside, a feature in the register, a download system, the requirements heading.
- **Lead** (400, 1.125rem, line-height 1.625): intros and pitches, 46–62ch.
- **Body** (400, 0.9375rem, line-height 1.5): callout notes (title at 650 in foreground, text in slate grey), point lists, nav links.
- **Prose** (400, 1rem, line-height 1.7, max 60ch; h2 1.375rem 700, h3 1.0625rem 700): legal pages, changelog, third-party list (`prose-drawing`).
- **Dimension** (400, 0.8125rem, tabular): the label on a plate's dimension line.
- **Callout letter** (700, 0.75rem): A, B, C in markers and note circles.

### Named Rules
**The Measured Numbers Rule.** Versions, dates, sizes in MB, title-block values and dimension labels are set with tabular figures.

**The Balanced Headline Rule.** h1–h3 use `text-wrap: balance` and paragraphs `pretty`; headlines carry a `ch` max width rather than forced breaks, so all four languages wrap on their own.

## Layout

The page is a drawing sheet: the `drawing-grid` utility puts a 24 px minor and 120 px major grid (offset by -1 px) on the canvas behind everything, in both themes. Content sits in one centred container, 1320 px wide, with 20 px gutters (32 px from 640 px).

- **Header:** sticky, 64 px, the background at 70–85 % with a backdrop blur and a 1 px border; logo 32 px high, nav links from 768 px, a language menu and a theme toggle always, a menu button below 768 px.
- **Plates:** below 1024 px the capture is full width and its notes follow as a list. From 1024 px the plate is a two-column grid: capture `minmax(0,1fr)` and a 20 rem notes column, 3.5 rem apart; `flip` puts the notes on the left. The dimension line spans only the capture's column. On a page, plates stack 96 px apart and alternate sides (even index right, odd index left).
- **Hero:** h1 and pitch share the plate's two columns (pitch bottom-aligned in the 20 rem column); the hero plate follows with callouts A and B and the title block in the notes column; a faint demo disclaimer sits under it.
- **Sections:** 112 px apart (`mt-28`); the "Your data, your AI" band uses 128 px and is a full-width white band between 1 px borders with 80 px inner padding.
- **Registers:** feature lists, point lists, changelog entries and the close open with a 1.5 px drawing-ink rule; title columns on the left are 18 rem (FAQ, changelog version, requirements); the closing title block takes a 22 rem column.
- **Footer:** 96 px below the last section, three columns from 768 px (1.4fr, 1fr, 1fr).
- Breakpoints in use: 640 px, 768 px, 1024 px, 1280 px (image sizes). `scroll-padding-top` is 5 rem for the sticky header; anchored cards use 7 rem.

### Named Rules
**The Marker Height Rule.** On wide screens each note sits at the height of its marker (marker y minus 12 px), pushed down only as far as needed to keep 18 px from the note above; the aside follows the last note 36 px below, and the column grows rather than letting them meet.

## Elevation & Depth

Depth is paper on paper: flat neutrals, 1 px borders and two soft blue-black shadows inherited from the app. Nothing is lifted by colour.

### Shadow Vocabulary
- **Plate** (`0 1px 2px rgb(8 28 70 / 0.05), 0 18px 40px -18px rgb(8 28 70 / 0.22)`; dark `0 1px 2px rgb(0 0 0 / 0.4), 0 24px 48px -20px rgb(0 0 0 / 0.7)`): captures, video frames, the title block, download cards, the contact form, feature thumbnails on the features index.
- **Float** (`0 1px 2px rgb(8 28 70 / 0.06), 0 6px 16px -6px rgb(8 28 70 / 0.12)`; dark `0 1px 2px rgb(0 0 0 / 0.4), 0 8px 20px -8px rgb(0 0 0 / 0.6)`): things above the page: menus, the consent banner, the skip link, the video play button, the download button.
- **Marker halo** (`0 0 0 3px` card at 85 %, `0 2px 6px rgb(8 28 70 / 0.25)`): only on callout markers, so the letter reads on any part of a capture.

### Named Rules
**The Two Shadows Rule.** Plate for what is laid on the sheet, float for what hovers over it. No third shadow, no hard offset shadow.

## Shapes

Softly rounded panels from the app's radius (10 px base: 6, 8, 10, 14 px), against the square geometry of the drawing. Plates have 12 px corners and clip their capture; cards, video frames and the contact form use 14 px; buttons, inputs, nav links and register thumbnails 8 px. The title block is square: a drawing's title block has no radius. Callout markers, letters, the recommended pill and the video play button are full circles. Dimension lines end in 12 px ticks; leaders are a horizontal run out of the capture (14 px past its edge) then a straight line to a 2.5 px dot at the note. Region outlines are 1.5 px dashed ink with 6 px corners.

## Components

### Plate (signature)
*A capture as a plate of a drawing (`src/components/Plate.astro`).*
- **Anatomy:** dimension line (tabular label knocked out of the line on canvas ground, ticks at both ends) → capture (light and dark AVIF/WebP from `src/assets/screens/<lang>/<theme>/<screen>.webp`, 12 px corners, 1 px border, plate shadow) → lettered markers at `at` → optional dashed region at `area` → ordered notes (letter circle, title at 650, text) → optional `aside` slot under the notes (the title block on the hero, a step's title, text and "Learn more" link on the home page) → an SVG layer for leaders.
- **Lettering:** notes are sorted by their marker's vertical position, so A is always the highest marker and the list reads top to bottom.
- **Wide layout (≥1024 px, JavaScript):** `is-laid` places each note at its marker's height and draws leaders; recomputed by a ResizeObserver and on image load.
- **Narrow or no JavaScript:** notes are a plain ordered list under the capture; letters stay on the image; no leaders.
- **States:** hovering or focusing a note (each note is focusable) sets it active: its region fades in (ink at 7 % with a dashed ink edge), its marker scales to 1.18, its leader turns ink at 1.5 px with an ink dot, its letter circle fills with ink.
- **Motion:** leaders draw in once when 35 % of the plate is in view (stroke-dashoffset, 0.6 s, cubic-bezier(0.16, 1, 0.3, 1)); region opacity and leader colour 0.2 s ease-out; marker scale 0.25 s. Under reduced motion leaders appear drawn, with no animation.
- **Accessibility:** the capture's `alt` describes the screen; the dimension is also the figure's (visually hidden) caption; markers, regions and leaders are `aria-hidden`; the notes carry the content.
- **Adding a plate:** add `{ key, screen, callouts: [{ id, at: [x%, y%], area?: [x%, y%, w%, h%] }] }` to the feature in `src/lib/features.ts` (percentages of the 1440 × 900 capture), add `features.items.<slug>.plates.<key>` with `dimension`, `alt` and `callouts.<id>.{title,text}` to `src/i18n/en.ts` and the same keys to `fr.ts`, `de.ts`, `it.ts` (a unit test checks the keys match). A new screen also needs a `Screen` name and a capture step in `scripts/capture.mjs`. Keep two or three callouts per plate (one is allowed on a narrow subject), never more than three.

### Title block (signature)
*The drawing's facts in ruled rows (`TitleBlock.astro`).* White ground, square corners, 1.5 px drawing-ink frame, plate shadow, 14 px text. Rows are a 5.75 rem key column in dimension grey and a value in foreground (the first row, "Fabriq", bold; the others tabular), separated by 1 px scale rules. The last row, under a 1.5 px ink rule with 8 px padding, is the full-width download button. Optional version row when the latest release is known. Used on the hero (in the plate's aside), at the close of the home page and at the foot of every feature page.

### Buttons
- **Shape:** gently rounded (8 px).
- **Primary (download):** ink fill, white text, 48 px high, 24 px sides (20 px with an icon), 16 px semibold, download icon, float shadow. Hover: ink at 90 %. It names the visitor's system ("Download for macOS") once detected, "Download Fabriq" before and on phones, and links to the download page at that system's anchor.
- **Outline:** card fill, 1 px field-edge border, 48 px; hover fills with accent. Used for "Book a demo" and for both consent choices, which carry equal weight.
- **Focus:** a 3 px ring in the ring colour at 50 % (shadcn); every other focusable element gets the global 2 px ring-colour outline at 3 px offset.
- **Text links:** deep ink, semibold 14 px, underline on hover, followed by an arrow.

### Download cards
White cards (14 px corners, 24 px padding, plate shadow), one per system in three columns from 1024 px. The visitor's system gets an ink border and ring, a "Recommended" pill and an ink-filled first installer row; other rows are 1 px field-edge rows with the size in tabular muted text, turning ink-bordered and accent-filled on hover. The release line above is a live status region.

### Inputs / Fields
shadcn fields: 40 px high, 8 px corners, 1 px field-edge border, transparent fill (input colour at 30 % in dark). Focus: ring-colour border and 3 px ring at 50 %. Error: destructive border, a 14 px medium error line under the field linked by `aria-describedby`, and a summary alert in a destructive-tinted box. The form sits on a white plate (14 px, plate shadow, 24–32 px padding); its sent state replaces it with an ink-wash check disc and a message.

### Navigation
Header links 15 px medium in slate grey, 8 × 12 px padding, 8 px corners; hover fills accent and turns foreground; the current page is foreground with `aria-current`. The language menu (globe, code in caps) and the mobile menu are `details` popovers on white with a 1 px border and float shadow; they close on Escape (focus returns to the trigger) and on an outside click. Feature pages carry a breadcrumb and previous/next links as bordered white cards that turn ink-bordered on hover.

### Registers and lists
The features register, point lists, data points, requirements and changelog are ruled lists: a 1.5 px drawing-ink rule on top, 1 px scale rules between rows. Point lists lead with an ink check (inline SVG, 2.25 stroke); requirement lists with a 12 px dimension-grey dash. Register rows link with an 11 rem thumbnail of the feature's first capture; hover turns the title deep ink and moves the arrow 4 px right.

### FAQ
Native `details`, ruled top and bottom with 1 px dividers; the question is 16 px semibold, a plus icon in dimension grey turns 45° when open (0.2 s); the answer is 68ch at relaxed leading.

### Video loop
A muted, looping capture in a 16:10 frame (14 px corners, 1 px border, plate shadow) with a 14 px medium caption. `preload="none"` with a poster; it plays only while 40 % in view, never starts under reduced motion, and a 40 px round play/pause button (white at 90 %, blur, float shadow) with a changing accessible name lets the visitor stop or start it. Falls back to the English file when a language has none.

### Consent banner
Fixed at the bottom, max 576 px, white with a 1 px border and float shadow; a non-modal dialog with title and text; Refuse and Accept are two equal outline buttons. Shown only when an analytics key is configured and no choice is stored; reopened from the footer.

## Do's and Don'ts

### Do:
- **Do** show the app only through captures made by `scripts/capture.mjs` (Playwright on the app's browser preview, 1440 × 900 at 2×, every language and both themes) with the made-up demo project ("Living-room wall unit", "Demo project" and their translations) and the synthetic drawing `scripts/demo/sideboard.png` read by a prepared answer, never a real model. Every raster under `src/assets/screens` and `public/videos` comes from that script; re-run it after a change to the app's interface.
- **Do** take brand images from the repository's `assets/` (`src/assets/brand/logo-light.png` is `assets/fabriq-logo-full-light.png`); `public/og.png` is composed from the en/light `design-open` capture and the logo.
- **Do** ship every capture in light and dark and swap them with the theme (`dark:hidden` / `dark:block`); a missing language falls back to English, then to light.
- **Do** name every plate with a dimension line and letter its callouts from top to bottom; keep two or three callouts per plate.
- **Do** put the download in a title block's last row, and keep "Free during the pilot" a fact in that block, not a price.
- **Do** write every visible text in `src/i18n/en.ts` first and the same keys in French, German and Italian; leave room for German and French lengths (headlines use `ch` maxima and `balance`, notes wrap in a 20 rem column, buttons never assume a short label).
- **Do** keep WCAG 2.2 AA: a skip link, labelled navs, `aria-current`, visible focus on every interactive element including notes, `alt` on every capture, muted videos with a pause button, nothing animated under reduced motion.
- **Do** respect the stored theme (`fabriq.theme`) and otherwise follow the system; set it before paint.

### Don't:
- **Don't** add testimonials, customer logos, case studies, usage figures or press: none exist.
- **Don't** show prices, plans or quotes.
- **Don't** put a capture in a device mockup or a browser frame, and don't replace a plate with a row of icon cards or an illustration.
- **Don't** show a real client's drawing or name in a capture, a video or the OG image.
- **Don't** add a second accent colour or colour a non-interactive line in ink blue.
- **Don't** round the title block or give a plate a hard offset shadow.
- **Don't** replay the leader draw-in after its first run, or animate anything under reduced motion.
