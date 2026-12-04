import fc from "fast-check";

/**
 * Property tests run in two modes.
 *
 * - Regular (`pnpm test`): a fixed seed, so every run checks the same generated cases, takes the same time and cannot
 *   fail by chance under parallel load. The runs per property are the ones each test asks for.
 * - Thorough (`pnpm --filter @timbr/engine test:thorough`, `TIMBR_THOROUGH=1`): a new random seed on every run (fast-check
 *   prints it with any counterexample, to replay with `seed`) and five times the runs, to keep exploring new cases.
 *   Run it before a release and after changing the engine's derivation, layout, nesting or pricing.
 */
export const THOROUGH = process.env.TIMBR_THOROUGH === "1";

/** The fixed seed of the regular suite. */
export const SEED = 20261204;

/** fast-check parameters for a property asked to check `numRuns` cases in the regular suite (the seed is global: setup.ts). */
export const runs = (numRuns: number): fc.Parameters<unknown> => ({ numRuns: THOROUGH ? numRuns * 5 : numRuns });

/**
 * Time limit for one property test: the heaviest ones take about 2.5 s alone on a laptop, so 30 s leaves room for a
 * loaded machine running every package's tests at once; thorough runs get ten minutes.
 */
export const PROPERTY_TIMEOUT = THOROUGH ? 600_000 : 30_000;
