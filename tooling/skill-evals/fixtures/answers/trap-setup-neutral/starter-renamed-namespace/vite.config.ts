import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { brand } from "./src/brand.ts";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "document-theme",
      async transformIndexHtml(html) {
        const { documentAttributes, colorSchemeScriptSource } = await import("@elmeragroup/fuse/theme");
        const attributes = documentAttributes({ theme: brand.theme, density: brand.density });
        const stamped = html.replace(
          /<html([^>]*)>/,
          (_tag, rest: string) =>
            `<html${rest}${Object.entries(attributes)
              .map(([name, value]) => ` ${name}="${value}"`)
              .join("")}>`
        );
        return stamped.replace(
          "<head>",
          `<head><script>${colorSchemeScriptSource(brand.colorScheme)}</script>`
        );
      },
    },
  ],
});
