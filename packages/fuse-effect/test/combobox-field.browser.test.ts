import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { cssVarColor } from "../../fuse/test/css-var-color.ts";
import { describedTextsFor } from "../../fuse/test/described-texts.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { ComboboxField } from "../src/combobox-field";
import { FieldSet } from "../src/field";
import { LocaleProvider } from "../src/locale-provider";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's combobox-field.browser.test.tsx: the label names the input
// and points at the id, the error and the description describe it, the field box fills the field,
// the selected value submits once under the name, a disabled field disables the input and its caret
// and clear buttons, a required one marks the input required, and a read-only one keeps its value
// against pointer and keyboard, paints the muted fill and still submits. The rest come from React
// Fuse's FieldFrame: a required field left empty words the missing choice in the locale, and a
// disabled FieldSet disables the field. React Fuse's Form errors under `name` have no counterpart,
// as Fuse's FieldFrame records.

const FRUITS = [
  { value: "apple", label: "Apple" },
  { value: "banana", label: "Banana" },
  { value: "cherry", label: "Cherry" },
] as const;

/** The width of the host the field fills. */
const HOST_WIDTH = 320;

const FieldKind = Schema.Literals(["fruit", "snack"]);

const FruitProps = Schema.Struct({
  id: Schema.NullOr(Schema.String),
  description: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
  invalid: Schema.Boolean,
  required: Schema.Boolean,
  disabled: Schema.Boolean,
  fieldDisabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  /** The first field's value; the Snack field, with its clear button, starts on Apple. */
  value: Schema.NullOr(Schema.String),
  /** Whether a second field, Snack under `snack`, sits beside Fruit, with the clear button showing. */
  snack: Schema.Boolean,
  provider: Schema.Boolean,
});

type FruitOptions = typeof FruitProps.Type;

const DEFAULTS: FruitOptions = {
  id: null,
  description: null,
  error: null,
  invalid: false,
  required: false,
  disabled: false,
  fieldDisabled: false,
  readOnly: false,
  value: null,
  snack: false,
  provider: false,
};

const FruitMessage = UiSchema.TaggedEnum({
  Requested: { field: FieldKind, open: Schema.Boolean },
  Picked: { field: FieldKind, value: Schema.NullOr(Schema.String) },
  Typed: { field: FieldKind, text: Schema.String },
});

const FieldState = Schema.Struct({
  open: Schema.Boolean,
  value: Schema.NullOr(Schema.String),
  text: Schema.String,
  /** How many picks the field sent, so a test sees that a read-only field sent none. */
  picks: Schema.Finite,
});

const labelOf = (value: string | null): string => FRUITS.find((fruit) => fruit.value === value)?.label ?? "";

/**
 * Fuse ComboboxFields over three fruits inside a FieldSet in a form named "Order": Fruit under
 * `fruit`, and with `snack`, Snack under `snack`, whose open state, value and text live in the model.
 */
const Fruit = Html.component({
  name: "ComboboxFieldFixture",
  props: FruitProps,
  model: Schema.Struct({ fruit: FieldState, snack: FieldState }),
  message: FruitMessage,
}).make({
  init: ({ props }) => ({
    fruit: { open: false, value: props.value, text: labelOf(props.value), picks: 0 },
    snack: { open: false, value: "apple", text: "Apple", picks: 0 },
  }),
  update: {
    Requested: ($, { field, open }) =>
      $.evolve({ [field]: (state: typeof FieldState.Type) => ({ ...state, open }) }),
    Picked: ($, { field, value }) =>
      $.evolve({
        [field]: (state: typeof FieldState.Type) => ({ ...state, value, picks: state.picks + 1 }),
      }),
    Typed: ($, { field, text }) =>
      $.evolve({ [field]: (state: typeof FieldState.Type) => ({ ...state, text }) }),
  },
  view: (h, model) => {
    const p = h.props;
    const field = (kind: "fruit" | "snack") => {
      const state = model[kind];
      return ComboboxField(h, {
        key: kind,
        props: {
          open: state.open,
          value: state.value,
          inputValue: state.text,
          items: FRUITS,
          name: kind,
          id: kind === "fruit" ? (p.id ?? undefined) : undefined,
          required: p.required,
          disabled: p.disabled,
          readOnly: p.readOnly,
        },
        onEmit: {
          RequestedOpen: () => FruitMessage.Requested({ field: kind, open: true }),
          RequestedClose: () => FruitMessage.Requested({ field: kind, open: false }),
          Picked: ({ value }) =>
            FruitMessage.Picked({ field: kind, value: Predicate.isString(value) ? value : null }),
          RequestedInputValue: ({ inputValue }) => FruitMessage.Typed({ field: kind, text: inputValue }),
          Highlighted: () => undefined,
          Settled: () => undefined,
        },
        label: kind === "fruit" ? "Fruit" : "Snack",
        description: kind === "fruit" ? (p.description ?? undefined) : undefined,
        errorMessage: kind === "fruit" ? (p.error ?? undefined) : undefined,
        invalid: kind === "fruit" && p.invalid,
        showClear: kind === "snack",
      });
    };
    const set = FieldSet(h, {
      props: { disabled: p.fieldDisabled ? true : undefined },
      view: (parts) =>
        parts
          .root(h.fieldset)
          .children(
            parts.legend(h.div).children("Order lines"),
            field("fruit"),
            p.snack ? field("snack") : null
          ),
    });
    const body = h.div.children(
      h.form
        .attrs({ "aria-label": "Order" })
        .on("submit", () => undefined, { preventDefault: true })
        .children(set),
      h.output.attr("aria-label", "Picks").children(String(model.fruit.picks + model.snack.picks))
    );
    return p.provider ? LocaleProvider(h, { props: { locale: "nb-NO" }, view: () => body }) : body;
  },
});

const mountFruit = (options: Partial<FruitOptions> = {}) =>
  mountEffect((container, key) => BrowserHost.mount(Fruit, { ...DEFAULTS, ...options }, container, { key }));

const combobox = (name = "Fruit") => page.getByRole("combobox", { name, exact: true });

function input(name = "Fruit"): HTMLInputElement {
  const element = combobox(name).element();
  if (!(element instanceof HTMLInputElement)) throw new Error(`expected an <input> combobox named ${name}`);
  return element;
}

function fieldBoxOf(element: HTMLElement): HTMLElement {
  const box = element.closest("[data-slot=input-group]");
  if (!(box instanceof HTMLElement)) throw new Error("expected the field box around the input");
  return box;
}

function formEntries(): Array<[string, FormDataEntryValue]> {
  const form = page.getByRole("form", { name: "Order" }).element();
  if (!(form instanceof HTMLFormElement)) throw new Error("Expected the form");
  return [...new FormData(form).entries()];
}

const button = (name: string) => page.getByRole("button", { name, exact: true });

async function choose(option: string) {
  await userEvent.click(button("Toggle options"));
  await expect.element(page.getByRole("listbox")).toBeInTheDocument();
  await userEvent.click(page.getByRole("option", { name: option, exact: true }));
  await expect.poll(() => page.getByRole("listbox").query()).toBeNull();
}

describe("ComboboxField", () => {
  it("names the input from its label, which points at the id, and describes it with its description and its error", async () => {
    const { host } = mountFruit({
      id: "fruit-input",
      description: "Pick one fruit.",
      error: "Pick a fruit.",
      invalid: true,
    });
    await expect.element(combobox()).toBeInTheDocument();
    expect(input().id).toBe("fruit-input");
    const label = page.getByText("Fruit", { exact: true }).element();
    expect(label.getAttribute("for")).toBe("fruit-input");
    // The kit's Field lists the description first, where React Fuse lists the error first.
    expect(describedTextsFor(input())).toEqual(["Pick one fruit.", "Pick a fruit."]);
    expect(input()).toHaveAttribute("aria-invalid", "true");
    await assertNoAxeViolations(host);
  });

  it("fills the field's width with its input box", async () => {
    const { host } = mountFruit();
    host.style.width = `${String(HOST_WIDTH)}px`;
    await expect.element(combobox()).toBeInTheDocument();
    // The fieldset's border and padding sit between the host and the field.
    const field = host.querySelector('[data-slot="field"]');
    if (field === null) throw new Error("Expected the field");
    expect(field.getBoundingClientRect().width).toBeGreaterThan(HOST_WIDTH / 2);
    expect(fieldBoxOf(input()).getBoundingClientRect().width).toBe(field.getBoundingClientRect().width);
  });

  // The list's positioner stays in the Field root, whose rule widens every child to the full width,
  // so a field away from the viewport's start had its list shifted to the viewport's edge.
  it("opens the list under its field box when the field sits away from the viewport's start", async () => {
    const { host } = mountFruit();
    host.style.marginInlineStart = "180px";
    host.style.width = "200px";
    await userEvent.click(button("Toggle options"));
    await expect.element(page.getByRole("listbox")).toBeInTheDocument();
    const box = fieldBoxOf(input()).getBoundingClientRect();
    await expect
      .poll(() => Math.abs(page.getByRole("listbox").element().getBoundingClientRect().left - box.left))
      .toBeLessThanOrEqual(8);
  });

  // The named field's input sits in the kit's form span, so a press on the field box's chrome
  // reaches the input through the kit's group, not through the addon's direct-child lookup.
  it("focuses the input from a press on the field box outside its input and its button", async () => {
    mountFruit();
    await expect.element(combobox()).toBeInTheDocument();
    const box = fieldBoxOf(input());
    const rect = box.getBoundingClientRect();
    const y = rect.top + rect.height / 2;
    // The first point from the trailing edge that the box or its addon draws itself.
    const x = Array.from({ length: Math.floor(rect.width) }, (_, step) => rect.right - 1 - step).find(
      (left) => {
        const target = document.elementFromPoint(left, y);
        return target === box || target?.getAttribute("data-slot") === "input-group-addon";
      }
    );
    if (x === undefined) throw new Error("expected a point of the field box's own chrome");
    await commands.movePointerTo(x, y);
    await commands.pointerDown();
    await commands.pointerUp();
    await expect.element(combobox()).toHaveFocus();
  });

  it("submits the selected value once under its name", async () => {
    mountFruit();
    await choose("Banana");
    expect(input().value).toBe("Banana");
    expect(formEntries()).toEqual([["fruit", "banana"]]);
  });

  it("disables the input and its caret and clear buttons, from its own prop and from a disabled FieldSet", async () => {
    // The caret hides while the clear button shows, so each button gets a field of its own.
    const { stop } = mountFruit({ disabled: true, snack: true });
    await expect.element(combobox()).toBeDisabled();
    await expect.element(combobox("Snack")).toBeDisabled();
    await expect.element(button("Toggle options")).toBeDisabled();
    await expect.element(button("Clear selection")).toBeDisabled();
    expect(formEntries()).toEqual([]);
    await stop();
    mountFruit({ fieldDisabled: true, snack: true });
    await expect.element(combobox()).toBeDisabled();
    await expect.element(button("Toggle options")).toBeDisabled();
    await expect.element(button("Clear selection")).toBeDisabled();
  });

  it("marks the input required, and words an empty required choice in the locale and the nearest provider's", async () => {
    const { stop } = mountFruit({ required: true });
    await expect.element(combobox()).toBeRequired();
    await stop();
    const invalid = mountFruit({ required: true, invalid: true });
    await expect.element(page.getByRole("alert")).toHaveTextContent("Choose an option.");
    await invalid.stop();
    mountFruit({ required: true, invalid: true, provider: true });
    await expect.element(page.getByRole("alert")).toHaveTextContent("Velg et alternativ.");
  });

  it("words the missing choice for a required field whose value is the empty string, as the kit counts it", async () => {
    mountFruit({ required: true, invalid: true, value: "" });
    await expect.element(page.getByRole("alert")).toHaveTextContent("Choose an option.");
  });

  describe("for props a cast gave a mode the field's type rejects", () => {
    const CastMessage = UiSchema.TaggedEnum({
      Requested: { open: Schema.Boolean },
      Picked: { value: Schema.String },
    });
    const Cast = Html.component({
      name: "CastField",
      props: Schema.Struct({ mode: Schema.Literals(["inline", "multiple", "inputInPopup"]) }),
      model: Schema.Struct({ open: Schema.Boolean, picked: Schema.String }),
      message: CastMessage,
    }).make({
      init: () => ({ open: false, picked: "" }),
      update: {
        Requested: ($, { open }) => $.evolve({ open: () => open }),
        Picked: ($, { value }) => $.evolve({ picked: () => value }),
      },
      view: (h, model) =>
        h.div.children(
          ComboboxField(h, {
            // SAFETY: the cast stands in for props built for the kit, which the field's type rejects.
            props: {
              open: model.open,
              value: null,
              inputValue: "",
              items: FRUITS,
              [h.props.mode]: true,
            } as never,
            onEmit: {
              RequestedOpen: () => CastMessage.Requested({ open: true }),
              RequestedClose: () => CastMessage.Requested({ open: false }),
              Picked: ({ value }) => CastMessage.Picked({ value: JSON.stringify(value) }),
              RequestedInputValue: () => undefined,
              Highlighted: () => undefined,
              Settled: () => undefined,
            },
            label: "Fruit",
          }),
          h.output.attr("aria-label", "Picked").children(model.picked)
        ),
    });
    const mountCast = (mode: "inline" | "multiple" | "inputInPopup") =>
      mountEffect((container, key) => BrowserHost.mount(Cast, { mode }, container, { key }));

    it("keeps the input collapsed until opened, under `inline`", async () => {
      mountCast("inline");
      await expect.element(combobox()).toBeInTheDocument();
      expect(page.getByRole("listbox").query()).toBeNull();
      expect(input()).toHaveAttribute("aria-expanded", "false");
    });

    it("picks one value and closes, under `multiple`", async () => {
      mountCast("multiple");
      await choose("Banana");
      await expect.element(page.getByRole("status", { name: "Picked" })).toHaveTextContent('"banana"');
    });

    it("keeps the input as the combobox and the caret a button, under `inputInPopup`", async () => {
      mountCast("inputInPopup");
      await expect.element(combobox()).toBeInTheDocument();
      expect(combobox().element()).toBeInstanceOf(HTMLInputElement);
      await expect.element(button("Toggle options")).toBeInTheDocument();
      expect(page.getByRole("combobox").elements()).toHaveLength(1);
    });
  });

  it("keeps a read-only selection against pointer and keyboard, and paints the field box with the muted read-only fill", async () => {
    // The caret hides while the clear button shows, so each button gets a field of its own.
    const { host } = mountFruit({ readOnly: true, value: "banana", snack: true });
    stampTheme(host, fkasPrivate);
    await expect.element(combobox()).toHaveAttribute("readonly");
    expect(input()).not.toBeDisabled();
    const box = fieldBoxOf(input());
    expect(getComputedStyle(box).backgroundColor).toBe(cssVarColor(box, "--muted"));

    // The caret opens the list to show the options, but a click on another one keeps the value.
    await userEvent.click(button("Toggle options"));
    await userEvent.click(page.getByRole("option", { name: "Cherry", exact: true }));
    expect(input().value).toBe("Banana");
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => page.getByRole("listbox").query()).toBeNull();

    // Neither a highlighted option committed with Enter nor typing changes it.
    await expect.element(combobox()).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(input().value).toBe("Banana");
    await userEvent.keyboard("{Escape}{Backspace}C");
    expect(input().value).toBe("Banana");

    await userEvent.click(button("Clear selection"));
    expect(input("Snack").value).toBe("Apple");
    expect(page.getByRole("status", { name: "Picks" }).element().textContent).toBe("0");
    expect(formEntries()).toEqual([
      ["fruit", "banana"],
      ["snack", "apple"],
    ]);
  });
});
