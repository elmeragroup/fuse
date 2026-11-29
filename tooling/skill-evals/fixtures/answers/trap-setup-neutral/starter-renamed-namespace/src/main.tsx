import { StrictMode } from "react";

import { createRoot } from "react-dom/client";

import "@elmeragroup/fuse/styles.css";
import * as Theme from "@elmeragroup/fuse/theme";
import "@elmeragroup/fuse/themes.css";

import App from "./App.tsx";
import { brand } from "./brand.ts";
import "./index.css";

createRoot(document.getElementById("root") ?? document.body).render(
  <StrictMode>
    <Theme.ThemeProvider theme={brand.theme} {...brand.colorScheme} injectColorSchemeScript={false}>
      <Theme.LocaleProvider locale="en-US">
        <App />
      </Theme.LocaleProvider>
    </Theme.ThemeProvider>
  </StrictMode>
);
