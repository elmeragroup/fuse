import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import "../dist/styles.css";
import { Span } from "../src/span";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's span.browser.test.tsx: a span with data-slot=span and no
// widget role, snug (19.25px at the default size's 14px when dense) rather than the body line
// height, truncate, and a class that wins over the recipe.

const Spans = Html.component({
  name: "Spans",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      Span(h).children("Inline note"),
      Span(h, { truncate: true }).children("Cut note"),
      Span(h, { leading: "none" }).class("leading-loose").children("Loose note")
    ),
});

const mount = () => mountEffect((container, key) => BrowserHost.mount(Spans, {}, container, { key }));

const span = (content: string) => page.getByText(content, { exact: true });

describe("Span", () => {
  it("draws a span with data-slot=span, no widget role and the snug line height", async () => {
    mount();
    await expect.element(span("Inline note")).toHaveAttribute("data-slot", "span");
    const note = span("Inline note").element();
    expect(note.tagName).toBe("SPAN");
    expect(note.getAttribute("role")).toBeNull();
    expect(getComputedStyle(note).lineHeight).toBe("19.25px");
  });

  it("adds truncate and lets a class win over the recipe", async () => {
    mount();
    await expect.element(span("Cut note")).toBeVisible();
    expect(getComputedStyle(span("Cut note").element()).textOverflow).toBe("ellipsis");
    // leading-loose is 2 × 14px.
    expect(getComputedStyle(span("Loose note").element()).lineHeight).toBe("28px");
  });
});
