import { StrictMode } from "react";

import { createRoot } from "react-dom/client";

import "@elmeragroup/fuse/styles.css";
import { ThemeProvider } from "@elmeragroup/fuse/theme";
import "@elmeragroup/fuse/themes.css";

import App from "./App.tsx";
import "./index.css";
import { colorScheme, theme } from "./theme.ts";

const root = document.getElementById("root");
if (root === null) {
  throw new Error("index.html needs an element with the id root");
}

createRoot(root).render(
  <StrictMode>
    <ThemeProvider theme={theme} {...colorScheme}>
      <App />
    </ThemeProvider>
  </StrictMode>
);
