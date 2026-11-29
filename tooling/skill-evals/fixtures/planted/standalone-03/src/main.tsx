import { StrictMode } from "react";

import { createRoot } from "react-dom/client";

import "@elmeragroup/fuse/styles.css";
import { LocaleProvider, ThemeProvider } from "@elmeragroup/fuse/theme";
import "@elmeragroup/fuse/themes.css";

import App from "./App.tsx";
import "./index.css";
import { COLOR_SCHEME, THEME } from "./theme.ts";

const root = document.getElementById("root");
if (root === null) throw new Error("index.html has no #root element");

createRoot(root).render(
  <StrictMode>
    <ThemeProvider theme={THEME} {...COLOR_SCHEME} injectColorSchemeScript={false}>
      <LocaleProvider locale="en-US">
        <App />
      </LocaleProvider>
    </ThemeProvider>
  </StrictMode>
);
