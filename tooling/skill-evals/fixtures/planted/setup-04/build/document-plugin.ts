import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ColorSchemeScript, documentAttributes } from "@elmeragroup/fuse/theme";
import type { Plugin } from "vite";

import { appearance, scheme } from "../settings/appearance.ts";

export function configureDocument(): Plugin {
  const attributes = Object.entries(documentAttributes(appearance))
    .map(([name, value]) => ` ${name}="${value}"`)
    .join("");
  const bootstrap = renderToStaticMarkup(createElement(ColorSchemeScript, scheme));

  return {
    name: "business-portal-document",
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        return html
          .replace(/<html(?=[\s>])/, () => `<html${attributes}`)
          .replace("<head>", () => `<head>
${bootstrap}`);
      },
    },
  };
}
