import { createRoot } from "react-dom/client";

import "@elmeragroup/fuse/styles.css";
import { LocaleProvider, ThemeProvider } from "@elmeragroup/fuse/theme";
import "@elmeragroup/fuse/themes.css";

import App from "./App.tsx";
import "./index.css";
import { siteScheme, siteTheme } from "./site-theme.ts";

const container = document.getElementById("root");
if (container === null) throw new Error("index.html has no #root element");

createRoot(container).render(
  <ThemeProvider theme={siteTheme} {...siteScheme} injectColorSchemeScript={false}>
    <LocaleProvider locale="nb-NO">
      <App />
    </LocaleProvider>
  </ThemeProvider>
);
