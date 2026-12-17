import "@fontsource-variable/public-sans";
import "./styles.css";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { I18nProvider, initialLocale, loadMessages } from "./i18n";
import { showSplash } from "./lib/splash";
import { ThemeProvider } from "./theme";

// Over the window while the app starts under it. Not in front of the end-to-end tests, but for its own.
if (!navigator.webdriver) showSplash();

// The interface language's dictionary is loaded before the first render (the others load when chosen).
const locale = initialLocale();
void loadMessages(locale).then(() => {
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <ThemeProvider>
        <I18nProvider initial={locale}>
          <App />
        </I18nProvider>
      </ThemeProvider>
    </React.StrictMode>,
  );
});
