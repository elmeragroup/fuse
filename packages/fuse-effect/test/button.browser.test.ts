import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import { Button } from "../src/button";
import { Item } from "../src/item";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's button.browser.test.tsx: a plain button that does not submit
// its form unless asked, a disabled one that stays focusable but sends nothing, and a pending one
// that keeps focus, announces busy, ignores presses and shows its indicator at the leading edge.

const ButtonMessage = UiSchema.TaggedEnum({ Pressed: {}, Submitted: {} });

const Toolbar = Html.component({
  name: "Toolbar",
  props: Schema.Struct({ disabled: Schema.Boolean }),
  model: Schema.Struct({ presses: Schema.Finite, submits: Schema.Finite }),
  message: ButtonMessage,
}).make({
  init: () => ({ presses: 0, submits: 0 }),
  update: {
    Pressed: ($) => $.evolve({ presses: (count) => count + 1 }),
    Submitted: ($) => $.evolve({ submits: (count) => count + 1 }),
  },
  view: (h, model) =>
    h.form
      .attr("aria-label", "Order")
      .on("submit", () => ButtonMessage.Submitted(), { preventDefault: true })
      .children(
        Button(h, {
          variant: "secondary",
          size: "sm",
          props: { disabled: h.props.disabled, focusableWhenDisabled: true },
          onPress: ButtonMessage.Pressed(),
        }).children("Add"),
        h.output.attr("aria-label", "Count").children(`${String(model.presses)}/${String(model.submits)}`)
      ),
});

const mount = (disabled: boolean) =>
  mountEffect((container, key) => BrowserHost.mount(Toolbar, { disabled }, container, { key }));

describe("Button", () => {
  it("presses from click, Enter and Space without submitting its form, and passes axe", async () => {
    const { host } = mount(false);
    const add = page.getByRole("button", { name: "Add" });
    await expect.element(add).toHaveAttribute("type", "button");
    await expect.element(add).toHaveAttribute("data-slot", "button");
    await expect.element(add).toHaveAttribute("data-size", "sm");
    await userEvent.click(add);
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    await expect.element(page.getByRole("status", { name: "Count" })).toHaveTextContent("3/0");
    await assertNoAxeViolations(host);
  });

  it("stays focusable but sends nothing while disabled with focusableWhenDisabled", async () => {
    mount(true);
    const add = page.getByRole("button", { name: "Add" });
    await expect.element(add).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(add, { force: true });
    add.element().focus();
    await expect.element(add).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("status", { name: "Count" })).toHaveTextContent("0/0");
  });
});

/** A Button whose own element says it is busy, as a consumer's loading region marks it. */
const BusyRegion = Html.component({
  name: "BusyRegion",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => Button(h, { element: h.button.attr("aria-busy", "true") }).children("Refresh"),
});

it("keeps the consumer's aria-busy while the button is not pending", async () => {
  mountEffect((container, key) => BrowserHost.mount(BusyRegion, {}, container, { key }));
  await expect.element(page.getByRole("button", { name: "Refresh" })).toHaveAttribute("aria-busy", "true");
});

const LONG_LABEL = "Download the annual consumption report";

const LineModesProps = Schema.Struct({
  /** Whether the long label's container is `Item.Actions` or a plain `div`. */
  frame: Schema.Literals(["item-actions", "div"]),
  /** The long label's `wrap`. */
  wrap: Schema.Boolean,
});

/** A one-line Save button, and a long-label button in a 160px container. */
const LineModes = Html.component({
  name: "LineModes",
  props: LineModesProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const frame = h.props.frame === "item-actions" ? Item.Actions(h.div) : h.div;
    return h.div.children(
      Button(h).children("Save"),
      frame.attr("style", "width: 160px").children(Button(h, { wrap: h.props.wrap }).children(LONG_LABEL))
    );
  },
});

// Oracle: the `wrap` JSDoc. A long label wraps inside `Item.Actions`, and inside any container with
// `wrap`: the button grows taller than one line and its right edge stays inside the 160px container.
// In a plain container it keeps one line and runs past the edge.
it.each([
  ["Item.Actions", "item-actions", false, true],
  ["a plain div with wrap", "div", true, true],
  ["a plain div", "div", false, false],
] as const)("lays out a long label in %s", async (_label, frame, wrap, wraps) => {
  mountEffect((container, key) => BrowserHost.mount(LineModes, { frame, wrap }, container, { key }));
  await expect.element(page.getByRole("button", { name: LONG_LABEL })).toBeInTheDocument();
  const oneLine = page.getByRole("button", { name: "Save" }).element().getBoundingClientRect().height;
  const button = page.getByRole("button", { name: LONG_LABEL }).element();
  const box = button.getBoundingClientRect();
  const container = button.parentElement?.getBoundingClientRect();
  expect([box.height > oneLine, box.right <= (container?.right ?? 0) + 0.5]).toEqual([wraps, wraps]);
});

const SaverMessage = UiSchema.TaggedEnum({ Pressed: {}, Finished: {} });

const SaverProps = Schema.Struct({
  /** `props.focusableWhenDisabled`, or left out when `null`. */
  focusable: Schema.NullOr(Schema.Boolean),
  /** Whether the indicator is opted out with `null`. */
  noIndicator: Schema.Boolean,
});

/**
 * A Save button that turns pending on its own press, as an action that starts there does, and a
 * Finish button that ends the action. The record counts Save's presses.
 */
const Saver = Html.component({
  name: "Saver",
  props: SaverProps,
  model: Schema.Struct({ pending: Schema.Boolean, presses: Schema.Finite }),
  message: SaverMessage,
}).make({
  init: () => ({ pending: false, presses: 0 }),
  update: {
    Pressed: ($) => $.evolve({ pending: () => true, presses: (count) => count + 1 }),
    Finished: ($) => $.evolve({ pending: () => false }),
  },
  view: (h, model) =>
    h.div.children(
      Button(h, {
        pending: model.pending,
        // `undefined` keeps the spinner, as leaving the option out does.
        pendingIndicator: h.props.noIndicator ? null : undefined,
        props: h.props.focusable === null ? {} : { focusableWhenDisabled: h.props.focusable },
        onPress: SaverMessage.Pressed(),
      }).children("Save"),
      h.button.attr("type", "button").on("click", SaverMessage.Finished()).children("Finish"),
      h.output.attr("aria-label", "Presses").children(String(model.presses))
    ),
});

const mountSaver = (options: Partial<typeof SaverProps.Type> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Saver, { focusable: null, noIndicator: false, ...options }, container, { key })
  );

/** Save, once it is drawn. */
const saveButton = async (): Promise<HTMLButtonElement> => {
  const save = page.getByRole("button", { name: "Save" });
  await expect.element(save).toBeInTheDocument();
  const element = save.element();
  if (!(element instanceof HTMLButtonElement)) throw new Error("Expected Save to be a button");
  return element;
};

/** Ends the action without moving focus, as a result that arrives does. */
const finish = (): void => {
  const element = page.getByRole("button", { name: "Finish" }).element();
  if (!(element instanceof HTMLButtonElement)) throw new Error("Expected Finish to be a button");
  element.click();
};

describe("Button pending", () => {
  it("keeps focus on the button that started the action, announces busy and ignores presses", async () => {
    mountSaver();
    const save = await saveButton();
    save.focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(save).toHaveAttribute("aria-busy", "true");
    // The same element, with no native `disabled`, so focus never fell to `<body>`.
    expect(document.activeElement).toBe(save);
    expect(save.hasAttribute("disabled")).toBe(false);
    expect(save.tabIndex).toBe(0);
    expect(save.getAttribute("aria-disabled")).toBe("true");
    expect(save.getAttribute("data-pending")).toBe("true");
    expect(getComputedStyle(save).cursor).toBe("not-allowed");

    // Enter, Space and a click while pending send nothing: only the press that started it counts.
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    save.click();
    finish();
    await expect.element(save).not.toHaveAttribute("aria-busy");
    await expect.element(page.getByRole("status", { name: "Presses" })).toHaveTextContent("1");
    expect(save.hasAttribute("aria-disabled")).toBe(false);
    expect(save.hasAttribute("data-pending")).toBe(false);
  });

  it("shows a decorative indicator at the leading edge of a label that page translation replaced", async () => {
    mountSaver();
    const save = await saveButton();
    const translated = document.createElement("font");
    translated.innerHTML = "<font>Lagre</font>";
    save.replaceChildren(translated);
    save.click();
    await expect.element(save).toHaveAttribute("data-pending-indicator", "true");
    expect(save.isConnected).toBe(true);
    const indicator = save.querySelector('[data-slot="button-pending-indicator"]');
    if (indicator === null) throw new Error("Expected the indicator");
    expect(indicator.getAttribute("aria-hidden")).toBe("true");
    expect(indicator.querySelector("svg")).not.toBeNull();
    expect(indicator.getBoundingClientRect().right).toBeLessThanOrEqual(
      translated.getBoundingClientRect().left
    );
  });

  it("restores the native disabled attribute when the consumer opts out of staying focusable", async () => {
    mountSaver({ focusable: false });
    const save = await saveButton();
    save.click();
    await expect.element(save).toBeDisabled();
    expect(save.getAttribute("aria-busy")).toBe("true");
  });

  it("draws no indicator and swaps no icon when the indicator is opted out", async () => {
    mountSaver({ noIndicator: true });
    const save = await saveButton();
    save.click();
    await expect.element(save).toHaveAttribute("data-pending", "true");
    expect(save.hasAttribute("data-pending-indicator")).toBe(false);
    expect(save.querySelector('[data-slot="button-pending-indicator"]')).toBeNull();
  });
});
