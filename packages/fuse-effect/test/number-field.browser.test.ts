import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { FieldSet } from "../src/field";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import type { SupportedLocale } from "../src/locale-provider";
import { NumberField } from "../src/number-field";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's number-field.browser.test.tsx and
// number-field.engines.browser.test.tsx: the input named by its label and described by the field,
// the steppers named by their word and the field's name and kept out of the tab order, no group
// role, stepping and clamping to the bounds, the locale's names and formatting, the disabled and
// read-only states, the invalid look, the submitted number, and one commit per finished change.

const INCREASE_COPY = { "nb-NO": "Øk", "sv-SE": "Öka", "en-US": "Increase", "fi-FI": "Lisää" } as const;
const DECREASE_COPY = {
  "nb-NO": "Reduser",
  "sv-SE": "Minska",
  "en-US": "Decrease",
  "fi-FI": "Vähennä",
} as const;
const ROLE_DESCRIPTION_COPY = {
  "nb-NO": "Tallfelt",
  "sv-SE": "Nummerfält",
  "en-US": "Number field",
  "fi-FI": "Numerokenttä",
} as const;

const QuantityProps = Schema.Struct({
  label: Schema.NullOr(Schema.String),
  ariaLabel: Schema.NullOr(Schema.String),
  value: Schema.NullOr(Schema.Finite),
  /** Whether the model stores what `Updated` asks for. */
  accepts: Schema.Boolean,
  min: Schema.NullOr(Schema.Finite),
  max: Schema.NullOr(Schema.Finite),
  step: Schema.NullOr(Schema.Finite),
  disabled: Schema.Boolean,
  fieldDisabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  invalid: Schema.Boolean,
  error: Schema.NullOr(Schema.String),
  description: Schema.NullOr(Schema.String),
  denomination: Schema.NullOr(Schema.String),
  provider: Schema.NullOr(SupportedLocaleSchema),
  increaseLabel: Schema.NullOr(Schema.String),
  decreaseLabel: Schema.NullOr(Schema.String),
  /** Whether the view draws the kit-named steppers itself, without the `steppers` row. */
  bareSteppers: Schema.Boolean,
  labelHidden: Schema.Boolean,
  pending: Schema.Boolean,
  success: Schema.Boolean,
  required: Schema.Boolean,
  requiredMessage: Schema.NullOr(Schema.String),
});

type QuantityOptions = typeof QuantityProps.Type;

const DEFAULTS: QuantityOptions = {
  label: "Quantity",
  ariaLabel: null,
  value: 2,
  accepts: true,
  min: null,
  max: null,
  step: null,
  disabled: false,
  fieldDisabled: false,
  readOnly: false,
  invalid: false,
  error: null,
  description: null,
  denomination: null,
  provider: null,
  increaseLabel: null,
  decreaseLabel: null,
  bareSteppers: false,
  labelHidden: false,
  pending: false,
  success: false,
  required: false,
  requiredMessage: null,
};

const Change = Schema.Struct({
  kind: Schema.Literals(["updated", "committed"]),
  value: Schema.NullOr(Schema.Finite),
});

const QuantityMessage = UiSchema.TaggedEnum({
  Updated: { value: Schema.NullOr(Schema.Finite) },
  Committed: { value: Schema.NullOr(Schema.Finite) },
  SetSeven: {},
  SetLocale: {},
});

/**
 * A Fuse NumberField, which draws its own Field, in a Fuse FieldSet inside a form named "Order", whose value lives in the model,
 * with a button that sets it to 7 and the changes it reported. `undefined` stands for each optional
 * prop left out, as a wrapper forwards it.
 */
const Quantity = Html.component({
  name: "QuantityFixture",
  props: QuantityProps,
  model: Schema.Struct({
    value: Schema.NullOr(Schema.Finite),
    changes: Schema.Array(Change),
    override: Schema.Boolean,
  }),
  message: QuantityMessage,
}).make({
  init: ({ props }) => ({ value: props.value, changes: [], override: false }),
  update: {
    Updated: ($, { value }) =>
      $.evolve({
        value: (current) => ($.props.accepts ? value : current),
        changes: (changes) => [...changes, { kind: "updated" as const, value }],
      }),
    Committed: ($, { value }) =>
      $.evolve({ changes: (changes) => [...changes, { kind: "committed" as const, value }] }),
    SetSeven: ($) => $.evolve({ value: 7 }),
    SetLocale: ($) => $.evolve({ override: true }),
  },
  view: (h, model) => {
    const p = h.props;
    // The form never navigates, so Enter's implicit submission keeps the page.
    const body = h.form
      .attrs({ "aria-label": "Order", "data-override": String(model.override) })
      .on("keyup", ({ key }) => (key === "F2" ? QuantityMessage.SetLocale() : undefined))
      .on("submit", () => undefined, { preventDefault: true })
      .children(
        FieldSet(h, {
          props: { disabled: p.fieldDisabled ? true : undefined },
          view: (set) =>
            set.root(h.fieldset).children(
              set.legend(h.div).children("Order lines"),
              NumberField(h, {
                props: {
                  value: model.value,
                  locale: model.override ? "en-US" : undefined,
                  name: "qty",
                  min: p.min ?? undefined,
                  max: p.max ?? undefined,
                  step: p.step ?? undefined,
                  disabled: p.disabled,
                  readOnly: p.readOnly,
                  required: p.required,
                },
                onEmit: {
                  Updated: ({ value }) => QuantityMessage.Updated({ value }),
                  Committed: ({ value }) => QuantityMessage.Committed({ value }),
                },
                label: p.label ?? undefined,
                labelHidden: p.labelHidden,
                description: p.description ?? undefined,
                errorMessage: p.error ?? undefined,
                requiredMessage: p.requiredMessage ?? undefined,
                pending: p.pending,
                success: p.success,
                invalid: p.invalid,
                view: (parts) =>
                  parts.root(h.div).children(
                    parts.group(h.div).children(
                      parts.input(p.ariaLabel === null ? h.input : h.input.attr("aria-label", p.ariaLabel)),
                      p.denomination === null ? null : parts.denomination(h.div).children(p.denomination),
                      p.bareSteppers
                        ? h.div.children(
                            parts.decrement({ element: h.button }),
                            parts.increment({ element: h.button })
                          )
                        : parts.steppers(h.div, {
                            fieldName: p.ariaLabel ?? undefined,
                            increaseLabel: p.increaseLabel ?? undefined,
                            decreaseLabel: p.decreaseLabel ?? undefined,
                          })
                    )
                  ),
              })
            ),
        }),
        h.button.attr("type", "button").on("click", QuantityMessage.SetSeven()).children("Set to 7"),
        h.button.attr("type", "submit").children("Save"),
        h.output.attr("aria-label", "Changes").children(JSON.stringify(model.changes))
      );
    return p.provider === null
      ? body
      : LocaleProvider(h, { props: { locale: p.provider }, view: () => body });
  },
});

const mount = (options: Partial<QuantityOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Quantity, { ...DEFAULTS, ...options }, container, { key })
  );

const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });
const button = (name: string) => page.getByRole("button", { name, exact: true });

/** The changes the fixture's model holds, as it prints them. */
const changes = () =>
  Schema.decodeSync(Schema.fromJsonString(Schema.Array(Change)))(
    page.getByRole("status", { name: "Changes" }).element().textContent
  );

const groupOf = (name: string): HTMLElement => {
  const group = textbox(name).element().parentElement;
  if (group === null) throw new Error(`Expected the group around ${name}`);
  return group;
};

describe("NumberField", () => {
  it("names the input by its label, the steppers by their word and the field's name, and passes axe", async () => {
    const { host } = mount({ description: "Whole packs.", denomination: "kr" });
    const input = textbox("Quantity");
    await expect.element(input).toHaveValue("2");
    await expect.element(input).toHaveAttribute("data-focus-ring-control", "");
    await expect.element(input).toHaveAccessibleDescription("Whole packs.");
    await expect.element(button("Increase Quantity")).toHaveAttribute("data-slot", "number-field-increment");
    await expect.element(button("Decrease Quantity")).toHaveAttribute("data-slot", "number-field-decrement");
    expect(groupOf("Quantity").textContent).toContain("kr");
    expect(groupOf("Quantity").getAttribute("data-size")).toBe("default");
    await assertNoAxeViolations(host);
  });

  it("keeps the steppers out of the tab order and draws no group role around the one tab stop", async () => {
    mount();
    textbox("Quantity").element().focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(button("Set to 7").element());
    // The only group is the FieldSet around the field.
    expect(
      page
        .getByRole("group")
        .elements()
        .map((group) => group.dataset.slot)
    ).toEqual(["field-set"]);
  });

  it("describes the input's role and disables it inside a disabled FieldSet", async () => {
    mount({ fieldDisabled: true });
    await expect.element(textbox("Quantity")).toHaveAttribute("aria-roledescription", "Number field");
    await expect.element(textbox("Quantity")).toBeDisabled();
  });

  it("steps with ArrowUp and ArrowDown and goes to the bounds with End and Home, committing each key", async () => {
    mount({ value: 4, min: 0, max: 10, step: 2 });
    textbox("Quantity").element().focus();
    await userEvent.keyboard("{ArrowUp}");
    await expect.element(textbox("Quantity")).toHaveValue("6");
    await userEvent.keyboard("{ArrowDown}{End}{Home}");
    await expect.element(textbox("Quantity")).toHaveValue("0");
    expect(changes()).toEqual(
      [6, 4, 10, 0].flatMap((value) => [
        { kind: "updated", value },
        { kind: "committed", value },
      ])
    );
  });

  it("stays controlled from an empty value: only the parent moves it", async () => {
    mount({ value: null, min: 0, max: 20, accepts: false });
    await expect.element(textbox("Quantity")).toHaveValue("");
    await userEvent.click(button("Increase Quantity"));
    // The step asks for 0, which the parent does not store, so the input stays empty.
    expect(changes()[0]).toEqual({ kind: "updated", value: 0 });
    await expect.element(textbox("Quantity")).toHaveValue("");
    await userEvent.click(button("Set to 7"));
    await expect.element(textbox("Quantity")).toHaveValue("7");
  });

  it("clamps a typed value to the bounds on blur and marks the stepper at a bound unavailable", async () => {
    mount({ value: 5, min: 0, max: 10 });
    await userEvent.fill(textbox("Quantity"), "99");
    textbox("Quantity").element().blur();
    await expect.element(textbox("Quantity")).toHaveValue("10");
    await expect.element(button("Increase Quantity")).toHaveAttribute("aria-disabled", "true");
    await expect.element(button("Decrease Quantity")).not.toHaveAttribute("aria-disabled");

    await userEvent.fill(textbox("Quantity"), "-4");
    textbox("Quantity").element().blur();
    await expect.element(textbox("Quantity")).toHaveValue("0");
    await expect.element(button("Decrease Quantity")).toHaveAttribute("aria-disabled", "true");
    await expect.element(button("Increase Quantity")).not.toHaveAttribute("aria-disabled");
  });

  it.each([
    ["mounted there", 10, false],
    ["stepped there", 9, true],
  ] as const)(
    "paints a stepper at its bound, %s, with the recipe's disabled fill, and the other with none",
    async (_how, value, steps) => {
      // Unit under test: the stepper's fill. Oracle: the recipe's `disabled:bg-muted`, which Base
      // UI's natively disabled stepper takes, against the `--muted` token.
      mount({ value, min: 0, max: 10 });
      if (steps) {
        await userEvent.click(button("Increase Quantity"));
        await expect.element(textbox("Quantity")).toHaveValue("10");
      }
      const at = button("Increase Quantity").element();
      const free = button("Decrease Quantity").element();
      const group = groupOf("Quantity");
      const swatch = document.createElement("div");
      swatch.style.backgroundColor = "var(--muted)";
      group.append(swatch);
      const muted = getComputedStyle(swatch).backgroundColor;
      swatch.remove();
      await expect.poll(() => getComputedStyle(at).backgroundColor).toBe(muted);
      expect(getComputedStyle(at).cursor).toBe("not-allowed");
      expect(getComputedStyle(free).backgroundColor).toBe("rgba(0, 0, 0, 0)");
    }
  );

  it.each(["en-US", "nb-NO", "sv-SE", "fi-FI"] as const)(
    "names the steppers and describes the role in the provider's %s",
    async (locale: SupportedLocale) => {
      mount({ provider: locale });
      await expect
        .element(textbox("Quantity"))
        .toHaveAttribute("aria-roledescription", ROLE_DESCRIPTION_COPY[locale]);
      await expect.element(button(`${INCREASE_COPY[locale]} Quantity`)).toBeInTheDocument();
      await expect.element(button(`${DECREASE_COPY[locale]} Quantity`)).toBeInTheDocument();
    }
  );

  // The literals are React Fuse's own expectations for the same value.
  it.each([
    ["en-US", "1,234.5"],
    ["nb-NO", "1\u00a0234,5"],
  ] as const)("formats the number in the provider's %s", async (locale, text) => {
    mount({ provider: locale, value: 1234.5 });
    await expect.element(textbox("Quantity")).toHaveValue(text);
  });

  it("names steppers drawn without the steppers row in the provider's locale", async () => {
    mount({ provider: "sv-SE", bareSteppers: true });
    await expect.element(button("Öka")).toBeInTheDocument();
    await expect.element(button("Minska")).toBeInTheDocument();
  });

  it("shows the en-US default grouping without a provider", async () => {
    mount({ value: 1234 });
    await expect.element(textbox("Quantity")).toHaveValue("1,234");
  });

  it("lets increaseLabel and decreaseLabel override the locale's words independently", async () => {
    mount({ provider: "nb-NO", increaseLabel: "Add one" });
    await expect.element(button("Add one Quantity")).toBeInTheDocument();
    await expect.element(button("Reduser Quantity")).toBeInTheDocument();
    expect(button("Øk Quantity").query()).toBeNull();
  });

  it("names a field without a label by its aria-label, and its steppers after it", async () => {
    mount({ label: null, ariaLabel: "Infants" });
    await expect.element(textbox("Infants")).toBeInTheDocument();
    await expect.element(button("Increase Infants")).toBeInTheDocument();
    await expect.element(button("Decrease Infants")).toBeInTheDocument();
  });

  it("disables the input and the steppers", async () => {
    mount({ disabled: true });
    await expect.element(textbox("Quantity")).toBeDisabled();
    await expect.element(button("Increase Quantity")).toHaveAttribute("aria-disabled", "true");
    await expect.element(button("Decrease Quantity")).toHaveAttribute("aria-disabled", "true");
  });

  it("keeps a read-only input focusable and unchanged by the keys, and its steppers unavailable", async () => {
    mount({ readOnly: true, value: 7 });
    await expect.element(textbox("Quantity")).toHaveAttribute("readonly");
    await expect.element(button("Increase Quantity")).toHaveAttribute("aria-disabled", "true");
    await expect.element(button("Decrease Quantity")).toHaveAttribute("aria-disabled", "true");
    textbox("Quantity").element().focus();
    expect(document.activeElement).toBe(textbox("Quantity").element());
    await userEvent.keyboard("{ArrowUp}");
    await expect.element(textbox("Quantity")).toHaveValue("7");
    expect(changes()).toEqual([]);
  });

  it.each([
    ["valid", {}, null, ""],
    ["invalid", { invalid: true }, "true", ""],
    ["invalid with an error", { invalid: true, error: "Enter a quantity." }, "true", "Enter a quantity."],
  ] as const)(
    "marks a %s field and describes its input by the error",
    async (_label, options, invalid, description) => {
      mount(options);
      await expect.element(textbox("Quantity")).toHaveAccessibleDescription(description);
      expect(groupOf("Quantity").getAttribute("aria-invalid")).toBe(invalid);
      expect(page.getByRole("alert").query()?.textContent ?? "").toBe(description);
    }
  );

  it("submits the number under its name with the optional props left out", async () => {
    const { host } = mount({ value: 1234 });
    const form = host.querySelector("form");
    if (form === null) throw new Error("Expected the form");
    const submitted: Array<FormDataEntryValue | null> = [];
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      submitted.push(new FormData(form).get("qty"));
    });
    expect(document.activeElement).not.toBe(textbox("Quantity").element());
    await userEvent.click(button("Save"));
    expect(submitted).toEqual(["1234"]);
  });

  it("submits a typed fraction off the step grid from min, as step defaults to any", async () => {
    const { host } = mount({ value: 1, min: 1 });
    await userEvent.fill(textbox("Quantity"), "99.5");
    textbox("Quantity").element().blur();
    const form = host.querySelector("form");
    if (form === null) throw new Error("Expected the form");
    expect(form.checkValidity()).toBe(true);
  });
});

/** The label row: the element around the field's label. */
const labelRowOf = (name: string): HTMLElement => {
  const row = page.getByText(name, { exact: true }).element().parentElement;
  if (row === null) throw new Error(`Expected the label row around ${name}`);
  return row;
};

/** The opacity the crossfade gives each of the label row's marks, the spinner first. */
const markOpacities = (name: string) =>
  [...labelRowOf(name).querySelectorAll("svg")].map((mark) => getComputedStyle(mark).opacity);

/** Whether the element is visually hidden: one pixel, out of flow and clipped, as `sr-only` draws it. */
const visuallyHidden = (element: Element): boolean => {
  const style = getComputedStyle(element);
  return style.position === "absolute" && style.width === "1px" && style.height === "1px";
};

describe("NumberField frame", () => {
  it("draws no label row marks while idle, a decorative spinner while pending, and the check over it on success", async () => {
    const idle = mount();
    expect(labelRowOf("Quantity").querySelectorAll("svg")).toHaveLength(0);
    await idle.stop();
    const pending = mount({ pending: true });
    expect(markOpacities("Quantity")).toEqual(["1", "0"]);
    for (const mark of labelRowOf("Quantity").querySelectorAll("svg"))
      expect(mark.getAttribute("aria-hidden")).toBe("true");
    await expect.element(textbox("Quantity")).toHaveAccessibleName("Quantity");
    await pending.stop();
    mount({ pending: true, success: true });
    expect(markOpacities("Quantity")).toEqual(["0", "1"]);
  });

  it("keeps the label row for a pending field without a label", () => {
    const { host } = mount({ label: null, ariaLabel: "Infants", pending: true });
    const marks = host.querySelectorAll('[data-slot="field"] > div > div > svg');
    expect(marks).toHaveLength(2);
    expect(host.querySelector('[data-slot="field-label"]')).toBeNull();
  });

  it("hides a label visually and keeps it as the input's name", async () => {
    mount({ labelHidden: true });
    await expect.element(textbox("Quantity")).toHaveAccessibleName("Quantity");
    expect(visuallyHidden(page.getByText("Quantity", { exact: true }).element())).toBe(true);
  });

  it.each([
    ["the locale's message", { requiredMessage: null }, "Fill out this field."],
    ["requiredMessage", { requiredMessage: "Enter how many." }, "Enter how many."],
    [
      "errorMessage over requiredMessage",
      { requiredMessage: "Enter how many.", error: "Too few." },
      "Too few.",
    ],
  ] as const)("shows %s for an invalid, required, empty field", async (_label, options, message) => {
    mount({ value: null, required: true, invalid: true, ...options });
    await expect.element(page.getByRole("alert")).toHaveTextContent(message);
    await expect.element(textbox("Quantity")).toHaveAccessibleDescription(message);
  });

  it("words the missing value in the provider's locale", async () => {
    mount({ value: null, required: true, invalid: true, provider: "nb-NO" });
    await expect.element(textbox("Quantity")).toHaveAccessibleDescription("Fyll ut dette feltet.");
    expect(page.getByRole("alert").element().textContent).toBe("Fyll ut dette feltet.");
  });

  it("draws a filled, invalid field's error hidden and without the alert role when no message applies", () => {
    mount({ value: 3, required: true, invalid: true, requiredMessage: "Enter how many." });
    expect(page.getByRole("alert").query()).toBeNull();
    const errors = document.querySelectorAll('[data-slot="field-error"]');
    expect(errors).toHaveLength(1);
    expect(errors[0]?.hasAttribute("hidden")).toBe(true);
  });
});

describe("NumberField commits", () => {
  it("keeps focus and the decimal draft when an equivalent locale override is added", async () => {
    mount({ value: null });
    const field = textbox("Quantity");
    await userEvent.click(field);
    await userEvent.keyboard("12.");
    await expect.element(field).toHaveValue("12.");
    await userEvent.keyboard("{F2}");
    await expect.element(page.getByRole("form", { name: "Order" })).toHaveAttribute("data-override", "true");
    expect(field.element()).toHaveValue("12.");
    expect(field.element()).toHaveFocus();
  });

  it("drops a draft rather than reading it in a locale that arrives before blur", async () => {
    // nb-NO writes one and a half as "1,5", where en-US reads the comma as a group separator.
    mount({ provider: "nb-NO", value: null });
    const field = textbox("Quantity");
    await userEvent.click(field);
    await userEvent.keyboard("1,5");
    await userEvent.keyboard("{F2}");
    await expect.element(page.getByRole("form", { name: "Order" })).toHaveAttribute("data-override", "true");
    // The new locale remounts the input, which shows the model's value in en-US and has no focus.
    await expect.element(field).toHaveValue("1.5");
    expect(field.element()).not.toHaveFocus();
    field.element().blur();
    expect(changes().filter((change) => change.kind === "committed")).toEqual([]);
  });

  it("commits a typed value once on blur, not on each character or on Enter", async () => {
    mount({ value: null });
    await userEvent.click(textbox("Quantity"));
    await userEvent.keyboard("42{Enter}");
    expect(changes().filter((change) => change.kind === "committed")).toEqual([]);
    textbox("Quantity").element().blur();
    await expect.element(textbox("Quantity")).toHaveValue("42");
    expect(changes().filter((change) => change.kind === "committed")).toEqual([
      { kind: "committed", value: 42 },
    ]);
  });

  it("commits null when a cleared input blurs", async () => {
    mount({ value: 5 });
    await userEvent.clear(textbox("Quantity"));
    textbox("Quantity").element().blur();
    await expect.element(textbox("Quantity")).toHaveValue("");
    expect(changes().at(-1)).toEqual({ kind: "committed", value: null });
  });
});
