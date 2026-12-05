import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { fieldValidationProps } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";
import * as Validation from "effect/ui/Validation";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertFocusRingOnKeyboardAbsentOnMouse } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { cssVarColor } from "../../fuse/test/css-var-color.ts";
import { wheelAtPointer } from "../../fuse/test/pointer-press.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Button } from "../src/button";
import { Field } from "../src/field";
import { Form } from "../src/form";
import { CaretDown, Check } from "../src/icons";
import { makeSelect, Select } from "../src/select";
import { betweenDevicePixels, toDevicePixel } from "./device-pixel";
import { mountEffect } from "./mount";
import { expectPopoverBoxReset } from "./popover-box";

// Expectations come from React Fuse's select.browser.test.tsx: a press opens a listbox in Fuse's
// `select-content`, Escape closes it with focus back on the trigger, a press on an option picks it
// once and closes, the arrow keys, Home and End move the highlight and Enter picks, typing on the
// closed trigger picks without opening, the trigger writes `data-size`, the popup writes
// `data-align-trigger`, the popup lies over its trigger by default and opens `sideOffset` below it
// when it does not align, a long list scrolls under its arrows and pages with PageDown and PageUp,
// Tab closes it onto the next control, a group is named by its label, the trigger takes the shared
// focus ring, and a read-only trigger takes the muted fill. The Field and Form cases follow the
// kit's own Select documentation: the trigger is a `field.member` inside `field.focusWithin`, named
// by `select.label`.

const FRUITS = [
  { value: "apple", label: "Apple" },
  { value: "banana", label: "Banana" },
  { value: "cherry", label: "Cherry", disabled: true },
  { value: "date", label: "Date" },
] as const;

/** Options named "Option 1" on, as many as `count`. */
const numbered = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    value: `option-${String(index + 1)}`,
    label: `Option ${String(index + 1)}`,
  }));

const LONG = numbered(12);

/** More options than the viewport holds, so the popup over the trigger meets the viewport's edges. */
const MANY = numbered(40);

/** React Fuse's `Select.Content` default `sideOffset`, in px. */
const REACT_FUSE_SIDE_OFFSET = 4;

/**
 * The gap Base UI keeps between a popup over its trigger and the viewport's top and bottom, in px,
 * measured in React Fuse with and without a margin reset.
 */
const BASE_UI_VIEWPORT_GAP = 10;

const AppMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean, reason: Schema.String },
  Picked: { value: Schema.NullOr(Schema.String) },
});

const AppProps = Schema.Struct({
  /** Which options the select lists. */
  list: Schema.Literals(["fruits", "long", "many"]),
  /** The select's `alignItemWithTrigger`. */
  aligned: Schema.Boolean,
  /** The popup's `sideOffset`, or React Fuse's 4 when left out. */
  sideOffset: Schema.optional(Schema.Finite),
  /** The trigger's size. */
  size: Schema.Literals(["sm", "default"]),
  readOnly: Schema.Boolean,
  disabled: Schema.Boolean,
  /** The space above the trigger in px. */
  above: Schema.Finite,
  /** Whether the select sits in a `<label>` for an input outside it. */
  labelled: Schema.Boolean,
  /** The value selected from the start, or none when left out. */
  value: Schema.optional(Schema.String),
  /**
   * How the view draws the select: through `triggerWithCaret`, `itemRow` and `content`, or
   * `composed` from the kit-named parts `trigger`, `icon`, `item`, `itemText`, `itemIndicator`,
   * `positioner`, `popup` and `list`, as a consumer may compose them, at the default size.
   * `content` when left out.
   */
  draw: Schema.optional(Schema.Literals(["content", "composed"])),
});

/**
 * A "Before" button, a Fuse select whose open state and value live in the model, and an "After"
 * button, beside the picks and close reasons it prints so a test reads what each input sent.
 */
const App = Html.component({
  name: "App",
  props: AppProps,
  model: Schema.Struct({
    open: Schema.Boolean,
    value: Schema.NullOr(Schema.String),
    picks: Schema.Array(Schema.String),
    closes: Schema.Array(Schema.String),
  }),
  message: AppMessage,
}).make({
  init: ({ props }) => ({ open: false, value: props.value ?? null, picks: [], closes: [] }),
  update: {
    Requested: ($, { open, reason }) =>
      $.evolve({ open: () => open, closes: (all) => (open ? all : [...all, reason]) }),
    Picked: ($, { value }) => $.evolve({ value: () => value, picks: (all) => [...all, String(value)] }),
  },
  view: (h, model) => {
    const props = h.props;
    const items = props.list === "fruits" ? FRUITS : props.list === "long" ? LONG : MANY;
    const select = Select(h, {
      props: {
        open: model.open,
        value: model.value,
        items,
        placeholder: "Pick a fruit",
        alignItemWithTrigger: props.aligned,
        sideOffset: props.sideOffset,
        readOnly: props.readOnly,
        disabled: props.disabled,
      },
      onEmit: {
        RequestedOpen: ({ reason }) => AppMessage.Requested({ open: true, reason }),
        RequestedClose: ({ reason }) => AppMessage.Requested({ open: false, reason }),
        Picked: ({ value }) => AppMessage.Picked({ value: Predicate.isString(value) ? value : null }),
        Settled: () => undefined,
      },
      view: (select) => {
        const composed = props.draw === "composed";
        const labels = new Map<string, string>(items.map((item) => [item.value, item.label]));
        // An option drawn by `itemRow`, or composed by hand from the kit-named `item`, `itemText`
        // and `itemIndicator`, as a consumer may compose them.
        const row = (value: string, label?: string) =>
          composed
            ? select
                .item({ element: h.div, value })
                .children(
                  select.itemText(h.div).children(label ?? labels.get(value) ?? value),
                  select.itemIndicator({ element: h.span, value })?.children(Check(h))
                )
            : label === undefined
              ? select.itemRow({ element: h.div, value })
              : select.itemRow({ element: h.div, value }, label);
        const options =
          props.list === "fruits"
            ? [
                select
                  .group({ element: h.div, group: "tree" })
                  .children(
                    select.groupLabel({ element: h.div, group: "tree" }).children("Tree fruit"),
                    row("apple"),
                    row("banana", "Banana")
                  ),
                select.separator(h.div),
                row("cherry"),
                row("date"),
              ]
            : items.map(({ value }) => row(value));
        const name = h.button.attr("aria-label", "Fruit");
        return h.div.children(
          composed
            ? select.trigger(name).children(select.value(h.span), select.icon(h.span).children(CaretDown(h)))
            : select.triggerWithCaret(name, { size: props.size }).children(select.value(h.span)),
          composed
            ? select
                .positioner(h.div)
                .children(select.popup(h.div).children(select.list(h.div).children(...options)))
            : select.content({}, options)
        );
      },
    });
    return h.div
      .attr("style", `padding-top:${String(props.above)}px`)
      .children(
        Button(h).children("Before"),
        props.labelled ? h.label.attr("for", "labelled-input").children("Fruit for ", select) : select,
        props.labelled ? h.input.attr("id", "labelled-input") : null,
        Button(h).children("After"),
        h.output.attr("aria-label", "Picks").children(model.picks.join(",")),
        h.output.attr("aria-label", "Closes").children(model.closes.join(","))
      );
  },
});

const mount = (props: Partial<typeof AppProps.Type> = {}, parent: Element = document.body) =>
  mountEffect(
    (container, key) =>
      BrowserHost.mount(
        App,
        {
          list: "fruits",
          aligned: true,
          size: "default",
          readOnly: false,
          disabled: false,
          above: 0,
          labelled: false,
          ...props,
        },
        container,
        { key }
      ),
    parent
  );

const trigger = () => page.getByRole("combobox", { name: "Fruit" });
/** The element, or a failure that names what was missing. */
function present(element: Element | null | undefined, what: string): HTMLElement {
  if (!(element instanceof HTMLElement)) throw new Error(`Expected ${what}`);
  return element;
}

const triggerElement = (): HTMLElement => present(trigger().element(), "the trigger");
const listbox = (): HTMLElement => present(page.getByRole("listbox").element(), "the listbox");
const content = (): HTMLElement =>
  present(document.querySelector('[data-slot="select-content"]'), "the popup");
const option = (name: string): HTMLElement =>
  present(page.getByRole("option", { name, exact: true }).element(), `the ${name} option`);
const picks = () => page.getByRole("status", { name: "Picks" });
const closes = () => page.getByRole("status", { name: "Closes" });

const highlighted = (): HTMLElement | undefined =>
  [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((row) =>
    row.hasAttribute("data-highlighted")
  );

const isOpen = (): boolean => document.querySelector('[data-slot="select-content"][data-open]') !== null;

/**
 * Waits until the popup is shown and its entrance transition is done, so a measure holds still. The
 * transition starts once the kit drops the starting style, so the wait outlasts that frame first.
 */
async function opened(): Promise<HTMLElement> {
  await vi.waitFor(() => {
    expect(isOpen()).toBe(true);
    expect(content().hasAttribute("data-starting-style")).toBe(false);
  });
  await Promise.allSettled(
    content()
      .getAnimations()
      .map((animation) => animation.finished)
  );
  return listbox();
}

async function closed(): Promise<void> {
  await vi.waitFor(() => expect(isOpen()).toBe(false));
}

/** Opens with ArrowDown and waits until the highlighted option has focus. */
async function openWithArrowDown(): Promise<void> {
  triggerElement().focus();
  await userEvent.keyboard("{ArrowDown}");
  await opened();
  await vi.waitFor(() => expect(document.activeElement).toBe(highlighted()));
}

/** The arrow over one end of the list, while it is drawn. */
const scrollArrow = (edge: "top" | "bottom"): HTMLElement | null =>
  document.querySelector<HTMLElement>(
    `[data-slot="${edge === "top" ? "select-scroll-up-button" : "select-scroll-down-button"}"]`
  );

describe("Select", () => {
  beforeEach(() => {
    window.scrollTo(0, 0);
  });

  it("opens from a press into Fuse's popup in the top layer, and passes axe", async () => {
    const { host } = mount();
    await userEvent.click(trigger());
    await opened();
    expect(content().getAttribute("data-slot")).toBe("select-content");
    expect(content().parentElement?.matches(":popover-open")).toBe(true);
    expect(option("Apple").getAttribute("data-slot")).toBe("select-item");
    await expect.element(trigger()).toHaveAttribute("aria-expanded", "true");
    await assertNoAxeViolations(host);
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    mount();
    await userEvent.click(trigger());
    await opened();
    await userEvent.keyboard("{Escape}");
    await closed();
    await expect.element(trigger()).toHaveFocus();
    await expect.element(closes()).toHaveTextContent("escape-key");
  });

  it("picks an option from a press once, closes, and shows its label on the trigger", async () => {
    mount();
    await userEvent.click(trigger());
    await opened();
    await userEvent.click(option("Banana"));
    await closed();
    await vi.waitFor(() => expect(picks().element().textContent).toBe("banana"));
    await expect.element(trigger()).toHaveTextContent("Banana");
    await expect.element(trigger()).toHaveFocus();
  });

  it("draws the label from items, a check on the selected option only, and the caret last", async () => {
    mount();
    await userEvent.click(trigger());
    await opened();
    await userEvent.click(option("Date"));
    await closed();
    await userEvent.click(trigger());
    await opened();
    expect(option("Apple").textContent).toBe("Apple");
    expect(option("Date").querySelector("svg")).not.toBeNull();
    expect(option("Apple").querySelector("svg")).toBeNull();
    const caret = triggerElement().lastElementChild;
    expect(caret?.tagName).toBe("svg");
    expect(caret?.getAttribute("aria-hidden")).toBe("true");
    expect(caret?.hasAttribute("data-popup-open")).toBe(true);
  });

  // Unit under test: the trigger and the option rows, drawn by the composites and composed by hand
  // from the kit-named parts. Oracle: React Fuse's Select.Trigger and Select.Item, by hand: a flex
  // trigger whose square caret ends it and turns half a turn while open, and a flex row whose text
  // fills it up to the room at its end, where its check sits, centered on the row.
  it.each(["content", "composed"] as const)(
    "draws the trigger with its caret and the option rows with their check when drawn by %s",
    async (draw) => {
      mount({ draw, value: "date" });
      const button = triggerElement();
      expect(button.getAttribute("data-slot")).toBe("select-trigger");
      expect(button.getAttribute("data-size")).toBe("default");
      expect(getComputedStyle(button).display).toBe("flex");
      const caret = button.lastElementChild;
      if (caret === null) throw new Error("Expected the caret");
      const caretBox = caret.getBoundingClientRect();
      const buttonBox = button.getBoundingClientRect();
      // A square caret at the end of the trigger's content box.
      const style = getComputedStyle(button);
      expect(caretBox.width).toBe(caretBox.height);
      expect(caretBox.right).toBeCloseTo(
        buttonBox.right - Number.parseFloat(style.borderRightWidth) - Number.parseFloat(style.paddingRight),
        1
      );
      expect(getComputedStyle(caret).rotate).toBe("none");

      await userEvent.click(button);
      await opened();
      await vi.waitFor(() => {
        expect(getComputedStyle(caret).rotate).toBe("180deg");
      });
      const date = option("Date");
      expect(date.getAttribute("data-slot")).toBe("select-item");
      expect(getComputedStyle(date).display).toBe("flex");
      const text = present(date.querySelector("[data-select-item-text]"), "the option's text");
      const check = present(date.querySelector("span[aria-hidden='true']"), "the check");
      const row = date.getBoundingClientRect();
      const box = check.getBoundingClientRect();
      expect(Math.abs(box.top + box.height / 2 - (row.top + row.height / 2))).toBeLessThanOrEqual(0.5);
      // The text fills the row up to the room it keeps at its end, and the check sits in that room.
      const room = row.right - Number.parseFloat(getComputedStyle(date).paddingRight);
      expect(text.getBoundingClientRect().right).toBeCloseTo(room, 1);
      expect(box.left).toBeGreaterThanOrEqual(
        row.right - Number.parseFloat(getComputedStyle(date).paddingRight)
      );
      expect(box.right).toBeLessThanOrEqual(row.right);
      expect(option("Apple").querySelector("svg")).toBeNull();
    }
  );

  it("moves the highlight with the arrows, Home and End, and picks with Enter", async () => {
    mount();
    await openWithArrowDown();
    expect(highlighted()?.textContent).toBe("Apple");
    await userEvent.keyboard("{ArrowDown}");
    expect(highlighted()?.textContent).toBe("Banana");
    await userEvent.keyboard("{ArrowUp}");
    expect(highlighted()?.textContent).toBe("Apple");
    await userEvent.keyboard("{End}");
    expect(highlighted()?.textContent).toBe("Date");
    await userEvent.keyboard("{Home}");
    expect(highlighted()?.textContent).toBe("Apple");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");
    await closed();
    await vi.waitFor(() => expect(picks().element().textContent).toBe("banana"));
  });

  it("picks from the closed trigger by typing, without opening", async () => {
    mount();
    triggerElement().focus();
    await userEvent.keyboard("b");
    await vi.waitFor(() => expect(picks().element().textContent).toBe("banana"));
    expect(isOpen()).toBe(false);
    await expect.element(trigger()).toHaveTextContent("Banana");
  });

  it("writes data-size for both trigger sizes", async () => {
    const small = mount({ size: "sm" });
    await expect.element(trigger()).toHaveAttribute("data-size", "sm");
    await small.stop();
    mount();
    await expect.element(trigger()).toHaveAttribute("data-size", "default");
  });

  it("writes data-align-trigger from alignItemWithTrigger", async () => {
    const aligned = mount();
    await userEvent.click(trigger());
    await opened();
    expect(content().getAttribute("data-align-trigger")).toBe("true");
    await aligned.stop();
    mount({ aligned: false });
    await userEvent.click(trigger());
    await opened();
    expect(content().getAttribute("data-align-trigger")).toBe("false");
  });

  it("lays the popup over its trigger by default", async () => {
    mount({ above: 160 });
    await userEvent.click(trigger());
    await opened();
    const popup = content().getBoundingClientRect();
    const box = triggerElement().getBoundingClientRect();
    expect(popup.top).toBeLessThan(box.bottom);
    expect(popup.bottom).toBeGreaterThan(box.top);
    expect(content().getAttribute("data-side")).toBe("none");
  });

  it("opens sideOffset below its trigger inside a transformed ancestor when it does not align", async () => {
    // Not the default of 4, so a popup that ignored the prop would sit 4px off.
    const sideOffset = 12;
    const ancestor = document.createElement("div");
    ancestor.style.cssText = "transform:translateZ(0);margin:160px 0 0 120px";
    document.body.append(ancestor);
    try {
      mountEffect(
        (container, key) =>
          BrowserHost.mount(
            App,
            {
              list: "fruits",
              aligned: false,
              sideOffset,
              size: "default",
              readOnly: false,
              disabled: false,
              above: 0,
              labelled: false,
            },
            container,
            { key }
          ),
        ancestor
      );
      await userEvent.click(trigger());
      await opened();
      const popup = content().getBoundingClientRect();
      const box = triggerElement().getBoundingClientRect();
      expect(popup.top - box.bottom).toBeCloseTo(sideOffset, 0);
      expect(popup.left).toBeLessThan(box.right);
      expect(popup.right).toBeGreaterThan(box.left);
    } finally {
      ancestor.remove();
    }
  });

  it("opens React Fuse's 4px below its trigger when it does not align", async () => {
    mount({ aligned: false });
    await userEvent.click(trigger());
    await opened();
    expect(content().getAttribute("data-side")).toBe("bottom");
    expect(
      content().getBoundingClientRect().top - triggerElement().getBoundingClientRect().bottom
    ).toBeCloseTo(REACT_FUSE_SIDE_OFFSET, 0);
  });

  // Unit under test: the popup's place in device pixels beside its trigger. Oracle: Floating UI's
  // rounding for Base UI's positioners, applied by hand to the trigger's box: centered on it, and
  // 4px below its bottom. The second select asks to cover its trigger but falls back beside it near
  // the viewport's top, and the kit places it beside the trigger only after the fall back.
  // A popup composed from the kit-named parts is placed by the same positioner part, which also
  // resets the browser's popover box.
  it.each(["content", "composed"] as const)(
    "places the popup drawn by %s beside its trigger on the device pixel nearest its exact place, also after it falls back",
    async (draw) => {
      const onDevicePixel = () => {
        const target = triggerElement().getBoundingClientRect();
        const box = content().getBoundingClientRect();
        const left = target.left + target.width / 2 - box.width / 2;
        expect(content().getAttribute("data-side")).toBe("bottom");
        expect(betweenDevicePixels(left), "the popup's exact start sits between device pixels").toBe(true);
        expect(betweenDevicePixels(target.bottom), "the trigger's bottom sits between device pixels").toBe(
          true
        );
        expect(box.left).toBe(toDevicePixel(left));
        expect(box.top).toBe(toDevicePixel(target.bottom + REACT_FUSE_SIDE_OFFSET));
      };
      const beside = mount({ aligned: false, above: 200, draw });
      beside.host.style.marginLeft = "120.3px";
      beside.host.style.marginTop = "10.3px";
      await userEvent.click(trigger());
      await opened();
      expectPopoverBoxReset(present(content().parentElement, "the positioner"));
      await vi.waitFor(onDevicePixel);
      await beside.stop();

      const fallen = mount({ draw });
      await expect.element(trigger()).toBeInTheDocument();
      // The trigger's top 10.3px down, inside the 20px edge zone where the popup falls back.
      fallen.host.style.marginLeft = "120.3px";
      fallen.host.style.marginTop = `${String(10.3 - triggerElement().getBoundingClientRect().top)}px`;
      await userEvent.click(trigger());
      await opened();
      await vi.waitFor(onDevicePixel);
    }
  );

  // Unit under test: the popup's place over its trigger. Oracle: Base UI's Select writes that place
  // unrounded, measured in React Fuse with the trigger between device pixels, so the selected
  // option's text starts exactly where the trigger's value does, as it does here.
  it("lines the selected option's text up exactly with the trigger's value over a trigger between device pixels", async () => {
    const { host } = mount({ above: 200, value: "banana" });
    host.style.marginLeft = "120.3px";
    host.style.marginTop = "10.3px";
    await userEvent.click(trigger());
    await opened();
    expect(content().getAttribute("data-side")).toBe("none");
    const value = present(triggerElement().querySelector('[data-slot="select-value"]'), "the value");
    const text = present(option("Banana").querySelector("[data-select-item-text]"), "the option's text");
    const start = value.getBoundingClientRect().left;
    expect(betweenDevicePixels(start), "the trigger's value starts between device pixels").toBe(true);
    await vi.waitFor(() => {
      expect(text.getBoundingClientRect().left).toBeCloseTo(start, 2);
    });
  });

  // Oracle: Base UI's popup over its trigger keeps 10px from the viewport's top and bottom, under a
  // sheet that resets margins as Tailwind's preflight does and one that does not, measured in
  // React Fuse with this list. The kit reads the positioner's margins as those gaps.
  it("keeps 10px from the viewport's edges over its trigger, under a margin reset too", async () => {
    const reset = document.createElement("style");
    reset.textContent = "* { margin: 0 }";
    document.head.append(reset);
    onTestFinished(() => reset.remove());
    mount({ list: "many", above: 300, value: "option-20" });
    await userEvent.click(trigger());
    await opened();
    expect(content().getAttribute("data-side")).toBe("none");
    const box = content().getBoundingClientRect();
    expect(box.top).toBeCloseTo(BASE_UI_VIEWPORT_GAP, 0);
    expect(document.documentElement.clientHeight - box.bottom).toBeGreaterThanOrEqual(
      BASE_UI_VIEWPORT_GAP - 0.5
    );
  });

  // The popup opens over the trigger, so after a press the pointer rests on the list. The arrow keys
  // scroll the list under it, and the option that comes under a still pointer must not take the
  // highlight, as in Base UI.
  it("keeps the keyboard's highlight while the list scrolls under a still pointer", async () => {
    const cap = document.createElement("style");
    cap.textContent = '[data-slot="select-content"] { max-height: 160px }';
    document.head.append(cap);
    onTestFinished(() => cap.remove());
    mount({ list: "long", above: 120 });
    await userEvent.click(trigger());
    await opened();
    await vi.waitFor(() => expect(highlighted()?.textContent).toBe("Option 1"));
    for (let step = 0; step < 8; step += 1) await userEvent.keyboard("{ArrowDown}");
    expect(listbox().scrollTop).toBeGreaterThan(0);
    await vi.waitFor(() => expect(highlighted()?.textContent).toBe("Option 9"));
    expect(document.activeElement).toBe(option("Option 9"));
  });

  it("names a group from its label and draws a presentational separator", async () => {
    mount();
    await userEvent.click(trigger());
    await opened();
    await expect.element(page.getByRole("group", { name: "Tree fruit" })).toBeInTheDocument();
    const line = document.querySelector('[data-slot="select-separator"]');
    expect(line?.getAttribute("role")).toBe("presentation");
    expect(line?.hasAttribute("aria-orientation")).toBe(false);
  });

  it("gives the trigger the shared keyboard focus ring", async () => {
    mount();
    const before = present(page.getByRole("button", { name: "Before" }).element(), "the Before button");
    await assertFocusRingOnKeyboardAbsentOnMouse(before, triggerElement());
  });

  it("fills a read-only trigger with the muted fill and a disabled read-only one with the card fill", async () => {
    // cssVarColor reads a role token under the theme's attributes.
    const scope = document.createElement("div");
    stampTheme(scope, fkasPrivate);
    document.body.append(scope);
    onTestFinished(() => scope.remove());
    const editable = mount({}, scope);
    expect(getComputedStyle(triggerElement()).backgroundColor).toBe(cssVarColor(triggerElement(), "--card"));
    await editable.stop();
    const readOnly = mount({ readOnly: true }, scope);
    expect(getComputedStyle(triggerElement()).backgroundColor).toBe(cssVarColor(triggerElement(), "--muted"));
    await readOnly.stop();
    mount({ readOnly: true, disabled: true }, scope);
    expect(getComputedStyle(triggerElement()).backgroundColor).toBe(cssVarColor(triggerElement(), "--card"));
  });

  describe("long list", () => {
    // 12 rows in a popup capped at 160px, so the list overflows whichever way the popup opens. The
    // trigger sits 120px down, so the popup has room to align with it.
    // React Fuse's case caps the popup with an inline `max-height`. Here an unlayered rule does it,
    // which wins over the recipe's `max-h-(--available-height)` in its cascade layer.
    const long = (aligned: boolean, popupHeight = 160) => {
      const cap = document.createElement("style");
      cap.textContent = `[data-slot="select-content"] { max-height: ${String(popupHeight)}px }`;
      document.head.append(cap);
      onTestFinished(() => cap.remove());
      return mount({ list: "long", aligned, above: 120 });
    };

    /** Opens with a press and waits until the popup, with no option highlighted, has focus. */
    async function openWithClickToPopupFocus(): Promise<HTMLElement> {
      await userEvent.click(trigger());
      const list = await opened();
      await vi.waitFor(() => expect(document.activeElement).toBe(content()));
      expect(highlighted()).toBeUndefined();
      return list;
    }

    // The visible top or bottom edge of the list, measured from the top of its content.
    function visibleEdge(list: HTMLElement, edge: "top" | "bottom"): number {
      const arrow = present(scrollArrow(edge), `the ${edge} arrow`).getBoundingClientRect();
      const offset = (edge === "top" ? arrow.bottom : arrow.top) - list.getBoundingClientRect().top;
      return list.scrollTop + offset;
    }

    it("shows the scroll-down arrow beside the trigger, and hovering it scrolls the list", async () => {
      long(false);
      await userEvent.click(trigger());
      const list = await opened();
      const arrow = await vi.waitFor(() => present(scrollArrow("bottom"), "the bottom arrow"));
      expect(list.scrollTop).toBe(0);
      await userEvent.hover(arrow, { scroll: "none" });
      await vi.waitFor(() => expect(list.scrollTop).toBeGreaterThan(0));
    });

    it("keeps scrolling the list when a wheel gesture lands on the up arrow", async () => {
      long(true);
      await userEvent.click(trigger());
      const list = await opened();
      const start = list.scrollTop;
      await userEvent.hover(list, { position: { x: list.clientWidth / 2, y: 8 } });
      await wheelAtPointer(72);
      await vi.waitFor(() => expect(list.scrollTop).toBe(start + 72));
      await vi.waitFor(() => expect(scrollArrow("top")).not.toBeNull());
      await wheelAtPointer(72);
      await vi.waitFor(() => expect(list.scrollTop).toBe(start + 144));
    });

    it("scrolls the list by a page with PageDown and PageUp after a press opens it", async () => {
      long(false);
      const list = await openWithClickToPopupFocus();
      list.style.scrollBehavior = "auto";

      const bottomBefore = visibleEdge(list, "bottom");
      await userEvent.keyboard("{PageDown}");
      await vi.waitFor(() => expect(scrollArrow("top")).not.toBeNull());
      expect(Math.abs(visibleEdge(list, "top") - bottomBefore)).toBeLessThanOrEqual(1);
      expect(document.activeElement).toBe(content());

      list.scrollTop = list.scrollHeight;
      await vi.waitFor(() => expect(scrollArrow("bottom")).toBeNull());
      const topBefore = visibleEdge(list, "top");
      await userEvent.keyboard("{PageUp}");
      await vi.waitFor(() => expect(scrollArrow("bottom")).not.toBeNull());
      expect(list.scrollTop).toBeGreaterThan(0);
      expect(Math.abs(visibleEdge(list, "bottom") - topBefore)).toBeLessThanOrEqual(1);
      expect(document.activeElement).toBe(content());
      await userEvent.keyboard("{ArrowDown}");
      await vi.waitFor(() => expect(document.activeElement).toBe(highlighted()));
    });

    it("pages a list shorter than its scroll padding by the list's height", async () => {
      long(false, 46);
      const list = await openWithClickToPopupFocus();
      list.style.scrollBehavior = "auto";
      const style = getComputedStyle(list);
      const padding =
        Number.parseFloat(style.scrollPaddingTop) + Number.parseFloat(style.scrollPaddingBottom);
      const height = list.clientHeight;
      expect(height).toBeGreaterThan(0);
      expect(height).toBeLessThanOrEqual(padding);
      await userEvent.keyboard("{PageDown}");
      expect(list.scrollTop).toBe(height);
    });

    it("closes on Tab after a press opens it and focuses the next control", async () => {
      long(false);
      await openWithClickToPopupFocus();
      await userEvent.keyboard("{Tab}");
      await closed();
      await expect.element(page.getByRole("button", { name: "After" })).toHaveFocus();
    });

    it.each([
      { aligned: true, side: "none" },
      { aligned: false, side: "bottom" },
    ] as const)(
      "keeps the highlighted option clear of both arrows with alignItemWithTrigger=$aligned",
      async ({ aligned, side }) => {
        long(aligned);
        await openWithArrowDown();
        const list = listbox();
        expect(content().getAttribute("data-side")).toBe(side);
        expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);

        for (let step = 0; step < 6; step += 1) await userEvent.keyboard("{ArrowDown}");
        expect(highlighted()?.textContent).toBe("Option 7");
        await vi.waitFor(() => {
          const box = list.getBoundingClientRect();
          const arrow = present(scrollArrow("bottom"), "the bottom arrow").getBoundingClientRect();
          expect(arrow.bottom).toBeCloseTo(box.bottom, 0);
          expect(
            present(highlighted(), "a highlighted option").getBoundingClientRect().bottom
          ).toBeLessThanOrEqual(arrow.top);
        });

        for (let step = 0; step < 4; step += 1) await userEvent.keyboard("{ArrowUp}");
        expect(highlighted()?.textContent).toBe("Option 3");
        await vi.waitFor(() => {
          const box = list.getBoundingClientRect();
          const arrow = present(scrollArrow("top"), "the top arrow").getBoundingClientRect();
          expect(arrow.top).toBeCloseTo(box.top, 0);
          expect(
            present(highlighted(), "a highlighted option").getBoundingClientRect().top
          ).toBeGreaterThanOrEqual(arrow.bottom);
        });
      }
    );
  });
});

describe("Select in a label", () => {
  // A press on the popup's text inside a label would activate the label, which focuses its input
  // and so takes focus out of the popup, closing it.
  it("stays open with focus off the label's input after a press on a group label", async () => {
    mount({ labelled: true });
    await userEvent.click(trigger());
    await opened();
    await userEvent.click(page.getByText("Tree fruit", { exact: true }));
    expect(document.activeElement?.id).not.toBe("labelled-input");
    expect(isOpen()).toBe(true);
  });

  // The guard cancels the default of a click on an option too, which must still pick it.
  it("picks an option pressed in it once, closes, and returns focus to the trigger", async () => {
    mount({ labelled: true });
    await userEvent.click(trigger());
    await opened();
    await userEvent.click(option("Date"));
    await closed();
    await vi.waitFor(() => expect(picks().element().textContent).toBe("date"));
    await expect.element(trigger()).toHaveFocus();
  });
});

// A literal union, so `value`, `item`'s value and `Picked` are typed by it.
const Size = Schema.Literals(["s", "m", "l"]);
const SizeSelect = makeSelect({ value: Size });
const SIZES = [
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
  { value: "l", label: "Large" },
] as const;

// The form holds "" until a size is picked, which the required rule reads as empty.
const Order = Validation.make({
  size: { value: Schema.Literals(["", "s", "m", "l"]), required: "Pick a size." },
});

const OrderMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  PickedSize: { size: Size },
  Submitted: { fields: Schema.Record(Schema.String, Schema.String) },
});

const OrderProps = Schema.Struct({ disabled: Schema.Boolean });

/** A form with one required size select in a Field, which prints what each submit sent. */
const OrderForm = Html.component({
  name: "OrderForm",
  props: OrderProps,
  model: Schema.Struct({
    form: Order.State,
    open: Schema.Boolean,
    sent: Schema.NullOr(Schema.Record(Schema.String, Schema.String)),
  }),
  message: OrderMessage,
}).make({
  init: () => ({ form: Order.init({ size: "" }), open: false, sent: null }),
  update: {
    Requested: ($, { open }) => $.evolve({ open: () => open }),
    PickedSize: ($, { size }) => $.evolve({ form: Order.change("size", size) }),
    Submitted: ($, { fields }) => {
      const form = Order.submit($.model.form);
      return $.evolve({ form: () => form, sent: () => fields });
    },
  },
  view: (h, model) => {
    const props = h.props;
    const { fields } = Order.validate(model.form);
    const size = model.form.values.size;
    return h.div.children(
      Form(h, {
        onEmit: { Submitted: ({ fields: sent }) => OrderMessage.Submitted({ fields: sent }) },
        view: (form) =>
          form.root(h.form.attr("aria-label", "Order")).children(
            Field(h, {
              props: { ...fieldValidationProps(fields.size), disabled: props.disabled, described: true },
              view: (field) =>
                SizeSelect(h, {
                  props: {
                    open: model.open,
                    value: size === "" ? null : size,
                    items: SIZES,
                    name: "size",
                    required: true,
                    placeholder: "Pick",
                    disabled: field.disabled,
                  },
                  onEmit: {
                    RequestedOpen: () => OrderMessage.Requested({ open: true }),
                    RequestedClose: () => OrderMessage.Requested({ open: false }),
                    Picked: ({ value }) =>
                      Predicate.isString(value) ? OrderMessage.PickedSize({ size: value }) : undefined,
                    Settled: () => undefined,
                  },
                  view: (select) =>
                    field
                      .root(h.div)
                      .children(
                        select.label(h.div).children("Size"),
                        field
                          .focusWithin(h.div)
                          .children(
                            select.triggerWithCaret(field.member(h.button)).children(select.value(h.span)),
                            select.content(
                              {},
                              ...SIZES.map(({ value }) => select.itemRow({ element: h.div, value }))
                            )
                          ),
                        field.description(h.p).children("Pick the size to order."),
                        field
                          .error(h.div)
                          ?.children(fields.size._tag === "Invalid" ? fields.size.errors.join(" ") : "")
                      ),
                }),
            }),
            Button(h, { props: { type: "submit" } }).children("Order")
          ),
      }),
      h.output.attr("aria-label", "Sent").children(model.sent === null ? "" : JSON.stringify(model.sent))
    );
  },
});

const mountOrder = (disabled = false) =>
  mountEffect((container, key) => BrowserHost.mount(OrderForm, { disabled }, container, { key }));

const sizeTrigger = () => page.getByRole("combobox", { name: "Size" });
const fieldRoot = (): HTMLElement => present(document.querySelector('[data-slot="field"]'), "the field");

describe("Select in a Field and a Form", () => {
  it("is named by its label, described by the Field, and a press on the label focuses it closed", async () => {
    const { host } = mountOrder();
    await expect.element(sizeTrigger()).toHaveAccessibleDescription("Pick the size to order.");
    // A named select wraps its trigger in a span with the hidden input. The caret stays the
    // trigger's last child, not the span's.
    const button = sizeTrigger().element();
    expect(button.lastElementChild?.tagName).toBe("svg");
    expect(button.parentElement?.querySelector(':scope > input[name="size"]')).not.toBeNull();
    await userEvent.click(page.getByText("Size", { exact: true }));
    await expect.element(sizeTrigger()).toHaveFocus();
    await expect.element(sizeTrigger()).toHaveAttribute("aria-expanded", "false");
    await assertNoAxeViolations(host);
  });

  it("keeps the Field untouched while focus moves into the popup, and touched once it leaves", async () => {
    mountOrder();
    await userEvent.click(sizeTrigger());
    await opened();
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => expect(document.activeElement).toBe(highlighted()));
    expect(fieldRoot().hasAttribute("data-focused")).toBe(true);
    expect(fieldRoot().hasAttribute("data-touched")).toBe(false);
    await userEvent.keyboard("{Escape}");
    await closed();
    await expect.element(sizeTrigger()).toHaveFocus();
    expect(fieldRoot().hasAttribute("data-touched")).toBe(false);
    await userEvent.click(page.getByRole("button", { name: "Order" }));
    await vi.waitFor(() => expect(fieldRoot().hasAttribute("data-touched")).toBe(true));
  });

  it("holds back an empty required submit with the trigger invalid and focused, then submits the pick", async () => {
    mountOrder();
    await userEvent.click(page.getByRole("button", { name: "Order" }));
    await expect.element(sizeTrigger()).toHaveFocus();
    await expect.element(sizeTrigger()).toHaveAttribute("aria-invalid", "true");
    await expect.element(page.getByRole("alert")).toHaveTextContent("Pick a size.");
    await expect.element(sizeTrigger()).toHaveAccessibleDescription(/Pick a size\./);

    await userEvent.click(sizeTrigger());
    await opened();
    await userEvent.click(option("Medium"));
    await closed();
    await expect.element(sizeTrigger()).not.toHaveAttribute("aria-invalid");
    await userEvent.click(page.getByRole("button", { name: "Order" }));
    await expect.element(page.getByRole("status", { name: "Sent" })).toHaveTextContent('{"size":"m"}');
    const form = page.getByRole("form", { name: "Order" }).element();
    if (!(form instanceof HTMLFormElement)) throw new Error("Expected the form");
    expect(new FormData(form).get("size")).toBe("m");
  });

  it("is disabled with its Field and leaves its value out of the form", async () => {
    mountOrder(true);
    await expect.element(sizeTrigger()).toBeDisabled();
    const form = page.getByRole("form", { name: "Order" }).element();
    if (!(form instanceof HTMLFormElement)) throw new Error("Expected the form");
    expect(new FormData(form).has("size")).toBe(false);
  });
});
