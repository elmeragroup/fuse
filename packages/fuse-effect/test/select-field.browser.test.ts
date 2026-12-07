import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { describedTextsFor } from "../../fuse/test/described-texts.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { FieldSet } from "../src/field";
import { LocaleProvider } from "../src/locale-provider";
import { SelectField } from "../src/select-field";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's select-field.browser.test.tsx: the label names the trigger,
// the error and then the description describe it, the error lies above the description, the
// trigger fills the field, `invalid` marks the trigger, a required field left empty words the
// missing choice in the locale, a disabled field disables the trigger and submits nothing, a
// read-only one opens, keeps its value and submits it, `form` names the form it submits with, the
// trigger takes the attributes given for it, and a pick changes the controlled value.
// React Fuse's Form errors under `name` have no counterpart, as Fuse's FieldFrame records.

const PLANS = [
  { value: "basic", label: "Basic" },
  { value: "pro", label: "Pro" },
  { value: "team", label: "Team" },
] as const;

/** The width of the host the field fills. */
const HOST_WIDTH = 320;

const PlanProps = Schema.Struct({
  label: Schema.NullOr(Schema.String),
  value: Schema.NullOr(Schema.String),
  description: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
  invalid: Schema.Boolean,
  required: Schema.Boolean,
  disabled: Schema.Boolean,
  fieldDisabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  form: Schema.NullOr(Schema.String),
  provider: Schema.Boolean,
  /** Whether a cast hands the field `multiple: true`, which its type rejects. */
  castMultiple: Schema.Boolean,
});

type PlanOptions = typeof PlanProps.Type;

const DEFAULTS: PlanOptions = {
  label: "Plan",
  value: null,
  description: null,
  error: null,
  invalid: false,
  required: false,
  disabled: false,
  fieldDisabled: false,
  readOnly: false,
  form: null,
  provider: false,
  castMultiple: false,
};

const PlanMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Picked: { value: Schema.NullOr(Schema.String) },
});

/**
 * A Fuse SelectField over three plans, named "plan", inside a FieldSet in a form named "Order",
 * whose open state and value live in the model, with the value printed in an `<output>`.
 */
const Plan = Html.component({
  name: "PlanFieldFixture",
  props: PlanProps,
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.NullOr(Schema.String) }),
  message: PlanMessage,
}).make({
  init: ({ props }) => ({ open: false, value: props.value }),
  update: {
    Requested: ($, { open }) => $.evolve({ open }),
    Picked: ($, { value }) => $.evolve({ value }),
  },
  view: (h, model) => {
    const p = h.props;
    const props = {
      open: model.open,
      value: model.value,
      items: PLANS,
      placeholder: "Choose a plan",
      name: "plan",
      form: p.form ?? undefined,
      required: p.required,
      disabled: p.disabled,
      readOnly: p.readOnly,
    };
    const field = SelectField(h, {
      // SAFETY: the cast stands in for props built for the kit, which the field's type rejects.
      props: p.castMultiple ? ({ ...props, multiple: true } as never) : props,
      onEmit: {
        RequestedOpen: () => PlanMessage.Requested({ open: true }),
        RequestedClose: () => PlanMessage.Requested({ open: false }),
        Picked: ({ value }) => PlanMessage.Picked({ value: Predicate.isString(value) ? value : null }),
        Settled: () => undefined,
      },
      label: p.label ?? undefined,
      description: p.description ?? undefined,
      errorMessage: p.error ?? undefined,
      invalid: p.invalid,
      trigger:
        p.label === null
          ? h.button.attrs({ "aria-label": "Unlabelled plan", "data-testid": "plan" })
          : h.button.attrs({ "data-testid": "plan" }),
    });
    const set = FieldSet(h, {
      props: { disabled: p.fieldDisabled ? true : undefined },
      view: (parts) => parts.root(h.fieldset).children(parts.legend(h.div).children("Order lines"), field),
    });
    const body = h.div.children(
      h.form
        .attrs({ "aria-label": "Order", id: "order" })
        .on("submit", () => undefined, { preventDefault: true })
        .children(p.form === null ? set : null),
      p.form === null ? null : set,
      h.output.children(String(model.value))
    );
    return p.provider ? LocaleProvider(h, { props: { locale: "nb-NO" }, view: () => body }) : body;
  },
});

const mountPlan = (options: Partial<PlanOptions> = {}) =>
  mountEffect((container, key) => BrowserHost.mount(Plan, { ...DEFAULTS, ...options }, container, { key }));

function trigger(name = "Plan"): HTMLElement {
  const element = page.getByRole("combobox", { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) throw new Error("Expected the trigger");
  return element;
}

function formData(): FormData {
  const form = page.getByRole("form", { name: "Order" }).element();
  if (!(form instanceof HTMLFormElement)) throw new Error("Expected the form");
  return new FormData(form);
}

async function choose(option: string) {
  await userEvent.click(page.getByRole("combobox", { name: "Plan" }));
  await userEvent.click(page.getByRole("option", { name: option, exact: true }));
  await expect.poll(() => page.getByRole("listbox").query()).toBeNull();
}

describe("SelectField", () => {
  it("names the trigger from its label and describes it with its description and its error", async () => {
    const { host } = mountPlan({
      description: "You can change plan later.",
      error: "Pick a plan.",
      invalid: true,
    });
    await expect.element(page.getByRole("combobox", { name: "Plan" })).toBeInTheDocument();
    // The kit's Field lists the description first, where React Fuse lists the error first.
    expect(describedTextsFor(trigger())).toEqual(["You can change plan later.", "Pick a plan."]);
    expect(trigger().textContent).toMatch(/^Choose a plan/);
    const label = page.getByText("Plan", { exact: true }).element();
    expect(label.getAttribute("data-slot")).toBe("field-label");
    await assertNoAxeViolations(host);
  });

  it("lays the error out ahead of the description and lets the trigger fill the field", async () => {
    const { host } = mountPlan({
      description: "You can change plan later.",
      error: "Pick a plan.",
      invalid: true,
    });
    host.style.width = `${String(HOST_WIDTH)}px`;
    await expect.element(page.getByRole("combobox", { name: "Plan" })).toBeInTheDocument();
    const error = page.getByText("Pick a plan.", { exact: true }).element();
    const description = page.getByText("You can change plan later.", { exact: true }).element();
    expect(error.getBoundingClientRect().bottom).toBeLessThanOrEqual(description.getBoundingClientRect().top);
    // The fieldset's border and padding sit between the host and the field.
    const field = host.querySelector('[data-slot="field"]');
    if (field === null) throw new Error("Expected the field");
    expect(field.getBoundingClientRect().width).toBeGreaterThan(HOST_WIDTH / 2);
    expect(trigger().getBoundingClientRect().width).toBe(field.getBoundingClientRect().width);
  });

  it("marks the trigger invalid and gives it the invalid look", async () => {
    mountPlan({ invalid: true });
    await expect
      .element(page.getByRole("combobox", { name: "Plan" }))
      .toHaveAttribute("aria-invalid", "true");
    expect(trigger()).toHaveAttribute("data-invalid");
    expect(page.getByRole("alert").query()).toBeNull();
  });

  it("words an empty required choice in the locale, and in the nearest provider's", async () => {
    const { stop } = mountPlan({ required: true, invalid: true });
    await expect.element(page.getByRole("alert")).toHaveTextContent("Choose an option.");
    expect(describedTextsFor(trigger())).toEqual(["Choose an option."]);
    await stop();
    mountPlan({ required: true, invalid: true, provider: true });
    await expect.element(page.getByRole("alert")).toHaveTextContent("Velg et alternativ.");
  });

  it("reads an empty string as no choice, as the kit does, so a required field words it as missing", async () => {
    mountPlan({ required: true, invalid: true, value: "" });
    await expect.element(page.getByRole("alert")).toHaveTextContent("Choose an option.");
  });

  it("disables the trigger and the submitted value, from its own prop and from a disabled FieldSet", async () => {
    const { stop } = mountPlan({ disabled: true, value: "pro" });
    await expect.element(page.getByRole("combobox", { name: "Plan" })).toHaveAttribute("data-disabled");
    expect(formData().getAll("plan")).toEqual([]);
    await stop();
    mountPlan({ fieldDisabled: true, value: "pro" });
    await expect.element(page.getByRole("combobox", { name: "Plan" })).toHaveAttribute("data-disabled");
    expect(formData().getAll("plan")).toEqual([]);
  });

  // The popup's positioner stays in the Field root, whose rule widens every child to the full width,
  // so a field away from the viewport's start had its popup shifted to the viewport's edge.
  it("opens the popup over its trigger when the field sits away from the viewport's start", async () => {
    const { host } = mountPlan({ value: "pro" });
    host.style.marginInlineStart = "180px";
    host.style.width = "200px";
    await userEvent.click(trigger());
    await expect.element(page.getByRole("listbox")).toBeInTheDocument();
    const box = trigger().getBoundingClientRect();
    await expect
      .poll(() => Math.abs(page.getByRole("listbox").element().getBoundingClientRect().left - box.left))
      .toBeLessThanOrEqual(8);
  });

  it("keeps a read-only selection, focusable, labelled and submitted", async () => {
    mountPlan({ readOnly: true, value: "pro" });
    await expect
      .element(page.getByRole("combobox", { name: "Plan" }))
      .toHaveAttribute("aria-readonly", "true");
    expect(trigger()).not.toHaveAttribute("data-disabled");
    await userEvent.click(trigger());
    await userEvent.click(page.getByRole("option", { name: "Team", exact: true }));
    expect(trigger().textContent).toMatch(/^Pro/);
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => page.getByRole("listbox").query()).toBeNull();
    await expect.element(page.getByRole("combobox", { name: "Plan" })).toHaveFocus();
    expect(formData().getAll("plan")).toEqual(["pro"]);
  });

  it("submits with the form its form prop names", async () => {
    mountPlan({ form: "order", value: "pro" });
    await expect.element(page.getByRole("combobox", { name: "Plan" })).toBeInTheDocument();
    expect(formData().getAll("plan")).toEqual(["pro"]);
  });

  it("draws the trigger on the builder given for it, with its attributes", async () => {
    mountPlan();
    await expect.element(page.getByRole("combobox", { name: "Plan" })).toHaveAttribute("data-testid", "plan");
  });

  it("names a trigger without a label by the aria-label on its builder, pointing at no label", async () => {
    const { host } = mountPlan({ label: null });
    await expect.element(page.getByRole("combobox", { name: "Unlabelled plan" })).toBeInTheDocument();
    expect(host.querySelector('[data-slot="field-label"]')).toBeNull();
    // Every id the trigger and the open listbox point at is drawn in the page.
    await userEvent.click(trigger("Unlabelled plan"));
    const listbox = page.getByRole("listbox");
    await expect.element(listbox).toBeInTheDocument();
    for (const element of [trigger("Unlabelled plan"), listbox.element()]) {
      for (const attribute of ["aria-labelledby", "aria-describedby", "aria-controls"]) {
        for (const id of (element.getAttribute(attribute) ?? "")
          .split(/\s+/)
          .filter((token) => token !== "")) {
          expect(document.getElementById(id), `${attribute} ${id}`).not.toBeNull();
        }
      }
    }
    await assertNoAxeViolations(host);
  });

  it("names the open listbox by the field's label", async () => {
    mountPlan();
    await userEvent.click(trigger());
    await expect.element(page.getByRole("listbox", { name: "Plan" })).toBeInTheDocument();
  });

  it("sends the chosen value and follows the controlled value", async () => {
    mountPlan({ value: "basic" });
    await expect.poll(() => trigger().textContent).toMatch(/^Basic/);
    await choose("Pro");
    expect(trigger().textContent).toMatch(/^Pro/);
    await expect.element(page.getByRole("status")).toHaveTextContent("pro");
    expect(formData().getAll("plan")).toEqual(["pro"]);
  });

  it("picks one value and closes when a cast hands it `multiple`", async () => {
    mountPlan({ value: "basic", castMultiple: true });
    await choose("Pro");
    await expect.element(page.getByRole("status")).toHaveTextContent("pro");
    expect(formData().getAll("plan")).toEqual(["pro"]);
  });

  it("keeps the field focused while focus moves from the trigger to an option, and clears it when focus leaves", async () => {
    const { host } = mountPlan();
    const field = host.querySelector('[data-slot="field"]');
    expect(field?.hasAttribute("data-focused")).toBe(false);
    trigger().focus();
    await expect.poll(() => field?.hasAttribute("data-focused")).toBe(true);
    await userEvent.keyboard("{ArrowDown}");
    const listbox = page.getByRole("listbox");
    await expect.element(listbox).toBeInTheDocument();
    await expect.poll(() => listbox.element().contains(document.activeElement)).toBe(true);
    expect(field?.hasAttribute("data-focused")).toBe(true);
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => page.getByRole("listbox").query()).toBeNull();
    expect(document.activeElement).toBe(trigger());
    trigger().blur();
    await expect.poll(() => field?.hasAttribute("data-focused")).toBe(false);
  });
});
