import { createRef } from "react";
import type { ReactElement } from "react";

import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { render } from "../../../test/browser-render";
import { withLocale } from "../../../test/locale-matrix";
import { dispatchPredictedPointer } from "../../../test/predicted-pointer";
import {
  cssVarColor,
  effectiveOpacity,
  fkasBranded,
  fkasPrivate,
  px,
  renderThemed,
  roleNamed,
  snapshotDocumentTheme,
  stampDocumentTheme,
} from "../../../test/themed-browser-render";
import { ThemeScope } from "../../theme/theme-scope";
import { Dialog } from "../dialog";
import { Item } from "../item";
import { Sheet } from "../sheet";
import { Tooltip } from "../tooltip";
import { Button } from "./button";

/** A host's outline Button width, unlike the theme's 1px hairline and 2px branded ring. */
const HOST_OUTLINE_WIDTH = "3px";

describe("Button", () => {
  // Each button meets a click, Enter and Space. Disabled and pending block all three; a visually
  // disabled button looks off but still activates on all three, as its JSDoc says.
  it.each([
    ["an enabled", {}, 3],
    ["a disabled", { disabled: true }, 0],
    ["a pending", { isPending: true }, 0],
    ["a visually disabled", { isVisuallyDisabled: true }, 3],
  ] as const)("activates %s button on click, Enter and Space %i times", async (_label, props, expected) => {
    const onClick = vi.fn();
    renderThemed(
      <Button {...props} onClick={onClick}>
        Save
      </Button>
    );
    const button = roleNamed("button", "Save");
    // The native click skips Playwright's actionability check, which reads aria-disabled as disabled.
    button.click();
    button.focus();
    await userEvent.keyboard("{Enter}");
    button.focus();
    await userEvent.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(expected);
  });

  it("keeps focus where it was on mousedown over a visually disabled button", () => {
    const onMouseDown = vi.fn();
    renderThemed(
      <>
        <button type="button">Other</button>
        <Button isVisuallyDisabled onMouseDown={onMouseDown}>
          Looks off
        </Button>
      </>
    );
    const other = roleNamed("button", "Other");
    other.focus();
    roleNamed("button", "Looks off").dispatchEvent(
      new MouseEvent("mousedown", { bubbles: true, cancelable: true })
    );
    expect(document.activeElement).toBe(other);
    expect(onMouseDown).toHaveBeenCalledTimes(1);
  });

  // An element that is not natively disabled announces unavailability through aria-disabled. An
  // explicit consumer value wins; a wrapper forwarding `aria-disabled={undefined}` must not erase it.
  it.each([
    [
      "isVisuallyDisabled",
      <Button key="1" isVisuallyDisabled>
        Probe
      </Button>,
      "true",
    ],
    [
      "isVisuallyDisabled with an explicit false",
      <Button key="2" isVisuallyDisabled aria-disabled="false">
        Probe
      </Button>,
      "false",
    ],
    [
      "focusable disabled forwarded as undefined",
      <Button key="3" disabled focusableWhenDisabled aria-disabled={undefined}>
        Probe
      </Button>,
      "true",
    ],
    [
      "focusable pending forwarded as undefined",
      <Button key="4" isPending aria-disabled={undefined}>
        Probe
      </Button>,
      "true",
    ],
    [
      "non-native disabled forwarded as undefined",
      <Button key="5" render={<a href="/docs" />} nativeButton={false} disabled aria-disabled={undefined}>
        Probe
      </Button>,
      "true",
    ],
  ] as const)("resolves aria-disabled for a %s button", (_label, button, expected) => {
    renderThemed(button);
    expect(roleNamed("button", "Probe").getAttribute("aria-disabled")).toBe(expected);
  });

  // Oracle: the `wrap` JSDoc. A long label wraps inside `Dialog.Footer`, `Sheet.Footer` and
  // `Item.Actions`, as `Toast.Action`, and with `wrap` in any container: the button grows taller
  // than one line and its right edge stays inside the 160px container. In a plain container it keeps
  // one line and runs past the edge. `Toast.Action` is a Button that carries `data-slot="toast-action"`.
  it.each([
    [
      "Dialog.Footer",
      (button: ReactElement) => <Dialog.Footer style={{ width: 160 }}>{button}</Dialog.Footer>,
      {},
      true,
    ],
    [
      "Sheet.Footer",
      (button: ReactElement) => <Sheet.Footer style={{ width: 160 }}>{button}</Sheet.Footer>,
      {},
      true,
    ],
    [
      "Item.Actions",
      (button: ReactElement) => <Item.Actions style={{ width: 160 }}>{button}</Item.Actions>,
      {},
      true,
    ],
    [
      "a Button with Toast.Action's slot",
      (button: ReactElement) => <div style={{ width: 160 }}>{button}</div>,
      { "data-slot": "toast-action" },
      true,
    ],
    [
      "a plain div with wrap",
      (button: ReactElement) => <div style={{ width: 160 }}>{button}</div>,
      { wrap: true },
      true,
    ],
    ["a plain div", (button: ReactElement) => <div style={{ width: 160 }}>{button}</div>, {}, false],
  ] as const)("lays out a long label in %s", (_label, frame, props, wraps) => {
    renderThemed(
      withLocale(
        "en-US",
        <>
          <Button>Save</Button>
          {frame(<Button {...props}>Download the annual consumption report</Button>)}
        </>
      )
    );
    const oneLine = roleNamed("button", "Save").getBoundingClientRect().height;
    const button = roleNamed("button", "Download the annual consumption report");
    const box = button.getBoundingClientRect();
    const container = button.parentElement?.getBoundingClientRect();
    expect([box.height > oneLine, box.right <= (container?.right ?? 0) + 0.5]).toEqual([wraps, wraps]);
  });

  // Oracle: the changeset. In `Item.Actions` a Button shrinks to share the row only when every other
  // element child is a button or a link. Two long labels in a 300px row both wrap and both stay
  // inside it. Beside a text note, "Cancel" keeps its one line.
  it.each([
    [
      "two long labels",
      [
        <Button key="a">Download the annual consumption report</Button>,
        <Button key="b">Export every meter reading</Button>,
      ],
      ["Download the annual consumption report", "Export every meter reading"],
      true,
    ],
    [
      "a note beside Cancel",
      [
        <span key="a">Changes to this agreement apply from the next billing period</span>,
        <Button key="b">Cancel</Button>,
      ],
      ["Cancel"],
      false,
    ],
  ] as const)("lays out %s in a 300px Item.Actions", (_label, children, names, wraps) => {
    renderThemed(
      withLocale(
        "en-US",
        <>
          <Button>Save</Button>
          <Item.Actions style={{ width: 300 }}>{children}</Item.Actions>
        </>
      )
    );
    const oneLine = roleNamed("button", "Save").getBoundingClientRect().height;
    const laid = names.map((name) => {
      const button = roleNamed("button", name);
      const box = button.getBoundingClientRect();
      const row = button.parentElement?.getBoundingClientRect();
      return [
        box.height > oneLine,
        box.left >= (row?.left ?? 0) - 0.5 && box.right <= (row?.right ?? 0) + 0.5,
      ];
    });
    expect(laid).toEqual(names.map(() => [wraps, true]));
  });

  // Oracle: the `wrap` JSDoc. A consumer's class beats wrap mode in `Sheet.Footer`. With `truncate`
  // the long label keeps one line: the button is as tall as the one-line "Close" outside. With
  // `min-h-0`, which the JSDoc gives for a height below the size's, the button's minimum height is
  // 0px.
  it.each([
    [
      "truncate",
      "Download the annual consumption report",
      (button: HTMLElement) => ({ height: button.getBoundingClientRect().height }),
      (oneLine: number) => ({ height: oneLine }),
    ],
    [
      "min-h-0",
      "Save",
      (button: HTMLElement) => ({ minHeight: getComputedStyle(button).minHeight }),
      () => ({ minHeight: "0px" }),
    ],
  ] as const)("keeps a consumer's %s in Sheet.Footer", (className, label, measure, expected) => {
    renderThemed(
      withLocale(
        "en-US",
        <>
          <Button>Close</Button>
          <Sheet.Footer style={{ width: 160 }}>
            <Button className={className}>{label}</Button>
          </Sheet.Footer>
        </>
      )
    );
    const oneLine = roleNamed("button", "Close").getBoundingClientRect().height;
    expect(measure(roleNamed("button", label))).toEqual(expected(oneLine));
  });

  describe("pending", () => {
    it("keeps focus on the button that started the action and announces busy", async () => {
      function Fixture({ pending }: { pending: boolean }) {
        return (
          <Button isPending={pending} className="transition-none" onClick={() => undefined}>
            Save
          </Button>
        );
      }
      const { rerender } = renderThemed(<Fixture pending={false} />);
      const button = roleNamed("button", "Save");
      button.focus();
      expect(document.activeElement).toBe(button);

      rerender(<Fixture pending />);
      // It is the same element, with no native `disabled`, so focus never fell to `<body>`.
      expect(document.activeElement).toBe(button);
      expect(button.hasAttribute("disabled")).toBe(false);
      expect(button.tabIndex).toBe(0);
      expect(button.getAttribute("aria-busy")).toBe("true");
      expect(button.getAttribute("aria-disabled")).toBe("true");
      // The disabled treatment still paints once.
      expect(effectiveOpacity(button)).toBe(0.5);
      expect(getComputedStyle(button).cursor).toBe("not-allowed");

      // Tab still leaves it, so a user is not trapped on a busy control.
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).not.toBe(button);

      rerender(<Fixture pending={false} />);
      expect(button.hasAttribute("aria-busy")).toBe(false);
      expect(button.hasAttribute("aria-disabled")).toBe(false);
      expect(button.hasAttribute("data-pending")).toBe(false);
    });

    // Chrome's page translation swaps each text node for `<font>` wrappers that React does not
    // know about. Inserting the indicator before the old text node threw `NotFoundError`.
    it("shows the indicator at the leading edge of a label that page translation replaced", () => {
      function Fixture({ pending }: { pending: boolean }) {
        return <Button isPending={pending}>Save</Button>;
      }
      const { rerender } = renderThemed(<Fixture pending={false} />);
      const button = roleNamed("button", "Save");
      const translated = document.createElement("font");
      translated.innerHTML = "<font>Lagre</font>";
      button.replaceChildren(translated);

      rerender(<Fixture pending />);

      expect(button.isConnected).toBe(true);
      const indicator = button.querySelector('[data-slot="button-pending-indicator"]');
      expect(indicator).not.toBeNull();
      expect(indicator?.getBoundingClientRect().right).toBeLessThanOrEqual(
        translated.getBoundingClientRect().left
      );
    });

    it("restores the native disabled attribute when a consumer opts out of staying focusable", async () => {
      renderThemed(
        <Button isPending focusableWhenDisabled={false}>
          Saving
        </Button>
      );
      await expect.element(page.getByRole("button", { name: "Saving" })).toBeDisabled();
      expect(roleNamed("button", "Saving").hasAttribute("aria-busy")).toBe(true);
    });
  });

  it("keeps a focusable disabled button hoverable, so a tooltip on it still opens", async () => {
    renderThemed(
      <Tooltip.Provider>
        <Tooltip.Root>
          <Tooltip.Trigger render={<Button disabled focusableWhenDisabled />}>Why</Tooltip.Trigger>
          <Tooltip.Content>Needs a signed contract</Tooltip.Content>
        </Tooltip.Root>
      </Tooltip.Provider>
    );
    const button = roleNamed("button", "Why");

    // Base UI keeps a focusable disabled button out of `:disabled` and marks it with
    // `data-disabled`, so the dim follows that attribute while pointer events stay on.
    expect(button.hasAttribute("disabled")).toBe(false);
    expect(effectiveOpacity(button)).toBe(0.5);
    expect(getComputedStyle(button).pointerEvents).toBe("auto");

    await userEvent.hover(button);
    await vi.waitFor(() => {
      expect(page.getByRole("tooltip", { name: "Needs a signed contract" }).query()).not.toBeNull();
    });
  });

  it("dims a non-native disabled button through the disabled state attribute", () => {
    renderThemed(
      <>
        <Button render={<a href="/docs" />} nativeButton={false} disabled>
          Anchor
        </Button>
        <Button>Enabled</Button>
      </>
    );

    // A rendered <a> never matches `:disabled`; Base UI marks it with the disabled state
    // attribute instead, and the dim must follow that attribute.
    expect(effectiveOpacity(roleNamed("button", "Anchor"))).toBe(0.5);
    expect(effectiveOpacity(roleNamed("button", "Enabled"))).toBe(1);
  });

  // WCAG 1.4.1 asks for a cue besides color. Branded Fjordkraft gives the link button and the text
  // around it the same color, so the underline is what tells them apart at rest.
  it("underlines a link button at rest where the theme's primary is the text color", () => {
    render(
      <ThemeScope theme={fkasBranded}>
        <Button variant="link">Read the terms</Button>
      </ThemeScope>
    );
    const button = roleNamed("button", "Read the terms");
    expect(getComputedStyle(button).color).toBe(cssVarColor(button, "--foreground"));
    expect(getComputedStyle(button).textDecorationLine).toBe("underline");
  });

  // Fuse's anchor reset inherits `text-decoration`, so a link button rendered as an anchor takes
  // its parent's thickness unless the variant sets its own. Oracle: the parent's 4px here, and the
  // variant's documented `max(1px,0.0625em)` at rest and `max(2px,0.125em)` under the pointer,
  // which are 1px and 2px at the 16px the label is set to here.
  it("rests a link button anchor at its own thickness, thinner than under the pointer", async () => {
    renderThemed(
      <p style={{ textDecoration: "underline 4px" }}>
        <Button variant="link" render={<a href="/terms" />} nativeButton={false} style={{ fontSize: 16 }}>
          Read the terms
        </Button>
      </p>
    );
    const anchor = roleNamed("button", "Read the terms");
    const thickness = () => px(getComputedStyle(anchor).textDecorationThickness);
    expect(getComputedStyle(anchor).textDecorationLine).toBe("underline");
    expect(thickness()).toBe(1);
    await userEvent.hover(anchor);
    expect(thickness()).toBe(2);
  });

  it("forwards a predicted path to onIntent only while live: not disabled, pending, or visually disabled", () => {
    const live = vi.fn();
    const disabled = vi.fn();
    const pending = vi.fn();
    const visual = vi.fn();

    renderThemed(
      <>
        <Button onIntent={live}>Prefetch</Button>
        <Button disabled onIntent={disabled}>
          Disabled prefetch
        </Button>
        <Button isPending onIntent={pending}>
          Pending prefetch
        </Button>
        <Button isVisuallyDisabled onIntent={visual}>
          Visual prefetch
        </Button>
      </>
    );

    const liveButton = roleNamed("button", "Prefetch");
    const rect = liveButton.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;

    dispatchPredictedPointer(x, y);
    expect(live).toHaveBeenCalledTimes(1);

    for (const name of ["Disabled prefetch", "Pending prefetch", "Visual prefetch"]) {
      const blocked = roleNamed("button", name).getBoundingClientRect();
      dispatchPredictedPointer(blocked.left + blocked.width / 2, blocked.top + blocked.height / 2);
    }
    expect(disabled).not.toHaveBeenCalled();
    expect(pending).not.toHaveBeenCalled();
    expect(visual).not.toHaveBeenCalled();
  });

  it("merges an external ref when onIntent is set and shares one pointermove listener", () => {
    const firstRef = createRef<HTMLButtonElement>();
    const secondRef = createRef<HTMLButtonElement>();
    const add = vi.spyOn(document, "addEventListener");

    renderThemed(
      <>
        <Button ref={firstRef} onIntent={() => undefined}>
          First
        </Button>
        <Button ref={secondRef} onIntent={() => undefined}>
          Second
        </Button>
      </>
    );

    expect(firstRef.current).toBeInstanceOf(HTMLButtonElement);
    expect(secondRef.current).toBeInstanceOf(HTMLButtonElement);
    expect(firstRef.current).toBe(roleNamed("button", "First"));
    expect(add.mock.calls.filter((call) => call[0] === "pointermove")).toHaveLength(1);
    add.mockRestore();
  });

  it("clears a callback ref on unmount", () => {
    let trigger: HTMLElement | null = null;
    const { unmount } = renderThemed(
      <Button
        ref={(element) => {
          trigger = element;
        }}>
        Trigger
      </Button>
    );

    expect(trigger).toBe(roleNamed("button", "Trigger"));
    unmount();
    expect(trigger).toBeNull();
  });

  // Unit under test: the themes.css rules on a branded theme element in both schemes. Oracle: the
  // host's own width, set by a rule that ties the light theme rule and follows themes.css, as the
  // theming handbook tells a host to override a theme role. A dark rule that restated the
  // light-only role would outweigh it, and the border would flip back to the theme's 2px ring.
  it.each(["light", "dark"] as const)(
    "keeps a host --button-outline-width override on the theme element in %s",
    (scheme) => {
      const restoreDocumentTheme = snapshotDocumentTheme();
      stampDocumentTheme(fkasPrivate, scheme);
      const style = document.createElement("style");
      style.textContent = `.host-outline[data-theme-brand="fkas"] { --button-outline-width: ${HOST_OUTLINE_WIDTH}; }`;
      document.head.append(style);
      try {
        render(
          <ThemeScope theme={fkasBranded} className="host-outline">
            <Button variant="outline">Outlined</Button>
          </ThemeScope>
        );
        expect(getComputedStyle(roleNamed("button", "Outlined")).borderTopWidth).toBe(HOST_OUTLINE_WIDTH);
      } finally {
        style.remove();
        restoreDocumentTheme();
      }
    }
  );
});

/** The inline edges of a Button's content box, in viewport pixels. */
type ContentEdges = { readonly left: number; readonly right: number };

/** The Button's content box: its border box less its border and padding. */
function contentBox(button: HTMLElement): ContentEdges {
  const box = button.getBoundingClientRect();
  const style = getComputedStyle(button);
  return {
    left: box.left + px(style.borderLeftWidth) + px(style.paddingLeft),
    right: box.right - px(style.borderRightWidth) - px(style.paddingRight),
  };
}

/** The box of the Button's label text. */
function labelBox(button: HTMLElement): DOMRect {
  const range = document.createRange();
  range.selectNodeContents(button);
  return range.getBoundingClientRect();
}

// Unit under test: the alignment of a one-line label (#1569). Oracles: the Button's border box and
// its content box, the border box less its border and padding. Each zone sets the Button's width
// against the label's own width. At every width the label's start stays inside the Button. A label
// wider than the content box starts at the content box's start edge and runs past the end, even
// where it is narrower than the Button, and a label that fits the content box sits at its center.
const ALIGNED_LABEL = "Download report";

const ALIGNMENT_ZONES = [
  { zone: "wider than its Button", extra: -40, fits: false },
  { zone: "wider than its content box but not its Button", extra: 6, fits: false },
  { zone: "that fits its content box", extra: 80, fits: true },
] as const;

describe("Button label alignment", () => {
  it.each(ALIGNMENT_ZONES.flatMap((zone) => (["ltr", "rtl"] as const).map((dir) => ({ ...zone, dir }))))(
    "keeps the start of a label $zone inside it, $dir",
    ({ extra, fits, dir }) => {
      renderThemed(
        withLocale(
          "en-US",
          <div dir={dir}>
            <Button>{ALIGNED_LABEL}</Button>
          </div>
        )
      );
      const button = roleNamed("button", ALIGNED_LABEL);
      button.style.width = `${String(Math.ceil(labelBox(button).width) + extra)}px`;
      const box = button.getBoundingClientRect();
      const content = contentBox(button);
      const label = labelBox(button);
      if (dir === "ltr") expect(label.left).toBeGreaterThanOrEqual(box.left);
      else expect(label.right).toBeLessThanOrEqual(box.right);
      if (fits) {
        expect(label.width).toBeLessThanOrEqual(content.right - content.left);
        expect((label.left + label.right) / 2).toBeCloseTo((content.left + content.right) / 2, 0);
        return;
      }
      expect(label.width).toBeGreaterThan(content.right - content.left);
      if (dir === "ltr") expect(label.left).toBeCloseTo(content.left, 0);
      else expect(label.right).toBeCloseTo(content.right, 0);
    }
  );
});
