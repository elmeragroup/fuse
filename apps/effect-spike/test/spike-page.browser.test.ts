// @effect-diagnostics experimentalApiUsage:off -- @effect/ui and @effect/ui-kit mark every export experimental, and this spike exists to try them
import { BrowserHost } from "@effect/ui/html";
import { expect, it, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { documentAttributes } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../packages/fuse/test/theme-fixtures";
import { SpikePage } from "../src/spike-page";
import "../src/standalone.css";
import "./browser-commands";
import { stampDocumentPerTest } from "./document-stamp";
import { mountEffect } from "./effect-mount";

// Unit under test: the page's theme and density pickers, and the first-paint stamp the app's Vite
// config writes into `index.html`. Oracle: React Fuse's `documentAttributes`, what a Fuse host
// spreads on `<html>`.

stampDocumentPerTest();

function documentStamp(root: Element = document.documentElement): Record<string, string | null> {
  return Object.fromEntries(
    ["data-theme-identity", "data-theme-brand", "data-theme-segment", "data-density"].map((name) => [
      name,
      root.getAttribute(name),
    ])
  );
}

it("stamps <html> with the picked theme and density, as documentAttributes does", async () => {
  mountEffect((container, key) =>
    BrowserHost.mount(SpikePage, { theme: "neutral-fkas-private", density: "dense" }, container, { key })
  );
  await expect.element(page.getByRole("switch", { name: "Email me updates" })).toBeInTheDocument();

  const guen = { identity: "branded", brand: "guen", segment: "private" } as const;
  // Each pick is checked on its own, so a pick that stamps nothing cannot hide behind the next one.
  await userEvent.selectOptions(page.getByRole("combobox", { name: "Theme" }), "branded-guen-private");
  await vi.waitFor(() => {
    expect(documentStamp()).toEqual(documentAttributes({ theme: guen, density: "dense" }));
  });

  await userEvent.selectOptions(page.getByRole("combobox", { name: "Density" }), "comfortable");
  await vi.waitFor(() => {
    expect(documentStamp()).toEqual(documentAttributes({ theme: guen, density: "comfortable" }));
  });
});

it("serves index.html with the page's default theme and density on <html>, as documentAttributes writes them", async () => {
  const html = new DOMParser().parseFromString(await commands.servedIndexHtml(), "text/html");
  expect(documentStamp(html.documentElement)).toEqual(
    documentAttributes({ theme: fkasPrivate, density: "dense" })
  );
});
