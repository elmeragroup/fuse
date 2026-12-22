import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { expectFocusRing } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { whileKeyHeld } from "../../fuse/test/key-hold.ts";
import { finishPopupEntrance } from "../../fuse/test/screenshot-pixels.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Button } from "../src/button";
import { Combobox } from "../src/combobox";
import { Field } from "../src/field";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's combobox.browser.test.tsx: Escape closes the popup with focus
// kept on the input, ArrowDown and Enter pick an option and fill the input, the clear button clears
// the value and hides the caret while it shows, the popup spans the field box, a disabled combobox
// does not open from a press on its field box, chips gather a multiple selection and walk with the
// arrows, the strings follow the provider's locale and explicit copy wins, the field box rings on
// keyboard focus, and a Field labels the input while a form gets the selected value, never the text.

const FRUITS = [
  { value: "apple", label: "Apple" },
  { value: "banana", label: "Banana" },
  { value: "cherry", label: "Cherry" },
] as const;

// React Fuse's dictionary copy, pinned in its combobox.test.ts.
const NB_NO = {
  empty: "Ingen resultater.",
  clear: "Tøm valg",
  removeApple: "Fjern Apple",
  toggle: "Vis eller skjul alternativer",
} as const;

const AppMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Picked: { value: Schema.Array(Schema.String) },
  Typed: { text: Schema.String },
});

const AppProps = Schema.Struct({
  inline: Schema.optional(Schema.Boolean),
  modal: Schema.optional(Schema.Boolean),
  dismissLabel: Schema.optional(Schema.String),
  /** Whether more than one option can be selected, drawn as chips. */
  multiple: Schema.Boolean,
  disabled: Schema.Boolean,
  /** The values selected from the start. */
  value: Schema.Array(Schema.String),
  /** The provider's locale, or none above the combobox. */
  provider: Schema.optional(SupportedLocaleSchema),
  /** Explicit copy for the clear, caret, remove and empty strings. */
  copy: Schema.Boolean,
  /** Whether a single combobox sits in a Field with a label and a description, in a form named "Order". */
  field: Schema.Boolean,
  /** The main combobox's form `name`, which draws its input in the kit's form span. */
  name: Schema.optional(Schema.String),
  /**
   * Whether each chip's label is its fruit's label, then `false`, then `" (ripe)"`. The `false` is
   * what `isSoldOut && " (sold out)"` gives for a fruit in stock.
   */
  chipLabelWithHole: Schema.optional(Schema.Boolean),
  /** A label every chip passes in place of its fruit's label. */
  chipLabel: Schema.optional(Schema.String),
});

type AppProps = typeof AppProps.Type;

const DEFAULTS: AppProps = { multiple: false, disabled: false, value: [], copy: false, field: false };

/** The label a chip passes to `chipRow`, empty when it uses its fruit's label. */
const chipLabelOf = (props: AppProps, value: string): ReadonlyArray<string | false> => {
  if (props.chipLabelWithHole === true) {
    return [FRUITS.find((fruit) => fruit.value === value)?.label ?? value, false, " (ripe)"];
  }
  return props.chipLabel === undefined ? [] : [props.chipLabel];
};

/**
 * A "Before" button, a Fuse combobox whose open state, value and text live in the model, and the
 * picks it printed, so a test reads what each input sent.
 */
const App = Html.component({
  name: "App",
  props: AppProps,
  model: Schema.Struct({
    open: Schema.Boolean,
    value: Schema.Array(Schema.String),
    text: Schema.String,
    picks: Schema.Array(Schema.String),
  }),
  message: AppMessage,
}).make({
  init: ({ props }) => ({
    open: false,
    value: props.value,
    text: props.multiple ? "" : (FRUITS.find((fruit) => fruit.value === props.value[0])?.label ?? ""),
    picks: [],
  }),
  update: {
    Requested: ($, { open }) => $.evolve({ open: () => open }),
    Picked: ($, { value }) =>
      $.evolve({
        value: () => value,
        picks: (all) => [...all, value.length === 0 ? "null" : value.join("+")],
      }),
    Typed: ($, { text }) => $.evolve({ text: () => text }),
  },
  view: (h, model) => {
    const props = h.props;
    const combobox = Combobox(h, {
      props: {
        open: model.open,
        inline: props.inline,
        modal: props.modal,
        dismissLabel: props.dismissLabel,
        value: props.multiple ? model.value : (model.value[0] ?? null),
        inputValue: model.text,
        items: FRUITS,
        multiple: props.multiple,
        disabled: props.disabled,
        name: props.name,
      },
      onEmit: {
        RequestedOpen: () => AppMessage.Requested({ open: true }),
        RequestedClose: () => AppMessage.Requested({ open: false }),
        Picked: ({ value }) =>
          AppMessage.Picked({ value: Predicate.isString(value) ? [value] : (value ?? []) }),
        RequestedInputValue: ({ inputValue }) => AppMessage.Typed({ text: inputValue }),
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      view: (parts) => {
        const list = parts
          .list(h.div)
          .children(...parts.items.map(({ value }) => parts.itemRow({ element: h.div, value })));
        const body = props.multiple
          ? parts.chips(h.div.attr("aria-label", "Selected fruit")).children(
              ...parts.selectedItems.map(({ value }) =>
                parts.chipRow(
                  {
                    element: h.div,
                    value,
                    removeLabel: props.copy ? `Drop ${value}` : undefined,
                  },
                  ...chipLabelOf(props, value)
                )
              ),
              parts.chipsInput(h.input.attr("aria-label", "Fruit"))
            )
          : parts.inputWithButtons(h.input.attr("aria-label", "Fruit"), {
              showClear: true,
              clearLabel: props.copy ? "Wipe" : undefined,
              triggerLabel: props.copy ? "Show fruit" : undefined,
            });
        return h.div
          .attr("style", "width: 240px; margin-inline: 40px")
          .children(
            body,
            parts.inline
              ? list
              : parts.content(
                  {},
                  props.copy ? parts.emptyRow(h.div, "Nothing here") : parts.emptyRow(h.div),
                  list
                )
          );
      },
    });
    // A Field's control is the input the combobox draws, so the Field wraps the combobox.
    const inField = props.field
      ? h.form.attr("aria-label", "Order").children(
          Field(h, {
            props: { described: true },
            view: (wired) =>
              wired.root(h.div).children(
                wired.label(h.label).children("Fruit"),
                Combobox(h, {
                  props: {
                    open: model.open,
                    value: model.value[0] ?? null,
                    inputValue: model.text,
                    items: FRUITS,
                    name: "fruit",
                  },
                  onEmit: {
                    RequestedOpen: () => AppMessage.Requested({ open: true }),
                    RequestedClose: () => AppMessage.Requested({ open: false }),
                    Picked: ({ value }) =>
                      AppMessage.Picked({ value: Predicate.isString(value) ? [value] : [] }),
                    RequestedInputValue: ({ inputValue }) => AppMessage.Typed({ text: inputValue }),
                    Highlighted: () => undefined,
                    Settled: () => undefined,
                  },
                  view: (parts) =>
                    h.div.children(
                      parts.inputWithButtons(wired.control(h.input)),
                      parts.content(
                        {},
                        parts
                          .list(h.div)
                          .children(
                            ...parts.items.map(({ value }) => parts.itemRow({ element: h.div, value }))
                          )
                      )
                    ),
                }),
                wired.description(h.p).children("Pick one fruit.")
              ),
          })
        )
      : combobox;
    const body = h.div.children(
      Button(h).children("Before"),
      inField,
      h.output.attr("aria-label", "Picks").children(model.picks.join(","))
    );
    return props.provider === undefined
      ? body
      : LocaleProvider(h, { props: { locale: props.provider }, view: () => body });
  },
});

const mount = (props: Partial<AppProps> = {}) =>
  mountEffect((container, key) => BrowserHost.mount(App, { ...DEFAULTS, ...props }, container, { key }));

/** The element, or a failure that names what was missing. */
function present(element: Element | null | undefined, what: string): HTMLElement {
  if (!(element instanceof HTMLElement)) throw new Error(`Expected ${what}`);
  return element;
}

const input = () => page.getByRole("combobox", { name: "Fruit" });
const inputElement = (): HTMLInputElement => {
  const element = input().element();
  if (!(element instanceof HTMLInputElement)) throw new Error("Expected the input");
  return element;
};
const fieldBox = (): HTMLElement =>
  present(inputElement().closest('[data-slot="input-group"]'), "the field box");
const content = (): HTMLElement =>
  present(document.querySelector('[data-slot="combobox-content"]'), "the popup");
const picks = () => page.getByRole("status", { name: "Picks" });
const button = (name: string) => page.getByRole("button", { name, exact: true });
/** A button by its name, also while the recipe hides it, as it hides the caret beside the clear button. */
const hiddenButton = (name: string) => page.getByRole("button", { name, exact: true, includeHidden: true });

const highlighted = (): HTMLElement | undefined =>
  [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((row) =>
    row.hasAttribute("data-highlighted")
  );

/** Waits until the popup shows and its entrance transition is done, so a measure holds still. */
async function opened(): Promise<HTMLElement> {
  await vi.waitFor(() => {
    expect(document.querySelector('[data-slot="combobox-content"][data-open]')).not.toBeNull();
    expect(content().hasAttribute("data-starting-style")).toBe(false);
  });
  await Promise.allSettled(
    content()
      .getAnimations()
      .map((animation) => animation.finished)
  );
  return present(page.getByRole("listbox").element(), "the listbox");
}

async function closed(): Promise<void> {
  await vi.waitFor(() => expect(page.getByRole("listbox").query()).toBeNull());
}

async function openWithArrowDown(): Promise<HTMLElement> {
  inputElement().focus();
  await userEvent.keyboard("{ArrowDown}");
  return opened();
}

describe("Combobox", () => {
  it("highlights the option on the first move into an inline list without a popup", async () => {
    mount({ inline: true });
    await userEvent.hover(button("Before"));
    inputElement().focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect
      .element(page.getByRole("option", { name: "Apple", exact: true }))
      .toHaveAttribute("data-highlighted");
    const target = page.getByRole("option", { name: "Banana", exact: true });
    await userEvent.hover(target);
    await expect.element(target).toHaveAttribute("data-highlighted");
  });

  it("opens from ArrowDown into Fuse's popup in the top layer, and passes axe", async () => {
    const { host } = mount();
    await openWithArrowDown();
    expect(content().parentElement?.matches(":popover-open")).toBe(true);
    await expect.element(input()).toHaveAttribute("aria-expanded", "true");
    await assertNoAxeViolations(host);
  });

  it("closes the popup on Escape and keeps focus on the input", async () => {
    mount();
    await openWithArrowDown();
    await userEvent.keyboard("{Escape}");
    await closed();
    expect(page.getByRole("option").query()).toBeNull();
    await expect.element(input()).toHaveFocus();
    await expect.element(input()).toHaveAttribute("aria-expanded", "false");
  });

  it("picks with ArrowDown and Enter, closes, fills the input, and sends one pick", async () => {
    mount();
    await openWithArrowDown();
    await vi.waitFor(() => expect(highlighted()?.textContent).toBe("Apple"));
    await userEvent.keyboard("{ArrowDown}");
    expect(highlighted()?.textContent).toBe("Banana");
    await userEvent.keyboard("{Enter}");
    await closed();
    await vi.waitFor(() => expect(picks().element().textContent).toBe("banana"));
    expect(inputElement().value).toBe("Banana");
  });

  it("clears the value with the clear button, hides the caret while it shows, and keeps focus", async () => {
    mount();
    expect(button(NB_NO.clear).query()).toBeNull();
    expect(page.getByRole("button", { name: /clear/i }).query()).toBeNull();
    await expect.element(button("Toggle options")).toBeVisible();

    await openWithArrowDown();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await closed();
    await expect.element(button("Clear selection")).toBeVisible();
    // The recipe hides the caret while the field box holds the clear button.
    await expect.element(hiddenButton("Toggle options")).not.toBeVisible();

    await userEvent.click(button("Clear selection"));
    await vi.waitFor(() => expect(picks().element().textContent).toBe("banana,null"));
    expect(inputElement().value).toBe("");
    await expect.element(input()).toHaveFocus();
    await vi.waitFor(() => expect(button("Clear selection").query()).toBeNull());
    await expect.element(button("Toggle options")).toBeVisible();
  });

  it("spans the open popup across the whole field box, trailing addon included", async () => {
    mount();
    const box = fieldBox().getBoundingClientRect();
    await openWithArrowDown();
    await expect
      .poll(() => Math.abs(content().getBoundingClientRect().left - box.left))
      .toBeLessThanOrEqual(1);
    await expect
      .poll(() => Math.abs(content().getBoundingClientRect().right - box.right))
      .toBeLessThanOrEqual(1);
  });

  it("does not open from a press on the field box while disabled", async () => {
    /** Presses the addon rail beside the caret, a part of the field box that is not a control. */
    async function pressAddonRail(): Promise<void> {
      const rail = present(fieldBox().querySelector('[data-slot="input-group-addon"]'), "the addon rail");
      const box = rail.getBoundingClientRect();
      const position = { x: box.width - 1, y: box.height / 2 };
      expect(document.elementFromPoint(box.left + position.x, box.top + position.y)).toBe(rail);
      await userEvent.click(rail, { position });
    }

    // The control: the same press on an enabled field box opens the popup.
    const enabled = mount();
    await pressAddonRail();
    await opened();
    await enabled.stop();

    mount({ disabled: true });
    await pressAddonRail();
    await expect.element(input()).toBeDisabled();
    expect(document.querySelector('[data-slot="combobox-content"][data-open]')).toBeNull();
    await expect.element(input()).toHaveAttribute("aria-expanded", "false");
  });

  // Base UI highlights an option only when the pointer moves onto it, so a list that opens under a
  // resting pointer keeps the keyboard's highlight.
  it("keeps the keyboard's highlight when the list opens under a still pointer", async () => {
    mount();
    // A first move, so the next one onto an option is a move, not a pointer resting where it was.
    await userEvent.hover(button("Before"));
    await openWithArrowDown();
    await userEvent.hover(page.getByRole("option", { name: "Cherry", exact: true }));
    await vi.waitFor(() => expect(highlighted()?.textContent).toBe("Cherry"));
    await userEvent.keyboard("{Escape}");
    await closed();
    await userEvent.keyboard("{ArrowDown}");
    await opened();
    await vi.waitFor(() => expect(highlighted()?.textContent).toBe("Apple"));
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(picks().element().textContent).toBe("apple"));
  });

  it("rings the field box on keyboard focus", async () => {
    mount();
    present(button("Before").element(), "the Before button").focus();
    await userEvent.keyboard("{Tab}");
    await expect.element(input()).toHaveFocus();
    expectFocusRing(fieldBox(), "the field box rings for its input");
  });
});

describe("Combobox with chips", () => {
  it("appends chips through the popup in multiple mode and keeps the popup open", async () => {
    mount({ multiple: true });
    await openWithArrowDown();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(page.getByRole("option", { name: "Cherry", exact: true }));
    await vi.waitFor(() => expect(picks().element().textContent).toBe("apple,apple+cherry"));
    expect(page.getByRole("listbox").query()).not.toBeNull();
    await expect.element(button("Remove Apple")).toBeInTheDocument();
    await expect.element(button("Remove Cherry")).toBeInTheDocument();
  });

  // A named combobox wraps its chips input in the kit's form span, so the chips box reads its
  // control through it.
  it("rings the chips box of a named combobox on keyboard focus", async () => {
    mount({ multiple: true, name: "fruit" });
    present(button("Before").element(), "the Before button").focus();
    await userEvent.keyboard("{Tab}");
    await expect.element(input()).toHaveFocus();
    expect(inputElement().parentElement?.tagName).toBe("SPAN");
    expectFocusRing(
      present(inputElement().closest("[data-slot=combobox-chips]"), "the chips box"),
      "the chips box rings for its input"
    );
  });

  it("walks chips with the arrow keys and removes the focused chip with Delete", async () => {
    mount({ multiple: true, value: ["apple", "banana"] });
    const chip = (label: string) =>
      present(
        [...document.querySelectorAll<HTMLElement>('[data-slot="combobox-chip"]')].find((element) =>
          element.textContent.startsWith(label)
        ),
        `the ${label} chip`
      );
    inputElement().focus();
    await userEvent.keyboard("{ArrowLeft}");
    await vi.waitFor(() => expect(document.activeElement).toBe(chip("Banana")));
    await userEvent.keyboard("{ArrowLeft}");
    await vi.waitFor(() => expect(document.activeElement).toBe(chip("Apple")));
    await userEvent.keyboard("{ArrowRight}");
    await vi.waitFor(() => expect(document.activeElement).toBe(chip("Banana")));

    await userEvent.keyboard("{Delete}");
    await vi.waitFor(() => expect(button("Remove Banana").query()).toBeNull());
    await vi.waitFor(() => expect(picks().element().textContent).toBe("apple"));
    await vi.waitFor(() => expect(document.activeElement).toBe(chip("Apple")));
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(input()).toHaveFocus();
  });

  it("keeps the chips when a held Backspace clears the text, and removes the last on a fresh press", async () => {
    mount({ multiple: true, value: ["apple", "banana", "cherry"] });
    inputElement().focus();
    await userEvent.keyboard("a");
    await whileKeyHeld("Backspace", async (repeat) => {
      await repeat();
      await repeat();
    });
    await expect.element(input()).toHaveValue("");
    await userEvent.keyboard("{Backspace}");
    await expect.poll(() => picks().element().textContent).toBe("apple+banana");
  });

  it("draws a chip label with a false hole in the label span and names its remove button with the whole label", async () => {
    mount({ multiple: true, value: ["apple"], chipLabelWithHole: true });
    await expect.element(button("Remove Apple (ripe)")).toBeInTheDocument();
    expect(
      document.querySelector('[data-slot="combobox-chip"] > [data-slot="combobox-chip-label"]')?.textContent
    ).toBe("Apple (ripe)");
  });

  it("names a blank chip label's remove button with the item's label", async () => {
    mount({ multiple: true, value: ["apple"], chipLabel: " " });
    await expect.element(button("Remove Apple")).toBeInTheDocument();
  });
});

describe("Combobox strings", () => {
  it.each([
    { dismissLabel: undefined, name: "Sulje" },
    { dismissLabel: "Close fruit list", name: "Close fruit list" },
  ])('names the modal popup dismiss button "$name"', async ({ dismissLabel, name }) => {
    mount({ provider: "fi-FI", modal: true, dismissLabel });
    await openWithArrowDown();
    await expect.element(button(name)).toBeInTheDocument();
  });

  // The dictionary's copy in every locale is pinned in React Fuse's combobox.test.ts. One
  // non-default locale proves each part reads its default from the provider's locale and the key.
  it("draws the empty row, the clear, remove and caret names in the provider's locale", async () => {
    mount({ provider: "nb-NO", value: ["apple"] });
    await expect.element(hiddenButton(NB_NO.toggle)).toBeInTheDocument();
    await expect.element(button(NB_NO.clear)).toBeVisible();
    await userEvent.fill(input(), "zzzz");
    await expect.element(page.getByText(NB_NO.empty, { exact: true })).toBeVisible();
  });

  it("names a chip's remove button in the provider's locale", async () => {
    mount({ provider: "nb-NO", multiple: true, value: ["apple"] });
    await expect.element(button(NB_NO.removeApple)).toBeInTheDocument();
  });

  it("lets explicit copy win over the empty row, the clear, remove and caret defaults", async () => {
    mount({ provider: "nb-NO", value: ["apple"], copy: true });
    await expect.element(hiddenButton("Show fruit")).toBeInTheDocument();
    await expect.element(button("Wipe")).toBeVisible();
    await userEvent.fill(input(), "zzzz");
    await expect.element(page.getByText("Nothing here", { exact: true })).toBeVisible();
    expect(page.getByText(NB_NO.empty, { exact: true }).query()).toBeNull();
  });

  it("lets explicit copy win over a chip's remove default", async () => {
    mount({ provider: "nb-NO", multiple: true, value: ["apple"], copy: true });
    await expect.element(button("Drop apple")).toBeInTheDocument();
    expect(button(NB_NO.removeApple).query()).toBeNull();
  });
});

describe("Combobox in a Field and a form", () => {
  it("is named by the Field's label and described by its description", async () => {
    const { host } = mount({ field: true });
    await expect.element(input()).toHaveAccessibleDescription("Pick one fruit.");
    await assertNoAxeViolations(host);
  });

  // A named combobox wraps its input in the kit's form span, so the field box reads its control
  // through it.
  it("rings the field box of a named combobox on keyboard focus", async () => {
    mount({ field: true });
    present(button("Before").element(), "the Before button").focus();
    await userEvent.keyboard("{Tab}");
    await expect.element(input()).toHaveFocus();
    expectFocusRing(fieldBox(), "the field box rings for its input");
  });

  it("submits the selected value alone, never the input's text", async () => {
    mount({ field: true });
    await openWithArrowDown();
    await vi.waitFor(() => expect(highlighted()?.textContent).toBe("Apple"));
    await userEvent.keyboard("{ArrowDown}");
    expect(highlighted()?.textContent).toBe("Banana");
    await userEvent.keyboard("{Enter}");
    await closed();
    expect(inputElement().value).toBe("Banana");
    const form = page.getByRole("form", { name: "Order" }).element();
    if (!(form instanceof HTMLFormElement)) throw new Error("Expected the form");
    expect([...new FormData(form).entries()]).toEqual([["fruit", "banana"]]);
  });
});

describe("Combobox option label element", () => {
  const EMAIL = "accounts.receivable.department@nordic-energy-example.com";
  const LabelMessage = UiSchema.TaggedEnum({
    Requested: { open: Schema.Boolean },
    Typed: { text: Schema.String },
  });

  /** An open combobox in a 160px pane whose one option wraps its label in the consumer's span. */
  const SpanLabel = Html.component({
    name: "SpanLabel",
    model: Schema.Struct({ open: Schema.Boolean, text: Schema.String }),
    message: LabelMessage,
  }).make({
    init: () => ({ open: true, text: "" }),
    update: {
      Requested: ($, { open }) => $.evolve({ open: () => open }),
      Typed: ($, { text }) => $.evolve({ text: () => text }),
    },
    view: (h, model) =>
      Combobox(h, {
        props: {
          open: model.open,
          value: null,
          inputValue: model.text,
          items: [{ value: "billing", label: EMAIL }],
        },
        onEmit: {
          RequestedOpen: () => LabelMessage.Requested({ open: true }),
          RequestedClose: () => LabelMessage.Requested({ open: false }),
          Picked: () => undefined,
          RequestedInputValue: ({ inputValue }) => LabelMessage.Typed({ text: inputValue }),
          Highlighted: () => undefined,
          Settled: () => undefined,
        },
        view: (parts) =>
          h.div
            .attr("style", "width: 160px")
            .children(
              parts.inputWithButtons(h.input.attr("aria-label", "Contact"), {}),
              parts.content(
                {},
                parts
                  .list(h.div)
                  .children(
                    ...parts.items.map(({ value, label }) =>
                      parts.itemRow({ element: h.div, value }, h.span.children(label))
                    )
                  )
              )
            ),
      }),
  });

  it("wraps an email the consumer puts in a span inside its row", async () => {
    const { host } = mountEffect((container, key) => BrowserHost.mount(SpanLabel, {}, container, { key }));
    stampTheme(host, fkasPrivate);
    const row = await page.getByRole("option", { name: EMAIL, exact: true }).findElement();
    // The popup takes its width from the input once the positioner has measured it.
    await vi.waitFor(() => expect(getComputedStyle(row).getPropertyValue("--anchor-width")).not.toBe(""));
    await finishPopupEntrance(row);
    const label = row.querySelector("span");
    if (label === null) throw new Error("expected the label span");
    // Oracle: the row's content box, its border box less its padding, which leaves the check room.
    const box = row.getBoundingClientRect();
    const style = getComputedStyle(row);
    const text = label.getBoundingClientRect();
    expect(text.left).toBeGreaterThanOrEqual(box.left + Number.parseFloat(style.paddingLeft));
    expect(text.right).toBeLessThanOrEqual(box.right - Number.parseFloat(style.paddingRight));
  });
});
