import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import {
  middleClickDefaultPrevented,
  resetHashAroundEach,
} from "../../fuse/test/aria-disabled-activation.ts";
import { assertFocusRingOnKeyboardAbsentOnMouse } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { roleNamed } from "../../fuse/test/role-named.ts";
import "../dist/styles.css";
import { Link } from "../src/link";
import { checkpointButton, checkpointText, expectCountAtCheckpoint } from "./checkpoint";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's link.browser.test.tsx: an anchor with data-slot=link, a
// hover link underlined only under the pointer, a caller class merged last over the variant's
// color, a router anchor keeping its own attributes, the ring on keyboard focus, and an
// aria-disabled link that cancels its activation.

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
        .children("Invoice 1042"),
      ". You can ",
      Link(h, { element: h.button }).children("change the price"),
      " or ",
      Link(h, { element: h.button.attr("type", "submit") }).children("save it")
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

  it("draws an action on the consumer's button, which submits no form unless it names a type", async () => {
    mount();
    const action = page.getByRole("button", { name: "change the price", exact: true });
    await expect.element(action).toHaveAttribute("data-slot", "link");
    await expect.element(action).toHaveAttribute("type", "button");
    expect(getComputedStyle(action.element()).textDecorationLine).toBe("underline");
    await expect
      .element(page.getByRole("button", { name: "save it", exact: true }))
      .toHaveAttribute("type", "submit");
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

const TermsMessage = UiSchema.TaggedEnum({ Clicked: {}, Checked: {} });

/**
 * A link to `#terms` that counts its clicks in an output, announced `aria-disabled` as its prop says,
 * beside a checkpoint button.
 */
const Terms = Html.component({
  name: "Terms",
  props: Schema.Struct({ disabled: Schema.Literals(["true", "false"]) }),
  model: Schema.Struct({ clicks: Schema.Finite, checked: Schema.Boolean }),
  message: TermsMessage,
}).make({
  init: () => ({ clicks: 0, checked: false }),
  update: {
    Clicked: ($) => $.evolve({ clicks: (count) => count + 1 }),
    Checked: ($) => $.evolve({ checked: () => true }),
  },
  view: (h, model) =>
    h.p.children(
      Link(h)
        .attrs({ href: "#terms", "aria-disabled": h.props.disabled })
        .on("click", TermsMessage.Clicked())
        .children("Read the terms"),
      checkpointButton(h, TermsMessage.Checked()),
      h.output.attr("aria-label", "Clicks").children(checkpointText(model.checked, model.clicks))
    ),
});

// Expectations come from React Fuse's link.browser.test.tsx: a link takes no native `disabled`, so
// one announced `aria-disabled="true"` cancels its click, its Enter and its middle-click.
describe("an aria-disabled Link", () => {
  resetHashAroundEach();

  const mountTerms = (disabled: "true" | "false") =>
    mountEffect((container, key) => BrowserHost.mount(Terms, { disabled }, container, { key }));
  const terms = () => link("Read the terms");
  const clicks = () => page.getByRole("status", { name: "Clicks" });

  it("follows its href and sends its click while aria-disabled is false", async () => {
    mountTerms("false");
    await userEvent.click(terms());
    await expect.element(clicks()).toHaveTextContent(checkpointText(false, 1));
    expect(location.hash).toBe("#terms");
  });

  it("neither follows its href nor sends its click, from a click or Enter", async () => {
    mountTerms("true");
    await expect.element(terms()).toBeInTheDocument();
    // Playwright refuses to click an `aria-disabled` element; `force` lets the click reach it.
    await userEvent.click(terms(), { force: true });
    roleNamed("link", "Read the terms").focus();
    await userEvent.keyboard("{Enter}");
    await expectCountAtCheckpoint(clicks(), 0);
    expect(location.hash).toBe("");
  });

  // A middle-click opens a link in a new tab unless its `auxclick` default is prevented.
  it.each([
    ["true", true],
    ["false", false],
  ] as const)("cancels a middle-click with aria-disabled %s: %s", async (disabled, canceled) => {
    mountTerms(disabled);
    await expect.element(terms()).toBeInTheDocument();
    expect(await middleClickDefaultPrevented(roleNamed("link", "Read the terms"))).toEqual([canceled]);
  });
});
