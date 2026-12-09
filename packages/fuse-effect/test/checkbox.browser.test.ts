import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import * as View from "effect/ui/View";
import { describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Check as CheckGlyph } from "@elmeragroup/fuse-core/icons/phosphor/check";
import { Minus as MinusGlyph } from "@elmeragroup/fuse-core/icons/phosphor/minus";

import { assertFocusRingOnKeyboardAbsentOnMouse } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { cssVarColor } from "../../fuse/test/css-var-color.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import {
  Checkbox,
  CheckboxDescription,
  CheckboxGroup,
  CheckboxItem,
  CheckboxItemGroup,
} from "../src/checkbox";
import { Field } from "../src/field";
import { SelectionItem } from "../src/selection-item";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's checkbox.browser.test.tsx: a box named by its Field label,
// toggled by a press and Space and not by Enter, read-only and disabled boxes that ignore presses,
// the form data a box and a group submit, the Field's invalid face and error, a parent box that is
// mixed over a partial selection and cycles all and none, and a group named by its legend.

const BoxProps = Schema.Struct({
  checked: Schema.Boolean,
  indeterminate: Schema.Boolean,
  disabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  invalid: Schema.Boolean,
  required: Schema.Boolean,
  /** Whether the Field around the box is disabled. The box takes `field.disabled`, as the kit asks. */
  fieldDisabled: Schema.Boolean,
  /** Whether the indicator is a bare `View.ElementBuilder`, with none of Html's chain. */
  bareIndicator: Schema.Boolean,
  value: Schema.optional(Schema.String),
  uncheckedValue: Schema.optional(Schema.String),
});

type BoxOptions = typeof BoxProps.Type;

const BOX: BoxOptions = {
  checked: false,
  indeterminate: false,
  disabled: false,
  readOnly: false,
  invalid: false,
  required: false,
  fieldDisabled: false,
  bareIndicator: false,
};

const BoxMessage = UiSchema.TaggedEnum({ Toggled: { checked: Schema.Boolean } });

/**
 * A "Before" button, then a Fuse checkbox named "Terms" in a horizontal Field with an error while
 * invalid, in a form named "Consents". The model holds `checked`, and a toggle clears the mixed
 * state, as the kit asks.
 */
const Box = Html.component({
  name: "Box",
  props: BoxProps,
  model: Schema.Struct({ checked: Schema.Boolean, indeterminate: Schema.Boolean }),
  message: BoxMessage,
}).make({
  init: ({ props }) => ({ checked: props.checked, indeterminate: props.indeterminate }),
  update: { Toggled: ($, { checked }) => $.evolve({ checked, indeterminate: false }) },
  view: (h, model) =>
    h.form.attr("aria-label", "Consents").children(
      h.button.attr("type", "button").children("Before"),
      Field(h, {
        orientation: "horizontal",
        props: {
          invalid: h.props.invalid ? true : undefined,
          described: h.props.invalid,
          disabled: h.props.fieldDisabled ? true : undefined,
        },
        view: (field) =>
          field.root(h.div).children(
            Checkbox(h, {
              props: {
                checked: model.checked,
                indeterminate: model.indeterminate,
                disabled: h.props.disabled || field.disabled,
                readOnly: h.props.readOnly,
                required: h.props.required,
                name: "terms",
                value: h.props.value,
                uncheckedValue: h.props.uncheckedValue,
              },
              onEmit: { Toggled: ({ checked }) => BoxMessage.Toggled({ checked }) },
              view: (checkbox) =>
                checkbox
                  .root(field.control(h.button))
                  .children(
                    checkbox.indicator(
                      h.props.bareIndicator
                        ? new View.ElementBuilder<
                            never,
                            never,
                            Html.EventsOf<"span">,
                            HTMLSpanElement,
                            "span"
                          >("span")
                        : h.span
                    )
                  ),
            }),
            field.label(h.label).children("Terms"),
            field.error(h.div)?.children("Accept the terms")
          ),
      })
    ),
});

const mountBox = (options: Partial<BoxOptions> = {}, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(Box, { ...BOX, ...options }, container, { key }), parent);

function entries(host: Element): Array<[string, string]> {
  const form = host.querySelector("form");
  if (form === null) throw new Error("Expected the form");
  return [...new FormData(form).entries()].map(([name, value]) => [
    name,
    value instanceof File ? value.name : value,
  ]);
}

const terms = () => page.getByRole("checkbox", { name: "Terms", exact: true });

function element(locator: ReturnType<typeof page.getByRole>): HTMLElement {
  const found = locator.element();
  if (!(found instanceof HTMLElement)) throw new Error("Expected an HTML element");
  return found;
}

/** The `d` of each path the box's indicator draws, in order. */
const glyphPaths = (box: HTMLElement): ReadonlyArray<string | null> =>
  [...box.querySelectorAll('[data-slot="checkbox-indicator"] path')].map((path) => path.getAttribute("d"));

/** A themed scope on the page, so a role token resolves where the box sits. */
function themedScope(): HTMLElement {
  const scope = document.createElement("div");
  stampTheme(scope, fkasPrivate);
  document.body.append(scope);
  onTestFinished(() => scope.remove());
  return scope;
}

describe("Checkbox", () => {
  it("is named by its Field label, toggles on a press and Space but not Enter, submits only while checked, and passes axe", async () => {
    const { host } = mountBox();
    element(page.getByRole("button", { name: "Before" })).focus();
    await userEvent.keyboard("{Tab}");
    await expect.element(terms()).toHaveFocus();
    await expect.element(terms()).toHaveAttribute("aria-checked", "false");
    expect(entries(host)).toEqual([]);

    await userEvent.keyboard(" ");
    await expect.element(terms()).toHaveAttribute("aria-checked", "true");
    expect(entries(host)).toEqual([["terms", "on"]]);
    await userEvent.keyboard("{Enter}");
    await expect.element(terms()).toHaveAttribute("aria-checked", "true");
    await userEvent.click(terms());
    await expect.element(terms()).toHaveAttribute("aria-checked", "false");
    expect(entries(host)).toEqual([]);
    await assertNoAxeViolations(host);
  });

  // Oracle: Phosphor's Check and Minus paths in core, which React Fuse's indicator draws. Base UI
  // draws no indicator while unchecked, so an unchecked box shows no glyph.
  it("draws the Check while checked, the Minus while mixed, and no glyph while unchecked", async () => {
    mountBox({ indeterminate: true });
    await expect.element(terms()).toHaveAttribute("aria-checked", "mixed");
    expect(glyphPaths(element(terms()))).toEqual(MinusGlyph.bold);
    // A press on a mixed box asks for the opposite of `checked`, and the model clears the mix.
    await userEvent.click(terms());
    await expect.element(terms()).toHaveAttribute("aria-checked", "true");
    expect(glyphPaths(element(terms()))).toEqual(CheckGlyph.bold);
    await userEvent.click(terms());
    await expect.element(terms()).toHaveAttribute("aria-checked", "false");
    expect(glyphPaths(element(terms()))).toEqual([]);
    expect(element(terms()).querySelector('[data-slot="checkbox-indicator"]')).not.toBeNull();
  });

  it("draws the glyph in a bare element builder's indicator", async () => {
    // A kit part takes any builder of its tag; the base builder has no `children` of its own.
    mountBox({ checked: true, bareIndicator: true });
    await expect.element(terms()).toHaveAttribute("aria-checked", "true");
    expect(glyphPaths(element(terms()))).toEqual(CheckGlyph.bold);
  });

  it("ignores presses while read-only, and stays focusable", async () => {
    mountBox({ readOnly: true });
    await expect.element(terms()).toHaveAttribute("aria-readonly", "true");
    await userEvent.click(terms());
    await expect.element(terms()).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect.element(terms()).toHaveAttribute("aria-checked", "false");
  });

  it("submits its value while checked and its unchecked value while not", async () => {
    const { host } = mountBox({ value: "accepted", uncheckedValue: "declined", required: true });
    await expect.element(terms()).toHaveAttribute("aria-required", "true");
    expect(entries(host)).toEqual([["terms", "declined"]]);
    await userEvent.click(terms());
    await expect.element(terms()).toHaveAttribute("aria-checked", "true");
    expect(entries(host)).toEqual([["terms", "accepted"]]);
  });

  // The kit's form value follows `checked`, not the mixed state.
  it.each([
    [false, []],
    [true, [["terms", "on"]]],
  ] as const)("submits by checked=%s while mixed", async (checked, expected) => {
    const { host } = mountBox({ checked, indeterminate: true });
    await expect.element(terms()).toHaveAttribute("aria-checked", "mixed");
    expect(entries(host)).toEqual(expected);
  });

  it.each([
    ["its own prop", { disabled: true }],
    ["its Field", { fieldDisabled: true }],
  ] as const)("dims, ignores presses and submits nothing while disabled by %s", async (_by, state) => {
    const { host } = mountBox({ checked: true, ...state });
    await expect.element(terms()).toBeDisabled();
    expect(getComputedStyle(element(terms())).opacity).toBe("0.5");
    expect(entries(host)).toEqual([]);
    await userEvent.click(terms(), { force: true });
    await expect.element(terms()).toHaveAttribute("aria-checked", "true");
  });

  it("leaves the tab order while disabled", async () => {
    mountBox({ disabled: true });
    element(page.getByRole("button", { name: "Before" })).focus();
    await userEvent.keyboard("{Tab}");
    await expect.element(terms()).not.toHaveFocus();
  });

  // Oracle: the recipe's documented invalid face, read through the theme's role tokens: an
  // unchecked invalid box takes the error border, and a checked one keeps its primary border.
  it("shows a Field's error as its description and takes the invalid face", async () => {
    mountBox({ invalid: true }, themedScope());
    await expect.element(terms()).toHaveAttribute("aria-invalid", "true");
    await expect.element(terms()).toHaveAccessibleDescription("Accept the terms");
    const box = element(terms());
    expect(getComputedStyle(box).borderTopColor).toBe(cssVarColor(box, "--error"));
    await userEvent.click(terms());
    await expect.element(terms()).toHaveAttribute("aria-checked", "true");
    // The border color eases over 150ms.
    await expect.poll(() => getComputedStyle(box).borderTopColor).toBe(cssVarColor(box, "--primary"));
  });

  it("gives the box the shared keyboard focus ring", async () => {
    mountBox();
    await assertFocusRingOnKeyboardAbsentOnMouse(
      element(page.getByRole("button", { name: "Before" })),
      element(terms())
    );
  });
});

const ToppingsProps = Schema.Struct({
  orientation: Schema.Literals(["vertical", "horizontal"]),
  invalid: Schema.Boolean,
  described: Schema.Boolean,
});

const ToppingsMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.Array(Schema.String) } });

const TOPPINGS = [
  { value: "pepperoni", name: "Pepperoni" },
  { value: "mushroom", name: "Mushroom" },
  { value: "olive", name: "Olive" },
] as const;

/**
 * A Fuse checkbox group in its own frame under the legend "Toppings", in a form named "Order" under
 * the name `toppings`: a parent box, then Pepperoni, Mushroom and a disabled Olive, each a member
 * of the group's field and named by a wrapping label. The selection starts at Pepperoni.
 */
const Toppings = Html.component({
  name: "Toppings",
  props: ToppingsProps,
  model: Schema.Struct({ value: Schema.Array(Schema.String) }),
  message: ToppingsMessage,
}).make({
  init: () => ({ value: ["pepperoni"] }),
  update: { Updated: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    h.form.attr("aria-label", "Order").children(
      CheckboxGroup(h, {
        label: "Toppings",
        description: h.props.described ? "Choose extras." : undefined,
        errorMessage: "Pick a topping",
        invalid: h.props.invalid,
        orientation: h.props.orientation,
        props: { value: model.value, allValues: TOPPINGS.map(({ value }) => value), name: "toppings" },
        onEmit: { Updated: ({ value }) => ToppingsMessage.Updated({ value }) },
        view: (group) =>
          group.root(h.div).children(
            h.label.children(
              Checkbox(h, {
                key: "all",
                props: { parent: true },
                view: (checkbox) =>
                  checkbox.root(group.member(h.button)).children(checkbox.indicator(h.span)),
              }),
              "All toppings"
            ),
            TOPPINGS.map(({ value, name }) =>
              h.label.key(value).children(
                Checkbox(h, {
                  key: value,
                  props: { value, disabled: value === "olive" },
                  view: (checkbox) =>
                    checkbox.root(group.member(h.button)).children(checkbox.indicator(h.span)),
                }),
                name
              )
            )
          ),
      })
    ),
});

const mountToppings = (options: Partial<typeof ToppingsProps.Type> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(
      Toppings,
      { orientation: "vertical", invalid: false, described: false, ...options },
      container,
      { key }
    )
  );

const box = (name: string) => page.getByRole("checkbox", { name, exact: true });

/** The options group named "Toppings", inside the frame's fieldset of the same name. */
const toppingsGroup = () => page.getByRole("group", { name: "Toppings" }).last();

describe("CheckboxGroup", () => {
  it("is named by its legend, mixes the parent over a partial selection, then checks the free members and clears them", async () => {
    const { host } = mountToppings();
    await expect.element(toppingsGroup()).toHaveAttribute("data-slot", "checkbox-group");
    const states = () =>
      ["All toppings", "Pepperoni", "Mushroom", "Olive"].map((name) =>
        element(box(name)).getAttribute("aria-checked")
      );
    expect(states()).toEqual(["mixed", "true", "false", "false"]);
    const submitted = () =>
      entries(host)
        .filter(([name]) => name === "toppings")
        .map(([, value]) => value);
    expect(submitted()).toEqual(["pepperoni"]);

    await userEvent.click(box("All toppings"));
    // The disabled Olive keeps its state, so "all" is every free member.
    await expect.element(box("Mushroom")).toHaveAttribute("aria-checked", "true");
    expect(states()).toEqual(["mixed", "true", "true", "false"]);
    expect(submitted()).toEqual(["pepperoni", "mushroom"]);
    await userEvent.click(box("All toppings"));
    await expect.element(box("Pepperoni")).toHaveAttribute("aria-checked", "false");
    expect(states()).toEqual(["false", "false", "false", "false"]);
    expect(submitted()).toEqual([]);

    await userEvent.click(page.getByText("Mushroom", { exact: true }));
    await expect.element(box("Mushroom")).toHaveAttribute("aria-checked", "true");
    expect(submitted()).toEqual(["mushroom"]);
    await assertNoAxeViolations(host);
  });

  it("marks every member invalid and describes each by the error while the Field is invalid", async () => {
    mountToppings({ invalid: true });
    for (const name of ["Pepperoni", "Mushroom"]) {
      await expect.element(box(name)).toHaveAttribute("aria-invalid", "true");
      await expect.element(box(name)).toHaveAccessibleDescription("Pick a topping");
    }
  });

  it("names its fieldset and its group by the legend, and describes the group by the description and the error", async () => {
    const { host } = mountToppings({ invalid: true, described: true });
    const fieldset = host.querySelector<HTMLElement>("fieldset");
    if (fieldset === null) throw new Error("Expected the frame's fieldset");
    await expect.element(fieldset).toHaveAccessibleName("Toppings");
    const group = host.querySelector<HTMLElement>('[data-slot="checkbox-group"]');
    if (group === null) throw new Error("Expected the checkbox group");
    await expect.element(group).toHaveAccessibleName("Toppings");
    await expect.element(group).toHaveAccessibleDescription("Choose extras. Pick a topping");
    await expect.element(page.getByRole("alert")).toHaveTextContent("Pick a topping");
  });

  // Oracle: the orientation recipe's documented layout. A vertical group stacks its rows, and a
  // horizontal one sets them side by side on one line.
  it.each([
    ["vertical", "column"],
    ["horizontal", "row"],
  ] as const)("lays a %s group out in a %s", async (orientation, direction) => {
    mountToppings({ orientation });
    const group = toppingsGroup();
    await expect.element(group).toHaveAttribute("data-direction", orientation);
    expect(getComputedStyle(element(group)).flexDirection).toBe(direction);
    const tops = ["Pepperoni", "Mushroom"].map((name) => element(box(name)).getBoundingClientRect().top);
    expect(tops[0] === tops[1]).toBe(orientation === "horizontal");
  });
});

const ExtrasProps = Schema.Struct({ requiredMessage: Schema.NullOr(Schema.String) });

/**
 * A required, invalid Fuse CheckboxItemGroup named "Extras" with nothing picked, whose rows are
 * members of the group's field through their `control`.
 */
const Extras = Html.component({
  name: "Extras",
  props: ExtrasProps,
  model: Schema.Struct({ value: Schema.Array(Schema.String) }),
  message: ToppingsMessage,
}).make({
  init: () => ({ value: [] }),
  update: { Updated: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    CheckboxItemGroup(h, {
      label: "Extras",
      invalid: true,
      required: true,
      requiredMessage: h.props.requiredMessage ?? undefined,
      props: { value: model.value },
      onEmit: { Updated: ({ value }) => ToppingsMessage.Updated({ value }) },
      view: (group) =>
        group.root(h.div).children(
          group.list(h.div).children(
            ["Cheese", "Bacon"].map((name) =>
              CheckboxItem(h, {
                key: name,
                props: { value: name, required: true },
                control: group.member(h.button),
                children: SelectionItem.Content(h.div).children(SelectionItem.Title(h.div).children(name)),
              })
            )
          )
        ),
    }),
});

const mountExtras = (requiredMessage: string | null) =>
  mountEffect((container, key) => BrowserHost.mount(Extras, { requiredMessage }, container, { key }));

// Expectations come from React Fuse's CheckboxGroup suite: a required group left empty shows the
// locale's message for an unchecked box, or `requiredMessage`, and its members are invalid.
describe("CheckboxItemGroup", () => {
  it.each([
    [null, "Check this box to continue."],
    ["Pick at least one extra.", "Pick at least one extra."],
  ])(
    "shows the missing pick's message %s and marks each row's box invalid",
    async (requiredMessage, message) => {
      mountExtras(requiredMessage);
      await expect.element(page.getByRole("alert")).toHaveTextContent(message);
      for (const name of ["Cheese", "Bacon"]) {
        await expect.element(box(name)).toHaveAttribute("aria-invalid", "true");
        await expect.element(box(name)).toHaveAccessibleDescription(message);
      }
    }
  );
});

const NoteProps = Schema.Struct({
  /** The note: a string, or a link drawn as given. */
  note: Schema.Union([Schema.String, Schema.Literal("link")]),
});

/**
 * A row 216px wide with a Fuse checkbox named "Insurance" in a horizontal Field, and a note after
 * it: a string, or a link to the policy.
 */
const Note = Html.component({
  name: "Note",
  props: NoteProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.attr("style", "width: 216px").children(
      CheckboxDescription(h, {
        describedBy:
          h.props.note === "link" ? h.a.attr("href", "#policy").children("Read the policy.") : h.props.note,
        children: Field(h, {
          orientation: "horizontal",
          view: (field) =>
            field.root(h.div).children(
              Checkbox(h, {
                props: {},
                view: (checkbox) =>
                  checkbox.root(field.control(h.button)).children(checkbox.indicator(h.span)),
              }),
              field.label(h.label).children("Insurance")
            ),
        }),
      })
    ),
});

const mountNote = (note: (typeof NoteProps.Type)["note"]) =>
  mountEffect((container, key) => BrowserHost.mount(Note, { note }, container, { key }));

/** The Field around the Insurance checkbox, the row's first column. */
const insuranceField = (): HTMLElement => {
  const field = element(page.getByText("Insurance", { exact: true })).closest("[data-slot=field]");
  if (!(field instanceof HTMLElement)) throw new Error("Expected the field around Insurance");
  return field;
};

// Expectations come from React Fuse's CheckboxDescription suite: a string note is a muted <small>
// beside the field and not the checkbox's description, a view note draws as given, and an empty
// note leaves the row one column.
describe("CheckboxDescription", () => {
  it("draws a string note as a <small> beside the field, not as the checkbox's description", async () => {
    mountNote("You'll receive an email when your bill is ready.");
    const note = element(page.getByText("You'll receive an email when your bill is ready.", { exact: true }));
    expect(note.tagName).toBe("SMALL");
    expect(note.getBoundingClientRect().left).toBeGreaterThan(insuranceField().getBoundingClientRect().right);
    await expect.element(page.getByRole("checkbox", { name: "Insurance" })).not.toHaveAccessibleDescription();
  });

  it("draws a view note as given beside the field", async () => {
    mountNote("link");
    await expect.element(page.getByRole("link", { name: "Read the policy." })).toBeVisible();
    const link = element(page.getByRole("link", { name: "Read the policy." }));
    expect(link.closest("small")).toBeNull();
    expect(link.getBoundingClientRect().left).toBeGreaterThan(insuranceField().getBoundingClientRect().right);
  });

  it("leaves the row one column with no note for an empty string", async () => {
    mountNote("");
    await expect.element(page.getByRole("checkbox", { name: "Insurance" })).toBeInTheDocument();
    const row = insuranceField().parentElement?.parentElement;
    if (!(row instanceof HTMLElement)) throw new Error("Expected the row");
    expect(row.children).toHaveLength(1);
    expect(getComputedStyle(row).gridTemplateColumns.split(" ")).toHaveLength(1);
  });
});

const ConsentProps = Schema.Struct({ disabled: Schema.Boolean });

const ConsentMessage = UiSchema.TaggedEnum({ Toggled: { checked: Schema.Boolean } });

/** A CheckboxItem on its own, named "Marketing email", in a form named "Consents" under `marketing`. */
const Consent = Html.component({
  name: "Consent",
  props: ConsentProps,
  model: Schema.Struct({ checked: Schema.Boolean }),
  message: ConsentMessage,
}).make({
  init: () => ({ checked: false }),
  update: { Toggled: ($, { checked }) => $.evolve({ checked }) },
  view: (h, model) =>
    h.form.attr("aria-label", "Consents").children(
      CheckboxItem(h, {
        props: { checked: model.checked, name: "marketing", disabled: h.props.disabled },
        onEmit: { Toggled: ({ checked }) => ConsentMessage.Toggled({ checked }) },
        children: SelectionItem.Title(h.div).children("Marketing email"),
      })
    ),
});

const mountConsent = (disabled = false) =>
  mountEffect((container, key) => BrowserHost.mount(Consent, { disabled }, container, { key }));

// Expectations come from React Fuse's CheckboxItem: a row in the `checkbox-item` slot around a
// Fuse checkbox, named by its title, toggled from the row, submitting the box's value, and
// disabled with its box.
describe("CheckboxItem", () => {
  it("is a checkbox-item row named by its title, toggled from the row, with no list role outside a group", async () => {
    const { host } = mountConsent();
    const marketing = page.getByRole("checkbox", { name: "Marketing email", exact: true });
    await expect.element(marketing).toHaveAttribute("data-slot", "checkbox");
    const row = element(marketing).closest("[data-selection-item]");
    expect(row?.getAttribute("data-slot")).toBe("checkbox-item");
    expect(row?.hasAttribute("role")).toBe(false);
    await userEvent.click(page.getByText("Marketing email", { exact: true }));
    await expect.element(marketing).toHaveAttribute("aria-checked", "true");
    expect(entries(host)).toEqual([["marketing", "on"]]);
    await assertNoAxeViolations(host);
  });

  it("disables its box and draws the disabled row", async () => {
    mountConsent(true);
    const marketing = page.getByRole("checkbox", { name: "Marketing email", exact: true });
    await expect.element(marketing).toBeDisabled();
    const row = element(marketing).closest("[data-selection-item]");
    expect(row?.hasAttribute("data-disabled")).toBe(true);
    await userEvent.click(page.getByText("Marketing email", { exact: true }), { force: true });
    await expect.element(marketing).toHaveAttribute("aria-checked", "false");
  });
});
