import tailwindcss from "@tailwindcss/postcss";
import { fileURLToPath } from "node:url";
import { defineConfig, runnerImport } from "vite";
import type { Plugin } from "vite";

import type * as DocumentTheme from "./src/document-theme.ts";

const DOCUMENT_THEME = fileURLToPath(new URL("src/document-theme.ts", import.meta.url));

/**
 * Reads the attributes for the page's default theme and density through Vite's module runner,
 * because the theme catalog `src/document-theme.ts` imports uses extensionless specifiers that
 * Node's own loader does not resolve.
 */
const loadStamp = async (): Promise<string> => {
  const { module } = await runnerImport<typeof DocumentTheme>(DOCUMENT_THEME, { configFile: false });
  const { theme, density } = module.PAGE_DEFAULTS;
  const attributes = module.documentAttributesOf(theme, density);
  if (attributes === undefined) throw new Error(`The page's default theme ${theme} is not a legal theme`);
  return Object.entries(attributes)
    .map(([name, value]) => ` ${name}="${value}"`)
    .join("");
};

/**
 * Writes the page's default theme and density attributes on `<html>` in the served and built
 * `index.html`, as a Fuse host renders `documentAttributes` into its first-paint HTML. It loads the
 * attributes on the first request and reuses them after, so the dev server starts one module
 * runner, not one per request. A change to `PAGE_DEFAULTS` reaches `<html>` only after the dev
 * server restarts.
 */
const stampDocument = (): Plugin => {
  let stamp: Promise<string> | undefined;
  return {
    name: "fuse-parity:stamp-document",
    transformIndexHtml: {
      order: "pre",
      handler: async (html) => {
        stamp ??= loadStamp();
        const attributes = await stamp;
        return html.replace(/<html\b/, (tag) => `${tag}${attributes}`);
      },
    },
  };
};

// The Tailwind-source path compiles `src/tailwind.css` through Tailwind's PostCSS plugin. The
// standalone path's `src/standalone.css` imports Fuse's and fuse-effect's prebuilt sheets, which have
// nothing left to compile.
export default defineConfig({
  css: { postcss: { plugins: [tailwindcss()] } },
  plugins: [stampDocument()],
});
