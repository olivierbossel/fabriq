# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(The interface is a React app rendered in the Tauri 2 desktop shell on Windows, macOS and Linux, using the system webview: WebView2, WKWebView or WebKitGTK. It is a desktop tool, not a website.)

## Users

The primary users are **staff of joinery and panel-furniture workshops**, starting in Switzerland: owners, estimators and joiners. They work at a desk, typically with a scanned or photographed drawing on one side and a parts list or quote on the other. Their jobs:
- turn a customer's drawing into a checked parts list;
- price it with the workshop's own numbers;
- send a quote.

End customers do not use the app directly.

## Product Purpose

Get from a scanned drawing to a **checked parts list** (cut list with dimensions, edge banding, grain and machining) and a **precise, reproducible quote** in minutes instead of hours. Success means:
- the parts list matches what the workshop would have cut;
- the quoted cost stays close to the real production cost;
- the same input always gives the same result.

## Positioning

Two promises, equally important:
1. **Speed and precision.** The quote is computed from the workshop's own machines, rates, materials and construction standards, not from generic per-m² prices. AI reads the drawing; a deterministic engine produces the parts and prices.
2. **Your data, your AI.** Documents, drawings and prices stay on the workshop's computer. The workshop chooses its AI models, cloud or local, and can switch between them.

## Operating Context

- Inputs: scanned or photographed hand drawings and technical drawings, past quotes, price lists, and machine data (hourly rates, capacities, times).
- Outputs: parts lists, hardware lists, cost breakdowns, quotes in CHF or EUR with VAT, and later 3D models and industry files (STEP, DXF).
- Units: millimetres for dimensions, minutes for machine time, CHF (0.05 rounding) or EUR for money.
- Languages: Swiss market, so FR, DE, IT and EN. The UI is English until internationalisation lands.

## Capabilities and Constraints

- Company-agnostic. Everything specific to a workshop lives in a versioned company profile.
- Engine messages are coded and levelled (info, warning, blocking). A blocking message means the design cannot be manufactured, and then no automatic price is given.
- Quotes are immutable snapshots (design, profile version, engine version).
- Must work offline, apart from cloud AI calls when a cloud model is configured.
- Undecided: product name ("Craft" is a working title), multi-user sync, client-facing views.

## Brand Commitments

None yet. "Craft" is a working title and not binding.

## Evidence on Hand

- Market research: `audit/AUDIT-dessinetonmeuble.md`.
- No customer data, testimonials or real price data yet. A pilot workshop (Loic) will provide drawings, parts lists and quotes. Do not fabricate any of these.

## Product Principles

1. **AI proposes, the engine decides.** Never present an AI guess as a computed fact. Show what was read, what was assumed, and what needs confirming.
2. **Every number is explainable.** A price line traces back to parts; a part traces back to the drawing and the construction standards.
3. **Precision over polish.** Dimensions, units and amounts must be unambiguous and scannable before anything is decorative.
4. **The workshop's knowledge is the product.** Make it easy to teach the app how this workshop builds and prices.
5. **Local by default.** Data stays on the machine unless the user chooses otherwise.

## Accessibility & Inclusion

No product-specific requirement has been established yet. Target WCAG 2.2 AA as the baseline, given long sessions of dense numeric work.
