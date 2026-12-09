# Tasks

## 1. Engine build without money

- [x] 1.1 `createBuild` (cabinets, parts, hardware, messages, layout, cutting plan by default, from a resolver or none), exported with `Build` and `BuildOptions`
- [x] 1.2 `boardUse` (pieces, net m², sheets, usage, estimated) and `edgeUse` (edges, metres) without money
- [x] 1.3 Tests: same parts and layout as the derivation, no money fields, nesting contract, determinism (seeded property), figures equal the material and edging cost lines in area and optimised modes
- [x] 1.4 Commit: `feat(engine): build without cost or price, with board and edge band use`

## 2. Interface without pricing, exports on the build

- [x] 2.1 `evaluate` returns a `Build`; `evaluateQuote` kept for the library record and hidden screens; `PRICING_UI` switch
- [x] 2.2 Cut list, STEP, DXF, glTF, machining and cutting-plan PDF from `Build` and the profile; names from the profile; file names without quote number; unit tests updated
- [x] 2.3 Project screen: cost summary, market and channel, Create quote, Quotes tab, quote list, stored-quote mode, quote PDF item and dialog, sanity note removed; board legend from `boardUse`; build line at the foot of the inspector; Similar tab without prices
- [x] 2.4 Projects list and sidebar without quote counts; delete dialog without quotes; session and navigation without the stored-quote view
- [x] 2.5 Drawing intake review and library job footer without price; Library Calibration and price list entries hidden; profile Pricing, Markets, money fields, payment and documents, impact panel hidden
- [x] 2.6 Unused keys removed and tooltips reworded in en, fr, de and it
- [x] 2.7 Typecheck and tests; checked in the running app: no price, market, channel or quote on the project screen, menus, palette, profile and settings; exports produce files; light and dark, EN and FR, 960 and 1280
- [x] 2.8 Commit: `feat(desktop): pricing out of the interface, exports from the engine build`

## 3. Design system

- [ ] 3.1 DESIGN.md: project screen without the cost summary, the build line, pricing hidden
- [ ] 3.2 Commit: `docs(desktop): project screen without pricing in DESIGN.md`
