import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import type { Plugin } from "vite";

import { colorSchemeScriptSource, documentAttributes } from "@elmeragroup/fuse/theme";

import { colorScheme, density, theme } from "./src/theme.ts";

// One attribute of a start tag: its name, then an optional value, which may be quoted and hold ">".
const ATTRIBUTE = /\s+([^\s"'<>/=]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g;
const HTML_TAG = new RegExp(`<html((?:${ATTRIBUTE.source})*)\\s*>`, "i");

function fuseFirstPaint(): Plugin {
  return {
    name: "fuse-first-paint",
    transformIndexHtml: {
      order: "pre",
      handler(html) {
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
          tags: [
            {
              tag: "script",
              children: colorSchemeScriptSource({ ...colorScheme, forcedColorScheme: "light" }),
              injectTo: "head",
            },
          ],
        };
      },
    },
  };
}

export default defineConfig({ plugins: [react(), fuseFirstPaint()] });
