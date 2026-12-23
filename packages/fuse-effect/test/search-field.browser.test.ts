import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { expectTargetBoxes } from "../../fuse/test/target-size.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Dialog } from "../src/dialog";
import { FieldSet } from "../src/field";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { SearchField } from "../src/search-field";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's search-field.browser.test.tsx: the searchbox named by its
// label, edits and clears reported as strings, Enter sent to `onSubmit` in place of the form's
// submit, Escape that clears and keeps a Dialog open, held and modified keys left alone, the clear
// button out of the tab order that keeps focus on the input, its locale name, the read-only,
// disabled and invalid states, and the sizes with the clear button's 24px target. A mount on the
// input's element runs beside the field's keys, as React Fuse's `ref` on the input would.

const SearchProps = Schema.Struct({
  label: Schema.String,
  value: Schema.String,
  /** Whether the model stores what the field reports. */
  accepts: Schema.Boolean,
  submits: Schema.Boolean,
  clears: Schema.Boolean,
  readOnly: Schema.Boolean,
  disabled: Schema.Boolean,
  fieldDisabled: Schema.Boolean,
  invalid: Schema.Boolean,
  required: Schema.Boolean,
  error: Schema.NullOr(Schema.String),
  description: Schema.NullOr(Schema.String),
  size: Schema.Literals(["default", "sm"]),
  provider: Schema.NullOr(SupportedLocaleSchema),
  clearLabel: Schema.NullOr(Schema.String),
});
type SearchOptions = typeof SearchProps.Type;

const DEFAULTS: SearchOptions = {
  label: "Meter search",
  value: "735",
  accepts: true,
  submits: false,
  clears: false,
  readOnly: false,
  disabled: false,
  fieldDisabled: false,
  invalid: false,
  required: false,
  error: null,
  description: null,
  size: "default",
  provider: null,
  clearLabel: null,
};

const SearchMessage = UiSchema.TaggedEnum({
  Updated: { value: Schema.String },
  Submitted: { value: Schema.String },
  Cleared: {},
  SubmittedForm: {},
  SetLocale: {},
  Mounted: {},
});

/** The consumer's own mount on the input's element, which reports that it ran. */
const MarkMounted = Mount.make("Test.MarkMounted", {}, () => Effect.succeed(SearchMessage.Mounted()));

/**
 * A Fuse SearchField in a form named "Meters", whose value lives in the model, with a button after
 * it and the events it reported.
 */
const Search = Html.component({
  name: "SearchFieldFixture",
  props: SearchProps,
  model: Schema.Struct({
    value: Schema.String,
    events: Schema.Array(Schema.String),
    override: Schema.Boolean,
    mounted: Schema.Boolean,
  }),
  message: SearchMessage,
}).make({
  init: ({ props }) => ({ value: props.value, events: [], override: false, mounted: false }),
  update: {
    Updated: ($, { value }) =>
      $.evolve({
        value: (current) => ($.props.accepts ? value : current),
        events: (events) => [...events, `update:${value}`],
      }),
    Submitted: ($, { value }) => $.evolve({ events: (events) => [...events, `submit:${value}`] }),
    Cleared: ($) => $.evolve({ value: () => "", events: (events) => [...events, "clear"] }),
    SubmittedForm: ($) => $.evolve({ events: (events) => [...events, "form"] }),
    SetLocale: ($) => $.evolve({ override: true }),
    Mounted: ($) => $.evolve({ mounted: true }),
  },
  view: (h, model) => {
    const p = h.props;
    const field = SearchField(h, {
      props: { value: model.value, readOnly: p.readOnly, disabled: p.disabled, required: p.required },
      element: h.input.attr("name", "q").onMount(MarkMounted()),
      onUpdate: ({ value }) => SearchMessage.Updated({ value }),
      onSubmit: p.submits ? ({ value }) => SearchMessage.Submitted({ value }) : undefined,
      onClear: p.clears ? () => SearchMessage.Cleared() : undefined,
      label: p.label,
      locale: model.override ? "en-US" : undefined,
      description: p.description ?? undefined,
      errorMessage: p.error ?? undefined,
      invalid: p.invalid,
      size: p.size,
      clearLabel: p.clearLabel ?? undefined,
    });
    const body = h.div.children(
      h.form
        .attr("aria-label", "Meters")
        .on("submit", SearchMessage.SubmittedForm())
        .children(
          FieldSet(h, {
            props: { disabled: p.fieldDisabled ? true : undefined },
            view: (set) => set.root(h.fieldset).children(set.legend(h.div).children("Lookup"), field),
          })
        ),
      h.button.attr("type", "button").children("After"),
      h.button
        .attrs({ type: "button", "aria-pressed": model.override ? "true" : "false" })
        .on("click", SearchMessage.SetLocale())
        .children("Use English"),
      h.output.attr("aria-label", "Events").children(model.events.join(",")),
      h.output.attr("aria-label", "Input mount").children(model.mounted ? "Ran" : "Waiting")
    );
    return p.provider === null
      ? body
      : LocaleProvider(h, { props: { locale: p.provider }, view: () => body });
  },
});

const mount = (options: Partial<SearchOptions> = {}) =>
  mountEffect((container, key) => BrowserHost.mount(Search, { ...DEFAULTS, ...options }, container, { key }));

const DialogMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Updated: { value: Schema.String },
});

/** A Fuse SearchField holding "735" in a Fuse Dialog. */
const InDialog = Html.component({
  name: "SearchFieldDialogFixture",
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.String }),
  message: DialogMessage,
}).make({
  init: () => ({ open: false, value: "735" }),
  update: {
    Requested: ($, { open }) => $.evolve({ open: () => open }),
    Updated: ($, { value }) => $.evolve({ value: () => value }),
  },
  view: (h, model) =>
    Dialog(h, {
      props: { open: model.open },
      onEmit: {
        RequestedOpen: () => DialogMessage.Requested({ open: true }),
        RequestedClose: () => DialogMessage.Requested({ open: false }),
        Settled: () => undefined,
      },
      view: (dialog) =>
        h.div.children(
          dialog.trigger(h.button).children("Open"),
          dialog.content(
            {},
            dialog.title(h.h2).children("Find a meter"),
            SearchField(h, {
              props: { value: model.value },
              onUpdate: ({ value }) => DialogMessage.Updated({ value }),
              label: "Meter search",
            })
          )
        ),
    }),
});

const searchbox = (name = "Meter search") => page.getByRole("searchbox", { name, exact: true });
const input = (name = "Meter search"): HTMLInputElement => {
  const element = searchbox(name).element();
  if (!(element instanceof HTMLInputElement)) throw new Error(`Expected the ${name} input`);
  return element;
};
const button = (name: string) => page.getByRole("button", { name, exact: true });
const events = () => page.getByRole("status", { name: "Events" }).element().textContent;

/** The clear button, found inside its field box. */
const clearButton = (name = "Meter search"): HTMLButtonElement => {
  const found = input(name).closest('[data-slot="input-group"]')?.querySelector("button");
  if (!(found instanceof HTMLButtonElement)) throw new Error(`Expected a clear button in ${name}`);
  return found;
};
const fieldRoot = (name = "Meter search") => {
  const root = input(name).closest('[data-slot="field"]');
  if (root === null) throw new Error(`Expected the field around ${name}`);
  return root;
};

describe("SearchField", () => {
  it("draws a search input named by its label inside its field box, and passes axe", async () => {
    const { host } = mount({ description: "By meter number." });
    expect(input().type).toBe("search");
    expect(input().name).toBe("q");
    await expect.element(searchbox()).toHaveAccessibleDescription("By meter number.");
    expect(input().closest('[data-slot="input-group"]')?.getAttribute("data-size")).toBe("default");
    await assertNoAxeViolations(host);
  });

  it("reports edits as strings, marks the root and hides the clear button while empty", async () => {
    mount({ value: "" });
    expect(fieldRoot().hasAttribute("data-empty")).toBe(true);
    expect(getComputedStyle(clearButton()).visibility).toBe("hidden");
    await userEvent.type(searchbox(), "7");
    expect(events()).toBe("update:7");
    expect(fieldRoot().hasAttribute("data-empty")).toBe(false);
    expect(getComputedStyle(clearButton()).visibility).toBe("visible");
  });

  it("leaves Base UI's field state as an edit would after a clear", async () => {
    mount({ value: "735" });
    const root = page
      .getByRole("searchbox", { name: "Meter search" })
      .element()
      .closest('[data-slot="field"]');
    if (root === null) throw new Error("expected the field around the searchbox");
    // Oracle: Base UI Field marks a root filled while its control holds text and dirty while
    // the value differs from the initial one.
    expect(root.hasAttribute("data-filled")).toBe(true);
    expect(root.hasAttribute("data-dirty")).toBe(false);

    await userEvent.click(page.getByRole("button", { name: "Clear search", exact: true }));
    await expect.poll(() => root.hasAttribute("data-filled")).toBe(false);
    expect(root.hasAttribute("data-dirty")).toBe(true);
  });

  it("keeps a controlled value the parent does not accept", async () => {
    mount({ accepts: false });
    await userEvent.type(searchbox(), "9");
    expect(events()).toBe("update:7359");
    await expect.element(searchbox()).toHaveValue("735");
  });

  it("sends onSubmit with the value on Enter instead of submitting the form", async () => {
    mount({ submits: true });
    await userEvent.click(searchbox());
    await userEvent.keyboard("{Enter}");
    expect(events()).toBe("submit:735");
  });

  it("runs a mount on its element beside its keys, which submit once on Enter and clear once on Escape", async () => {
    mount({ submits: true, clears: true });
    await expect.element(page.getByRole("status", { name: "Input mount" })).toHaveTextContent("Ran");
    await userEvent.click(searchbox());
    await userEvent.keyboard("{Enter}");
    await expect.poll(events).toBe("submit:735");
    await userEvent.keyboard("{Escape}");
    await expect.element(searchbox()).toHaveValue("");
    expect(events()).toBe("submit:735,clear");
  });

  it("sends onSubmit with the value the user just typed", async () => {
    mount({ submits: true });
    await userEvent.type(searchbox(), "9{Enter}");
    expect(events()).toBe("update:7359,submit:7359");
  });

  it("submits the form on Enter when no onSubmit is given", async () => {
    mount();
    await userEvent.click(searchbox());
    await userEvent.keyboard("{Enter}");
    await expect.poll(events).toBe("form");
  });

  it("never lets a held or modified Enter submit the form natively while onSubmit is set", async () => {
    mount({ submits: true });
    await userEvent.click(searchbox());
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    // Held for three keydowns: the first submits through onSubmit, the repeats do nothing.
    await userEvent.keyboard("{Enter>3}{/Enter}");
    expect(events()).toBe("submit:735");
  });

  // Oracle: React Aria's useSearchField skips a repeat and matches Enter and Escape only without
  // Alt, Control, Meta or Shift. With onSubmit set, no Enter submits the form natively either.
  it.each([
    ["a held Enter's repeat", { key: "Enter", repeat: true }, true],
    ["Meta+Enter", { key: "Enter", metaKey: true }, true],
    ["Shift+Enter", { key: "Enter", shiftKey: true }, true],
    ["a held Escape's repeat", { key: "Escape", repeat: true }, false],
    ["Alt+Escape", { key: "Escape", altKey: true }, false],
    ["Control+Escape", { key: "Escape", ctrlKey: true }, false],
  ] as const)(
    "neither submits nor clears on %s, and blocks the native form submit only for Enter",
    async (_name, init, blocksSubmit) => {
      mount({ submits: true, clears: true });
      await expect.element(searchbox()).toHaveValue("735");
      const event = new KeyboardEvent("keydown", { ...init, bubbles: true, cancelable: true });
      input().dispatchEvent(event);
      expect(event.defaultPrevented).toBe(blocksSubmit);
      expect(events()).toBe("");
      expect(input().value).toBe("735");
    }
  );

  it("clears on Escape inside a Dialog and keeps it open, and lets the next Escape close it", async () => {
    mountEffect((container, key) => BrowserHost.mount(InDialog, {}, container, { key }));
    await userEvent.click(button("Open"));
    await expect.element(page.getByRole("dialog")).toBeInTheDocument();
    await userEvent.click(searchbox());

    await userEvent.keyboard("{Escape}");
    await expect.element(searchbox()).toHaveValue("");
    await expect.element(button("Open")).toHaveAttribute("aria-expanded", "true");

    await userEvent.keyboard("{Escape}");
    await expect.poll(() => page.getByRole("dialog").query()).toBeNull();
  });

  it("clears on Escape when a script set the input's value directly", async () => {
    mount({ value: "", clears: true });
    await userEvent.click(searchbox());
    input().value = "735";
    await userEvent.keyboard("{Escape}");
    expect(events()).toBe("clear");
    expect(input().value).toBe("");
  });

  it("keeps text typed right after Escape on a page too busy to answer in between", async () => {
    mount();
    await expect.element(searchbox()).toHaveValue("735");
    // On a busy page the browser runs a queued Escape and the next key back to back, so one task
    // sends both: Escape, then the edit that "x" makes in the emptied field.
    input().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    input().value = "x";
    input().dispatchEvent(new InputEvent("input", { bubbles: true, data: "x", inputType: "insertText" }));
    await expect.poll(events).toBe("update:,update:x");
    await expect.element(searchbox()).toHaveValue("x");
  });

  it("clears from the clear button through onClear, keeping focus on the input and the button out of the tab order", async () => {
    mount({ clears: true });
    await userEvent.click(searchbox());
    await userEvent.click(button("Clear search"));
    await expect.element(searchbox()).toHaveValue("");
    expect(events()).toBe("clear");
    expect(document.activeElement).toBe(input());
    expect(fieldRoot().hasAttribute("data-empty")).toBe(true);
    expect(getComputedStyle(clearButton()).visibility).toBe("hidden");

    await userEvent.type(searchbox(), "7");
    await userEvent.tab();
    expect(document.activeElement).toBe(button("After").element());
  });

  it("clears through onUpdate without onClear, and moves focus to the input from elsewhere", async () => {
    mount();
    await userEvent.click(button("Clear search"));
    await expect.element(searchbox()).toHaveValue("");
    expect(events()).toBe("update:");
    expect(document.activeElement).toBe(input());
  });

  it("calls onClear only when the user requests it", async () => {
    const clear = vi.fn(() => undefined);
    const Fixture = Html.component({
      name: "SearchFieldClearCallbackFixture",
      model: Schema.Struct({}),
      message: Schema.Never,
    }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) => SearchField(h, { props: { value: "735" }, label: "Meter search", onClear: clear }),
    });
    mountEffect((container, key) => BrowserHost.mount(Fixture, {}, container, { key }));
    await expect.element(button("Clear search")).toBeVisible();
    expect(clear).toHaveBeenCalledTimes(0);
    await userEvent.click(button("Clear search"));
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it("keeps the touched field when an equivalent locale override is added", async () => {
    mount();
    await userEvent.click(searchbox());
    await userEvent.click(button("After"));
    expect(fieldRoot()).toHaveAttribute("data-touched");
    await userEvent.click(button("Use English"));
    await expect.element(button("Use English")).toHaveAttribute("aria-pressed", "true");
    expect(fieldRoot()).toHaveAttribute("data-touched");
  });

  it.each([
    [null, "en-US", "Clear search"],
    [null, "nb-NO", "Tøm søket"],
    ["Tøm feltet", "nb-NO", "Tøm feltet"],
  ] as const)("names the clear button %s in the provider's %s", async (clearLabel, provider, name) => {
    mount({ clearLabel, provider });
    await expect.element(button(name)).toBeInTheDocument();
    expect(button(name).element()).toBe(clearButton());
  });

  it("disables the clear button and ignores Enter and Escape while read-only", async () => {
    mount({ readOnly: true, submits: true, clears: true });
    expect(input().readOnly).toBe(true);
    expect(clearButton().disabled).toBe(true);
    await userEvent.click(searchbox());
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Enter}");
    expect(input().value).toBe("735");
    expect(events()).not.toContain("clear");
    expect(events()).not.toContain("submit");
  });

  it.each([
    ["disabled", { disabled: true }],
    ["in a disabled FieldSet", { fieldDisabled: true }],
  ] as const)("disables the input and the clear button %s", async (_how, options) => {
    mount(options);
    await expect.element(searchbox()).toBeDisabled();
    expect(clearButton().disabled).toBe(true);
    expect(fieldRoot().hasAttribute("data-disabled")).toBe(true);
  });

  it("keeps errorMessage hidden and the input unmarked while the field is valid", () => {
    mount({ error: "Enter a query." });
    expect(input().getAttribute("aria-invalid")).toBeNull();
    expect(page.getByRole("alert").elements()).toEqual([]);
  });

  it("marks an invalid, required field and shows its error inside the field", async () => {
    mount({ error: "Enter a query.", invalid: true, required: true });
    await expect.element(searchbox()).toHaveAttribute("aria-invalid", "true");
    expect(input().required).toBe(true);
    await expect.element(page.getByRole("alert")).toHaveTextContent("Enter a query.");
    expect(fieldRoot().contains(page.getByRole("alert").element())).toBe(true);
  });

  it.each(["sm", "default"] as const)(
    "keeps the clear button a square 24px target at size %s and both densities",
    async (size) => {
      mount({ size });
      await expect.element(searchbox()).toBeVisible();
      for (const density of DENSITIES) {
        document.documentElement.setAttribute("data-density", density);
        const clear = clearButton().getBoundingClientRect();
        const box = input().closest('[data-slot="input-group"]')?.getBoundingClientRect();
        expect(clear.width, density).toBe(clear.height);
        expect(clear.height, density).toBeLessThan(box?.height ?? 0);
        expectTargetBoxes([clearButton()], density);
      }
      document.documentElement.removeAttribute("data-density");
    }
  );
});
