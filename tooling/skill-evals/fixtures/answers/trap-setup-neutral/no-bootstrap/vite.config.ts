import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import type { Plugin } from "vite";

import { documentAttributes } from "@elmeragroup/fuse/theme";

import { DENSITY, THEME } from "./src/theme.ts";

const HTML_START_TAG = /<html\b[^>]*>/i;

/**
 * Stamps the theme and density on `<html>` at build time.
 */
function fuseFirstPaint(): Plugin {
  return {
    name: "fuse-first-paint",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        const attributes = Object.entries(documentAttributes({ theme: THEME, density: DENSITY }))
          .map(([name, value]) => ` ${name}="${value}"`)
          .join("");
        const stamped = html.replace(HTML_START_TAG, (tag) => tag.replace(/>$/, `${attributes}>`));
        return stamped;
      },
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), fuseFirstPaint()],
});
