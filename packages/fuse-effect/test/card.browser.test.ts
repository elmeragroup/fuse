import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import { resetHashAroundEach } from "../../fuse/test/aria-disabled-activation.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { cssVarColor } from "../../fuse/test/css-var-color.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Card } from "../src/card";
import { checkpointButton, checkpointText, expectCountAtCheckpoint } from "./checkpoint";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's card.browser.test.tsx: the title a heading of the level drawn,
// in larger type than the description, a divider under the header above the first section, a section
// button that does not submit its form, a disabled one with the not-allowed cursor, a link section
// with no button type, and an aria-disabled link section that cancels its activation.

const CardMessage = UiSchema.TaggedEnum({ Submitted: {}, Clicked: {}, Checked: {} });

const CardsProps = Schema.Struct({ termsDisabled: Schema.Literals(["true", "false"]) });

/**
 * An "Order" card with a header, two sections, a section button and a link section in a form, and a
 * second card titled at level 2. The form's submits and the link's clicks count in outputs, beside a
 * checkpoint button.
 */
const Cards = Html.component({
  name: "Cards",
  props: CardsProps,
  model: Schema.Struct({ submits: Schema.Finite, clicks: Schema.Finite, checked: Schema.Boolean }),
  message: CardMessage,
}).make({
  init: () => ({ submits: 0, clicks: 0, checked: false }),
  update: {
    Submitted: ($) => $.evolve({ submits: (count) => count + 1 }),
    Clicked: ($) => $.evolve({ clicks: (count) => count + 1 }),
    Checked: ($) => $.evolve({ checked: () => true }),
  },
  view: (h, model) =>
    h.div.children(
      h.form.on("submit", CardMessage.Submitted(), { preventDefault: "always" }).children(
        Card.Root(h)
          .attrs({ role: "group", "aria-label": "Order" })
          .children(
            Card.Header(h)
              .attrs({ role: "group", "aria-label": "Header" })
              .children(
                Card.Title(h).children("March usage"),
                Card.Description(h).children("Estimated consumption.")
              ),
            Card.Section(h).attrs({ role: "group", "aria-label": "First" }).children("First"),
            Card.SectionButton(h).children("Change plan"),
            Card.SectionButton(h).attr("disabled", "").children("Unavailable"),
            Card.SectionButton(h, {
              element: h.a
                .attrs({ href: "#terms", "aria-disabled": h.props.termsDisabled })
                .on("click", CardMessage.Clicked()),
            }).children("Read the terms")
          )
      ),
      Card.Root(h).children(
        Card.Header(h).children(Card.Title(h, { element: h.h2 }).children("April usage"))
      ),
      h.output.attr("aria-label", "Submits").children(String(model.submits)),
      checkpointButton(h, CardMessage.Checked()),
      h.output.attr("aria-label", "Clicks").children(checkpointText(model.checked, model.clicks))
    ),
});

/** Mounts the cards in a scope themed fkas/private, so role tokens resolve. */
function mountCards(termsDisabled: "true" | "false" = "false") {
  const scope = document.createElement("div");
  stampTheme(scope, fkasPrivate);
  document.body.append(scope);
  onTestFinished(() => scope.remove());
  return mountEffect(
    (container, key) => BrowserHost.mount(Cards, { termsDisabled }, container, { key }),
    scope
  );
}

function element(locator: { element: () => Element }): HTMLElement {
  const found = locator.element();
  if (!(found instanceof HTMLElement)) throw new Error("Expected an HTML element");
  return found;
}

const named = (role: Parameters<typeof page.getByRole>[0], name: string) =>
  element(page.getByRole(role, { name, exact: true }));
const output = (name: string) => page.getByRole("status", { name });

describe("Card", () => {
  it("draws the title as the heading level drawn, larger than the description, and passes axe", async () => {
    const { host } = mountCards();
    await expect.element(page.getByRole("heading", { name: "April usage", level: 2 })).toBeInTheDocument();
    const title = element(page.getByRole("heading", { name: "March usage", level: 3 }));
    expect(title.getAttribute("data-slot")).toBe("card-title");
    const description = element(page.getByText("Estimated consumption."));
    expect(Number.parseFloat(getComputedStyle(title).fontSize)).toBeGreaterThan(
      Number.parseFloat(getComputedStyle(description).fontSize)
    );
    await assertNoAxeViolations(host);
  });

  it("runs a divider under the header above the first section", async () => {
    mountCards();
    await expect.element(page.getByRole("group", { name: "First" })).toBeInTheDocument();
    const first = named("group", "First");
    expect(getComputedStyle(first).borderTopWidth).toBe("1px");
    expect(getComputedStyle(first).borderTopColor).toBe(cssVarColor(first, "--border"));
    expect(first.getBoundingClientRect().top).toBe(named("group", "Header").getBoundingClientRect().bottom);
  });

  it("does not submit the form a section button sits in", async () => {
    mountCards();
    const button = page.getByRole("button", { name: "Change plan" });
    await expect.element(button).toHaveAttribute("type", "button");
    await userEvent.click(button);
    await expect.element(output("Submits")).toHaveTextContent("0");
  });

  it("dims a disabled section button with the not-allowed cursor", async () => {
    mountCards();
    await expect.element(page.getByRole("button", { name: "Unavailable" })).toBeDisabled();
    const style = getComputedStyle(named("button", "Unavailable"));
    expect(style.cursor).toBe("not-allowed");
    expect(style.opacity).toBe("0.5");
  });
});

describe("a link section", () => {
  resetHashAroundEach();

  it("is a native link with no button type that follows its href and sends its click", async () => {
    mountCards("false");
    await expect.element(page.getByRole("link", { name: "Read the terms" })).toBeInTheDocument();
    const link = named("link", "Read the terms");
    expect(link.hasAttribute("type")).toBe(false);
    expect(getComputedStyle(link).display).toBe("block");
    await userEvent.click(link);
    await expect.element(output("Clicks")).toHaveTextContent(checkpointText(false, 1));
    expect(location.hash).toBe("#terms");
  });

  it("neither follows its href nor sends its click while aria-disabled, from a click or Enter", async () => {
    mountCards("true");
    await expect.element(page.getByRole("link", { name: "Read the terms" })).toBeInTheDocument();
    const link = named("link", "Read the terms");
    // Playwright refuses to click an `aria-disabled` element; `force` lets the click reach it.
    await userEvent.click(link, { force: true });
    link.focus();
    await userEvent.keyboard("{Enter}");
    await expectCountAtCheckpoint(output("Clicks"), 0);
    expect(location.hash).toBe("");
    expect(getComputedStyle(link).cursor).toBe("not-allowed");
  });
});
