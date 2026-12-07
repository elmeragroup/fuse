import { expect, it } from "vitest";
import { commands } from "vitest/browser";

import { documentAttributes } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../packages/fuse/test/theme-fixtures";
import "./browser-commands";

// Unit under test: the app as it ships, its `index.html` served by its own Vite config, which
// stamps the page's default theme and density on `<html>` and mounts both renderers under the
// Tailwind-source sheet. Oracles: React Fuse's `documentAttributes`, what a Fuse host writes into
// its first-paint HTML, and that document's own `--primary`.

const STAMP = ["data-theme-identity", "data-theme-brand", "data-theme-segment", "data-density"] as const;

it("serves the default theme's stamp, and fills both renderers' Save buttons with the document's primary", async () => {
  const { html, primary, effect, react } = await commands.servedApp();
  // The sheet gives a bare `:root` a primary of its own, so the fills alone pass without the stamp.
  const root = new DOMParser().parseFromString(html, "text/html").documentElement;
  expect(Object.fromEntries(STAMP.map((name) => [name, root.getAttribute(name)]))).toEqual(
    documentAttributes({ theme: fkasPrivate, density: "dense" })
  );
  // A missing theme resolves to transparent on every side, which would compare equal.
  expect(primary).not.toBe("rgba(0, 0, 0, 0)");
  expect(effect).toBe(primary);
  expect(react).toBe(primary);
});
