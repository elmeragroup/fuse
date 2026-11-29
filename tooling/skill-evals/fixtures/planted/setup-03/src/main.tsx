import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@elmeragroup/fuse/theme";
import "@elmeragroup/fuse/themes.css";
import "@elmeragroup/fuse/styles.css";

import { appearance, scheme } from "../settings/appearance.ts";
import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <ThemeProvider theme={appearance.theme} {...scheme}>
    <App />
  </ThemeProvider>
);
