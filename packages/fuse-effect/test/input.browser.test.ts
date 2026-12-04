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
// whose value follows typing, and that a disabled one leaves out of its form's submission.

const NameMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.String } });

const Profile = Html.component({
  name: "Profile",
  props: Schema.Struct({ disabled: Schema.Boolean }),
  model: Schema.Struct({ name: Schema.String }),
  message: NameMessage,
}).make({
  init: () => ({ name: "Ada" }),
  update: { Updated: ($, { value }) => $.evolve({ name: value }) },
  view: (h, model) =>
    h.form.attr("aria-label", "Profile").children(
      Field(h, {
        view: (field) =>
          field.root(h.div).children(
            field.label(h.label).children("Name"),
            Input(h, {
              element: field.control(h.input),
              size: "sm",
              props: { value: model.name, disabled: h.props.disabled },
              onUpdate: ({ value }) => NameMessage.Updated({ value }),
            }).attr("name", "name")
          ),
      }),
      h.output.attr("aria-label", "Saved name").children(model.name)
    ),
});

const mount = (disabled: boolean) =>
  mountEffect((container, key) => BrowserHost.mount(Profile, { disabled }, container, { key }));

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

  it("is left out of its form's submission while disabled", async () => {
    const { host } = mount(true);
    await expect.element(page.getByRole("textbox", { name: "Name" })).toBeDisabled();
    expect(entries(host)).toEqual([]);
  });
});
