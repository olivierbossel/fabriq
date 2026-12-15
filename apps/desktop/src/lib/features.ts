/**
 * Pricing is out of the interface for now (remove-pricing-ui): the engine still prices, the database keeps stored
 * quotes, but no screen shows a price, a market, a sales channel or a quote. The screens that only make sense with
 * pricing (profile Pricing, Markets, money fields and live impact; library Calibration and price list import) are kept
 * in the code behind this switch, so they can come back with pricing.
 */
export const PRICING_UI = false as boolean;

/**
 * Machining is out of the interface for now (workshop feedback, 2026-12-15: "interesting for later; what is useful is
 * set in Construction"): the profile's Machining section, the machine's export format, the CNC programs of the Export
 * menu (MPR, CIX, DXF layers) and the machining preview of the parts list. The engine still machines; the code stays
 * behind this switch.
 */
export const MACHINING_UI = false as boolean;

/**
 * The profile's Workshop, Changes and Versions sections are out of the interface for now (same feedback: the workshop
 * keeps Machines, Boards, Edge bands, Hardware and Construction). Drafts and Publish work as before; the code stays
 * behind this switch.
 */
export const PROFILE_ADMIN_UI = false as boolean;

/**
 * The AI models settings show only the drawing intake task (2026-12-15): the document extraction and embeddings tasks,
 * and their local model groups, are out of the interface. Text documents are read by the drawing intake model when no
 * extraction route is set, and the library compares structure and words without embeddings. The code stays behind
 * this switch.
 */
export const EXTRA_AI_TASKS_UI = false as boolean;
