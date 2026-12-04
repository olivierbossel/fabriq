// Dictionaries, the provider and the hook live in separate modules so the provider stays a Fast Refresh boundary.
export { initialLocale, intlOf, LOCALES, loadMessages, type Locale, type Messages } from "./locales";
export { useI18n, type I18nState } from "./use-i18n";
export { I18nProvider } from "./I18nProvider";
