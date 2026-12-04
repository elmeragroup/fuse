import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertFocusRingOnKeyboardAbsentOnMouse } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { panelControlledBy } from "../../fuse/test/panel-transition.ts";
import "../dist/styles.css";
import { Collapsible } from "../src/collapsible";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's collapsible.browser.test.tsx: the trigger toggles the panel
// on click, Enter and Space with `aria-expanded` and `aria-controls`, the open panel follows the
// trigger in the tab order, a disabled collapsible asks nothing, the trigger paints the keyboard
// ring, and a hidden-until-found panel opens on a find-in-page match.

const DetailsProps = Schema.Struct({
  open: Schema.Boolean,
  disabled: Schema.Boolean,
  hiddenUntilFound: Schema.Boolean,
});

const DetailsMessage = UiSchema.TaggedEnum({ Toggled: { open: Schema.Boolean, reason: Schema.String } });

const Details = Html.component({
  name: "CollapsibleDetails",
  props: DetailsProps,
  model: Schema.Struct({ open: Schema.Boolean, asked: Schema.Array(Schema.String) }),
  message: DetailsMessage,
}).make({
  init: ({ props }) => ({ open: props.open, asked: [] }),
  update: {
    Toggled: ($, { open, reason }) =>
      $.evolve({ open, asked: (asked) => [...asked, `${String(open)}:${reason}`] }),
  },
  view: (h, model) =>
    h.div.children(
      h.button.attr("type", "button").children("Before"),
      Collapsible(h, {
        props: {
          open: model.open,
          disabled: h.props.disabled,
          hiddenUntilFound: h.props.hiddenUntilFound,
        },
        onEmit: {
          Toggled: ({ open, reason }) => DetailsMessage.Toggled({ open, reason }),
          Settled: () => undefined,
        },
        view: (collapsible) =>
          collapsible
            .root(h.div)
            .children(
              collapsible.trigger(h.button).children("Show details"),
              collapsible.panel(h.div)?.children(h.a.attr("href", "#window").children("Delivery window"))
            ),
      }),
      h.button.attr("type", "button").children("After"),
      h.output.attr("aria-label", "Asked").children(model.asked.join(","))
    ),
});

const DEFAULTS = { open: false, disabled: false, hiddenUntilFound: false };

const mount = (props: Partial<typeof DEFAULTS> = {}) =>
  mountEffect((container, key) => BrowserHost.mount(Details, { ...DEFAULTS, ...props }, container, { key }));

function button(name: string): HTMLElement {
  const found = page.getByRole("button", { name, exact: true }).element();
  if (!(found instanceof HTMLElement)) throw new Error(`Expected an HTML button named ${name}`);
  return found;
}

const link = page.getByRole("link", { name: "Delivery window", exact: true });

describe("Collapsible", () => {
  it("toggles the panel on click, Enter and Space, wiring aria-expanded and aria-controls", async () => {
    const { host } = mount();
    const trigger = button("Show details");
    expect(trigger.getAttribute("data-slot")).toBe("collapsible-trigger");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(link.query()).toBeNull();
    expect(panelControlledBy(trigger)).toBeNull();

    await userEvent.click(trigger);
    await vi.waitFor(() => {
      expect(trigger.getAttribute("aria-expanded")).toBe("true");
      expect(link.query()).not.toBeNull();
    });
    const panel = panelControlledBy(trigger);
    expect(panel?.getAttribute("data-slot")).toBe("collapsible-content");
    expect(panel?.contains(link.element())).toBe(true);
    expect(host.querySelector('[data-slot="collapsible"]')?.hasAttribute("data-open")).toBe(true);
    await assertNoAxeViolations(host);

    await userEvent.click(trigger);
    await vi.waitFor(() => {
      expect(trigger.getAttribute("aria-expanded")).toBe("false");
      expect(link.query()).toBeNull();
    });

    button("Before").focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(button("Show details"));
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(link.query()).not.toBeNull());
    await userEvent.keyboard(" ");
    await vi.waitFor(() => expect(link.query()).toBeNull());
    await expect
      .element(page.getByRole("status", { name: "Asked" }))
      .toHaveTextContent("true:trigger-press,false:trigger-press,true:trigger-press,false:trigger-press");
  });

  it("puts the open panel's content in the tab order right after the trigger", async () => {
    mount();
    button("Before").focus();
    await userEvent.keyboard("{Tab}");
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(button("After"));

    button("Show details").focus();
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(link.query()).not.toBeNull());
    button("Show details").focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(link.element());
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(button("After"));
  });

  it("asks nothing while disabled and marks the trigger data-disabled", async () => {
    mount({ disabled: true });
    const trigger = page.getByRole("button", { name: "Show details", exact: true });
    await expect.element(trigger).toBeDisabled();
    await expect.element(trigger).toHaveAttribute("data-disabled", "");
    await userEvent.click(trigger, { force: true });
    button("Show details").click();
    expect(button("Show details").getAttribute("aria-expanded")).toBe("false");
    expect(link.query()).toBeNull();
    await expect.element(page.getByRole("status", { name: "Asked" })).toHaveTextContent("");
  });

  it("gives the trigger the shared keyboard focus ring", async () => {
    mount();
    await assertFocusRingOnKeyboardAbsentOnMouse(button("Before"), button("Show details"));
  });

  it("keeps a hidden-until-found panel in the page and opens it on a find-in-page match", async () => {
    const { host } = mount({ hiddenUntilFound: true });
    // A panel hidden until found is out of the accessibility tree, so it is found in the page.
    const panel = await vi.waitFor(() => {
      const found = host.querySelector('[data-slot="collapsible-content"]');
      if (!(found instanceof HTMLElement)) throw new Error("Expected the panel in the page");
      return found;
    });
    expect(panel.getAttribute("hidden")).toBe("until-found");

    panel.dispatchEvent(new Event("beforematch", { bubbles: true }));
    await vi.waitFor(() => {
      expect(button("Show details").getAttribute("aria-expanded")).toBe("true");
      expect(panel.hasAttribute("hidden")).toBe(false);
    });
    await expect.element(page.getByRole("status", { name: "Asked" })).toHaveTextContent("true:find-in-page");
  });
});
