import { LANGS } from "@/i18n";

/** getStaticPaths for a page that exists in every language. */
export const everyLang = () => LANGS.map((lang) => ({ params: { lang } }));
