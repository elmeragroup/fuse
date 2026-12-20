import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { expectFocusRing } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { finishPopupEntrance } from "../../fuse/test/screenshot-pixels.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Autocomplete } from "../src/autocomplete";
import { Button } from "../src/button";
import { Field } from "../src/field";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's autocomplete.browser.test.tsx: typed text that matches no
// suggestion stays after blur and is submitted under the name, a picked suggestion fills the input
// and is submitted until the user edits it, groups are named by their labels and a group with no
// match hides, a Field labels and describes the input, the caret opens and closes the popup and the
// clear button empties the text with focus kept, a disabled autocomplete does not open from a press
// on its field box, the strings follow the provider's locale and explicit copy wins, and the field
// box rings on keyboard focus.

const FRUITS = [
  { value: "lemon", label: "Lemon", group: "Citrus" },
  { value: "orange", label: "Orange", group: "Citrus" },
  { value: "blueberry", label: "Blueberry", group: "Berries" },
  { value: "strawberry", label: "Strawberry", group: "Berries" },
] as const;

// React Fuse's dictionary copy, pinned in its autocomplete.test.ts.
const NB_NO = {
  empty: "Ingen resultater.",
  clear: "Tøm teksten",
  toggle: "Vis eller skjul forslag",
} as const;

const AppMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Updated: { value: Schema.String },
});

const AppProps = Schema.Struct({
  inline: Schema.optional(Schema.Boolean),
  modal: Schema.optional(Schema.Boolean),
  dismissLabel: Schema.optional(Schema.String),
  disabled: Schema.Boolean,
  /** The provider's locale, or none above the autocomplete. */
  provider: Schema.optional(SupportedLocaleSchema),
  /** Explicit copy for the clear, caret and empty strings. */
  copy: Schema.Boolean,
  /** Whether the input is the control of a Field with a label and a description. */
  field: Schema.Boolean,
});

type AppProps = typeof AppProps.Type;

const DEFAULTS: AppProps = { disabled: false, copy: false, field: false };

/**
 * A form named "Order" with a "Note" input, a Fuse autocomplete named "Fruit" whose open state and
 * text live in the model, with its caret and clear buttons, and a "Before" button.
 */
const App = Html.component({
  name: "App",
  props: AppProps,
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.String }),
  message: AppMessage,
}).make({
  init: () => ({ open: false, value: "" }),
  update: {
    Requested: ($, { open }) => $.evolve({ open: () => open }),
    Updated: ($, { value }) => $.evolve({ value: () => value }),
  },
  view: (h, model) => {
    const props = h.props;
    const autocomplete = (input: typeof h.input) =>
      Autocomplete(h, {
        props: {
          open: model.open,
          inline: props.inline,
          modal: props.modal,
          dismissLabel: props.dismissLabel,
          value: model.value,
          items: FRUITS,
          name: "fruit",
          disabled: props.disabled,
        },
        onEmit: {
          RequestedOpen: () => AppMessage.Requested({ open: true }),
          RequestedClose: () => AppMessage.Requested({ open: false }),
          Updated: ({ value }) => AppMessage.Updated({ value }),
          Highlighted: () => undefined,
          Settled: () => undefined,
        },
        view: (parts) => {
          const list = parts.list(h.div).children(
            // Every fruit has a group, so each run of the list has a key.
            ...parts.groups.flatMap(({ key = "", items }, index) => [
              index > 0 ? parts.separator(h.div) : null,
              parts
                .group({ element: h.div, group: key })
                .children(
                  parts.groupLabel({ element: h.div, group: key }).children(key),
                  ...items.map(({ value }) => parts.itemRow({ element: h.div, value }))
                ),
            ])
          );
          return h.div.attr("style", "width: 240px").children(
            parts.inputWithButtons(input, {
              showTrigger: true,
              showClear: true,
              clearLabel: props.copy ? "Wipe" : undefined,
              triggerLabel: props.copy ? "Show fruit" : undefined,
            }),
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
    const control = props.field
      ? Field(h, {
          props: { described: true },
          view: (field) =>
            field
              .root(h.div)
              .children(
                field.label(h.label).children("Fruit"),
                autocomplete(field.control(h.input)),
                field.description(h.p).children("Any fruit you like.")
              ),
        })
      : autocomplete(h.input.attr("aria-label", "Fruit"));
    const body = h.div.children(
      Button(h).children("Before"),
      h.form
        .attr("aria-label", "Order")
        .children(h.input.attrs({ "aria-label": "Note", name: "note" }), control)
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
  present(document.querySelector('[data-slot="autocomplete-content"]'), "the popup");
const button = (name: string) => page.getByRole("button", { name, exact: true });
/** A button by its name, also while the recipe hides it, as it hides the caret beside the clear button. */
const hiddenButton = (name: string) => page.getByRole("button", { name, exact: true, includeHidden: true });
const isOpen = (): boolean =>
  document.querySelector('[data-slot="autocomplete-content"][data-open]') !== null;

/** The form's entries, in order. */
function entries(): Array<[string, string]> {
  const form = page.getByRole("form", { name: "Order" }).element();
  if (!(form instanceof HTMLFormElement)) throw new Error("Expected the form");
  return [...new FormData(form).entries()].map(([name, value]) => [
    name,
    value instanceof File ? value.name : value,
  ]);
}

async function opened(): Promise<void> {
  await vi.waitFor(() => {
    expect(isOpen()).toBe(true);
    expect(content().hasAttribute("data-starting-style")).toBe(false);
  });
}

async function closed(): Promise<void> {
  await vi.waitFor(() => expect(isOpen()).toBe(false));
}

describe("Autocomplete", () => {
  it("highlights the option on the first move into an inline list without a popup", async () => {
    mount({ inline: true });
    await userEvent.hover(button("Before"));
    inputElement().focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect
      .element(page.getByRole("option", { name: "Lemon", exact: true }))
      .toHaveAttribute("data-highlighted");
    const target = page.getByRole("option", { name: "Orange", exact: true });
    await userEvent.hover(target);
    await expect.element(target).toHaveAttribute("data-highlighted");
  });

  it("keeps typed text that matches no suggestion after blur and submits it under its name", async () => {
    const { host } = mount();
    await userEvent.fill(input(), "Kiwi");
    await expect.element(page.getByText("No results.", { exact: true })).toBeVisible();
    expect(page.getByRole("option").query()).toBeNull();
    await assertNoAxeViolations(host);
    await userEvent.click(page.getByRole("textbox", { name: "Note" }));
    await closed();
    expect(inputElement().value).toBe("Kiwi");
    expect(entries()).toEqual([
      ["note", ""],
      ["fruit", "Kiwi"],
    ]);
  });

  it("fills the input with a picked suggestion and submits it, then submits the text it is edited to", async () => {
    mount();
    await userEvent.fill(input(), "ora");
    await opened();
    await userEvent.click(page.getByRole("option", { name: "Orange", exact: true }));
    await closed();
    expect(inputElement().value).toBe("Orange");
    expect(entries()).toEqual([
      ["note", ""],
      ["fruit", "Orange"],
    ]);
    await userEvent.type(input(), "s");
    expect(entries()).toEqual([
      ["note", ""],
      ["fruit", "Oranges"],
    ]);
  });

  it("names each group by its label and hides a group with no match", async () => {
    mount();
    await userEvent.fill(input(), "berry");
    await opened();
    await expect.element(page.getByRole("group", { name: "Berries" })).toBeInTheDocument();
    expect(page.getByRole("group", { name: "Citrus" }).query()).toBeNull();
    expect(
      page
        .getByRole("option")
        .elements()
        .map((option) => option.textContent)
    ).toEqual(["Blueberry", "Strawberry"]);
  });

  it("draws a presentational separator between the groups of an open list, and passes axe", async () => {
    const { host } = mount();
    await userEvent.click(button("Toggle suggestions"));
    await opened();
    const separator = present(
      content().querySelector('[data-slot="autocomplete-separator"]'),
      "the separator"
    );
    expect(separator.getAttribute("role")).toBe("presentation");
    await assertNoAxeViolations(host);
  });

  it("opens and closes from the caret, and the clear button empties the text, hides the caret and keeps focus", async () => {
    mount();
    await userEvent.click(button("Toggle suggestions"));
    await opened();
    await userEvent.click(button("Toggle suggestions"));
    await closed();

    await userEvent.fill(input(), "Lem");
    await expect.element(button("Clear text")).toBeVisible();
    await expect.element(hiddenButton("Toggle suggestions")).not.toBeVisible();
    await userEvent.click(button("Clear text"));
    expect(inputElement().value).toBe("");
    await expect.element(input()).toHaveFocus();
    await vi.waitFor(() => expect(button("Clear text").query()).toBeNull());
    await expect.element(button("Toggle suggestions")).toBeVisible();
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

    // The control: the same press on an enabled field box focuses the input.
    const enabled = mount();
    await pressAddonRail();
    await expect.element(input()).toHaveFocus();
    await enabled.stop();

    mount({ disabled: true });
    await pressAddonRail();
    await expect.element(input()).toBeDisabled();
    await expect.element(input()).not.toHaveFocus();
    expect(isOpen()).toBe(false);
  });

  it("rings the field box on keyboard focus", async () => {
    mount();
    present(button("Before").element(), "the Before button").focus();
    await userEvent.keyboard("{Tab}{Tab}");
    await expect.element(input()).toHaveFocus();
    expectFocusRing(fieldBox(), "the field box rings for its input");
  });

  it("is named by the Field's label and described by its description", async () => {
    const { host } = mount({ field: true });
    await expect.element(input()).toHaveAccessibleDescription("Any fruit you like.");
    await assertNoAxeViolations(host);
  });
});

describe("Autocomplete strings", () => {
  it.each([
    { dismissLabel: undefined, name: "Sulje" },
    { dismissLabel: "Close fruit list", name: "Close fruit list" },
  ])('names the modal popup dismiss button "$name"', async ({ dismissLabel, name }) => {
    mount({ provider: "fi-FI", modal: true, dismissLabel });
    await userEvent.fill(input(), "ora");
    await opened();
    await expect.element(button(name)).toBeInTheDocument();
  });

  // The dictionary's copy in every locale is pinned in React Fuse's autocomplete.test.ts. One
  // non-default locale proves each part reads its default from the provider's locale and the key.
  it("draws the empty row, the clear and caret names in the provider's locale", async () => {
    mount({ provider: "nb-NO" });
    await expect.element(button(NB_NO.toggle)).toBeInTheDocument();
    await userEvent.fill(input(), "zzzz");
    await expect.element(button(NB_NO.clear)).toBeVisible();
    await expect.element(page.getByText(NB_NO.empty, { exact: true })).toBeInTheDocument();
  });

  it("lets explicit copy win over the empty row, the clear and caret defaults", async () => {
    mount({ provider: "nb-NO", copy: true });
    await expect.element(button("Show fruit")).toBeInTheDocument();
    await userEvent.fill(input(), "zzzz");
    await expect.element(button("Wipe")).toBeVisible();
    await expect.element(page.getByText("Nothing here", { exact: true })).toBeInTheDocument();
    expect(page.getByText(NB_NO.empty, { exact: true }).query()).toBeNull();
  });
});

describe("Autocomplete option label element", () => {
  const EMAIL = "accounts.receivable.department@nordic-energy-example.com";

  /** An open autocomplete in a 160px pane whose one suggestion wraps its label in the consumer's span. */
  const SpanLabel = Html.component({
    name: "SpanLabel",
    model: Schema.Struct({ open: Schema.Boolean, value: Schema.String }),
    message: AppMessage,
  }).make({
    init: () => ({ open: true, value: "" }),
    update: {
      Requested: ($, { open }) => $.evolve({ open: () => open }),
      Updated: ($, { value }) => $.evolve({ value: () => value }),
    },
    view: (h, model) =>
      Autocomplete(h, {
        props: { open: model.open, value: model.value, items: [{ value: "billing", label: EMAIL }] },
        onEmit: {
          RequestedOpen: () => AppMessage.Requested({ open: true }),
          RequestedClose: () => AppMessage.Requested({ open: false }),
          Updated: ({ value }) => AppMessage.Updated({ value }),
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
    // Oracle: the row's content box, its border box less its padding.
    const box = row.getBoundingClientRect();
    const style = getComputedStyle(row);
    const text = label.getBoundingClientRect();
    expect(text.left).toBeGreaterThanOrEqual(box.left + Number.parseFloat(style.paddingLeft));
    expect(text.right).toBeLessThanOrEqual(box.right - Number.parseFloat(style.paddingRight));
  });
});
