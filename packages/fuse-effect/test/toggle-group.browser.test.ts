import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertFocusRingAtBothDensities } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { expectStateFill } from "../../fuse/test/forced-highlight.ts";
import { withForcedColors } from "../../fuse/test/media-emulation.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { ToggleGroup } from "../src/toggle-group";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's toggle-group.browser.test.tsx: one item pressed at a time,
// emptied by a second press, arrow keys that follow the orientation, `data-spacing` and `--gap` from
// `spacing` with the consumer's style kept, a segmented group that rounds only its outer corners,
// a nested group that keeps its own look, and the shared focus ring at both densities.

const GroupMessage = UiSchema.TaggedEnum({ Toggled: { value: Schema.Array(Schema.String) } });

const GroupProps = Schema.Struct({
  label: Schema.String,
  values: Schema.Array(Schema.String),
  orientation: Schema.Literals(["horizontal", "vertical"]),
  spacing: Schema.Finite,
  variant: Schema.NullOr(Schema.Literals(["default", "outline"])),
  style: Schema.NullOr(Schema.String),
  /** A second group drawn inside the first, after its items, with spacing 2. */
  nested: Schema.NullOr(Schema.String),
  /** The text direction of the fixture's wrapper. */
  dir: Schema.NullOr(Schema.Literal("rtl")),
});

type GroupOptions = typeof GroupProps.Type;

/** A Fuse toggle group whose value lives in the model, with a log of every value it asked for. */
const Group = Html.component({
  name: "ToggleGroupFixture",
  props: GroupProps,
  model: Schema.Struct({ value: Schema.Array(Schema.String), asked: Schema.Array(Schema.String) }),
  message: GroupMessage,
}).make({
  init: () => ({ value: [], asked: [] }),
  update: {
    Toggled: ($, { value }) => $.evolve({ value, asked: [...$.model.asked, `[${value.join(",")}]`] }),
  },
  view: (h, model) => {
    const options = h.props;
    const items = options.values.map((value) => ({ value }));
    const nested = options.nested;
    return (options.dir === null ? h.div : h.div.attr("dir", options.dir)).children(
      h.button.attr("type", "button").children("Before"),
      ToggleGroup(h, {
        props: { value: model.value, items, orientation: options.orientation },
        onEmit: { Toggled: ({ value }) => GroupMessage.Toggled({ value }) },
        spacing: options.spacing,
        variant: options.variant ?? undefined,
        view: (group) => {
          const root = group.root(h.div.attr("aria-label", options.label));
          return (options.style === null ? root : root.attr("style", options.style)).children(
            ...options.values.map((value) => group.item({ element: h.button, value }).children(value)),
            nested === null
              ? null
              : ToggleGroup(h, {
                  props: { value: [], items: [{ value: nested }] },
                  onEmit: { Toggled: () => undefined },
                  variant: "outline",
                  view: (inner) =>
                    inner
                      .root(h.div.attr("aria-label", "Inner"))
                      .children(
                        inner.itemWith({ element: h.button, value: nested, size: "lg" }).children(nested)
                      ),
                })
          );
        },
      }),
      h.output.attr("aria-label", "Asked").children(model.asked.join(" "))
    );
  },
});

const DEFAULTS: GroupOptions = {
  label: "Align",
  values: ["Left", "Right"],
  orientation: "horizontal",
  spacing: 2,
  variant: null,
  style: null,
  nested: null,
  dir: null,
};

/** Mounts the fixture and waits for its group to draw. */
async function mount(options: Partial<GroupOptions>) {
  const merged = { ...DEFAULTS, ...options };
  const mounted = mountEffect((container, key) => BrowserHost.mount(Group, merged, container, { key }));
  await expect.element(page.getByRole("group", { name: merged.label, exact: true })).toBeInTheDocument();
  return mounted;
}

/** A computed length in px, such as a corner radius. */
const px = (value: string): number => Number.parseFloat(value);

function groupNamed(name: string): HTMLElement {
  const element = page.getByRole("group", { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) throw new Error(`expected a group named ${name}`);
  return element;
}

function buttonNamed(name: string): HTMLElement {
  const element = page.getByRole("button", { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) throw new Error(`expected a button named ${name}`);
  return element;
}

describe("ToggleGroup", () => {
  it("presses one item at a time and empties on a second press", async () => {
    const { host } = await mount({});
    expect(groupNamed("Align").getAttribute("data-slot")).toBe("toggle-group");
    const left = page.getByRole("button", { name: "Left", exact: true });
    const right = page.getByRole("button", { name: "Right", exact: true });
    await expect.element(left).toHaveAttribute("aria-pressed", "false");
    await expect.element(left).toHaveAttribute("data-slot", "toggle-group-item");
    await expect.element(left).toHaveAttribute("data-skeleton-part", "toggle-group-item");

    await userEvent.click(left);
    await expect.element(left).toHaveAttribute("aria-pressed", "true");
    await expect.element(right).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(right);
    await expect.element(left).toHaveAttribute("aria-pressed", "false");
    await expect.element(right).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(right);
    await expect.element(right).toHaveAttribute("aria-pressed", "false");
    await expect.element(page.getByRole("status", { name: "Asked" })).toHaveTextContent("[Left] [Right] []");
    await assertNoAxeViolations(host);
  });

  it("navigates with ArrowUp and ArrowDown when vertical, and ignores ArrowRight", async () => {
    await mount({ label: "Stack", values: ["One", "Two"], orientation: "vertical" });
    expect(groupNamed("Stack").getAttribute("data-orientation")).toBe("vertical");

    buttonNamed("One").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(buttonNamed("One"));
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(buttonNamed("Two"));
    await userEvent.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(buttonNamed("One"));
  });

  it("writes data-spacing and --gap from spacing, including 0, and rounds only a segmented group's outer corners", async () => {
    await mount({ label: "Segmented", values: ["One", "Two"], spacing: 0, variant: "outline" });
    const segmented = groupNamed("Segmented");
    expect(segmented.getAttribute("data-spacing")).toBe("0");
    expect(segmented.style.getPropertyValue("--gap")).toBe("0");
    const first = getComputedStyle(buttonNamed("One"));
    const last = getComputedStyle(buttonNamed("Two"));
    expect(px(first.borderTopLeftRadius)).toBeGreaterThan(0);
    expect(px(first.borderTopRightRadius)).toBe(0);
    expect(px(last.borderTopLeftRadius)).toBe(0);
    expect(px(last.borderTopRightRadius)).toBeGreaterThan(0);
  });

  it("rounds and borders a segmented group's outer ends right to left", async () => {
    await mount({
      label: "Segmented",
      values: ["First", "Middle", "Last"],
      spacing: 0,
      variant: "outline",
      dir: "rtl",
    });
    const firstItem = buttonNamed("First");
    const lastItem = buttonNamed("Last");
    // Right to left, the first item is the rightmost.
    expect(firstItem.getBoundingClientRect().left).toBeGreaterThan(lastItem.getBoundingClientRect().left);
    const first = getComputedStyle(firstItem);
    expect(px(first.borderTopRightRadius)).toBeGreaterThan(0);
    expect(px(first.borderBottomRightRadius)).toBeGreaterThan(0);
    expect(px(first.borderTopLeftRadius)).toBe(0);
    expect(px(first.borderBottomLeftRadius)).toBe(0);
    const middle = getComputedStyle(buttonNamed("Middle"));
    expect(px(middle.borderTopLeftRadius)).toBe(0);
    expect(px(middle.borderTopRightRadius)).toBe(0);
    expect(px(middle.borderBottomLeftRadius)).toBe(0);
    expect(px(middle.borderBottomRightRadius)).toBe(0);
    const last = getComputedStyle(lastItem);
    expect(px(last.borderTopLeftRadius)).toBeGreaterThan(0);
    expect(px(last.borderBottomLeftRadius)).toBeGreaterThan(0);
    expect(px(last.borderTopRightRadius)).toBe(0);
    expect(px(last.borderBottomRightRadius)).toBe(0);
    expect(px(last.borderLeftWidth)).toBeGreaterThan(0);
  });

  it("keeps --gap beside the consumer's own inline style", async () => {
    await mount({ label: "Full width", values: ["One"], spacing: 3, style: "width:100%" });
    const fullWidth = groupNamed("Full width");
    expect(fullWidth.style.width).toBe("100%");
    expect(fullWidth.style.getPropertyValue("--gap")).toBe("3");
  });

  it("takes the item's look from its own group, not from a segmented ancestor group", async () => {
    await mount({
      label: "Outer",
      values: ["Outer item"],
      spacing: 0,
      variant: "outline",
      nested: "Inner item",
    });
    // The spaced inner group's lone item is a free-standing toggle: every corner stays round.
    const inner = buttonNamed("Inner item");
    expect(inner.getAttribute("data-spacing")).toBe("2");
    expect(inner.getAttribute("data-size")).toBe("lg");
    const corners = getComputedStyle(inner);
    expect(px(corners.borderTopLeftRadius)).toBeGreaterThan(0);
    expect(px(corners.borderTopRightRadius)).toBeGreaterThan(0);
    expect(px(corners.borderBottomLeftRadius)).toBeGreaterThan(0);
    expect(px(corners.borderBottomRightRadius)).toBeGreaterThan(0);
  });

  it("draws an item at the recipe's defaults when the group sets no look", async () => {
    await mount({});
    const item = buttonNamed("Left");
    expect(item.getAttribute("data-size")).toBe("default");
    expect(item.getAttribute("data-variant")).toBe("default");
    expect(groupNamed("Align").hasAttribute("data-variant")).toBe(false);
    expect(getComputedStyle(item).backgroundColor).toBe("rgba(0, 0, 0, 0)");
  });

  it("paints the shared ring on keyboard focus-visible and not on mouse focus, at both densities", async () => {
    await mount({});
    await assertFocusRingAtBothDensities(buttonNamed("Before"), buttonNamed("Left"));
  });
});

const SpacedProps = Schema.Struct({ variant: Schema.Literals(["default", "outline"]) });

/** A spaced group of two items labeled "Bold" that can press several at once, the first pressed. */
const Spaced = Html.component({
  name: "ToggleGroupSpaced",
  props: SpacedProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.attr("style", "padding: 8px").children(
      ToggleGroup(h, {
        props: { value: ["first"], items: [{ value: "first" }, { value: "second" }], multiple: true },
        variant: h.props.variant,
        view: (group) =>
          group
            .root(h.div.attr("aria-label", "Spaced"))
            .children(
              group
                .item({ element: h.button.attr("data-testid", "pressed"), value: "first" })
                .children("Bold"),
              group
                .item({ element: h.button.attr("data-testid", "unpressed"), value: "second" })
                .children("Bold")
            ),
      })
    ),
});

async function testElement(id: string): Promise<HTMLElement> {
  await expect.element(page.getByTestId(id)).toBeInTheDocument();
  const found = page.getByTestId(id).element();
  if (!(found instanceof HTMLElement)) throw new Error(`Expected an HTML element ${id}`);
  return found;
}

// Expectations come from React Fuse's toggle.browser.test.tsx "pressed face in forced-colors mode",
// its spaced ToggleGroup layout.
describe("ToggleGroup pressed face in forced-colors mode", () => {
  it.each(["default", "outline"] as const)(
    "fills a pressed spaced %s item, apart from an unpressed one",
    async (variant) => {
      await withForcedColors("active", async () => {
        const { host } = mountEffect((container, key) =>
          BrowserHost.mount(Spaced, { variant }, container, { key })
        );
        stampTheme(host, fkasPrivate);
        await expectStateFill(await testElement("pressed"), await testElement("unpressed"), "pressed");
      });
    }
  );
});
