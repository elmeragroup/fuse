import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Accordion } from "../src/accordion";
import { matchAndRunRevealTimerAfterOpen } from "./find-in-page";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's accordion.browser.test.tsx.

const FAQ = [
  { id: "shipping", question: "How long does shipping take?", answer: "Three to five working days." },
  { id: "returns", question: "Can I return an item?", answer: "Within 30 days of delivery." },
  { id: "warranty", question: "Is there a warranty?", answer: "Two years on every part." },
] as const;

const AccordionMessage = UiSchema.TaggedEnum({ Toggled: { value: Schema.Array(Schema.String) } });

const Faq = Html.component({
  name: "Faq",
  props: Schema.Struct({
    value: Schema.Array(Schema.String),
    /** What the shipping trigger draws after its label: the caret, nothing, or a custom indicator. */
    indicator: Schema.Literals(["caret", "none", "custom"]),
    hiddenUntilFound: Schema.Boolean,
  }),
  model: Schema.Struct({
    value: Schema.Array(Schema.String),
    reports: Schema.Array(Schema.Array(Schema.String)),
  }),
  message: AccordionMessage,
}).make({
  init: ({ props }) => ({ value: props.value, reports: [] }),
  update: {
    Toggled: ($, { value }) => $.evolve({ value, reports: (reports) => [...reports, value] }),
  },
  view: (h, model) =>
    h.div.children(
      Accordion(h, {
        props: { value: model.value, hiddenUntilFound: h.props.hiddenUntilFound },
        onEmit: { Toggled: ({ value }) => AccordionMessage.Toggled({ value }) },
        view: (accordion) =>
          accordion.root(h.div).children(
            FAQ.map((entry) =>
              accordion.item(h, {
                key: entry.id,
                props: { value: entry.id },
                view: (item) =>
                  item.root(h.div).children(
                    item
                      .header(h.h3)
                      .children(
                        item
                          .trigger(
                            h.button,
                            entry.id !== "shipping" || h.props.indicator === "caret"
                              ? {}
                              : { indicator: h.props.indicator === "none" ? null : "+" }
                          )
                          .children(entry.question)
                      ),
                    // The kit's two forms, children after the part and children on the element,
                    // and a consumer `forward` that wraps the panel in a grid beside an aside.
                    entry.id === "shipping"
                      ? item.panel(h.div)?.children(item.content(h.div).children(entry.answer))
                      : entry.id === "returns"
                        ? item.panel(h.div.children(item.content(h.div).children(entry.answer)))
                        : item
                            .panel(
                              h.div.forward((panel) =>
                                h.div
                                  .attr("data-wrapper", "")
                                  .children(panel, h.aside.children("See the terms"))
                              )
                            )
                            ?.children(item.content(h.div).children(entry.answer))
                  ),
              })
            )
          ),
      }),
      h.output.attr("aria-label", "Reports").children(JSON.stringify(model.reports))
    ),
});

const mount = (
  value: ReadonlyArray<string>,
  {
    indicator = "caret",
    hiddenUntilFound = false,
  }: { readonly indicator?: "caret" | "none" | "custom"; readonly hiddenUntilFound?: boolean } = {}
) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Faq, { value, indicator, hiddenUntilFound }, container, { key })
  );

const [SHIPPING, RETURNS] = FAQ;

describe("Accordion", () => {
  it("wraps each trigger in a heading, labels the open region by its trigger, and passes axe", async () => {
    const { host } = mount([SHIPPING.id]);
    const region = page.getByRole("region", { name: SHIPPING.question });
    await expect.element(region).toHaveAttribute("data-slot", "accordion-content");
    const trigger = page.getByRole("button", { name: SHIPPING.question });
    await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
    await expect.element(trigger).toHaveAttribute("aria-controls", region.element().id);
    expect(
      page.getByRole("heading", { level: 3, name: SHIPPING.question }).element().contains(trigger.element())
    ).toBe(true);
    expect(trigger.element().querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    await assertNoAxeViolations(host);
  });

  it.each(FAQ.map((entry) => entry.id))(
    "puts the %s panel's content inside the inner wrapper that holds the gap below the trigger",
    async (id) => {
      const entry = FAQ.find((candidate) => candidate.id === id);
      if (entry === undefined) throw new Error(`No entry ${id}`);
      mount([id]);
      const region = page.getByRole("region", { name: entry.question });
      await expect.element(region).toBeInTheDocument();
      // React Fuse's panel holds one inner <div>, and the content inside it. A consumer's wrapper
      // stays outside the panel.
      const nodes = [...region.element().childNodes];
      expect(nodes).toHaveLength(1);
      expect(nodes[0]?.nodeName).toBe("DIV");
      expect(nodes[0]?.textContent).toBe(entry.answer);
      if (id === "warranty") {
        const wrapper = region.element().parentElement;
        expect(wrapper?.hasAttribute("data-wrapper")).toBe(true);
        expect(wrapper?.lastElementChild?.textContent).toBe("See the terms");
      }
    }
  );

  it("toggles from click, Enter and Space, tracking aria-expanded and the region", async () => {
    mount([]);
    const trigger = page.getByRole("button", { name: SHIPPING.question });
    await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(trigger);
    await expect.element(page.getByRole("region", { name: SHIPPING.question })).toBeInTheDocument();
    await userEvent.keyboard("{Enter}");
    await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
    await userEvent.keyboard(" ");
    await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("round-trips the controlled value and reports one open item at a time", async () => {
    mount([]);
    const reports = page.getByRole("status", { name: "Reports" });
    await userEvent.click(page.getByRole("button", { name: SHIPPING.question }));
    await expect.element(page.getByRole("region", { name: SHIPPING.question })).toBeInTheDocument();
    await expect.element(reports).toHaveTextContent(JSON.stringify([[SHIPPING.id]]));
    await userEvent.click(page.getByRole("button", { name: RETURNS.question }));
    await expect.element(page.getByRole("region", { name: RETURNS.question })).toBeInTheDocument();
    await expect.element(reports).toHaveTextContent(JSON.stringify([[SHIPPING.id], [RETURNS.id]]));
    await vi.waitFor(() => {
      expect(page.getByRole("region", { name: SHIPPING.question }).query()).toBeNull();
    });
  });

  // React Fuse's `indicator={null}` draws no caret and packs the label at the start, where a
  // trigger with an indicator spreads the label and the indicator across the row.
  it("draws no indicator for `indicator: null` and packs the label at the start", async () => {
    mount([], { indicator: "none" });
    const trigger = page.getByRole("button", { name: SHIPPING.question, exact: true });
    await expect.element(trigger).toBeInTheDocument();
    expect(trigger.element().children).toHaveLength(0);
    const returns = page.getByRole("button", { name: RETURNS.question, exact: true }).element();
    expect(returns.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(getComputedStyle(returns).justifyContent).toBe("space-between");
    expect(getComputedStyle(trigger.element()).justifyContent).not.toBe("space-between");
  });

  it("draws a custom indicator in its wrapper in place of the caret, at the row's end", async () => {
    mount([], { indicator: "custom" });
    const indicator = page.getByText("+", { exact: true });
    await expect.element(indicator).toHaveAttribute("data-slot", "accordion-indicator");
    const trigger = indicator.element().closest("button");
    if (trigger === null) throw new Error("Expected the indicator inside the trigger");
    expect(trigger.lastElementChild).toBe(indicator.element());
    expect(trigger.textContent).toBe(`${SHIPPING.question}+`);
    expect(trigger.querySelector("svg")).toBeNull();
    expect(getComputedStyle(trigger).justifyContent).toBe("space-between");
  });

  // The kit's item panel is its collapsible's panel, so a found item panel stays shown as a found
  // collapsible panel does.
  it("keeps a found item panel shown when the kit's reveal timer runs after the open is drawn", async () => {
    const { host } = mount([], { hiddenUntilFound: true });
    const panel = await vi.waitFor(() => {
      const found = host.querySelector('[data-slot="accordion-content"]');
      if (!(found instanceof HTMLElement)) throw new Error("Expected the shipping panel in the page");
      return found;
    });
    expect(panel.textContent).toBe(SHIPPING.answer);
    await matchAndRunRevealTimerAfterOpen(panel);
    await expect
      .element(page.getByRole("status", { name: "Reports" }))
      .toHaveTextContent(JSON.stringify([[SHIPPING.id]]));
    expect(
      page.getByRole("button", { name: SHIPPING.question }).element().getAttribute("aria-expanded")
    ).toBe("true");
  });
});
