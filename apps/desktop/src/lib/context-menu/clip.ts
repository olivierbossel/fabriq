import type { Clip } from "@timbr/engine";

/** What was copied in Design, until Fabriq closes: it pastes in any unit and project. */
let held: Clip | null = null;

export const clip = {
  get: () => held,
  set: (c: Clip) => {
    held = c;
  },
};
