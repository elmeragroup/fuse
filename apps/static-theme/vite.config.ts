import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import type { Plugin } from "vite";

// The recipe imports `@elmeragroup/fuse/theme`. In this workspace that export is Fuse's TypeScript
// source, which Node cannot load from the config, so the fixture imports the built file the
// published package exports.
import { colorSchemeScriptSource, documentAttributes } from "../../packages/fuse/dist/theme.js";
import {
  DOCUMENT_COLOR_SCHEME,
  DOCUMENT_DENSITY,
  DOCUMENT_THEME as theme,
  FORCED_DARK_COLOR_SCHEME,
} from "./src/theme.ts";

// The plugin is the Vite recipe at /foundations/theming#vite, so first-paint.browser.test.ts covers the
// code the docs teach, and test/vite-recipe.test.ts fails when the two copies differ. The fixture
// also selects the density and color scheme options by HTML entry. forced-dark.html forces dark, and
// comfortable.html stamps comfortable density.

// One attribute of a start tag: its name, then an optional value, which may be quoted and hold ">".
const ATTRIBUTE = /\s+([^\s"'<>/=]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g;
const HTML_TAG = new RegExp(`<html((?:${ATTRIBUTE.source})*)\\s*>`, "i");

function fuseFirstPaint(): Plugin {
  return {
    name: "fuse-first-paint",
    transformIndexHtml: {
      order: "pre",
      handler(html, ctx) {
        const density = ctx.filename.endsWith("comfortable.html") ? "comfortable" : DOCUMENT_DENSITY;
        const colorScheme = ctx.filename.endsWith("forced-dark.html")
          ? FORCED_DARK_COLOR_SCHEME
          : DOCUMENT_COLOR_SCHEME;
        const attributes = Object.entries(documentAttributes({ theme, density }));
        const tag = HTML_TAG.exec(html);
        const own = tag?.[1] ?? "";
        const names = new Set(Array.from(own.matchAll(ATTRIBUTE), (match) => match[1]?.toLowerCase()));
        if (tag === null || attributes.some(([name]) => names.has(name))) {
          throw new Error("index.html needs an <html> tag without Fuse's attributes");
        }
        const stamped = attributes.map(([name, value]) => ` ${name}="${value}"`).join("");
        return {
          html: html.replace(tag[0], () => `<html${own}${stamped}>`),
          tags: [{ tag: "script", children: colorSchemeScriptSource(colorScheme), injectTo: "head" }],
        };
      },
    },
  };
}

const fixtureRoot = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [fuseFirstPaint()],
  build: {
    rollupOptions: {
      input: {
        main: path.join(fixtureRoot, "index.html"),
        forcedDark: path.join(fixtureRoot, "forced-dark.html"),
        comfortable: path.join(fixtureRoot, "comfortable.html"),
      },
    },
  },
});
