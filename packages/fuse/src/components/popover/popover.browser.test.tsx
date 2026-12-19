import { useState } from "react";
import { useRef } from "react";

import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import { assertFocusRingOnKeyboardAbsentOnMouse } from "../../../test/assert-focus-ring";
import { enterSlideX } from "../../../test/enter-slide";
import { renderThemed, roleNamed } from "../../../test/themed-browser-render";
import { DirectionProvider } from "../../theme";
import { ThemeScope } from "../../theme/theme-scope";
import { Popover } from "./index";
import type { PopoverContentProps } from "./popover";

function BasicPopover({
  onOpenChange,
  ...contentProps
}: PopoverContentProps & {
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <Popover.Root onOpenChange={onOpenChange}>
      <Popover.Trigger>Details</Popover.Trigger>
      <Popover.Content {...contentProps}>
        <Popover.Header>
          <Popover.Title>Dimensions</Popover.Title>
          <Popover.Description>Set the dimensions for the layer.</Popover.Description>
        </Popover.Header>
        <input aria-label="Width" />
      </Popover.Content>
    </Popover.Root>
  );
}

/** Base UI mounts the popup a frame or more after the opening event, so wait for it. */
async function mountedPopover(name?: string): Promise<HTMLElement> {
  const locator = page.getByRole("dialog", name === undefined ? {} : { name });
  await expect.element(locator).toBeInTheDocument();
  const dialog = locator.element();
  if (!(dialog instanceof HTMLElement)) {
    throw new Error("expected the popup");
  }
  return dialog;
}

async function openPopover(): Promise<HTMLElement> {
  await userEvent.click(page.getByRole("button", { name: "Details", exact: true }).element());
  return mountedPopover();
}

/** The physical side each logical side shows on, by writing direction, as Base UI maps it. */
const PHYSICAL_SIDE = {
  ltr: { "inline-start": "left", "inline-end": "right" },
  rtl: { "inline-start": "right", "inline-end": "left" },
} as const;

/**
 * Where a popup on each physical side starts its enter slide: 8px back toward the trigger, so it
 * slides in from the trigger's side.
 */
const SLIDE_START_X = { left: 8, right: -8 } as const;

/** A 96px popover with an arrow, its trigger centered halfway down, so it fits on either side. */
function CenteredArrowPopover({
  side,
  direction,
}: {
  side: NonNullable<PopoverContentProps["side"]>;
  direction: "ltr" | "rtl";
}) {
  return (
    <DirectionProvider direction={direction}>
      <div
        style={{ position: "fixed", top: 400, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <BasicPopover showArrow side={side} style={{ width: 96 }} />
      </div>
    </DirectionProvider>
  );
}

/** Opens the popover and waits out its enter transition, so its box is at rest. */
async function openSettled(): Promise<HTMLElement> {
  const dialog = await openPopover();
  await expect.poll(() => dialog.hasAttribute("data-starting-style")).toBe(false);
  await Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished));
  return dialog;
}

/** The arrow, which the positioner draws beside the popup, or `null` without one. */
function arrowOf(dialog: HTMLElement): Element | null {
  return dialog.parentElement?.querySelector(":scope > [data-slot=popover-arrow]") ?? null;
}

/**
 * Where an open popup's arrow sits and how it turns: the popup's side of the trigger, the gap from
 * the popup's edge that faces the trigger to the arrow's far edge, the arrow's vertical center
 * against the trigger's, and its `rotate`.
 */
function arrowFacing(dialog: HTMLElement) {
  const arrow = arrowOf(dialog);
  const trigger = page.getByRole("button", { name: "Details", exact: true }).element();
  if (!(arrow instanceof HTMLElement)) throw new Error("expected the arrow");
  const box = arrow.getBoundingClientRect();
  const popupBox = dialog.getBoundingClientRect();
  const triggerBox = trigger.getBoundingClientRect();
  const popupSide =
    popupBox.left + popupBox.width / 2 < triggerBox.left + triggerBox.width / 2 ? "left" : "right";
  return {
    popupSide,
    gap: Math.round(popupSide === "left" ? box.right - popupBox.right : popupBox.left - box.left),
    offCenter: Math.round(box.top + box.height / 2 - (triggerBox.top + triggerBox.height / 2)),
    rotate: getComputedStyle(arrow).rotate,
  };
}

describe("Popover", () => {
  it("opens from the trigger, is named by its Title, exposes the Description, and moves focus into the popup", async () => {
    const onOpenChange = vi.fn();
    renderThemed(<BasicPopover onOpenChange={onOpenChange} />);

    const dialog = await openPopover();
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange.mock.calls[0]?.[0]).toBe(true);
    expect(page.getByRole("dialog", { name: "Dimensions" }).element()).toBe(dialog);
    expect(dialog.getAttribute("data-slot")).toBe("popover-content");
    await expect
      .element(page.getByRole("dialog"))
      .toHaveAccessibleDescription("Set the dimensions for the layer.");
    await vi.waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true);
    });
  });

  it("opens from Enter and from Space on the trigger", async () => {
    renderThemed(
      <>
        <button type="button">Before</button>
        <BasicPopover />
      </>
    );
    const trigger = page.getByRole("button", { name: "Details", exact: true }).element();
    if (!(trigger instanceof HTMLElement)) {
      throw new Error("expected the trigger");
    }
    expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
    expect(page.getByRole("dialog").query()).toBeNull();

    trigger.focus();
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => {
      expect(page.getByRole("dialog", { name: "Dimensions" }).query()).not.toBeNull();
    });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");

    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(page.getByRole("dialog").query()).toBeNull();
    });
    await expect.element(page.getByRole("button", { name: "Details", exact: true })).toHaveFocus();

    await userEvent.keyboard(" ");
    await vi.waitFor(() => {
      expect(page.getByRole("dialog", { name: "Dimensions" }).query()).not.toBeNull();
    });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });

  it("closes on outside press and returns focus to the trigger", async () => {
    renderThemed(
      <>
        <p>Outside the popup</p>
        <BasicPopover />
      </>
    );
    await openPopover();

    await userEvent.click(page.getByText("Outside the popup", { exact: true }).element());
    await vi.waitFor(() => {
      expect(page.getByRole("dialog").query()).toBeNull();
    });
    await expect.element(page.getByRole("button", { name: "Details", exact: true })).toHaveFocus();
  });

  it("omits the arrow by default and renders it with matching data-side when showArrow is set", async () => {
    const { rerender } = renderThemed(<BasicPopover />);
    const dialog = await openPopover();
    expect(arrowOf(dialog)).toBeNull();

    rerender(
      <div style={{ padding: 240 }}>
        <BasicPopover showArrow side="top" style={{ width: 96 }} />
      </div>
    );
    const withArrow = await openPopover();
    const arrow = arrowOf(withArrow);
    expect(arrow).not.toBeNull();
    expect(arrow?.getAttribute("data-side")).toBe(withArrow.getAttribute("data-side"));
    expect(withArrow.getAttribute("data-side")).toBe("top");
  });

  it.each([
    ["inline-start", "ltr"],
    ["inline-end", "ltr"],
    ["inline-start", "rtl"],
    ["inline-end", "rtl"],
  ] as const)(
    "draws a %s arrow in %s as it draws the physical side it resolves to",
    async (side, direction) => {
      // Unit under test: the arrow on a logical side. Oracle: the arrow on the physical side the
      // writing direction maps it to, `inline-start` to `left` in LTR and `right` in RTL, drawn in
      // LTR. Base UI reads the direction from its provider, and the arrow's CSS from `dir`.
      const physical = PHYSICAL_SIDE[direction][side];
      const twin = renderThemed(<CenteredArrowPopover side={physical} direction="ltr" />);
      const expected = arrowFacing(await openSettled());
      expect(expected.popupSide).toBe(physical);
      twin.unmount();

      document.documentElement.dir = direction;
      try {
        renderThemed(<CenteredArrowPopover side={side} direction={direction} />);
        const dialog = await openSettled();
        expect(dialog.getAttribute("data-side")).toBe(side);
        expect(arrowFacing(dialog)).toEqual(expected);
      } finally {
        document.documentElement.removeAttribute("dir");
      }
    }
  );

  it.each([
    ["inline-start", "ltr"],
    ["inline-end", "ltr"],
    ["inline-start", "rtl"],
    ["inline-end", "rtl"],
  ] as const)("slides a %s popup in %s in from the trigger's physical side", async (side, direction) => {
    // Unit under test: the enter slide on a logical side. Oracle: the popup slides 8px in from the
    // trigger, so a popup that shows on the right starts 8px to the left, and one on the left 8px
    // to the right. The writing direction maps `inline-start` to `left` in LTR and `right` in RTL.
    const physical = PHYSICAL_SIDE[direction][side];
    document.documentElement.dir = direction;
    try {
      renderThemed(<CenteredArrowPopover side={side} direction={direction} />);
      const startX = await enterSlideX(
        (element) => element.matches('[data-slot="popover-content"]'),
        openPopover
      );
      const dialog = await mountedPopover();
      expect(dialog.getAttribute("data-side")).toBe(side);
      expect(arrowFacing(dialog).popupSide).toBe(physical);
      expect(startX).toBe(SLIDE_START_X[physical]);
    } finally {
      document.documentElement.removeAttribute("dir");
    }
  });

  it("places a controlled popover with no trigger against its anchor, and follows the anchor as it moves", async () => {
    function Anchored() {
      const [anchor, setAnchor] = useState<HTMLElement | null>(null);
      return (
        <div style={{ padding: 120 }}>
          <div ref={setAnchor} role="group" aria-label="Anchor" style={{ width: 120, height: 40 }} />
          {anchor === null ? null : (
            <Popover.Root open>
              <Popover.Content
                anchor={anchor}
                side="bottom"
                sideOffset={8}
                initialFocus={false}
                style={{ width: 96 }}>
                <Popover.Title>Anchored</Popover.Title>
              </Popover.Content>
            </Popover.Root>
          )}
        </div>
      );
    }
    renderThemed(<Anchored />);
    const dialog = await mountedPopover("Anchored");
    await Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished));
    const anchor = roleNamed("group", "Anchor");

    // Unit under test: the popup's placement. Oracle: the anchor's own box, read from the page,
    // with the requested bottom side, 8px offset and centered alignment applied by hand.
    const expectPlacedAgainstAnchor = async () => {
      await vi.waitFor(() => {
        const target = anchor.getBoundingClientRect();
        const popup = dialog.getBoundingClientRect();
        expect(popup.top).toBeCloseTo(target.bottom + 8, 0);
        expect(popup.left + popup.width / 2).toBeCloseTo(target.left + target.width / 2, 0);
      });
    };
    expect(dialog.getAttribute("data-side")).toBe("bottom");
    await expectPlacedAgainstAnchor();

    // A transform moves the anchor without a layout change or a scroll.
    const before = dialog.getBoundingClientRect();
    const shift = { x: 48, y: 24 };
    anchor.style.translate = `${shift.x}px ${shift.y}px`;
    await expectPlacedAgainstAnchor();
    const after = dialog.getBoundingClientRect();
    expect(after.left - before.left).toBeCloseTo(shift.x, 0);
    expect(after.top - before.top).toBeCloseTo(shift.y, 0);
  });

  it("round-trips controlled open state on trigger click and Escape", async () => {
    const onOpenChange = vi.fn();
    function Controlled() {
      const [open, setOpen] = useState(false);
      return (
        <Popover.Root
          open={open}
          onOpenChange={(next) => {
            onOpenChange(next);
            setOpen(next);
          }}>
          <Popover.Trigger>Details</Popover.Trigger>
          <Popover.Content>
            <Popover.Title>Dimensions</Popover.Title>
            <input aria-label="Width" />
          </Popover.Content>
        </Popover.Root>
      );
    }
    renderThemed(<Controlled />);
    const trigger = page.getByRole("button", { name: "Details", exact: true }).element();

    await userEvent.click(trigger);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    await expect.element(page.getByRole("dialog")).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(page.getByRole("dialog").query()).toBeNull();
    });
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("gives the trigger the shared keyboard focus ring", async () => {
    renderThemed(
      <>
        <button type="button">Before</button>
        <BasicPopover />
      </>
    );
    const previous = page.getByRole("button", { name: "Before", exact: true }).element();
    const trigger = page.getByRole("button", { name: "Details", exact: true }).element();
    if (!(previous instanceof HTMLElement) || !(trigger instanceof HTMLElement)) {
      throw new Error("expected buttons");
    }
    await assertFocusRingOnKeyboardAbsentOnMouse(previous, trigger);
  });
});

describe("Popover", () => {
  it("forwards side and align onto the popup", async () => {
    renderThemed(
      <div style={{ padding: 240 }}>
        <BasicPopover side="left" align="start" style={{ width: 96 }} />
      </div>
    );
    const dialog = await openPopover();
    expect(dialog.getAttribute("data-side")).toBe("left");
    expect(dialog.getAttribute("data-align")).toBe("start");
  });

  it("keeps the popup collisionPadding pixels from the viewport edge it would cross", async () => {
    renderThemed(
      <div style={{ position: "fixed", top: 0, left: 0 }}>
        <BasicPopover side="bottom" align="start" collisionPadding={{ left: 40 }} style={{ width: 160 }} />
      </div>
    );
    const dialog = await openPopover();
    await Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished));
    const trigger = page.getByRole("button", { name: "Details", exact: true }).element();
    // Unit under test: the popup's horizontal placement. Oracle: the trigger pinned at the
    // viewport's left edge, plus the requested 40px. Start alignment alone would line the popup up
    // with the trigger, and Base UI's default padding would leave it 5px in.
    await vi.waitFor(() => {
      expect(dialog.getBoundingClientRect().left).toBeCloseTo(trigger.getBoundingClientRect().left + 40, 0);
    });
  });

  it("portals into the enclosing ThemeScope instead of the document body", async () => {
    renderThemed(<BasicPopover />);
    const dialog = await openPopover();
    const scope = dialog.closest("[data-theme-brand]");
    expect(scope).not.toBeNull();
    expect(scope?.contains(dialog)).toBe(true);
    expect([...document.body.children].includes(dialog)).toBe(false);
  });

  it("portals into an explicit container element", async () => {
    function ExplicitContainer() {
      const [node, setNode] = useState<HTMLDivElement | null>(null);
      return (
        <>
          <div ref={setNode} role="region" aria-label="Theme island" />
          {node ? (
            <Popover.Root defaultOpen>
              <Popover.Content container={node}>
                <Popover.Title>Dimensions</Popover.Title>
              </Popover.Content>
            </Popover.Root>
          ) : null}
        </>
      );
    }
    renderThemed(<ExplicitContainer />);
    const dialog = await mountedPopover("Dimensions");
    const island = page.getByRole("region", { name: "Theme island", exact: true }).element();
    expect(island.contains(dialog)).toBe(true);
    expect([...document.body.children].includes(dialog)).toBe(false);
  });

  it("waits while the resolved container element is still null", () => {
    function NeverAttached() {
      const ref = useRef<HTMLElement | null>(null);
      return (
        <Popover.Root open>
          <Popover.Content container={ref}>
            <Popover.Title>Pending</Popover.Title>
          </Popover.Content>
        </Popover.Root>
      );
    }
    renderThemed(<NeverAttached />);

    expect(page.getByRole("dialog").query()).toBeNull();
  });

  it("does not paint the popup outside a ThemeScope element that has not attached yet", async () => {
    renderThemed(
      <ThemeScope theme={{ identity: "branded", brand: "fkas", segment: "private" }}>
        <Popover.Root open>
          <Popover.Content>
            <Popover.Title>Scoped</Popover.Title>
          </Popover.Content>
        </Popover.Root>
      </ThemeScope>
    );
    const dialog = await mountedPopover();
    const scope = dialog.closest("[data-theme-identity=branded]");
    expect(scope).not.toBeNull();
    expect([...document.body.children].includes(dialog)).toBe(false);
  });

  // Oracle: the 896px viewport. Thirty lines run past it, so a popup that stops at the room below
  // its trigger must end inside it and scroll, and an absolute element in it must not grow the page.
  it("stops a popup taller than the room below its trigger inside the viewport and scrolls its last line into reach", async () => {
    renderThemed(
      <Popover.Root>
        <Popover.Trigger>Details</Popover.Trigger>
        <Popover.Content collisionAvoidance={{ fallbackAxisSide: "none" }}>
          {Array.from({ length: 30 }, (_, index) => (
            <p key={index}>Line {index + 1}</p>
          ))}
          <span className="sr-only">Absolute in the popup</span>
        </Popover.Content>
      </Popover.Root>
    );
    const pageHeight = document.scrollingElement?.scrollHeight ?? 0;
    const dialog = await openSettled();
    expect(dialog.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(document.scrollingElement?.scrollHeight).toBe(pageHeight);
    dialog.scrollTop = dialog.scrollHeight;
    const last = page.getByText("Line 30").element().getBoundingClientRect();
    expect(last.bottom).toBeLessThanOrEqual(dialog.getBoundingClientRect().bottom);
  });

  // Oracle: the popup's own box. Two paragraphs and a button in a 288px popup made a row wrap their
  // text and stay inside it, so nothing scrolls sideways, as a row with no cap lays them out. The
  // 800px viewport turns the `sm:` row on, and the consumer's classes come unlayered after Fuse's.
  it.each(["flex-row", "flex-row flex-wrap", "sm:flex-row sm:*:shrink"])(
    "keeps the parts of a %s popup inside it",
    async (className) => {
      const style = document.createElement("style");
      style.textContent =
        "@media (min-width: 40rem) { .sm\\:flex-row { flex-direction: row } .sm\\:\\*\\:shrink > * { flex-shrink: 1 } }";
      document.head.append(style);
      await page.viewport(800, 896);
      onTestFinished(async () => {
        style.remove();
        await page.viewport(414, 896);
      });
      renderThemed(
        <Popover.Root>
          <Popover.Trigger>Details</Popover.Trigger>
          <Popover.Content aria-label="Row" className={className}>
            <p>Invoice period and billing address for the customer</p>
            <p>Delivery point and metering identifier for the site</p>
            <button type="button" className="whitespace-nowrap">
              Save changes
            </button>
          </Popover.Content>
        </Popover.Root>
      );
      const dialog = await openSettled();
      const first = dialog.firstElementChild?.getBoundingClientRect();
      expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth);
      expect(first?.left).toBeGreaterThanOrEqual(dialog.getBoundingClientRect().left);
    }
  );

  // Oracle: the title's own text. A title that truncates clips what overflows it, so a stack that
  // shrank it under the height cap would cut its line, which must show whole above the scroll.
  it("keeps a truncating title's line whole in a popup taller than the room below its trigger", async () => {
    renderThemed(
      <Popover.Root>
        <Popover.Trigger>Details</Popover.Trigger>
        <Popover.Content collisionAvoidance={{ fallbackAxisSide: "none" }}>
          <Popover.Title className="truncate">Delivery point and metering identifier</Popover.Title>
          {Array.from({ length: 30 }, (_, index) => (
            <p key={index}>Line {index + 1}</p>
          ))}
        </Popover.Content>
      </Popover.Root>
    );
    const dialog = await openSettled();
    expect(dialog.scrollHeight).toBeGreaterThan(dialog.clientHeight);
    const title = page.getByRole("heading").element();
    expect(title.scrollHeight).toBeLessThanOrEqual(title.clientHeight);
  });

  // Oracle: CSS paints the arrow where nothing clips it, so the point at its centre hits it, and it
  // touches the popup's top edge, which faces the trigger above.
  it("keeps the arrow on the popup's edge, unclipped, when the popup is relative and scrolls", async () => {
    renderThemed(
      <div style={{ padding: 240 }}>
        <BasicPopover showArrow side="bottom" className="relative" />
      </div>
    );
    const dialog = await openSettled();
    const arrow = arrowOf(dialog);
    if (!(arrow instanceof HTMLElement)) throw new Error("expected the arrow");
    const box = arrow.getBoundingClientRect();
    expect(Math.abs(box.bottom - dialog.getBoundingClientRect().top)).toBeLessThanOrEqual(1);
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    expect(hit).toBe(arrow);
  });
});
