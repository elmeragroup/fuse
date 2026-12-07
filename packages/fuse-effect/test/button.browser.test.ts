import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { Button } from "../src/button";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's button.browser.test.tsx: a plain button that does not submit
// its form unless asked, and a disabled one that stays focusable but sends nothing.

const ButtonMessage = UiSchema.TaggedEnum({ Pressed: {}, Submitted: {} });

const Toolbar = Html.component({
  name: "Toolbar",
  props: Schema.Struct({ disabled: Schema.Boolean }),
  model: Schema.Struct({ presses: Schema.Finite, submits: Schema.Finite }),
  message: ButtonMessage,
}).make({
  init: () => ({ presses: 0, submits: 0 }),
  update: {
    Pressed: ($) => $.evolve({ presses: (count) => count + 1 }),
    Submitted: ($) => $.evolve({ submits: (count) => count + 1 }),
  },
  view: (h, model) =>
    h.form
      .attr("aria-label", "Order")
      .on("submit", () => ButtonMessage.Submitted(), { preventDefault: true })
      .children(
        Button(h, {
          variant: "secondary",
          size: "sm",
          props: { disabled: h.props.disabled, focusableWhenDisabled: true },
          onPress: ButtonMessage.Pressed(),
        }).children("Add"),
        h.output.attr("aria-label", "Count").children(`${String(model.presses)}/${String(model.submits)}`)
      ),
});

const mount = (disabled: boolean) =>
  mountEffect((container, key) => BrowserHost.mount(Toolbar, { disabled }, container, { key }));

describe("Button", () => {
  it("presses from click, Enter and Space without submitting its form, and passes axe", async () => {
    const { host } = mount(false);
    const add = page.getByRole("button", { name: "Add" });
    await expect.element(add).toHaveAttribute("type", "button");
    await expect.element(add).toHaveAttribute("data-slot", "button");
    await expect.element(add).toHaveAttribute("data-size", "sm");
    await userEvent.click(add);
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    await expect.element(page.getByRole("status", { name: "Count" })).toHaveTextContent("3/0");
    await assertNoAxeViolations(host);
  });

  it("stays focusable but sends nothing while disabled with focusableWhenDisabled", async () => {
    mount(true);
    const add = page.getByRole("button", { name: "Add" });
    await expect.element(add).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(add, { force: true });
    add.element().focus();
    await expect.element(add).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("status", { name: "Count" })).toHaveTextContent("0/0");
  });
});
