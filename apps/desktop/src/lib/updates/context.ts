import { createContext, useContext } from "react";
import type { UpdateState } from "./updater";

export interface Updates {
  /** False where the app cannot update itself (browser preview, development): show nothing about updates. */
  available: boolean;
  state: UpdateState;
  check: () => void;
  install: () => void;
}

export const UpdatesContext = createContext<Updates>({ available: false, state: { kind: "idle" }, check: () => {}, install: () => {} });

export const useUpdates = () => useContext(UpdatesContext);
