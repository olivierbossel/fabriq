# Design

## Context

After `add-engine-core`, the engine returns a resolved design, merged parts, hardware and messages for a profile. The profile schema already holds `pricing` (cost currency, fixed costs, channel coefficients, markets). See proposal.md for motivation and the specs for the formulas.

## Goals / Non-Goals

**Goals:**
- Amounts reproducible to the cent.
- Cost lines readable by a joiner ("Saw: 8 min × 90/h").

**Non-Goals:**
- Policy features (discounts, minimum order, delivery tables). They will be modelled as decision tables in a later change.

## Decisions

- **Money as integer minor units (cents/rappen) internally**, converted to decimals only at the API boundary. *Alternative:* a decimal library. Integers are enough because the only operations are multiplication by rates and summation, and they avoid a dependency. Intermediate products are rounded half-up to the cent per line. Totals are sums of rounded lines, so lines always add up to the total.
- **Rounding steps:** line totals to 0.01, net in market currency to 0.01, gross to the market step. VAT is derived as gross − net, so the displayed amounts always add up.
- **`createQuote(design, profile, { market, channel, now })`** takes the timestamp as an argument, so the function stays pure and testable.
- **Cut length per part = length + width:** a simple proxy for shared guillotine cuts. Calibrated through the saw's per-metre factor. Replaced by real cut length when nesting lands.
- **Coherence by property tests (fast-check),** not by code that clamps prices. Generate random manufacturable cabinets from the sample profile, grow a dimension or add an element, and assert net' ≥ net. A failure means the cost model has a real discontinuity to fix or to show as an explicit line.

## Risks / Trade-offs

- [Whole-sheet charging creates genuine price jumps when the sheet count steps up] → Allowed by design (a real cost). The monotonicity tests use only area-charged boards, and whole-sheet steps are visible as their own line.
- [Placeholder profile numbers produce unrealistic prices] → Prices are only as good as the calibration. The README states that the sample profile is not calibrated, and calibration against Loic's real jobs is planned separately.
- [Exchange-rate drift between cost and market currency] → The rate is an explicit, versioned profile value. It is never fetched live.
