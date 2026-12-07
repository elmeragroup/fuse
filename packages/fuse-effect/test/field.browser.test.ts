import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Button } from "../src/button";
import { Field, FieldGroup, FieldSet } from "../src/field";
import { Input } from "../src/input";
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

const NameMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Blurred: {},
  Pressed: {},
  Mounted: {},
});

/** The consumer's own mount on the field root, which reports that it ran. */
const MarkMounted = Mount.make("Test.MarkMounted", {}, () => Effect.succeed(NameMessage.Mounted()));

/**
 * A name field that validates on blur, as React Fuse's `validationMode="onBlur"` case does, with a
 * button below it that counts its clicks.
 */
const Name = Html.component({
  name: "Name",
  model: Schema.Struct({
    value: Schema.String,
    blurred: Schema.Boolean,
    clicks: Schema.Finite,
    mounted: Schema.Boolean,
  }),
  message: NameMessage,
}).make({
  init: () => ({ value: "", blurred: false, clicks: 0, mounted: false }),
  update: {
    Typed: ($, { value }) => $.evolve({ value: () => value }),
    Blurred: ($) => $.evolve({ blurred: () => true }),
    Pressed: ($) => $.evolve({ clicks: (count) => count + 1 }),
    Mounted: ($) => $.evolve({ mounted: () => true }),
  },
  view: (h, model) =>
    h.div.children(
      Field(h, {
        props: { invalid: model.blurred && model.value.length < 3 },
        view: (field) =>
          // The consumer's own mount on the root, beside the press layout hold's.
          field.root(h.div.onMount(MarkMounted())).children(
            field.label(h.label).children("Name"),
            Input(h, {
              element: field.control(h.input.on("blur", () => NameMessage.Blurred())),
              props: { value: model.value },
              onUpdate: ({ value }) => NameMessage.Typed({ value }),
            }),
            field.error(h.div)?.children("Use at least 3 characters.")
          ),
      }),
      Button(h)
        .on("click", () => NameMessage.Pressed())
        .children(`Next ${String(model.clicks)}`),
      h.output.attr("aria-label", "Root mount").children(model.mounted ? "Ran" : "Pending")
    ),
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

  // React Fuse's field.browser.test.tsx case from #1344, the oracle for the press layout hold.
  it("keeps a press on a button below a click when the press's blur shows the field's error", async () => {
    mountEffect((container, key) => BrowserHost.mount(Name, {}, container, { key }));
    const input = page.getByRole("textbox", { name: "Name" });
    const root = input.element().closest('[data-slot="field"]');
    if (root === null) throw new Error("Expected the field root");
    // The consumer's mount on the root ran, beside the hold's.
    await expect.element(page.getByRole("status", { name: "Root mount" })).toHaveTextContent("Ran");
    await userEvent.type(input, "Al");

    // The press blurs the input, and the blur shows the error above the button before the release.
    await userEvent.click(page.getByRole("button", { name: "Next 0" }));

    await expect.element(input).toHaveAccessibleDescription("Use at least 3 characters.");
    await expect.element(page.getByRole("button", { name: "Next 1" })).toBeInTheDocument();
    // Once the click has run, the field takes its own size again.
    await expect.poll(() => root.hasAttribute("data-press-layout-hold")).toBe(false);
    const alert = page.getByRole("alert").element().getBoundingClientRect();
    expect(alert.bottom).toBeLessThanOrEqual(
      page.getByRole("button", { name: "Next 1" }).element().getBoundingClientRect().top
    );
  });
});

const BillingProps = Schema.Struct({
  disabled: Schema.Boolean,
  /** The FieldGroup's width in px. */
  width: Schema.Finite,
});

/**
 * A FieldSet named "Billing" with a description and a hint its own `aria-describedby` lists, a
 * label-variant legend beside its own, and a FieldGroup of a responsive Company field and a Tax ID
 * field.
 */
const Billing = Html.component({
  name: "Billing",
  props: BillingProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    FieldSet(h, {
      props: { disabled: h.props.disabled },
      described: true,
      view: (set) =>
        set.root(h.fieldset.attr("aria-describedby", h.id("billing-hint"))).children(
          set.legend(h.div).children("Billing"),
          h.p.attr("id", h.id("billing-hint")).children("Fields apply to this purchase."),
          set.description(h.p).children("Where invoices go."),
          FieldGroup(h.div.attr("style", `width: ${h.props.width}px`)).children(
            ["Company", "Tax ID"].map((name) =>
              Field(h, {
                key: name,
                orientation: name === "Company" ? "responsive" : "vertical",
                legend: "label",
                view: (field) =>
                  field.root(h.div).children(field.label(h.label).children(name), field.control(h.input)),
              })
            )
          )
        ),
    }),
});

const mountBilling = (props: { disabled: boolean; width: number }) =>
  mountEffect((container, key) => BrowserHost.mount(Billing, props, container, { key }));

/** The root of the field whose control is named `name`. */
const rootOf = (name: string): Element => {
  const root = page.getByRole("textbox", { name }).element().closest('[data-slot="field"]');
  if (root === null) throw new Error(`Expected the field around ${name}`);
  return root;
};

// Expectations come from React Fuse's field.browser.test.tsx: a fieldset named by its legend and
// described by the description it holds, a disabled set disabling the fields inside, the legend's
// 16/24px title at both densities, and the responsive root, vertical until its Field.Group is 28rem
// (448px) wide.
describe("FieldSet and FieldGroup", () => {
  it("names the fieldset by its legend, describes it, writes Fuse's parts, and passes axe", async () => {
    const { host } = mountBilling({ disabled: false, width: 600 });
    const set = page.getByRole("group", { name: "Billing", exact: true });
    // The consumer's own id first, then the set's description, as React Fuse's Field.Set lists them.
    await expect
      .element(set)
      .toHaveAccessibleDescription("Fields apply to this purchase. Where invoices go.");
    await expect.element(set).toHaveAttribute("data-slot", "field-set");
    const legend = page.getByText("Billing", { exact: true });
    await expect.element(legend).toHaveAttribute("data-slot", "field-legend");
    await expect.element(legend).toHaveAttribute("data-variant", "legend");
    const style = getComputedStyle(legend.element());
    expect([style.fontSize, style.lineHeight]).toEqual(["16px", "24px"]);
    expect(host.querySelector('[data-slot="field-group"]')).not.toBeNull();
    await assertNoAxeViolations(host);
  });

  it("disables every field inside a disabled set", async () => {
    mountBilling({ disabled: true, width: 600 });
    await expect.element(page.getByRole("textbox", { name: "Company" })).toBeDisabled();
    await expect.element(page.getByRole("textbox", { name: "Tax ID" })).toBeDisabled();
    expect(rootOf("Company").hasAttribute("data-disabled")).toBe(true);
  });

  it.each([
    [600, "row"],
    [400, "column"],
  ] as const)("lays a responsive field in a %dpx FieldGroup out as a %s", async (width, direction) => {
    mountBilling({ disabled: false, width });
    await expect.element(page.getByRole("textbox", { name: "Company" })).toBeInTheDocument();
    expect(rootOf("Company").getAttribute("data-orientation")).toBe("responsive");
    expect(getComputedStyle(rootOf("Company")).flexDirection).toBe(direction);
    // A vertical field beside it stays a column at any width.
    expect(getComputedStyle(rootOf("Tax ID")).flexDirection).toBe("column");
  });
});
