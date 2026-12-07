import * as BrowserHost from "effect/ui/html/BrowserHost";
import { expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { documentAttributes } from "@elmeragroup/fuse/theme";

import { mountEffect } from "../../../packages/fuse-effect/test/mount.ts";
import { ParityPage } from "../src/page";
import "../src/standalone.css";
import { stampDocumentPerTest } from "./document-stamp";

// Unit under test: the page's theme and density pickers. Oracle: React Fuse's `documentAttributes`, what a Fuse host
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
    BrowserHost.mount(ParityPage, { theme: "neutral-fkas-private", density: "dense" }, container, { key })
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
