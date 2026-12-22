# Product

<!-- impeccable:product-schema 1 -->

The marketing website of Fabriq. The app's own product record is `apps/desktop/PRODUCT.md`; this file adds what is specific to the website and does not repeat the app's capabilities.

## Platform

web

## Stack

Astro (static output) with React islands, Tailwind CSS 4 and shadcn/ui; hosted on Cloudflare Pages, with one Pages Function for the contact form (Resend for the email, Cloudflare Turnstile against spam). PostHog (EU cloud) only after the visitor's consent. Chosen by the user, 2026-12-21.

## Users

Owners, estimators and joiners of joinery and panel-furniture workshops, starting in Switzerland (French, German and Italian speaking). They come to the site to understand whether Fabriq can turn their customers' drawings into parts lists, cutting plans and production files with their own construction standards, then to download it or ask for a demo. They are craftspeople and small-business owners, comfortable with machines and CAD-like tools, wary of software that promises magic.

## Product Purpose

Show what Fabriq does with the app's own screens, let a workshop download it for its system, and let it reach the publisher. Success: a visitor understands within seconds that Fabriq goes from a scanned drawing to a checked parts list and production files, sees it working, and downloads it or asks for a demo.

## Positioning

The two promises of the app (`apps/desktop/PRODUCT.md`): speed and precision from the workshop's own standards and machines (the AI reads the drawing, a deterministic engine makes the parts), and "your data, your AI": files stay on the workshop's computer, and the workshop chooses its AI models, cloud or local.

## Operating Context

- Pages: home (hero, the four steps of a project Drawing → Design → Render → Build, your data / your AI, short videos, FAQ), one page per feature (drawing reading, design editor, presentation and renders, build and exports, your data / your AI, workspaces, textures), download, changelog, contact / book a demo, legal pages (legal notice, privacy, terms of use, software licence, third-party licences).
- Languages: English, French, German and Italian, as the app.
- Installers come from the public repository `olivierbossel/timbr-releases`: macOS Apple Silicon (.dmg), Windows (.exe, .msi), Linux (.AppImage, .deb, .rpm). The app updates itself.
- Price: free during the pilot.
- Publisher: Fabriq Ltd. Its address, register number and contact details are not known yet and stay as marked blanks.

## Capabilities and Constraints

- Every visual of the app is a real capture of the app (browser preview or desktop app), made by a script so it can be refreshed.
- Only shipped features are described. Machine programs (woodWOP MPR, bSolid CIX, DXF) are not yet validated on a partner's machine and are labelled so. Pricing and quotes are hidden in the app and are not presented.
- Analytics only after consent; no other cookies.

## Brand Commitments

- The product is **Fabriq** (Timbr until December 2026). Technical names (`timbr`, `@timbr/*`) never show.
- Logos: `assets/fabriq-logo-full-light.png`, `assets/fabriq-logo-full-dark.png`, `assets/fabriq-app-icon.png`, `assets/logo-sprites`.
- The website wears the app's visual world (`apps/desktop/DESIGN.md`): the ink blue, its neutrals, light and dark, Public Sans. Chosen by the user, 2026-12-21.

## Evidence on Hand

- The app itself and its screens; sample drawings in `assets/sample-drawings`.
- No customers, testimonials, case studies, usage figures or press yet. Do not fabricate any of these. Demonstration projects shown in captures are made up for the site and carry no client names.

## Product Principles

1. **Show the app, not adjectives.** Every claim sits next to the screen that proves it.
2. **AI proposes, the engine decides.** Never present an AI reading as a computed fact.
3. **Honest about what is not done yet.** Pilot status, unvalidated machine programs, platforms verified.
4. **Local by default.** The site itself collects nothing without consent.

## Accessibility & Inclusion

WCAG 2.2 AA, in four languages; videos muted, with reduced motion respected.
