import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { Field } from "../src/field";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's field.browser.test.tsx: the label names the control, the
// description and the shown error describe it, and an invalid field marks it invalid and shows its
// error as an alert.

const Email = Html.component({
  name: "Email",
  props: Schema.Struct({ invalid: Schema.Boolean, disabled: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Field(h, {
      props: { invalid: h.props.invalid, disabled: h.props.disabled, described: true },
      view: (field) =>
        field
          .root(h.div)
          .children(
            field.label(h.label).children("Email"),
            field.control(h.input).attr("type", "email"),
            field.description(h.p).children("For receipts."),
            field.error(h.div)?.children("Enter an email address.")
          ),
    }),
});

const mount = (props: { invalid: boolean; disabled: boolean }) =>
  mountEffect((container, key) => BrowserHost.mount(Email, props, container, { key }));

describe("Field", () => {
  it("names the control by its label and describes it, and writes Fuse's parts", async () => {
    const { host } = mount({ invalid: false, disabled: false });
    const control = page.getByRole("textbox", { name: "Email" });
    await expect.element(control).toHaveAccessibleDescription("For receipts.");
    await expect.element(control).not.toHaveAttribute("aria-invalid");
    expect(host.querySelector('[data-slot="field"]')?.getAttribute("data-orientation")).toBe("vertical");
    expect(host.querySelector('[data-slot="field-label"]')?.hasAttribute("data-field-heading")).toBe(true);
    expect(host.querySelector('[data-slot="field-description"]')).not.toBeNull();
    expect(host.querySelector('[data-slot="field-error"]')).toBeNull();
    await assertNoAxeViolations(host);
  });

  it("marks an invalid field's control invalid and shows its error as an alert that describes it", async () => {
    const { host } = mount({ invalid: true, disabled: false });
    const control = page.getByRole("textbox", { name: "Email" });
    await expect.element(control).toHaveAttribute("aria-invalid", "true");
    await expect.element(page.getByRole("alert")).toHaveTextContent("Enter an email address.");
    await expect.element(page.getByRole("alert")).toHaveAttribute("data-slot", "field-error");
    await expect.element(control).toHaveAccessibleDescription("For receipts. Enter an email address.");
    await assertNoAxeViolations(host);
  });

  it("disables its control and hides the error while disabled", async () => {
    mount({ invalid: true, disabled: true });
    await expect.element(page.getByRole("textbox", { name: "Email" })).toBeDisabled();
    expect(page.getByRole("alert").query()).toBeNull();
  });
});
