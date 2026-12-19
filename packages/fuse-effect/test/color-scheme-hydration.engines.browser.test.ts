// The color-scheme layer around hydration, in Chromium and WebKit. Unit under test:
// `FuseColorScheme.layer` built in the hydration's scope with a reader of `onChange`. Oracles: React
// Fuse's rule that a provider given the first-paint script's options writes no `data-theme` of its
// own after the script's, and the hydration contract of `serveAndHydrate`, which adopts every
// server node and builds none afresh.
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import { saveFailure } from "../../fuse/test/failure-capture.ts";
import * as FuseColorScheme from "../src/color-scheme";
import { ReadersPage, STORAGE_KEY, firstPaint, resetColorSchemeDocument } from "./color-scheme-fixtures";
import { serveAndHydrate } from "./hydrate";
import { stopAll } from "./mount-core";

const PROPS = { readers: [{ label: "page", value: "dark" as const }] };

// Stops the layer before the reset, so no listener of the case's layer writes after it.
afterEach(async ({ task }) => {
  await saveFailure(task);
  await stopAll();
  resetColorSchemeDocument();
});

describe("FuseColorScheme.layer around hydration", () => {
  it("writes no data-theme after the first-paint script's, keeps the server's elements, then sends the reader its first state", async () => {
    localStorage.setItem(STORAGE_KEY, "dark");
    firstPaint();
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    const writes: Array<string | null> = [];
    const observer = new MutationObserver((records) => {
      for (const record of records) writes.push(record.oldValue);
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
      attributeOldValue: true,
    });
    try {
      const { html, rebuilt } = await serveAndHydrate(
        (key) => HtmlServer.renderToHtml(ReadersPage, PROPS, { key }),
        // The layer is built in the hydration's scope, so it lives until the test unmounts the app.
        (container, state) =>
          Effect.gen(function* () {
            const context = yield* Layer.build(FuseColorScheme.layer());
            return yield* HtmlHydrate.hydrateEffect(ReadersPage, PROPS, container, state).pipe(
              Effect.provide(context)
            );
          })
      );

      const served = new DOMParser().parseFromString(html, "text/html");
      const servedText = (name: string) => served.querySelector(`[aria-label="${name}"]`)?.textContent;
      expect(servedText("page scheme")).toBe("system/pending");
      expect(servedText("page history")).toBe("");
      expect(rebuilt()).toEqual([]);
      await expect
        .element(page.getByRole("status", { name: "page scheme", exact: true }))
        .toHaveTextContent("dark/dark");
      // One state, on top of the adopted server Model: none arrived before adoption and was lost.
      await expect
        .poll(() => page.getByRole("status", { name: "page history", exact: true }).element().textContent)
        .toBe("dark/dark");
      expect(rebuilt()).toEqual([]);
      expect(writes).toEqual([]);
      expect(observer.takeRecords()).toEqual([]);
    } finally {
      observer.disconnect();
    }
  });
});
