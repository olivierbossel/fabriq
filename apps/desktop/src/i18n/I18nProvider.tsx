import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { settingsApplied, settingsTouched } from "../lib/workspace/events";
import { I18nContext } from "./context";
import { initialLocale, intlOf, loadedMessages, loadMessages, STORAGE_KEY, type Locale, type Messages } from "./locales";

/**
 * The interface language. `initial` must already be loaded (`loadMessages` before the first render, see main.tsx);
 * choosing another language loads its dictionary first, then switches.
 */
export function I18nProvider({ initial, children }: { initial: Locale; children: ReactNode }) {
  const [state, setState] = useState<{ locale: Locale; messages: Messages }>(() => ({ locale: initial, messages: loadedMessages(initial)! }));
  const { locale, messages } = state;

  useEffect(() => {
    document.documentElement.lang = locale;
    settingsTouched.emit();
  }, [locale]);
  useEffect(() => settingsApplied.on(() => {
    const next = initialLocale();
    void loadMessages(next).then((m) => setState({ locale: next, messages: m }));
  }), []);

  const setLocale = useCallback((next: Locale) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* storage unavailable: the choice lasts for this session */
    }
    void loadMessages(next).then((m) => setState({ locale: next, messages: m }));
  }, []);

  const value = useMemo(() => ({ locale, intl: intlOf(locale), t: messages, setLocale }), [locale, messages, setLocale]);
  return <I18nContext.Provider value={value as never}>{children}</I18nContext.Provider>;
}
