import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Button } from "../src/button";
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from "../src/button-group";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's button-group.browser.test.tsx: the root is a named `group`
// whose `data-orientation` lays its segments out in a row or a column, each segment keeps its own
// tab stop and the arrow keys do not rove, and the hairline is a separator across the group's axis.

const Group = Html.component({
  name: "ButtonGroupTest",
  props: Schema.Struct({ orientation: Schema.Literals(["horizontal", "vertical"]) }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    ButtonGroup(h, {
      orientation: h.props.orientation,
      element: h.div.attr("aria-label", "Actions"),
    }).children(
      ButtonGroupText({ element: h.label }).children("Draft"),
      Button(h, { variant: "outline" }).children("Save"),
      ButtonGroupSeparator(h),
      Button(h, { variant: "outline" }).children("Cancel")
    ),
});

const mount = (orientation: "horizontal" | "vertical") =>
  mountEffect((container, key) => BrowserHost.mount(Group, { orientation }, container, { key }));

/** Three outline buttons in a horizontal group inside a right-to-left wrapper. */
const RightToLeft = Html.component({
  name: "ButtonGroupRightToLeft",
  props: Schema.Struct({}),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .attr("dir", "rtl")
      .children(
        ButtonGroup(h, { element: h.div.attr("aria-label", "Actions") }).children(
          Button(h, { variant: "outline" }).children("First"),
          Button(h, { variant: "outline" }).children("Middle"),
          Button(h, { variant: "outline" }).children("Last")
        )
      ),
});

/** A computed length in px, such as a corner radius. */
const px = (value: string): number => Number.parseFloat(value);

function button(name: string): HTMLElement {
  const found = page.getByRole("button", { name, exact: true }).element();
  if (!(found instanceof HTMLElement)) throw new Error(`Expected a button named ${name}`);
  return found;
}

describe("ButtonGroup", () => {
  it.each([
    ["horizontal", "row"],
    ["vertical", "column"],
  ] as const)("lays a %s group out as a flex %s", async (orientation, flexDirection) => {
    const { host } = mount(orientation);
    const group = page.getByRole("group", { name: "Actions" });
    await expect.element(group).toHaveAttribute("data-slot", "button-group");
    await expect.element(group).toHaveAttribute("data-orientation", orientation);
    expect(getComputedStyle(group.element()).flexDirection).toBe(flexDirection);
    await assertNoAxeViolations(host);
  });

  it("draws the hairline as a separator across the group's axis and the text segment on the given tag", async () => {
    mount("horizontal");
    const separator = page.getByRole("separator");
    await expect.element(separator).toHaveAttribute("data-slot", "button-group-separator");
    await expect.element(separator).toHaveAttribute("aria-orientation", "vertical");
    const text = page.getByText("Draft").element();
    expect(text.tagName).toBe("LABEL");
    expect(text.getAttribute("data-slot")).toBe("button-group-text");
  });

  it("rounds and borders its outer ends right to left", async () => {
    mountEffect((container, key) => BrowserHost.mount(RightToLeft, {}, container, { key }));
    await expect.element(page.getByRole("group", { name: "Actions" })).toBeInTheDocument();
    const firstButton = button("First");
    const lastButton = button("Last");
    // Right to left, the first button is the rightmost.
    expect(firstButton.getBoundingClientRect().left).toBeGreaterThan(lastButton.getBoundingClientRect().left);
    const first = getComputedStyle(firstButton);
    expect(px(first.borderTopRightRadius)).toBeGreaterThan(0);
    expect(px(first.borderBottomRightRadius)).toBeGreaterThan(0);
    expect(px(first.borderTopLeftRadius)).toBe(0);
    expect(px(first.borderBottomLeftRadius)).toBe(0);
    const middle = getComputedStyle(button("Middle"));
    expect(px(middle.borderTopLeftRadius)).toBe(0);
    expect(px(middle.borderTopRightRadius)).toBe(0);
    expect(px(middle.borderBottomLeftRadius)).toBe(0);
    expect(px(middle.borderBottomRightRadius)).toBe(0);
    const last = getComputedStyle(lastButton);
    expect(px(last.borderTopLeftRadius)).toBeGreaterThan(0);
    expect(px(last.borderBottomLeftRadius)).toBeGreaterThan(0);
    expect(px(last.borderTopRightRadius)).toBe(0);
    expect(px(last.borderBottomRightRadius)).toBe(0);
    expect(px(last.borderLeftWidth)).toBeGreaterThan(0);
  });

  it("tabs between the buttons and does not rove on the arrow keys", async () => {
    mount("horizontal");
    button("Save").focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(button("Cancel"));
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(button("Save"));
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(button("Save"));
  });
});
