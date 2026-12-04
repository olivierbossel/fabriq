# Audit: DessineTonMeuble's "devis en 5 min" and configurator, and how to replicate them

*Date: 4 December 2026. Sources: the public website, the public configurator used as a normal visitor, and its public network traffic and JavaScript bundle. No authenticated area or private API was accessed.*

---

## 1. Summary

1. **The "devis en 5 minutes" is not a separate quoting product.** It is an AI entry point, sketch photo → first furniture proposal, placed on top of the configurator. The configurator already prices every change live. The "devis" the customer gets is that live price, plus a pro-forma on request.
2. **The real asset is the parametric manufacturing engine behind the configurator**, observed directly in its traffic. On every edit, the browser sends a compact design JSON to the server (`POST /dajax {method:"draw"}`). In about 250 ms the server returns all of the following in one response:
   - every panel, with size, thickness, material, grain direction, edge-banding code per side, contour polygon and CNC drilling operations;
   - hardware (feet, hinges, slides);
   - weight;
   - price excl. VAT, eco-tax, VAT rate and price incl. VAT;
   - a list of **coded constraint messages at three severity levels**.

   One model drives the 3D view, the price, the factory data and the validation. That single model is the part that is hard to copy.
3. **About 120 manufacturing rules are visible** in the UI strings, for example: maximum part length 2300 mm, minimum drawer height 92 mm, slide lengths 250–750 mm, glass doors at most 60 × 100 cm, back panel at most 230 × 85 cm, hinges recommended up to 60 cm door width, a stair comfort index. Many of them **auto-correct** the design and tell the user. Behind these rules are about 15 years of factory experience. That is the hard part, as you suspected.
4. **The AI part is the easy part to replicate.** A vision LLM with a strict JSON schema of *our* parametric model, followed by *our* rule engine and an automatic fix loop, gives a proposal in under a minute. DTM also offers its engine as a connector to ChatGPT, Claude and Mistral, which works like an MCP server. Both features become cheap once the engine exists.
5. **Multi-country support is weak at DTM.** Prices are in EUR only; no CHF exists anywhere in the configurator. Switzerland is treated as an export: 0% French VAT, a 120 € customs-paperwork surcharge, and VAT refund paperwork. A Swiss-first competitor with native CHF prices, 8.1% Swiss VAT (MWST), QR-bill invoices and FR/DE/IT languages would have a real advantage there.
6. **Recommendation:** build our own **headless parametric engine**, a pure TypeScript domain library: design JSON in, panels + hardware + machining + rule messages + cost out. Put the 3D configurator, the quote and PDF, the AI intake and the MCP connector around it. Reuse open-source parts for the commodity layers (3D, nesting, CAD export, invoicing; see §8). Budget most of the effort for the rule catalogue and the cost model, built with a real workshop partner.

---

## 2. What DessineTonMeuble is

| Item | Facts |
|---|---|
| Operator | ARYGA SARL, Orry-la-Ville (FR). Trading as DTM since 2011. |
| Model | B2C and B2B (architects, interior designers, contractors). Made-to-measure **flat-pack kits** manufactured on their own CNC line. No installation service. |
| Products | Bookcases, dressings/wardrobes, under-stairs, sloped-ceiling (sous-pente, front and rear), corner units, stair-storage (load-bearing), room dividers, TV units, desks, small boxes, free-form planks, and new metal frames and bars. |
| Materials | Melamine-faced chipboard (Egger, Kronospan, Pfleiderer), raw or painted MDF, 3 mm HDF backs, tempered glass of 6, 8 and 10 mm. 18 mm standard, 36 mm "thick" panels. ABS edging, 0.6 mm on carcass and 2 mm on fronts. 80–100 decors. |
| Hardware | Hettich hinges, Blum Tandem Blumotion slides, push-to-open slides, lift-up door mechanisms, secretary-flap stays, wardrobe rails (fixed, pull-down, sliding trouser rack), handle catalogue with hole spacing, cable grommets, socket cut-outs (68 mm), 50 mm vent grilles. Cam-and-dowel assembly with wooden dowels. |
| Lead time and logistics | About 6 weeks. Wooden crate up to about 600 kg. Dachser carrier with kerbside delivery. Delivery included in the price for France and most of the EU. Switzerland, UK and Corsica: +120 € incl. VAT surcharge. |
| Payment | Card or transfer, or 3 instalments of 40/40/20 from 500 €. Pro-forma on request. Final invoice generated automatically 10 days after delivery. Chorus Pro for French public bodies. |
| Extras | Personalised interactive 3D assembly manual, SketchUp export for pros, posted samples, AR export (glTF/USDZ endpoint seen in the bundle), and an LLM connector for ChatGPT, Claude and Mistral (not Gemini). |

---

## 3. What the "devis en 5 min" feature actually does

From the blog article and the `/assistant` page:

1. The user draws the furniture by hand **with dimensions**, photographs it (a QR code hands off to a phone) and adds a free-text description.
2. The AI produces a **first proposal in the configurator**, within the parametric model, "basée sur vos dimensions", in under 5 minutes. Their advice that "Plus votre croquis est clair, plus le rendu généré sera fidèle" suggests a vision model that maps the sketch onto the configurator's schema, not free 3D generation.
3. The user then edits in the normal configurator (colours, interior, doors, drawers). The price updates live, and the user saves, orders or asks for a pro-forma.

The output is **not** a PDF quote, cut list or set of workshop drawings for the customer. The "devis" is the live configurator price. The value lies in removing the blank-page problem.

The same engine is offered to LLMs as a **connector**. The assistant creates or modifies a design, works on a copy, saves only on request, and saves to the user's account. The article says the connector "respecte les mêmes contraintes de fabrication que notre configurateur", which confirms that one shared engine sits behind both.

---

## 4. Technical findings from the public traffic

Inferred items are marked *(inferred)*.

| Layer | Observed |
|---|---|
| Marketing site | **Astro**, with Svelte islands. Behind Cloudflare with Turnstile bot protection. Self-hosted Umami-style analytics on `data.d1.*`. |
| Configurator | Separate **Svelte 5 + three.js (WebGL2)** single-page app ("ary-pattern3", assets on Netlify). It has a 2D elevation editor on the left and a 3D view on the right, undo/redo, layers (structure, doors, back, dimensions), and a warnings panel. |
| Commerce | Legacy cart "arycart" (`/getcartinfo`, `cart.dessinetonmeuble.fr`). The URL patterns (`/24-…`, `/content/17-livraison`, `/6506-….html`) point to a **PrestaShop heritage** *(inferred)*. |
| Catalogue APIs | `GET /api/materials/{range}/available/displaydata/{locale}` returns decors with manufacturer, reference, thickness, finish, kind (mfc, mdf, glass, hdf), "proposed" and "shortlist" flags. `GET /api/handles/active/displaydata/{locale}` returns handles with reference, length and hole spacing. Both are cached for 15 minutes. |
| Engine | `POST /dajax` with methods `loaduserdata` and `draw`. **All geometry, rules and pricing run on the server.** The client only renders the result. Round trip is about 250 ms. A "Redessiner" overlay appears on bigger changes. |
| Design model | A tree of cabinets (`pattern`). Each cabinet has `general` (width, height, depth, thickness, plinth, feet, top and back types, default material), `coldata` (stacked items per column: top, space, base, shelf, drawer, door…) and `montants` (uprights with position, thickness, and `Std` or `Dble`). The schema is versioned (`version: 3.1`). |
| Engine output | `panels[]` (type, size, thickness, edge code per side, material, grain direction, polygon, CNC `works[]` such as Ø8 through-holes), `hardwares[]`, `dimlines[]`, `price`, `price_ht`, `ecotax_ht`, `taxRate`, `weight`, `messages_v2[{code, level, params}]`, `features_v2[]`. |

Full sample: [reference/dtm-draw-api-sample.md](reference/dtm-draw-api-sample.md).

**Two price points measured** (melamine 8685 decor, 2 columns, no doors, French VAT):

| Size (W×H×D mm) | Price incl. VAT | Price excl. VAT | Eco-tax | Weight | € excl. VAT / kg |
|---|---|---|---|---|---|
| 800 × 1000 × 450 | 385 € | 320.83 € | 2.62 € | 30 kg | 10.7 |
| 3200 × 2900 × 450 | 988 € | 823.33 € | 5.83 € | 94 kg | 8.8 |

Delivery is included in these prices. The price excl. VAT per kg falls as size grows, so the formula is a fixed base per order or cabinet plus variable material and machining costs. It is not a flat rate per m².

---

## 5. Feature audit and replication difficulty

Difficulty: 🟢 commodity · 🟡 real work · 🔴 hard, domain-heavy

| # | Feature | DTM | Difficulty for us | Notes |
|---|---|---|---|---|
| F1 | Parametric cabinet model (columns, uprights, stacked items) | ✅ v3.1 schema | 🔴 | Core IP. Design it carefully, versioned, with room for non-rectangular shapes. |
| F2 | Panel generation (carcass decomposition, joints, plinths, thickness compensation, profiles) | ✅ | 🔴 | Which panel runs through and which sits between, setbacks, 36 mm doubling, split parts. |
| F3 | Manufacturing rule engine (~120 rules, three levels, auto-fix) | ✅ | 🔴 | **The hardest part.** See §6. |
| F4 | Live pricing (price excl. VAT, eco-tax, VAT, incl. VAT) | ✅ server-side | 🟡/🔴 | The formula is easy. Calibrating it against real costs is hard (§7). |
| F5 | Hardware selection and placement (hinges by door height, slides by depth, lift mechanisms by weight) | ✅ | 🔴 | Needs supplier catalogues (Blum, Hettich, Häfele) and their selection rules. |
| F6 | CNC machining data (drilling, grooves, cut-outs) | ✅ "sans étape intermédiaire" | 🔴 | Output to the partner's machine format (MPR/woodWOP, Biesse, DXF). Only needed if we control fabrication. |
| F7 | 3D configurator (2D elevation editor + 3D view, materials, undo/redo) | ✅ | 🟡 | three.js or react-three-fiber. The UX takes effort, the technology is commodity. |
| F8 | Templates and categories (bookcase, dressing, under-stairs, sous-pente, corner, stair unit…) | ✅ ~13 families | 🟡 | Each new shape adds rules. Start with rectangular units. |
| F9 | Material and handle catalogue with images and textures | ✅ | 🟢 | Supplier decor libraries (Egger and Kronospan publish textures). |
| F10 | Save, share and account; project locked once in cart | ✅ | 🟢 | |
| F11 | Cart, checkout, instalments, pro-forma, final invoice | ✅ | 🟢 | Standard commerce, plus Swiss QR-bill. |
| F12 | AI sketch photo → first proposal | ✅ | 🟡 | Vision LLM → our schema → engine → fix loop (§9). |
| F13 | LLM connector (ChatGPT, Claude, Mistral) | ✅ | 🟢 once F1–F4 exist | An MCP server wrapping the engine. |
| F14 | Interactive 3D assembly manual | ✅ | 🟡 | Derived from the panel list and the assembly order. |
| F15 | SketchUp and AR export | ✅ | 🟢 | glTF, USDZ, DAE or SKP via exporters. |
| F16 | Cut list, nesting and sheet optimisation (internal) | ✅ *(inferred)* | 🟢/🟡 | Open-source nesting is available (§8). Needed for accurate material costing. |
| F17 | Weight and packaging estimate (crate up to 600 kg) | ✅ weight in every response | 🟢 | Area × thickness × density. Drives the shipping cost. |
| F18 | Multi-country: EUR only; CH as export | ⚠️ partial | 🟢 if designed in from the start | Our differentiator (§10). |

---

## 6. Domain constraints the engine must enforce

The catalogue below comes from DTM's UI strings and is grouped by category. They are **facts about furniture making** and supplier limits, so they are reusable as knowledge. Their wording is not: write our own messages. The full raw list is in [reference/dtm-ui-strings-fr.txt](reference/dtm-ui-strings-fr.txt) (internal research only, do not ship).

### 6.1 Sheet and part limits
- Maximum length of a single part is **2300 mm** (tops, plinths, uprights, doors). Longer uprights are **made in two parts**. A longer top needs an extra column or a double 36 mm upright.
- Minimum manufacturable part size. Small shelves: width ≥ 8 cm, length + width ≥ 25 cm, and under 7.9 cm wide they are fixed by screws instead of shelf pins.
- 3 mm HDF backs: at most 230 × 80 cm (85 cm wide per column). HDF cannot be drilled.
- Glass: shelves recommended ≤ 120 cm, doors ≤ 60 × 100 cm, panels ≥ 20 × 30 cm, rectangular only, no drilling.
- Grain direction (`wgDir`) is fixed per part and constrains nesting and visual continuity.
- Assembled 36 mm parts: overall dimensions may shift by ±1 mm.

### 6.2 Structural rules
- Shelf span: above a threshold that depends on thickness and material, the shelf risks sagging. Remedies are a narrower column, a back panel, splitters, or an 85 mm reinforcement strip underneath.
- Pull-out shelf span ≤ 75 cm.
- No back panel means less stable: warn and require wall fixing. Tall units **need wall fixing**.
- Minimum depth 10 cm.
- A vertical splitter needs a fixed panel above and below.
- Feet type versus plinth compatibility.

### 6.3 Hardware rules
- **Hinges:** door height ≥ 15.5 cm for hinge placement. Recommended door width ≤ 60 cm, warning above 70 cm (Hettich). 45° corner units only for doors. Corner doors must be inset, not overlay. Number of hinges depends on door height and weight (supplier tables).
- **Drawers:** minimum height 92 mm. Column width ≥ 27 cm, or ≥ 56 cm for double drawers. Maximum recommended width 80 cm. Slides available from 250 to 750 mm, snapped to the nearest real length. Push-to-open slides cover a narrower range, and above 55 cm drawer width they must be Blum Tandem. A double drawer needs a fixed panel above and below.
- **Lift-up doors:** width ≥ 20 cm and height ≥ 12 cm. A weight and height envelope applies to the lift mechanism; outside it, fall back to plain hinges and warn. Clearance is needed for the gas strut.
- **Secretary flaps:** ≥ 200 × 80 mm. A cable stay only up to 55 cm flap height. Normal hinges only.
- **Wardrobe rails:** maximum length 100 cm. Under 55 cm depth the rail is moved forward. Pull-down rails need a width of 60–115 cm. Trouser racks ≤ 690 mm.
- Handles: hole spacing per model, alignment rules, and a standard height option (handle centre at 110 cm).

### 6.4 Special shapes
- **Sous-pente (sloped ceiling):** minimum flat top (9–11 cm). Above a slope angle limit, a sloped top or back is impossible. Shelves in the sloped area have one fixed height. Doors that open under the slope may collide with the ceiling.
- **Under-stairs:** maximum side panel 230 cm, then finishing covers. Rules for low slopes.
- **Stair units:** step height 16–25 cm, going about 18 cm, comfort index 2H + G between 57 and 64 cm, step nose limits, and suggested step counts.

### 6.5 Logistics and assembly
- Flat-pack assembly on the floor, then the unit is lifted upright, so the **ceiling height needed to lift it** must be computed and shown.
- Weight is computed for packaging (crate) and carrier.
- A project is locked once it is in the cart; changes go into a new project.

### 6.6 Commercial and tax
- Price excl. VAT, **eco-tax** (French éco-participation, shown excl. VAT), VAT rate per destination, total incl. VAT.
- Delivery included in the price by zone; supplements for islands, mountains, CH and UK.
- Instalments from a threshold; deposit schedule.

**Engine design implication:** each rule is a pure function `(design, derivedParts, catalog, locale) → {code, level, params, autofix?}`. Use three levels: info, warning and blocking (cannot be ordered). Auto-fixes are explicit and reported to the user. They must never be silent.

---

## 7. Pricing model (proposal)

DTM's formula is private. Here is a **cost-based model** that fits what we observed: price per kg falls as size grows, and delivery is included.

```
For each derived part p:
  material  = area(p) × price_m2(material, thickness) × (1 + waste%)      # or exact, from nesting
  edging    = Σ banded edges length × price_m(edge type)
  machining = cut_time(p) + n_holes × t_hole + grooves/cut-outs × t_op    # × machine rate per hour
Hardware    = Σ catalogue items (hinges, slides, lift systems, feet, cams/dowels, handles)
Fixed       = order fee + per-cabinet handling + quality control + packaging(weight, volume)
Logistics   = carrier(zone, weight, volume) + zone supplements (islands, CH customs, floor delivery)
Cost        = Σ above
Price (excl. VAT) = Cost × margin coefficient(channel: B2C / pro / partner) [+ eco-tax FR]
Price (incl. VAT) = round_currency(Price excl. VAT × (1 + VAT(country, date)))
```

Key points:
- **Prices are data, not code.** Store versioned price lists per market and currency (CHF and EUR). Use FX conversion only as a fallback. Every quote stores the price-list version it used, so it can be reproduced exactly.
- **Calibration** is where the effort goes. A workshop partner provides real costs for 20–30 reference units. Fit the coefficients, then check against their historical quotes.
- **Rounding:** CHF to 0.05 for cash-style display, EUR to 0.01. Psychological rounding is optional.
- Every quote line can be traced back to the parts that produced it, which helps support staff and pro customers.

---

## 8. Open-source building blocks

**No open-source project covers the whole product.** There is no credible open-source CPQ for parametric furniture. The parametric model, the rule engine, the cost model and the AI pipeline have to be built. The layers around them are commodity.

Licences were checked on 4 Dec 2026. Copyleft in a SaaS: GPL or LGPL code that runs **only on the server** is fine, but GPL JavaScript or WASM **sent to the browser** counts as distribution. Avoid AGPL. Elastic License 2.0 and CC BY-NC are not usable for a hosted commercial product.

### 8.1 Reuse

| Layer | Project | Licence | Why |
|---|---|---|---|
| 3D rendering | [react-three-fiber](https://github.com/pmndrs/react-three-fiber) + drei (or plain three.js, as DTM uses) | MIT | Standard and very active. |
| Cut-outs and notches | [manifold](https://github.com/elalish/manifold) / [three-bvh-csg](https://github.com/gkjohnson/three-bvh-csg) | Apache-2.0 / MIT | Fast mesh booleans for socket holes and plinth notches. |
| Exact CAD (optional) | [replicad](https://github.com/sgenoud/replicad) (OpenCascade WASM) or server-side [build123d](https://github.com/gumyr/build123d) / CadQuery | MIT / Apache-2.0 | Only needed for STEP export or exact B-rep geometry. |
| Panel nesting (shop) | [**fontanf/PackingSolver**](https://github.com/fontanf/packingsolver) | **MIT** | State of the art for guillotine cutting: stages, kerf, trims, locked rotation for grain direction. It already powers OpenCutList. Run it in a server worker. |
| Nesting (instant estimate) | [guillotine-packer](https://www.npmjs.com/package/guillotine-packer) or a port of rectpack's guillotine logic | MIT / Apache-2.0 | Under 100 ms sheet-count estimate in the browser. Or use area × waste %. |
| Pricing rules | [**GoRules ZEN engine**](https://github.com/gorules/zen) | MIT | Decision tables in JSON, edited by the business. Rust core with Node bindings. One table per market or workshop: rates, coefficients, supplements. |
| DXF for CNC | [dxfjs/writer](https://github.com/dxfjs/writer) or [maker.js](https://github.com/microsoft/maker.js) | MIT / Apache-2.0 | DXF with one layer per drilling diameter and depth is understood by every workshop's CAM software. |
| Swiss invoices | [**swissqrbill**](https://github.com/schoero/swissqrbill) | MIT | QR-bill as PDF or SVG in Node and the browser. Active. |
| Back office (optional) | Odoo Community (LGPL) or ERPNext / Dolibarr (GPL, server only) | — | Orders, invoicing, multi-currency, accounting. Avoid Invoice Ninja (ELv2) for a hosted offer. |

### 8.2 Study, but don't base on

| Project | Licence | Use it for |
|---|---|---|
| [OpenCutList](https://github.com/lairdubois/lairdubois-opencutlist-sketchup-extension) (SketchUp) | GPL-3.0 | The best open domain reference for cut lists, edge banding, cost and weight estimates, and labels. Logic reference only. |
| [FreeCAD Woodworking workbench](https://github.com/dprojects/Woodworking) | MIT | Minifix cams, dowels and drilling patterns, cut list, cost and weight. |
| [WoodworkingShop](https://github.com/RajwanYair/WoodworkingShop) | MIT | The most complete MIT configurator found: grain, edge banding, MaxRects, DXF, G-code, PDF, BOM, 6 languages. Created in 2026 and probably AI-generated, so audit it before taking code. |
| [CabKit3D](https://github.com/carinotj19/CabKit3D) | MIT | Small R3F parametric cabinet with live price, BOM and warnings. A useful scaffold for a prototype. |
| [sawhorse](https://github.com/sawhorse3d/sawhorse) | Apache-2.0 | UX reference for live cut lists. |
| [cabinet-cnc-post-processors](https://github.com/fallguy04/cabinet-cnc-post-processors) | unclear | Notes on the Homag MPR, Biesse CIX and SCM Xilog formats. No mature open-source MPR or CIX writer exists. Build one only against a partner's real machine. |
| blueprint3d, react-planner | MIT | Room planners, not cabinet engines. Abandoned or out of scope. |

### 8.3 AI sketch-to-CAD research: confirms our approach
- Generic image or text → CAD code (CAD-Recode, Text2CAD) is **non-commercial (CC BY-NC)** and still error-prone.
- Benchmarks show vision LLMs are poor at **measuring** geometry from pixels ("VLMs are blind", ACCV 2024). They are good at **reading handwritten dimension labels** and understanding structure.
- The CAD-Assistant paper (an agent plus a sketch-parametrisation tool) supports the pattern of an LLM calling deterministic tools.
- ⇒ So: a vision LLM constrained to **our** schema, reading the written numbers and never measuring, followed by a deterministic solver and a "confirm these 3–5 values" step (§9).

### 8.4 Pricing references from the industry
- **Polyboard (Wood Designer)**, the clearest public quote formula: panel m² + hardware (supply + machining per fitting) + edging per metre + extra lines. Labour, overhead and margin are added as percentages.
- **France:** price excl. VAT = **K × déboursé sec** (direct cost × coefficient covering overhead and profit).
- **Germany:** "Zuschlagskalkulation": material + overhead % + offcut allowance + edge allowance + hours × rate + machine-hour rate + margin.
- **Switzerland:** VSSM publishes no public calculation standard (probably member-only; ask them). For B2B and architect quotes, the item structure is **CRB NPK 624 "Allgemeine Schreinerarbeiten"** (section 700 covers furniture), aligned with SIA 118. A Swiss pro quote should be able to output NPK-style line items.

### 8.5 Commercial landscape
- **Workshop CAD/CAM with quoting** (none publish pricing logic): Polyboard/OptiCut, imos/HOMAG iX, Cabinet Vision, Microvellum, Mozaik, TopSolid'Wood, SWOOD, Pytha. **Borm** (Schwyz) is the main Swiss joinery ERP, with NPK-based pre-calculation.
- **Consumer configurators:** Tylko, Mycs, Pickawood, deinSchrank.de, Schrankwerk. In CH: Pfister and micasa (modular, not true made-to-measure).
- **No Swiss-native made-to-measure panel-furniture configurator was found**, which is the market gap.

---

## 9. Replicating the AI "sketch → quote in 5 minutes"

**This should not be generative 3D.** The model only fills *our* schema, and the engine validates the result. That keeps every proposal manufacturable and priced.

```
Photo of sketch (+ text) ──► Vision LLM, structured output = DesignIntent JSON schema
                                 (overall W/H/D, columns + widths, per-column stack:
                                  shelf / drawer / door / rail / open, material hint, shape family)
                          ──► Normaliser: units (cm/mm), totals vs sum of columns, snap to grid
                          ──► Engine.draw(design) → parts + price + messages
                          ──► if blocking messages: feed codes + params back to the LLM (max 2 loops)
                                 or apply deterministic auto-fixes
                          ──► Proposal in configurator + "what I understood" summary
                              + list of assumptions / unreadable dimensions for the user to confirm
```

- Latency: one vision call plus 1–2 repair loops takes about 10–40 s, well under the "5 minutes" promise.
- Inputs to handle: photo perspective, handwritten numbers in cm or mm, missing dimensions (ask, or default from standards), ambiguous symbols (an X for a door versus a drawer). Return confidence values for each field.
- Model: a current vision-capable frontier model (for example Claude Opus or Sonnet 5.5) with JSON-schema output. Keep the schema small; a DesignIntent compiles to the full design.
- Evaluation: build a set of about 100 real sketches with expected designs before launch. Score the dimension error and the structural match.
- **LLM connector (MCP server):** the same engine exposed as tools such as `create_design`, `modify_design`, `get_quote`, `list_materials` and `save_design`, working on a copy and saving only on request, as DTM does. Low effort, high marketing value.

---

## 10. Multi-country and currency requirements (Switzerland first)

| Concern | DTM today | What we need |
|---|---|---|
| Currency | EUR only | Market-specific price lists in **CHF** and EUR (later GBP and others), not just FX conversion. |
| VAT | FR 20%; CH treated as export (0% + refund paperwork) | Rate table by country, category and **effective date**. CH standard rate is 8.1% (since 2024; changes are under discussion to fund the AHV/AVS, so keep it as data). FR 20, DE 19, AT 20, IT 22, BE 21, LU 17. |
| Cross-border | +120 € customs surcharge for CH | Depends on where production happens. If production is in CH, EU exports are zero-rated with customs documents. If in the EU and the Swiss turnover threshold (CHF 100k) is reached, Swiss VAT registration and import handling (DDP) apply. Decide early with a fiduciary. |
| Eco-tax | FR éco-participation (Éco-mobilier) | Per market, as data. Switzerland has no equivalent mandatory furniture fee *(to be confirmed)*. |
| Pro quotes (CH) | — | Optional NPK 624-style line items for architects and general contractors (SIA 118 context). |
| Invoices | PDF; Chorus Pro for French public bodies | **Swiss QR-bill** on CHF invoices and the CHE-…-MWST number. FR mandatory e-invoicing (Factur-X) for B2B as the 2026–2027 rollout applies. |
| Languages | FR, EN (UK) | **FR, DE, IT, EN** from day one for CH. Rule messages as i18n keys with parameters, as DTM does with `#1`. |
| Units | mm | mm internally. Display cm or mm per user preference. Possibly inches later. |
| Rounding | €0.01 | CHF 0.05 rounding rules. |
| Delivery | Zones in FR and EU | Swiss zones: postcodes, mountain areas, floor delivery. Optional installation partners, which is a strong Swiss expectation. |

Architecture: a `Market` entity (country, currency, VAT rules, price list, eco-tax rules, delivery zones, payment methods, legal mentions) attached to every quote. A quote is an **immutable snapshot**: design version, engine version, price-list version, market, totals and validity date.

---

## 11. Target architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│  @craft/engine  (TypeScript, pure, no I/O)  ← THE core asset             │
│   design schema (zod, versioned + migrations)                            │
│   → derive(): parts, edges, machining ops, hardware, assembly graph      │
│   → rules[]: {code, level, params, autofix}                              │
│   → cost(): uses PriceList + Catalog (injected data)                     │
│   golden-file tests per template; property tests (no negative sizes…)    │
└───────────────┬───────────────────────┬─────────────────────┬────────────┘
                │ runs in browser       │ runs on server      │ runs in workers
     ┌──────────▼─────────┐   ┌─────────▼────────┐   ┌────────▼──────────┐
     │ Configurator (3D)  │   │ Quote/Order API  │   │ Factory exports   │
     │ three.js / r3f,    │   │ authoritative    │   │ cut list, nesting,│
     │ instant local      │   │ re-price, PDF,   │   │ DXF / MPR / CSV,  │
     │ preview (no 250ms  │   │ QR-bill, markets │   │ assembly manual   │
     │ round-trip)        │   └─────────┬────────┘   └───────────────────┘
     └──────────┬─────────┘             │
                │              ┌────────▼─────────┐   ┌───────────────────┐
                └──────────────► AI intake (vision│   │ MCP server        │
                               │ → DesignIntent)  │   │ (ChatGPT/Claude…) │
                               └──────────────────┘   └───────────────────┘
```

- **One engine, isomorphic.** It runs in the browser for instant feedback, which is an improvement on DTM's 250 ms round trip and full redraws. It runs on the server as the price authority, so price tampering is impossible. The price list can stay server-only if needed: the client shows an estimate and the server confirms it.
- Catalogue and price lists live in a database with an admin interface, editable by the business without a deploy.
- The engine is the product. The UI, AI and MCP layers are thin clients around it.

---

## 12. Roadmap (indicative)

| Phase | Scope | Key risk |
|---|---|---|
| **0. Domain discovery (3–4 weeks)** | Workshop partner, real cost data, machine and format constraints, supplier catalogues (Egger/Kronospan CH, Blum, Hettich, Häfele/OPO Oeschger), the first 30 rules, the market decision (production in CH or EU). | Without real factory input the engine will produce wrong quotes. |
| **1. Engine MVP (8–10 weeks)** | Rectangular cabinet: columns, shelves (fixed and adjustable), doors, drawers, plinth or feet, back panel. Parts, edges, hardware, rules (about 40), cost, CHF and EUR markets. Golden tests. | Getting the schema right. A rewrite later is expensive (DTM is on v3.1). |
| **2. Configurator + quote (6–8 weeks, parallel)** | 2D elevation editor and 3D view, materials, saving, quote PDF with Swiss QR-bill, checkout. | Editor UX. |
| **3. AI intake + MCP (3–4 weeks)** | Sketch → proposal, repair loop, eval set; MCP connector. | Sketch quality; set expectations ("first proposal"). |
| **4. Factory output (4–6 weeks)** | Cut list, nesting, export to the partner's CNC format, assembly manual. | Depends on the partner's machines. |
| **5. Shape families** | Sous-pente, under-stairs, corner, stair units: each brings its own geometry and rules. | Scope creep. Prioritise by demand. |

---

## 13. Risks and open questions

1. **Who manufactures?** The engine's output, the machining formats, the cost data and the cross-border VAT all depend on it. This is the first decision to make.
2. **B2C kit (DTM model) or a tool for joiners (pro quoting)?** The same engine serves both. Positioning, pricing and the rule strictness differ.
3. **Legal:** use DTM only as a benchmark. Do not reuse their code, schema names, catalogue data or message wording. The manufacturing facts in §6 are general industry knowledge and supplier specifications; re-derive them from Blum, Hettich and Egger documentation.
4. **Liability:** structural warnings (wall fixing, shelf sag, stair loads) need careful wording and possibly a review by an expert, especially for stair units that carry a person.
5. **Calibration debt:** until enough real orders exist, include a margin buffer and a "validated by a technician before production" step, as DTM does with two technical checks per order.

---

## Sources
- https://dessinetonmeuble.fr/blog/devis-meuble-sur-mesure-ia
- https://dessinetonmeuble.fr/blog/creer-meuble-sur-mesure-avec-chatgpt-claude-mistral
- https://dessinetonmeuble.fr/ · /11-comment-ca-marche · /13-meuble-sur-mesure-pour-les-pros · /63-foire-aux-questions · /73-livraison
- Live configurator https://dessinetonmeuble.fr/meuble/26: public network traffic and public JS bundle, observed 4 Dec 2026.
