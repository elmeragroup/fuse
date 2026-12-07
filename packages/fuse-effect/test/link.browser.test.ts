import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertFocusRingOnKeyboardAbsentOnMouse } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import { Link } from "../src/link";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's link.browser.test.tsx: an anchor with data-slot=link, a
// hover link underlined only under the pointer, a caller class merged last over the variant's
// color, a router anchor keeping its own attributes, and the ring on keyboard focus.

const Links = Html.component({
  name: "Links",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.p.children(
      h.button.attr("type", "button").children("Before"),
      " Read ",
      Link(h).attr("href", "#help").children("the invoice help articles"),
      ", ",
      Link(h, { underline: "hover" }).attr("href", "#hover").children("Hover"),
      ", ",
      Link(h, { underline: "none" }).class("underline").attr("href", "#error").children("Failed payment"),
      ", ",
      Link(h, { element: h.a.attr("data-router-link", "") })
        .attr("href", "/invoices/1042")
        .children("Invoice 1042")
    ),
});

const mount = () => mountEffect((container, key) => BrowserHost.mount(Links, {}, container, { key }));

const link = (name: string) => page.getByRole("link", { name, exact: true });

describe("Link", () => {
  it("draws an anchor with data-slot=link, underlined at rest, and passes axe", async () => {
    const { host } = mount();
    await expect.element(link("the invoice help articles")).toHaveAttribute("data-slot", "link");
    expect(getComputedStyle(link("the invoice help articles").element()).textDecorationLine).toBe(
      "underline"
    );
    await assertNoAxeViolations(host);
  });

  it("underlines a hover link only under the pointer", async () => {
    mount();
    const hover = link("Hover");
    await expect.element(hover).toBeVisible();
    expect(getComputedStyle(hover.element()).textDecorationLine).toBe("none");
    await userEvent.hover(hover);
    expect(getComputedStyle(hover.element()).textDecorationLine).toBe("underline");
  });

  it("merges a caller class last, so it wins over the recipe's", async () => {
    mount();
    const failed = link("Failed payment");
    await expect.element(failed).toBeVisible();
    expect(getComputedStyle(failed.element()).textDecorationLine).toBe("underline");
  });

  it("keeps a router anchor's own attributes beside its slot and classes", async () => {
    mount();
    const routed = link("Invoice 1042");
    await expect.element(routed).toHaveAttribute("data-router-link", "");
    await expect.element(routed).toHaveAttribute("data-slot", "link");
    await expect.element(routed).toHaveAttribute("href", "/invoices/1042");
    expect(getComputedStyle(routed.element()).textDecorationLine).toBe("underline");
  });

  it("paints the shared self ring on keyboard focus only", async () => {
    mount();
    const help = link("the invoice help articles");
    await expect.element(help).toBeVisible();
    const before = page.getByRole("button", { name: "Before" }).element();
    const anchor = help.element();
    if (!(before instanceof HTMLElement) || !(anchor instanceof HTMLElement))
      throw new Error("Expected the button and the link");
    await assertFocusRingOnKeyboardAbsentOnMouse(before, anchor);
  });
});
