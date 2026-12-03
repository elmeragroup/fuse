// @effect-diagnostics unstableApiUsage:off -- effect/ui and its kit mark every export unstable, and this spike exists to try them

import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as BrowserHost from "effect/ui/html/BrowserHost";

import { PAGE_DEFAULTS } from "./document-theme";
import { SpikePage } from "./spike-page";
import "./tailwind.css";

// `<html>` already carries the defaults' attributes. `vite.config.ts` writes them into `index.html`,
// so the first paint is themed, as `documentAttributes` on `<html>` is in a Fuse host.
const container = document.getElementById("app");
if (container !== null) {
  Layer.launch(BrowserHost.mount(SpikePage, PAGE_DEFAULTS, container)).pipe(Effect.runFork);
}
