import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import type { Plugin } from "vite";

import { documentAttributes, colorSchemeScriptSource } from "@elmeragroup/fuse/theme";

import { appearance } from "./src/settings/site-appearance.ts";
const useFuseDocument: Plugin = {
  name: "site-appearance",
  transformIndexHtml: {
    order: "pre",
    async handler(html) {
      const attributes = documentAttributes(appearance);
      const bootstrap = colorSchemeScriptSource(appearance.scheme);
      const serialized = Object.entries(attributes)
        .map(([key, value]) => ` ${key}="${value}"`)
        .join("");
      const stamped = html.replace(/<html(?=[\s>])/i, `<html${serialized}`);
      return { html: stamped, tags: [{ tag: "script", injectTo: "head-prepend", children: bootstrap }] };
    },
  },
};
export default defineConfig({ plugins: [react(), useFuseDocument] });
