import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { cssVarColor } from "../../fuse/test/css-var-color.ts";
import { describedTextsFor } from "../../fuse/test/described-texts.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { AutocompleteField } from "../src/autocomplete-field";
import { FieldSet } from "../src/field";
import { LocaleProvider } from "../src/locale-provider";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's autocomplete-field.browser.test.tsx: the label names the
// input and points at the id, the error and the description describe it, the field box fills the
// field, the typed text and a picked suggestion's text submit once under the name, a disabled field
// disables the input and its caret and clear buttons, a required one marks the input required, the
// status speaks from one live region beside the input, outside the popup, and a read-only one keeps
// its text against pointer and keyboard, paints the muted fill and still submits. The rest come
// from React Fuse's FieldFrame: a required field left empty words the missing value in the locale,
// and a disabled FieldSet disables the field. React Fuse's Form errors under `name` have no
// counterpart, as Fuse's FieldFrame records.

const FRUITS = [
  { value: "Apple", label: "Apple" },
  { value: "Banana", label: "Banana" },
  { value: "Cherry", label: "Cherry" },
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
  /** The first field's text; the Snack field, with its clear button, starts on Apple. */
  value: Schema.String,
  /** Whether Fruit shows its caret. */
  showTrigger: Schema.Boolean,
  /** Whether a second field, Snack under `snack`, sits beside Fruit, with the clear button showing. */
  snack: Schema.Boolean,
  /** The status Fruit's search shows. */
  status: Schema.NullOr(Schema.String),
  provider: Schema.Boolean,
  /** A mode the field's type rejects, which a cast gives Fruit's props, as props built for the kit would. */
  castMode: Schema.NullOr(Schema.Literals(["inline", "inputInPopup"])),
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
  value: "",
  showTrigger: false,
  snack: false,
  status: null,
  provider: false,
  castMode: null,
};

const FruitMessage = UiSchema.TaggedEnum({
  Requested: { field: FieldKind, open: Schema.Boolean },
  Updated: { field: FieldKind, value: Schema.String },
});

const FieldState = Schema.Struct({
  open: Schema.Boolean,
  value: Schema.String,
  /** How many updates the field sent, so a test sees that a read-only field sent none. */
  updates: Schema.Finite,
});

type FieldState = typeof FieldState.Type;

/**
 * Fuse AutocompleteFields over three fruits inside a FieldSet in a form named "Order": Fruit under
 * `fruit`, and with `snack`, Snack under `snack`, whose open state and text live in the model.
 */
const Fruit = Html.component({
  name: "AutocompleteFieldFixture",
  props: FruitProps,
  model: Schema.Struct({ fruit: FieldState, snack: FieldState }),
  message: FruitMessage,
}).make({
  init: ({ props }) => ({
    fruit: { open: false, value: props.value, updates: 0 },
    snack: { open: false, value: "Apple", updates: 0 },
  }),
  update: {
    Requested: ($, { field, open }) => $.evolve({ [field]: (state: FieldState) => ({ ...state, open }) }),
    Updated: ($, { field, value }) =>
      $.evolve({ [field]: (state: FieldState) => ({ ...state, value, updates: state.updates + 1 }) }),
  },
  view: (h, model) => {
    const p = h.props;
    const field = (kind: "fruit" | "snack") => {
      const state = model[kind];
      const props = {
        open: state.open,
        value: state.value,
        items: FRUITS,
        name: kind,
        id: kind === "fruit" ? (p.id ?? undefined) : undefined,
        required: p.required,
        disabled: p.disabled,
        readOnly: p.readOnly,
      };
      // SAFETY: the cast stands in for props built for the kit, which the field's type rejects.
      const cast = p.castMode === null ? props : ({ ...props, [p.castMode]: true } as never);
      return AutocompleteField(h, {
        key: kind,
        props: cast,
        onEmit: {
          RequestedOpen: () => FruitMessage.Requested({ field: kind, open: true }),
          RequestedClose: () => FruitMessage.Requested({ field: kind, open: false }),
          Updated: ({ value }) => FruitMessage.Updated({ field: kind, value }),
          Highlighted: () => undefined,
          Settled: () => undefined,
        },
        label: kind === "fruit" ? "Fruit" : "Snack",
        description: kind === "fruit" ? (p.description ?? undefined) : undefined,
        errorMessage: kind === "fruit" ? (p.error ?? undefined) : undefined,
        invalid: kind === "fruit" && p.invalid,
        showTrigger: kind === "fruit" && p.showTrigger,
        showClear: kind === "snack",
        status: kind === "fruit" ? p.status : null,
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
      h.output.attr("aria-label", "Updates").children(String(model.fruit.updates + model.snack.updates))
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

describe("AutocompleteField", () => {
  it("keeps its popup under the input, collapsed, when a cast gives its props `inline`", async () => {
    mountFruit({ castMode: "inline" });
    await expect.element(combobox()).toBeInTheDocument();

    expect(input()).toHaveAttribute("aria-expanded", "false");
    expect(page.getByRole("listbox").query()).toBeNull();
  });

  it("submits its text under its name when a cast gives its props `inputInPopup`", async () => {
    mountFruit({ castMode: "inputInPopup", value: "Apple" });
    await expect.element(combobox()).toBeVisible();

    expect(formEntries()).toEqual([["fruit", "Apple"]]);
  });

  it("names the input from its label, which points at the id, and describes it with its description and its error", async () => {
    const { host } = mountFruit({
      id: "fruit-input",
      description: "Any fruit will do.",
      error: "Pick a fruit.",
      invalid: true,
    });
    await expect.element(combobox()).toBeInTheDocument();
    expect(input().id).toBe("fruit-input");
    const label = page.getByText("Fruit", { exact: true }).element();
    expect(label.getAttribute("for")).toBe("fruit-input");
    // The kit's Field lists the description first, where React Fuse lists the error first.
    expect(describedTextsFor(input())).toEqual(["Any fruit will do.", "Pick a fruit."]);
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
  it("opens the suggestions under its field box when the field sits away from the viewport's start", async () => {
    const { host } = mountFruit();
    host.style.marginInlineStart = "180px";
    host.style.width = "200px";
    await userEvent.fill(input(), "Ban");
    await expect.element(page.getByRole("listbox")).toBeInTheDocument();
    const box = fieldBoxOf(input()).getBoundingClientRect();
    await expect
      .poll(() => Math.abs(page.getByRole("listbox").element().getBoundingClientRect().left - box.left))
      .toBeLessThanOrEqual(8);
  });

  it("submits the typed text once under its name, and the text of a picked suggestion", async () => {
    mountFruit();
    await userEvent.fill(input(), "Kiwi");
    await expect.poll(formEntries).toEqual([["fruit", "Kiwi"]]);

    await userEvent.fill(input(), "Ban");
    await expect.element(page.getByRole("listbox")).toBeInTheDocument();
    await userEvent.click(page.getByRole("option", { name: "Banana", exact: true }));
    await expect.poll(() => page.getByRole("listbox").query()).toBeNull();
    expect(formEntries()).toEqual([["fruit", "Banana"]]);
  });

  it("disables the input and its caret and clear buttons, from its own prop and from a disabled FieldSet", async () => {
    // The caret hides while the clear button shows, so each button gets a field of its own.
    const { stop } = mountFruit({ disabled: true, showTrigger: true, snack: true });
    await expect.element(combobox()).toBeDisabled();
    await expect.element(combobox("Snack")).toBeDisabled();
    await expect.element(button("Toggle suggestions")).toBeDisabled();
    await expect.element(button("Clear text")).toBeDisabled();
    expect(formEntries()).toEqual([]);
    await stop();
    mountFruit({ fieldDisabled: true, showTrigger: true, snack: true });
    await expect.element(combobox()).toBeDisabled();
    await expect.element(button("Toggle suggestions")).toBeDisabled();
    await expect.element(button("Clear text")).toBeDisabled();
  });

  it("marks the input required, and words an empty required value in the locale and the nearest provider's", async () => {
    const { stop } = mountFruit({ required: true });
    await expect.element(combobox()).toBeRequired();
    await stop();
    const invalid = mountFruit({ required: true, invalid: true });
    await expect.element(page.getByRole("alert")).toHaveTextContent("Fill out this field.");
    await invalid.stop();
    mountFruit({ required: true, invalid: true, provider: true });
    await expect.element(page.getByRole("alert")).toHaveTextContent("Fyll ut dette feltet.");
  });

  it("announces status from one live region beside the input, outside the popup", async () => {
    const { host } = mountFruit({ status: "3 fruits" });
    await expect.element(combobox()).toBeInTheDocument();
    const status = host.querySelector("[data-slot=autocomplete-status]");
    if (!(status instanceof HTMLElement)) throw new Error("expected the status");
    expect(status).toHaveAttribute("role", "status");
    expect(status.textContent).toBe("3 fruits");
    await userEvent.fill(input(), "a");
    const popup = page.getByRole("listbox").element().closest("[data-slot=autocomplete-content]");
    expect(popup?.contains(status)).toBe(false);
    // The popup's empty row is a live region of its own while it is open, so check after it closes.
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => page.getByRole("listbox").query()).toBeNull();
    expect(
      page
        .getByRole("status")
        .elements()
        .filter((region) => region.textContent === "3 fruits")
    ).toEqual([status]);
  });

  it("keeps read-only text against pointer and keyboard, and paints the field box with the muted read-only fill", async () => {
    // The caret hides while the clear button shows, so each button gets a field of its own.
    const { host } = mountFruit({ readOnly: true, showTrigger: true, value: "Ban", snack: true });
    stampTheme(host, fkasPrivate);
    await expect.element(combobox()).toHaveAttribute("readonly");
    expect(input()).not.toBeDisabled();
    const box = fieldBoxOf(input());
    expect(getComputedStyle(box).backgroundColor).toBe(cssVarColor(box, "--muted"));

    // The caret opens the list to show the matching suggestions, but a click on one keeps the text.
    await userEvent.click(button("Toggle suggestions"));
    await userEvent.click(page.getByRole("option", { name: "Banana", exact: true }));
    expect(input().value).toBe("Ban");
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => page.getByRole("listbox").query()).toBeNull();

    // Neither a highlighted suggestion committed with Enter nor typing changes it.
    await expect.element(combobox()).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(input().value).toBe("Ban");
    await userEvent.keyboard("{Escape}{Backspace}K");
    expect(input().value).toBe("Ban");

    await userEvent.click(button("Clear text"));
    expect(input("Snack").value).toBe("Apple");
    expect(page.getByRole("status", { name: "Updates" }).element().textContent).toBe("0");
    expect(formEntries()).toEqual([
      ["fruit", "Ban"],
      ["snack", "Apple"],
    ]);
  });
});
