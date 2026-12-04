import { createContext } from "react";
import type { Messages } from "./en";

export interface I18n {
  locale: string;
  /** BCP 47 tag for Intl formatting of numbers and times in the interface language. */
  intl: string;
  t: Messages;
  setLocale: (locale: never) => void;
}

/** Kept apart from the dictionaries so editing a dictionary in development does not recreate the context. */
export const I18nContext = createContext<I18n | null>(null);
