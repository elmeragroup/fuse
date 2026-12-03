/**
 * Unit under test: `longhandPart`, the part of an alignment shorthand's value that sets one longhand.
 * Oracle: Chromium's CSSOM, which expands a shorthand set on an element's inline style into its
 * longhands and serializes each, as `CSSStyleDeclaration.getPropertyValue` returns it.
 */
import type { Browser, Page } from "playwright";
import { chromium } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { longhandPart } from "./winning-longhand.ts";

/** The longhands each alignment shorthand sets, the `align-*` one first. */
const LONGHANDS: ReadonlyMap<string, readonly [string, string]> = new Map([
  ["place-items", ["align-items", "justify-items"]],
  ["place-self", ["align-self", "justify-self"]],
  ["place-content", ["align-content", "justify-content"]],
]);

let browser: Browser | undefined;
let page: Page | undefined;

beforeAll(async () => {
  browser = await chromium.launch();
  page = await browser.newPage();
});

afterAll(async () => {
  await browser?.close();
});

describe("longhandPart against Chromium", () => {
  it.each([
    ["place-items", "center legacy left"],
    ["place-items", "stretch legacy left"],
    ["place-items", "first baseline"],
    ["place-items", "safe center end"],
    ["place-self", "last baseline unsafe end"],
    ["place-content", "first baseline"],
    ["place-content", "space-between stretch"],
  ])("splits %s: %s into the longhands Chromium sets", async (property, value) => {
    const longhands = LONGHANDS.get(property) ?? [];
    if (page === undefined) {
      throw new Error("the suite's page is not open");
    }
    const expanded = await page.evaluate(
      ([shorthand, declared, names]) => {
        const element = document.createElement("div");
        element.style.setProperty(shorthand, declared);
        return names.map((name) => element.style.getPropertyValue(name));
      },
      [property, value, longhands] as const
    );
    // Chromium takes the value: an invalid one sets no longhand.
    expect(expanded.every((each) => each !== "")).toBe(true);
    expect(longhands.map((longhand) => longhandPart(property, value, longhand))).toEqual(expanded);
  });
});
