import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { FieldFrame } from "../src/internal/field-frame";
import { Select } from "../src/select";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's field-frame.browser.test.tsx and select-field's suite: a
// select's own label names its trigger and the frame's description describes it, the root takes
// `data-variant` and `data-empty`, a description beside the control sends the error under the
// content wrapper, and a required field left empty words the missing value in the field's locale.

const SIZES = [
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
] as const;

/** A select headed by its own label part, in a frame with a description. */
const SizeField = Html.component({
  name: "FrameSizeField",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    FieldFrame(h, {
      heading: "own",
      options: { label: "Size", description: "Pick the size to order." },
      state: {},
      view: (frame) =>
        Select(h, {
          props: { open: false, value: null, items: SIZES, placeholder: "Pick" },
          onEmit: {
            RequestedOpen: () => undefined,
            RequestedClose: () => undefined,
            Picked: () => undefined,
            Settled: () => undefined,
          },
          view: (select) =>
            frame.draw(
              [
                select.triggerWithCaret(frame.member(h.button)).children(select.value(h.span)),
                select.content({}, ...SIZES.map(({ value }) => select.itemRow({ element: h.div, value }))),
              ],
              select.label(h.div)
            ),
        }),
    }),
});

const CardProps = Schema.Struct({ value: Schema.String, invalid: Schema.Boolean });

/**
 * A text input in a card frame: its description beside the input in a content wrapper, the root
 * marked with its variant and whether it is empty, and a required message in sv-SE.
 */
const CardField = Html.component({
  name: "FrameCardField",
  props: CardProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    FieldFrame(h, {
      heading: "label",
      options: { label: "Code", description: "From the letter." },
      state: { invalid: h.props.invalid, required: true, filled: h.props.value !== "" },
      locale: "sv-SE",
      variant: "card",
      empty: h.props.value === "",
      className: "consumer-root",
      classNames: { content: "content-wrapper", labelRow: "row-class" },
      descriptionBeside: true,
      view: (frame) => frame.draw(frame.control(h.input).attr("value", h.props.value)),
    }),
});

describe("FieldFrame with the control's own heading", () => {
  it("names the trigger by the select's label, describes it, tracks focus within, and passes axe", async () => {
    const { host } = mountEffect((container, key) => BrowserHost.mount(SizeField, {}, container, { key }));
    const trigger = page.getByRole("combobox", { name: "Size" });
    await expect.element(trigger).toHaveAccessibleDescription("Pick the size to order.");
    const label = page.getByText("Size", { exact: true });
    await expect.element(label).toHaveAttribute("data-slot", "field-label");
    expect(label.element().tagName).toBe("DIV");
    const root = host.querySelector('[data-slot="field"]');
    expect(root?.hasAttribute("data-focused")).toBe(false);
    await userEvent.click(trigger);
    await expect.poll(() => root?.hasAttribute("data-focused")).toBe(true);
    await assertNoAxeViolations(host);
  });
});

describe("FieldFrame layout", () => {
  it("marks the root, wraps the input and its description, and puts the error under the wrapper", async () => {
    const { host } = mountEffect((container, key) =>
      BrowserHost.mount(CardField, { value: "", invalid: true }, container, { key })
    );
    // sv-SE's message for a missing value, from the frame's locale with no provider above it.
    await expect.element(page.getByRole("alert")).toHaveTextContent("Fyll i det här fältet.");
    const root = host.querySelector('[data-slot="field"]');
    expect(root?.getAttribute("data-variant")).toBe("card");
    expect(root?.hasAttribute("data-empty")).toBe(true);
    expect(root?.classList.contains("consumer-root")).toBe(true);
    const children = [...(root?.children ?? [])];
    expect(children.map((child) => child.getAttribute("data-slot") ?? child.className)).toEqual([
      expect.stringContaining("row-class"),
      "content-wrapper",
      "field-error",
    ]);
    const wrapper = children[1];
    expect(
      [...(wrapper?.children ?? [])].map((child) => child.getAttribute("data-slot") ?? child.tagName)
    ).toEqual(["INPUT", "field-description"]);
  });

  it("writes no data-empty on a filled field and shows no error while it is valid", async () => {
    const { host } = mountEffect((container, key) =>
      BrowserHost.mount(CardField, { value: "AB12", invalid: false }, container, { key })
    );
    await expect.element(page.getByRole("textbox", { name: "Code" })).toHaveValue("AB12");
    expect(host.querySelector('[data-slot="field"]')?.hasAttribute("data-empty")).toBe(false);
    expect(host.querySelector('[data-slot="field-error"]')).toBeNull();
  });
});
