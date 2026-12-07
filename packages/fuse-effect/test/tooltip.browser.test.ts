import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as Positioning from "effect/ui/kit/Positioning";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { nextFrames, pendingTimeout, pollFrames, useFakeTimeouts } from "../../fuse/test/animation-frames.ts";
import { assertFocusRingOnKeyboardAbsentOnMouse } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { hoverHeld } from "../../fuse/test/clock-neutral-input.ts";
import { enterSlideX } from "../../fuse/test/enter-slide.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Tooltip, TooltipProvider } from "../src/tooltip";
import { betweenDevicePixels, toDevicePixel } from "./device-pixel";
import { mountEffect } from "./mount";
import { expectPopoverBoxReset } from "./popover-box";

// Expectations come from React Fuse's tooltip.browser.test.tsx: hover opens the popup, a
// `tooltip-content` with the tooltip role, and leaving closes it; a grouped neighbor opens at once
// once one tooltip of the group has opened, and a long delay holds a lone hover back; the popup
// defaults to the top side with its arrow and takes side and align; the trigger is described by the
// popup after the consumer's own ids; and the trigger takes the shared focus ring. The delays are
// React Fuse's: Base UI's 600ms on a tooltip outside a provider, 0ms below React Fuse's
// `Tooltip.Provider`, and Base UI's 400ms window after a group's last tooltip closes.

const Tip = Schema.Struct({
  name: Schema.String,
  text: Schema.String,
  /** An id the trigger's `aria-describedby` names before the tooltip's. */
  describedBy: Schema.NullOr(Schema.String),
  delay: Schema.optional(Schema.Finite),
  side: Schema.optional(Positioning.Side),
  align: Schema.optional(Positioning.Align),
  describesTrigger: Schema.optional(Schema.Boolean),
  /**
   * How the view draws the popup: through `content`, or `composed` from the kit-named parts
   * `positioner`, `popup` and `arrow`, as a consumer may compose them. `content` when left out.
   */
  draw: Schema.optional(Schema.Literals(["content", "composed"])),
});

type TipOptions = typeof Tip.Type;

/** The delays a test gives its `TooltipProvider`, or `null` for tooltips outside one. */
const Provider = Schema.NullOr(
  Schema.Struct({ delay: Schema.optional(Schema.Finite), closeDelay: Schema.optional(Schema.Finite) })
);

const TipsProps = Schema.Struct({ provider: Provider, tips: Schema.Array(Tip) });

const TipsMessage = UiSchema.TaggedEnum({ Requested: { name: Schema.String, open: Schema.Boolean } });

/**
 * A "Before" button, then one Fuse tooltip per tip, each on its own button named by the tip's name,
 * with an open state per tooltip in the model, then a paragraph outside them all. With `provider`,
 * a `TooltipProvider` with those props groups the tooltips.
 */
const Tips = Html.component({
  name: "Tips",
  props: TipsProps,
  model: Schema.Struct({ open: Schema.Array(Schema.String) }),
  message: TipsMessage,
}).make({
  init: () => ({ open: [] }),
  update: {
    Requested: ($, { name, open }) =>
      $.evolve({ open: (all) => [...all.filter((other) => other !== name), ...(open ? [name] : [])] }),
  },
  view: (h, model) => {
    const tooltip = ({ name, text, describedBy, draw, ...props }: TipOptions) =>
      Tooltip(h, {
        key: name,
        props: { open: model.open.includes(name), ...props },
        onEmit: {
          RequestedOpen: () => TipsMessage.Requested({ name, open: true }),
          RequestedClose: () => TipsMessage.Requested({ name, open: false }),
        },
        view: (parts) =>
          h.span.children(
            parts
              .trigger(h.button.attrs(describedBy === null ? {} : { "aria-describedby": describedBy }))
              .children(name),
            draw === "composed"
              ? parts.positioner(h.div).children(parts.popup(h.div).children(text, parts.arrow(h.div)))
              : parts.content({}, text)
          ),
      });
    const tips = h.div.children(...h.props.tips.map(tooltip));
    return h.div
      .attr("style", "padding: 160px 120px")
      .children(
        h.button.attr("type", "button").children("Before"),
        h.p.attr("id", "caller-help").children("Caller guidance"),
        h.props.provider === null ? tips : TooltipProvider(h, { props: h.props.provider, view: () => tips }),
        h.p.children("Outside")
      );
  },
});

const TIP: TipOptions = { name: "Hint", text: "Add to library", describedBy: null, delay: 0 };

const mount = (tips: ReadonlyArray<Partial<TipOptions>>, provider: typeof Provider.Type = null) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Tips, { provider, tips: tips.map((tip) => ({ ...TIP, ...tip })) }, container, { key })
  );

const UnkeyedMessage = UiSchema.TaggedEnum({ Requested: { name: Schema.String, open: Schema.Boolean } });

/**
 * Two tooltips drawn side by side without keys: "Own" with its own 600ms `delay`, and "Grouped"
 * below a `TooltipProvider`, which waits the provider's 0ms. Neither the tooltip nor the provider
 * has a key, as a consumer draws one of each in a view.
 */
const Unkeyed = Html.component({
  name: "Unkeyed",
  model: Schema.Struct({ open: Schema.Array(Schema.String) }),
  message: UnkeyedMessage,
}).make({
  init: () => ({ open: [] }),
  update: {
    Requested: ($, { name, open }) =>
      $.evolve({ open: (all) => [...all.filter((other) => other !== name), ...(open ? [name] : [])] }),
  },
  view: (h, model) => {
    const tooltip = (name: string, delay: number | undefined) =>
      Tooltip(h, {
        props: { open: model.open.includes(name), delay },
        onEmit: {
          RequestedOpen: () => UnkeyedMessage.Requested({ name, open: true }),
          RequestedClose: () => UnkeyedMessage.Requested({ name, open: false }),
        },
        view: (parts) =>
          h.span.children(parts.trigger(h.button).children(name), parts.content({}, `${name} tip`)),
      });
    return h.div
      .attr("style", "padding: 160px 120px")
      .children(
        tooltip("Own", 600),
        TooltipProvider(h, { props: {}, view: () => tooltip("Grouped", undefined) }),
        h.p.children("Outside")
      );
  },
});

const named = (name: string) => page.getByRole("button", { name, exact: true });

/** The element, or a failure that names what was missing. */
function present(element: Element | null | undefined, what: string): HTMLElement {
  if (!(element instanceof HTMLElement)) throw new Error(`Expected ${what}`);
  return element;
}

function elementOf(locator: ReturnType<typeof page.getByRole>): HTMLElement {
  const element = locator.element();
  if (!(element instanceof HTMLElement)) throw new Error("Expected an HTML element");
  return element;
}

/** The tooltip named `name` once it shows and its enter transition has finished. */
async function shown(name: string): Promise<HTMLElement> {
  const tooltip = page.getByRole("tooltip", { name, exact: true });
  await vi.waitFor(() => {
    expect(tooltip.element().checkVisibility()).toBe(true);
  });
  const element = elementOf(tooltip);
  await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
  return element;
}

/** The physical side each logical side shows on, by writing direction, as Base UI and the kit map it. */
const PHYSICAL_SIDE = {
  ltr: { "inline-start": "left", "inline-end": "right" },
  rtl: { "inline-start": "right", "inline-end": "left" },
} as const;

/**
 * Where a popup on each physical side starts its enter slide: 8px back toward the trigger, so it
 * slides in from the trigger's side.
 */
const SLIDE_START_X = { left: 8, right: -8 } as const;

/**
 * Draws one tooltip on `side` with its trigger centered across the page, so it fits on either side,
 * hovers the trigger, and returns the tooltip once its enter transition has finished, and the
 * horizontal offset its slide started from.
 */
async function openOn(side: "left" | "right" | "inline-start" | "inline-end") {
  const mounted = mount([{ side }]);
  mounted.host.style.textAlign = "center";
  const startX = await enterSlideX(
    (element) => element.matches('[data-slot="tooltip-content"]'),
    () => userEvent.hover(elementOf(named("Hint")))
  );
  return { mounted, tooltip: await shown("Add to library"), startX };
}

/**
 * Where an open tooltip's arrow sits: the tooltip's side of the trigger, the gap from the
 * tooltip's edge that faces the trigger to the arrow's far edge, and the arrow's vertical center
 * against the trigger's.
 */
function arrowFacing(tooltip: HTMLElement) {
  const arrow = tooltip.querySelector("[data-side]");
  if (!(arrow instanceof HTMLElement)) throw new Error("Expected the arrow");
  const box = arrow.getBoundingClientRect();
  const popupBox = tooltip.getBoundingClientRect();
  const trigger = elementOf(named("Hint")).getBoundingClientRect();
  const popupSide = popupBox.left + popupBox.width / 2 < trigger.left + trigger.width / 2 ? "left" : "right";
  return {
    popupSide,
    gap: Math.round(popupSide === "left" ? box.right - popupBox.right : popupBox.left - box.left),
    offCenter: Math.round(box.top + box.height / 2 - (trigger.top + trigger.height / 2)),
  };
}

/** Whether a tooltip with this text shows: the kit keeps a closed one in the page, hidden. */
const showing = (text: string): boolean =>
  [...document.querySelectorAll('[role="tooltip"]')].some(
    (tooltip) => tooltip.textContent === text && tooltip.checkVisibility()
  );

/** Waits two frames, so an open that the page was about to draw would have drawn. */
const twoFrames = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

function describedBy(name: string): ReadonlyArray<string> {
  return (elementOf(named(name)).getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
}

describe("Tooltip", () => {
  it("opens on hover in the top layer as a tooltip-content, passes axe, and closes when the pointer leaves", async () => {
    const { host } = mount([{}]);
    const trigger = elementOf(named("Hint"));
    expect(trigger.getAttribute("data-slot")).toBe("tooltip-trigger");
    // The fixture's button has no `type`, so without one from the wrapper it would submit a form.
    expect(trigger.getAttribute("type")).toBe("button");
    expect(showing("Add to library")).toBe(false);

    await userEvent.hover(trigger);
    const tooltip = await shown("Add to library");
    expect(tooltip.getAttribute("data-slot")).toBe("tooltip-content");
    expect(tooltip.parentElement?.matches(":popover-open")).toBe(true);
    expect(trigger.hasAttribute("data-popup-open")).toBe(true);
    await assertNoAxeViolations(host);

    await userEvent.hover(page.getByText("Outside", { exact: true }));
    await vi.waitFor(() => {
      expect(showing("Add to library")).toBe(false);
    });
  });

  it("opens at once on keyboard focus, keeps focus on the trigger, and closes on Escape", async () => {
    mount([{ delay: 60_000 }]);
    elementOf(named("Before")).focus();
    await userEvent.keyboard("{Tab}");
    await shown("Add to library");
    await expect.element(named("Hint")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(showing("Add to library")).toBe(false);
    });
    await expect.element(named("Hint")).toHaveFocus();
  });

  it("waits 600ms on a hover outside a provider", async () => {
    // Fake timeouts: the delay runs out only when the test moves the clock. `hoverHeld`,
    // `nextFrames` and `pollFrames` leave the clock where it is.
    useFakeTimeouts();
    mount([{ delay: undefined }]);
    await hoverHeld(elementOf(named("Hint")));
    await pendingTimeout();
    vi.advanceTimersByTime(599);
    await nextFrames(2);
    expect(showing("Add to library")).toBe(false);
    vi.advanceTimersByTime(1);
    await pollFrames(() => showing("Add to library"), true);
  });

  it("opens a hover at once below a provider", async () => {
    useFakeTimeouts();
    mount([{ delay: undefined }], {});
    await hoverHeld(elementOf(named("Hint")));
    await pollFrames(() => showing("Add to library"), true);
  });

  it("opens the next hover of a group at once until 400ms after the last tooltip closed", async () => {
    useFakeTimeouts();
    mount(
      [
        { name: "First", text: "First tip", delay: undefined },
        { name: "Second", text: "Second tip", delay: undefined },
      ],
      { delay: 600 }
    );
    const outside = page.getByText("Outside", { exact: true }).element();
    await hoverHeld(elementOf(named("First")));
    await pendingTimeout();
    vi.advanceTimersByTime(599);
    await nextFrames(2);
    expect(showing("First tip")).toBe(false);
    vi.advanceTimersByTime(1);
    await pollFrames(() => showing("First tip"), true);

    // The group is open, so the neighbor opens with the clock unmoved and replaces the first.
    await hoverHeld(elementOf(named("Second")));
    await pollFrames(() => showing("Second tip") && !showing("First tip"), true);

    // 399ms after the last one closed, the group still skips the delay.
    await hoverHeld(outside);
    await pollFrames(() => showing("Second tip"), false);
    await pendingTimeout();
    vi.advanceTimersByTime(399);
    await hoverHeld(elementOf(named("First")));
    await pollFrames(() => showing("First tip"), true);

    // 400ms after, the next hover waits the provider's delay again.
    await hoverHeld(outside);
    await pollFrames(() => showing("First tip"), false);
    await pendingTimeout();
    vi.advanceTimersByTime(400);
    await hoverHeld(elementOf(named("Second")));
    await nextFrames(2);
    expect(showing("Second tip")).toBe(false);
    vi.advanceTimersByTime(600);
    await pollFrames(() => showing("Second tip"), true);
  });

  it("hands a group's open on to a neighbor, but not to a tooltip with its own delay", async () => {
    // A delay no test waits out: only the group hand-off can open a neighbor in time.
    mount(
      [
        { name: "First", text: "First tip", delay: undefined },
        { name: "Second", text: "Second tip", delay: undefined },
        { name: "Scoped", text: "Scoped tip", delay: 60_000 },
      ],
      { delay: 60_000 }
    );
    // Each tooltip of the group describes its own trigger with its own popup.
    const firstIds = describedBy("First");
    expect(firstIds).toHaveLength(1);
    expect(describedBy("Second")).toHaveLength(1);
    expect(describedBy("Second")).not.toEqual(firstIds);
    // Keyboard focus opens a tooltip at once, whatever the delay. The click moves the pointer off
    // the triggers, so the hovers below each enter one.
    await userEvent.click(elementOf(named("Before")));
    await userEvent.keyboard("{Tab}");
    await shown("First tip");

    await userEvent.hover(elementOf(named("Second")));
    await shown("Second tip");
    await vi.waitFor(() => {
      expect(showing("First tip")).toBe(false);
    });

    // A tooltip with its own delay is a group of its own, so it waits that delay out.
    await userEvent.hover(elementOf(named("Scoped")));
    await vi.waitFor(() => {
      expect(showing("Second tip")).toBe(false);
    });
    await twoFrames();
    expect(showing("Scoped tip")).toBe(false);
  });

  it("draws an unkeyed tooltip with its own delay beside an unkeyed provider, each with its own delay", async () => {
    // Each wrapper draws kit components of its own. A tooltip with its own delay groups itself, so
    // drawn beside a provider without keys, the two must not claim one child path of the view.
    useFakeTimeouts();
    mountEffect((container, key) => BrowserHost.mount(Unkeyed, {}, container, { key }));
    await pollFrames(() => named("Own").query() !== null && named("Grouped").query() !== null, true);

    await hoverHeld(elementOf(named("Grouped")));
    await pollFrames(() => showing("Grouped tip"), true);

    await hoverHeld(page.getByText("Outside", { exact: true }).element());
    await pollFrames(() => showing("Grouped tip"), false);
    await hoverHeld(elementOf(named("Own")));
    await pendingTimeout();
    vi.advanceTimersByTime(599);
    await nextFrames(2);
    expect(showing("Own tip")).toBe(false);
    vi.advanceTimersByTime(1);
    await pollFrames(() => showing("Own tip"), true);
  });

  it("closes 300ms after the pointer leaves with a provider closeDelay of 300", async () => {
    useFakeTimeouts();
    mount([{ delay: undefined }], { closeDelay: 300 });
    await hoverHeld(elementOf(named("Hint")));
    await pollFrames(() => showing("Add to library"), true);
    await hoverHeld(page.getByText("Outside", { exact: true }).element());
    await pendingTimeout();
    vi.advanceTimersByTime(299);
    await nextFrames(2);
    expect(showing("Add to library")).toBe(true);
    vi.advanceTimersByTime(1);
    await pollFrames(() => showing("Add to library"), false);
  });

  it("defaults the popup and its arrow to the top side, centered 4px above the trigger", async () => {
    mount([{}]);
    await userEvent.hover(elementOf(named("Hint")));
    const tooltip = await shown("Add to library");
    const arrow = tooltip.querySelector('[aria-hidden="true"]');
    if (arrow === null) throw new Error("Expected the arrow");
    expect(tooltip.lastElementChild).toBe(arrow);
    expect(tooltip.getAttribute("data-side")).toBe("top");
    expect(tooltip.getAttribute("data-align")).toBe("center");
    expect(arrow.getAttribute("data-side")).toBe("top");
    // Unit under test: the popup's and the arrow's places. Oracle: the trigger's own box, read
    // from the page, with React Fuse's default top side, 4px offset and centered alignment applied
    // by hand. The arrow points at the trigger's center, and the recipe's 10px square, 10px below
    // the popup's bottom edge and raised by half its size and 2px, centers 2px above that edge.
    const trigger = elementOf(named("Hint")).getBoundingClientRect();
    const box = tooltip.getBoundingClientRect();
    expect(box.bottom).toBeCloseTo(trigger.top - 4, 0);
    expect(box.left + box.width / 2).toBeCloseTo(trigger.left + trigger.width / 2, 0);
    const arrowBox = arrow.getBoundingClientRect();
    expect(arrowBox.top + arrowBox.height / 2).toBeCloseTo(box.bottom - 2, 0);
    expect(arrowBox.left + arrowBox.width / 2).toBeCloseTo(trigger.left + trigger.width / 2, 0);
  });

  // Unit under test: the popup's place in device pixels. Oracle: Floating UI's rounding for Base
  // UI's positioners, applied by hand to the trigger's box: its start, and the popup's height plus
  // 4px above its top. The trigger moves to a new fraction while the tooltip is open, so a rounding
  // that ran once fails. A popup composed from the kit-named parts is placed by the same positioner
  // part, which also resets the browser's popover box.
  it.each(["content", "composed"] as const)(
    "places the popup drawn by %s on the device pixel nearest its exact place, each time it is placed",
    async (draw) => {
      const { host } = mount([{ align: "start", draw }]);
      const onDevicePixel = (tooltip: HTMLElement) => {
        const target = elementOf(named("Hint")).getBoundingClientRect();
        const box = tooltip.getBoundingClientRect();
        expect(betweenDevicePixels(target.left), "the trigger's start sits between device pixels").toBe(true);
        expect(betweenDevicePixels(target.top), "the trigger's top sits between device pixels").toBe(true);
        expect(box.left).toBe(toDevicePixel(target.left));
        expect(box.top).toBe(toDevicePixel(target.top - 4 - box.height));
      };
      host.style.marginLeft = "20.3px";
      host.style.marginTop = "10.3px";
      await userEvent.hover(elementOf(named("Hint")));
      const tooltip = await shown("Add to library");
      expectPopoverBoxReset(present(tooltip.parentElement, "the positioner"));
      await vi.waitFor(() => onDevicePixel(tooltip));

      host.style.marginLeft = "20.7px";
      host.style.marginTop = "10.6px";
      await vi.waitFor(() => onDevicePixel(tooltip));
    }
  );

  it("forwards side and align onto the popup", async () => {
    mount([{ side: "left", align: "start" }]);
    await userEvent.hover(elementOf(named("Hint")));
    const tooltip = await shown("Add to library");
    expect(tooltip.getAttribute("data-side")).toBe("left");
    expect(tooltip.getAttribute("data-align")).toBe("start");
  });

  it("fades the popup in from the trigger's side as it opens", async () => {
    mount([{}]);
    // Recorded from before the hover, so a transition that ends before a poll still counts.
    const started = new Set<string>();
    const record = (event: TransitionEvent) => {
      if (event.target instanceof Element && event.target.matches('[data-slot="tooltip-content"]'))
        started.add(event.propertyName);
    };
    document.addEventListener("transitionrun", record, { capture: true });
    try {
      await userEvent.hover(elementOf(named("Hint")));
      await shown("Add to library");
      // Unit under test: the enter motion. Oracle: the recipe's transition list, opacity, scale and
      // translate, each running from its starting style as the popup shows.
      expect([...started].toSorted()).toEqual(["opacity", "scale", "translate"]);
    } finally {
      document.removeEventListener("transitionrun", record, { capture: true });
    }
  });

  it.each([
    ["inline-start", "ltr"],
    ["inline-end", "ltr"],
    ["inline-start", "rtl"],
    ["inline-end", "rtl"],
  ] as const)(
    "draws a %s tooltip in %s as it draws the physical side it resolves to, and slides it in from the trigger",
    async (side, direction) => {
      // Unit under test: the arrow and the enter slide on a logical side. Oracles: the arrow of the
      // physical side the writing direction maps it to, `inline-start` to `left` in LTR and `right`
      // in RTL, drawn in LTR; and an 8px slide in from the trigger, from the left for a tooltip on
      // the right. The kit and the CSS both read the direction from `dir`.
      const physical = PHYSICAL_SIDE[direction][side];
      const twin = await openOn(physical);
      const expected = arrowFacing(twin.tooltip);
      expect(expected.popupSide).toBe(physical);
      await twin.mounted.stop();

      document.documentElement.dir = direction;
      try {
        const { tooltip, startX } = await openOn(side);
        expect(tooltip.getAttribute("data-side")).toBe(side);
        expect(arrowFacing(tooltip)).toEqual(expected);
        expect(startX).toBe(SLIDE_START_X[physical]);
      } finally {
        document.documentElement.removeAttribute("dir");
      }
    }
  );

  it("describes the trigger after the consumer's own ids, and stops with describesTrigger off", async () => {
    mount([
      { name: "Help", text: "Account guidance", describedBy: "caller-help" },
      { name: "Plain", text: "Plain guidance", describesTrigger: false },
    ]);
    const ids = describedBy("Help");
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe("caller-help");
    expect(document.getElementById(ids[1] ?? "")?.textContent).toBe("Account guidance");
    await expect.element(named("Help")).toHaveAccessibleDescription("Caller guidance Account guidance");

    expect(describedBy("Plain")).toEqual([]);
    await userEvent.hover(elementOf(named("Plain")));
    await vi.waitFor(() => {
      expect(page.getByText("Plain guidance", { exact: true }).element().checkVisibility()).toBe(true);
    });
    expect(page.getByRole("tooltip").query()).toBeNull();
  });

  it("gives the trigger the shared keyboard focus ring", async () => {
    mount([{ delay: 60_000 }]);
    await assertFocusRingOnKeyboardAbsentOnMouse(elementOf(named("Before")), elementOf(named("Hint")));
  });
});
