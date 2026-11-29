import { createRoot } from "react-dom/client";
import { LocaleProvider, ThemeProvider } from "@elmeragroup/fuse/theme";
import "@elmeragroup/fuse/styles.css";
import "@elmeragroup/fuse/themes.css";
import { appearance } from "./settings/site-appearance.ts";
import "./index.css";
import App from "./App.tsx";
const root = document.getElementById("root");
if (!root) throw new Error("Missing app root");
createRoot(root).render(
  <ThemeProvider theme={{...appearance.theme, identity: "branded"}} {...appearance.scheme}>
    <LocaleProvider locale="en-US"><App /></LocaleProvider>
  </ThemeProvider>
);
