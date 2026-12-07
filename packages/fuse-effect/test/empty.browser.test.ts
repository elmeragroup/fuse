import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import { Empty } from "../src/empty";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's empty.browser.test.tsx: the title is a `<div>`, not a
// heading, the description a `<p>`, Media writes its variant, and only the outline roots draw a
// border, solid or dashed.

const States = Html.component({
  name: "States",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      Empty.Root(h).children(
        Empty.Header(h).children(
          Empty.Media(h).children("illustration"),
          Empty.Media(h, { variant: "icon" }).children("icon"),
          Empty.Title(h).children("No orders yet"),
          Empty.Description(h).children("Orders you create will show up here.")
        ),
        Empty.Content(h).children("Create order")
      ),
      Empty.Root(h, { variant: "outline" }).children("Outline"),
      Empty.Root(h, { variant: "outline-dashed" }).children("Dashed")
    ),
});

const mount = () => mountEffect((container, key) => BrowserHost.mount(States, {}, container, { key }));

const text = (content: string) => page.getByText(content, { exact: true }).element();

describe("Empty", () => {
  it("draws the title as a div, the description as a p and the content as a div, and passes axe", async () => {
    const { host } = mount();
    await expect.element(page.getByText("No orders yet", { exact: true })).toBeVisible();
    expect(text("No orders yet").tagName).toBe("DIV");
    expect(text("No orders yet").getAttribute("data-slot")).toBe("empty-title");
    expect(page.getByRole("heading").elements()).toHaveLength(0);
    expect(text("Orders you create will show up here.").tagName).toBe("P");
    expect(text("Orders you create will show up here.").getAttribute("data-slot")).toBe("empty-description");
    expect(text("Create order").getAttribute("data-slot")).toBe("empty-content");
    expect(
      text("No orders yet").closest('[data-slot="empty-header"]')?.parentElement?.getAttribute("data-slot")
    ).toBe("empty");
    await assertNoAxeViolations(host);
  });

  it("writes empty-media with its variant and skeleton part on Media", async () => {
    mount();
    await expect.element(page.getByText("icon", { exact: true })).toBeVisible();
    for (const [content, variant] of [
      ["illustration", "default"],
      ["icon", "icon"],
    ] as const) {
      expect(text(content).getAttribute("data-slot")).toBe("empty-media");
      expect(text(content).getAttribute("data-variant")).toBe(variant);
      expect(text(content).getAttribute("data-skeleton-part")).toBe("empty-media");
    }
  });

  it("puts a border on outline roots and none on default", async () => {
    mount();
    await expect.element(page.getByText("Outline", { exact: true })).toBeVisible();
    const root = text("No orders yet").closest('[data-slot="empty"]');
    if (root === null) throw new Error("Expected the root");
    expect(getComputedStyle(root).borderTopWidth).toBe("0px");
    expect(getComputedStyle(text("Outline")).borderTopStyle).toBe("solid");
    expect(getComputedStyle(text("Outline")).borderTopWidth).not.toBe("0px");
    expect(getComputedStyle(text("Dashed")).borderTopStyle).toBe("dashed");
  });
});
