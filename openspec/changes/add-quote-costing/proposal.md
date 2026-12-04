# Proposal

## Why

A parts list only becomes a quote once it is costed with the workshop's real numbers and turned into a price for a market. The price must be coherent (no unexplained jumps, never cheaper when larger) and precise (cost close to the real cost of production), and the same result must be reproducible later. This change adds that on top of the parts list from `add-engine-core`, so that the core flow "description → parts list → quote" works end to end.

## What Changes

- **Costing** from the parts and hardware lists, with these line types:
  - **Board material:** net area plus waste, or whole sheets for boards flagged that way, with the estimated sheet count.
  - **Edge banding:** metres per band plus the number of banded edges.
  - **Machine time:** per machine from its time factors (per part, per metre, per operation) × hourly rate.
  - **Hardware:** unit price × quantity, plus mounting time charged on the assembly machine.
  - **Fixed costs:** per order and per cabinet.

  Every line traces back to the parts or hardware it comes from.
- **Weight** estimate from board density.
- **Pricing:**
  - net price = cost × channel coefficient (for example B2C, pro);
  - conversion to the market currency with the profile's explicit rate;
  - VAT at the market rate;
  - gross rounded to the market step (CHF 0.05, EUR 0.01).
- **Quote snapshot:** a single immutable result object with the design, resolved design, parts, hardware, messages, cost lines, price, market, channel, profile id/version, engine version and creation timestamp.
- **Coherence guarantees,** enforced by property tests: determinism, monotonic price with size and with added elements, and no price for non-manufacturable designs.

## Non-goals

- Delivery and installation pricing, discounts, promotions, eco-tax, instalments.
- Quote PDF, Swiss QR-bill, storing and listing quotes: later changes.
- Optimised nesting. Sheet count here is an area-based estimate; PackingSolver comes in a nesting change.
- Calibration UI. Calibration against Loic's real jobs is a process step that uses this engine.

## Capabilities

### New Capabilities
- `quote-costing`: computing traceable cost lines (material, edge banding, machine time, hardware, fixed costs) and weight from a parts list and a company profile.
- `quote-pricing`: turning cost into a market price (channel coefficient, currency, VAT, rounding), producing an immutable quote snapshot, and guaranteeing price coherence.

### Modified Capabilities
_None._

## Impact

- `packages/engine`: new modules (cost, price, quote) and public API `createQuote(design, profile, { market, channel, now })`.
- Uses the pricing settings and markets already present in the company profile schema.
- Adds `fast-check` as a dev dependency for property tests.
