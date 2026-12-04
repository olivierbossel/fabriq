import fc from "fast-check";
import { SEED, THOROUGH } from "./property.ts";

// Every property without its own seed uses the fixed one in the regular suite (see property.ts).
fc.configureGlobal(THOROUGH ? {} : { seed: SEED });
