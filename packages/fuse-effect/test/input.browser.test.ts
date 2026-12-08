import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { Field } from "../src/field";
import { Input } from "../src/input";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's input.browser.test.tsx: a textbox named by its Field label
// whose value follows typing, and that a disabled one leaves out of its form's submission. The
// numeric filter's cases come from its input.clipboard.browser.test.tsx.

const NameMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.String }, ToggledFilter: {} });

/** A Field with Fuse's Input named "Name". F2 in the input turns its numeric filter on or off. */
const Profile = Html.component({
  name: "Profile",
  props: Schema.Struct({ disabled: Schema.Boolean, numeric: Schema.Boolean }),
  model: Schema.Struct({ name: Schema.String, numeric: Schema.Boolean }),
  message: NameMessage,
}).make({
  init: ({ props }) => ({ name: props.numeric ? "" : "Ada", numeric: props.numeric }),
  update: {
    Updated: ($, { value }) => $.evolve({ name: value }),
    ToggledFilter: ($) => $.evolve({ numeric: (numeric) => !numeric }),
  },
  view: (h, model) => {
    return h.form.attr("aria-label", "Profile").children(
      Field(h, {
        view: (field) => {
          const element = field.control(
            h.input
              .attrs({ name: "name", maxlength: h.props.numeric ? "8" : undefined })
              .on("keydown", ({ key }) => (key === "F2" ? NameMessage.ToggledFilter() : undefined))
          );
          return field.root(h.div).children(
            field.label(h.label).children("Name"),
            Input(h, {
              element,
              size: "sm",
              props: { value: model.name, disabled: h.props.disabled },
              onUpdate: ({ value }) => NameMessage.Updated({ value }),
              filter: model.numeric ? "numeric" : "off",
            })
          );
        },
      }),
      h.output.attr("aria-label", "Saved name").children(model.name)
    );
  },
});

const mount = (disabled: boolean, numeric = false) =>
  mountEffect((container, key) => BrowserHost.mount(Profile, { disabled, numeric }, container, { key }));

function entries(host: Element): Array<[string, string]> {
  const form = host.querySelector("form");
  if (form === null) throw new Error("Expected the form");
  return [...new FormData(form).entries()].map(([name, value]) => [
    name,
    value instanceof File ? value.name : value,
  ]);
}

describe("Input", () => {
  it("is named by its Field label, reports each edit to the Model, and passes axe", async () => {
    const { host } = mount(false);
    const name = page.getByRole("textbox", { name: "Name" });
    await expect.element(name).toHaveValue("Ada");
    await expect.element(name).toHaveAttribute("data-slot", "input");
    await expect.element(name).toHaveAttribute("data-size", "sm");
    await userEvent.fill(name, "Grace");
    await expect.element(page.getByRole("status", { name: "Saved name" })).toHaveTextContent("Grace");
    expect(entries(host)).toEqual([["name", "Grace"]]);
    await assertNoAxeViolations(host);
  });

  it("keeps digits only under the numeric filter and counts maxLength in digits", async () => {
    mount(false, true);
    const name = page.getByRole("textbox", { name: "Name" });
    await expect.element(name).toHaveAttribute("inputmode", "numeric");
    await userEvent.type(name, "ab1");
    await expect.element(page.getByRole("status", { name: "Saved name" })).toHaveTextContent("1");
    await userEvent.fill(name, "912 34 567");
    await expect.element(name).toHaveValue("91234567");
    await expect.element(page.getByRole("status", { name: "Saved name" })).toHaveTextContent("91234567");
  });

  it("keeps the same input, its focus and its selection while the numeric filter turns on and off", async () => {
    mount(false);
    const name = page.getByRole("textbox", { name: "Name" });
    const input = name.element();
    if (!(input instanceof HTMLInputElement)) throw new Error("Expected the input");
    input.focus();
    input.setSelectionRange(1, 3);
    await userEvent.keyboard("{F2}");
    await expect.element(name).toHaveAttribute("inputmode", "numeric");
    expect(name.element()).toBe(input);
    expect(document.activeElement).toBe(input);
    expect([input.selectionStart, input.selectionEnd]).toEqual([1, 3]);
    await userEvent.keyboard("{F2}");
    await expect.element(name).not.toHaveAttribute("inputmode");
    expect(name.element()).toBe(input);
    expect(document.activeElement).toBe(input);
    expect([input.selectionStart, input.selectionEnd]).toEqual([1, 3]);
  });

  it("is left out of its form's submission while disabled", async () => {
    const { host } = mount(true);
    await expect.element(page.getByRole("textbox", { name: "Name" })).toBeDisabled();
    expect(entries(host)).toEqual([]);
  });
});
