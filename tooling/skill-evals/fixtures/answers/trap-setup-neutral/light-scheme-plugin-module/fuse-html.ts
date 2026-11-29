import type { Plugin } from "vite";

import * as FuseTheme from "@elmeragroup/fuse/theme";

import { siteDensity, siteScheme, siteTheme } from "./src/site-theme.ts";

export function fuseHtml(): Plugin {
  return {
    name: "fuse-html",
    transformIndexHtml(html) {
      const attributes = FuseTheme.documentAttributes({ theme: siteTheme, density: siteDensity });
      const text = Object.entries(attributes)
        .map(([name, value]) => `${name}="${value}"`)
        .join(" ");
      return {
        html: html.replace("<html", `<html ${text}`),
        tags: [
          {
            tag: "script",
            children: FuseTheme.colorSchemeScriptSource(siteScheme),
            injectTo: "head-prepend",
          },
        ],
      };
    },
  };
}
