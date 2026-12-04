import { createElement } from "react";

import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import { createRoot } from "react-dom/client";

import { PAGE_DEFAULTS } from "./document-theme";
import { ParityPage } from "./page";
import { ReactSection } from "./react-section";
import "./tailwind.css";

// `<html>` already carries the defaults' attributes. `vite.config.ts` writes them into `index.html`,
// so the first paint is themed, as `documentAttributes` on `<html>` is in a Fuse host. Both
// renderers draw under that one theme and the one stylesheet `tailwind.css` compiles.
const effectRoot = document.getElementById("app");
if (effectRoot !== null) {
  Layer.launch(BrowserHost.mount(ParityPage, PAGE_DEFAULTS, effectRoot)).pipe(Effect.runFork);
}
const reactRoot = document.getElementById("react");
if (reactRoot !== null) {
  createRoot(reactRoot).render(createElement(ReactSection));
}
