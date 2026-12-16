import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it, onTestFinished } from "vitest";
import { page } from "vitest/browser";

import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Text } from "../src/text";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's text.browser.test.tsx and text-without-themes: a `<p>` with
// data-slot=text and no widget role, a span through the element, the error and success roles, the
// body type that follows document density (14/20 dense, 16/24 comfortable at the default size), and
// an explicit leading or a class that replaces the line height.

const Texts = Html.component({
  name: "Texts",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      Text(h).children("Body copy"),
      Text(h, { element: h.span }).children("Inline copy"),
      Text(h, { variant: "destructive" }).children("Failed"),
      Text(h, { variant: "success" }).children("Saved"),
      Text(h, { leading: "none" }).children("Tight copy"),
      Text(h).class("leading-loose").children("Loose copy"),
      Text(h, { weight: "bold" }).children("Capped weight")
    ),
});

const mount = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(Texts, {}, container, { key }), parent);

/** A themed scope on the page, so a role token resolves where the text sits. */
function themedScope(): HTMLElement {
  const scope = document.createElement("div");
  stampTheme(scope, fkasPrivate);
  document.body.append(scope);
  onTestFinished(() => scope.remove());
  return scope;
}

const text = (content: string) => page.getByText(content, { exact: true });

describe("Text", () => {
  it("draws a p with data-slot=text and no widget role, or the element given", async () => {
    mount();
    await expect.element(text("Body copy")).toHaveAttribute("data-slot", "text");
    expect(text("Body copy").element().tagName).toBe("P");
    expect(text("Body copy").element().getAttribute("role")).toBeNull();
    expect(text("Inline copy").element().tagName).toBe("SPAN");
    expect(text("Inline copy").element().getAttribute("data-slot")).toBe("text");
  });

  it("paints destructive in the error role and success in the success role", async () => {
    const scope = themedScope();
    mount(scope);
    await expect.element(text("Failed")).toBeVisible();
    // Oracle: the theme's role token, read on a probe in the same scope.
    const role = (name: string): string => {
      const probe = document.createElement("span");
      probe.style.color = `var(--${name})`;
      scope.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    };
    expect(role("error")).not.toBe(role("success"));
    expect(getComputedStyle(text("Failed").element()).color).toBe(role("error"));
    expect(getComputedStyle(text("Saved").element()).color).toBe(role("success"));
  });

  it("sets the body type of the document's density, with the line height replaced by an explicit leading or a class", async () => {
    mount();
    await expect.element(text("Body copy")).toBeVisible();
    const body = getComputedStyle(text("Body copy").element());
    expect([body.fontSize, body.lineHeight]).toEqual(["14px", "20px"]);
    // leading-none is 1 × 14px and leading-loose 2 × 14px.
    expect(getComputedStyle(text("Tight copy").element()).lineHeight).toBe("14px");
    expect(getComputedStyle(text("Loose copy").element()).lineHeight).toBe("28px");
    expect(getComputedStyle(text("Capped weight").element()).fontWeight).toBe("500");

    document.documentElement.setAttribute("data-density", "comfortable");
    onTestFinished(() => document.documentElement.removeAttribute("data-density"));
    const comfortable = getComputedStyle(text("Body copy").element());
    expect([comfortable.fontSize, comfortable.lineHeight]).toEqual(["16px", "24px"]);
  });
});
