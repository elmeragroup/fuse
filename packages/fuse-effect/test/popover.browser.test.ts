import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as Positioning from "effect/ui/kit/Positioning";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { assertFocusRingOnKeyboardAbsentOnMouse } from "../../fuse/test/assert-focus-ring.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { enterSlideX } from "../../fuse/test/enter-slide.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Popover, PopoverTrigger } from "../src/popover";
import { betweenDevicePixels, toDevicePixel } from "./device-pixel";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's popover.browser.test.tsx: the popup is a dialog named by its
// title and described by its description, a press, Enter or Space on the trigger opens it with focus
// inside, Escape and a press outside close it and return focus to the trigger, the arrow is drawn
// only with showArrow and names the popup's side, side and align reach the popup, collisionPadding
// keeps it off the viewport's edge, an anchor places it and it follows the anchor's moves, and the
// trigger takes the shared focus ring.

const DetailsMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: { reason: Schema.String },
});

const DetailsProps = Schema.Struct({
  side: Schema.optional(Positioning.Side),
  align: Schema.optional(Positioning.Align),
  collisionPadding: Schema.optional(Positioning.CollisionPadding),
  collisionAvoidance: Schema.optional(Positioning.CollisionAvoidance),
  sideOffset: Schema.optional(Schema.Finite),
  showArrow: Schema.Boolean,
  /**
   * How the view draws the popup: through `content`, or `composed` from the kit-named parts
   * `portal`, `positioner` and `popup`, as a consumer may compose them.
   */
  draw: Schema.Literals(["content", "composed"]),
  /**
   * The trigger's place: in the flow after "Before", pinned to the viewport's top-left corner,
   * centered halfway down, at the right edge halfway down, so the 288px popup fits on its left, or
   * at the left edge halfway down, so it fits on its right.
   */
  at: Schema.Literals(["flow", "corner", "middle", "end", "start"]),
});

type DetailsOptions = typeof DetailsProps.Type;

const PLACES = {
  corner: "position: fixed; top: 0; left: 0",
  middle: "position: fixed; top: 400px; left: 0; right: 0; display: flex; justify-content: center",
  end: "position: fixed; top: 400px; right: 16px",
  start: "position: fixed; top: 400px; left: 16px",
} as const;

const DEFAULTS: DetailsOptions = { showArrow: false, at: "flow", draw: "content" };

/**
 * A "Before" button, a Fuse popover whose open state lives in the model, an "After" button and
 * a paragraph outside it. It prints the close reasons, so a test reads what each input sent.
 */
const Details = Html.component({
  name: "Details",
  props: DetailsProps,
  model: Schema.Struct({ open: Schema.Boolean, closes: Schema.Array(Schema.String) }),
  message: DetailsMessage,
}).make({
  init: () => ({ open: false, closes: [] }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: () => true }),
    RequestedClose: ($, { reason }) => $.evolve({ open: () => false, closes: (all) => [...all, reason] }),
  },
  view: (h, model) => {
    const { at, showArrow, draw, ...placement } = h.props;
    const popover = Popover(h, {
      props: { open: model.open, ...placement },
      onEmit: {
        RequestedOpen: () => DetailsMessage.RequestedOpen(),
        RequestedClose: ({ reason }) => DetailsMessage.RequestedClose({ reason }),
        Settled: () => undefined,
      },
      view: (parts) => {
        const body = [
          parts
            .header(h.div)
            .children(
              parts.title(h.h2).children("Dimensions"),
              parts.description(h.p).children("Set the dimensions for the layer.")
            ),
          h.input.attr("aria-label", "Width"),
        ];
        return h.div.children(
          parts.trigger({ element: h.button }).children("Details"),
          draw === "content"
            ? parts.content({ showArrow }, ...body)
            : parts
                .portal(h.div)
                ?.children(parts.positioner(h.div).children(parts.popup(h.div).children(...body)))
        );
      },
    });
    const placed = at === "flow" ? popover : h.div.attr("style", PLACES[at]).children(popover);
    return h.div.children(
      h.button.attr("type", "button").children("Before"),
      placed,
      // In the bottom corner, clear of the popup below the trigger.
      h.button.attrs({ type: "button", style: "position: fixed; right: 0; bottom: 0" }).children("After"),
      h.p.attr("style", "position: fixed; left: 0; bottom: 0").children("Outside the popup"),
      h.output.attr("aria-label", "Closes").children(model.closes.join(","))
    );
  },
});

const mount = (options: Partial<DetailsOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Details, { ...DEFAULTS, ...options }, container, { key })
  );

const named = (name: string) => page.getByRole("button", { name, exact: true });

function elementOf(locator: ReturnType<typeof page.getByRole>): HTMLElement {
  const element = locator.element();
  if (!(element instanceof HTMLElement)) throw new Error("Expected an HTML element");
  return element;
}

/** The popup once it shows and its enter transition has finished, so its box is at rest. */
async function popup(): Promise<HTMLElement> {
  const dialog = page.getByRole("dialog", { name: "Dimensions" });
  await expect.element(dialog).toBeInTheDocument();
  const element = elementOf(dialog);
  await vi.waitFor(() => {
    expect(element.hasAttribute("data-starting-style")).toBe(false);
  });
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
  if (!(arrow instanceof HTMLElement)) throw new Error("Expected the arrow");
  const box = arrow.getBoundingClientRect();
  const popupBox = dialog.getBoundingClientRect();
  const trigger = elementOf(named("Details")).getBoundingClientRect();
  const popupSide = popupBox.left + popupBox.width / 2 < trigger.left + trigger.width / 2 ? "left" : "right";
  return {
    popupSide,
    gap: Math.round(popupSide === "left" ? box.right - popupBox.right : popupBox.left - box.left),
    offCenter: Math.round(box.top + box.height / 2 - (trigger.top + trigger.height / 2)),
    rotate: getComputedStyle(arrow).rotate,
  };
}

async function open(): Promise<HTMLElement> {
  await userEvent.click(named("Details"));
  return popup();
}

async function closed(): Promise<void> {
  await vi.waitFor(() => {
    expect(page.getByRole("dialog").query()).toBeNull();
  });
}

const closes = () => page.getByRole("status", { name: "Closes" });

describe("Popover", () => {
  it("opens in the top layer from the trigger, named by its title, described, with focus inside, and passes axe", async () => {
    const { host } = mount();
    const trigger = elementOf(named("Details"));
    expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
    expect(trigger.getAttribute("data-slot")).toBe("popover-trigger");
    const dialog = await open();
    expect(dialog.getAttribute("data-slot")).toBe("popover-content");
    expect(dialog.parentElement?.parentElement?.matches(":popover-open")).toBe(true);
    await expect
      .element(page.getByRole("dialog"))
      .toHaveAccessibleDescription("Set the dimensions for the layer.");
    await vi.waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true);
    });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    await assertNoAxeViolations(host);
  });

  it("opens from Enter and from Space on the trigger, and closes on Escape with focus back on the trigger", async () => {
    mount();
    elementOf(named("Details")).focus();
    await userEvent.keyboard("{Enter}");
    await popup();
    await userEvent.keyboard("{Escape}");
    await closed();
    await expect.element(named("Details")).toHaveFocus();

    await userEvent.keyboard(" ");
    await popup();
    await expect.element(named("Details")).toHaveAttribute("aria-expanded", "true");
    await expect.element(closes()).toHaveTextContent("escape-key");
  });

  it("closes on a press outside and returns focus to the trigger", async () => {
    mount();
    await open();
    await userEvent.click(page.getByText("Outside the popup", { exact: true }));
    await closed();
    await expect.element(named("Details")).toHaveFocus();
    await expect.element(closes()).toHaveTextContent("outside-press");
  });

  it("closes on a press on another button and leaves focus there", async () => {
    mount();
    await open();
    await userEvent.click(named("After"));
    await closed();
    await expect.element(named("After")).toHaveFocus();
    // The press focuses the button before its click lands, so focus leaving the popup asks first.
    await vi.waitFor(() => {
      expect(closes().element().textContent).toBe("focus-out");
    });
  });

  it("closes when Tab leaves the popup", async () => {
    mount();
    await open();
    await expect.element(page.getByRole("textbox", { name: "Width" })).toHaveFocus();
    await userEvent.keyboard("{Tab}");
    await closed();
    await expect.element(closes()).toHaveTextContent("focus-out");
  });

  it("places the popup centered 4px below the trigger by default", async () => {
    mount({ at: "middle" });
    const dialog = await open();
    const trigger = elementOf(named("Details"));
    expect(dialog.getAttribute("data-side")).toBe("bottom");
    expect(dialog.getAttribute("data-align")).toBe("center");
    // Unit under test: the popup's placement. Oracle: the trigger's own box, read from the page,
    // with React Fuse's default bottom side, 4px offset and centered alignment applied by hand.
    await vi.waitFor(() => {
      const target = trigger.getBoundingClientRect();
      const box = dialog.getBoundingClientRect();
      expect(box.top).toBeCloseTo(target.bottom + 4, 0);
      expect(box.left + box.width / 2).toBeCloseTo(target.left + target.width / 2, 0);
    });
  });

  // Unit under test: the popup's place in device pixels. Oracle: Floating UI's rounding for Base
  // UI's positioners, applied by hand to the trigger's box: its start, and 4px below its bottom. The
  // trigger moves to a new fraction while the popup is open, so a rounding that ran once fails. A
  // popup composed from the kit-named parts is placed by the same positioner part.
  it.each(["content", "composed"] as const)(
    "places the popup drawn by %s on the device pixel nearest its exact place, each time it is placed",
    async (draw) => {
      const { host } = mount({ align: "start", draw });
      const onDevicePixel = (dialog: HTMLElement) => {
        const target = elementOf(named("Details")).getBoundingClientRect();
        const box = dialog.getBoundingClientRect();
        expect(betweenDevicePixels(target.left), "the trigger's start sits between device pixels").toBe(true);
        expect(betweenDevicePixels(target.bottom), "the trigger's bottom sits between device pixels").toBe(
          true
        );
        expect(box.left).toBe(toDevicePixel(target.left));
        expect(box.top).toBe(toDevicePixel(target.bottom + 4));
      };
      host.style.marginLeft = "20.3px";
      host.style.marginTop = "10.3px";
      const dialog = await open();
      await vi.waitFor(() => onDevicePixel(dialog));

      host.style.marginLeft = "20.7px";
      host.style.marginTop = "10.6px";
      await vi.waitFor(() => onDevicePixel(dialog));
    }
  );

  // Unit under test: the gap on the two sides where padding comes before the popup.
  // Oracle: the nearest device pixel to the trigger's edge plus the full 4.5px gap.
  it.each([
    ["bottom", (target: DOMRect) => target.bottom, (box: DOMRect) => box.top],
    ["right", (target: DOMRect) => target.right, (box: DOMRect) => box.left],
  ] as const)(
    "keeps the fractional sideOffset from the rounded trigger edge on the %s side",
    async (side, edge, start) => {
      const { host } = mount({ side, align: "start", sideOffset: 4.5 });
      host.style.marginLeft = "20.3px";
      host.style.marginTop = "10.3px";
      const dialog = await open();
      expect(dialog.getAttribute("data-side")).toBe(side);
      const triggerEdge = edge(elementOf(named("Details")).getBoundingClientRect());
      const expected = toDevicePixel(triggerEdge) + 4.5;
      expect(expected, "rounding the whole popup would lose the fractional gap").not.toBe(
        toDevicePixel(triggerEdge + 4.5)
      );
      await vi.waitFor(() => expect(start(dialog.getBoundingClientRect())).toBe(expected));
    }
  );

  it("omits the arrow by default, and draws it naming the popup's side with showArrow", async () => {
    const first = mount();
    const plain = await open();
    expect(arrowOf(plain)).toBeNull();
    await first.stop();

    mount({ showArrow: true, side: "top", at: "middle" });
    const dialog = await open();
    const arrow = arrowOf(dialog);
    expect(arrow?.getAttribute("aria-hidden")).toBe("true");
    expect(dialog.getAttribute("data-side")).toBe("top");
    expect(arrow?.getAttribute("data-side")).toBe("top");
    // Unit under test: the arrow's place. Oracle: the trigger's box and the popup's, read from the
    // page. The arrow hangs from the popup's bottom edge toward the trigger below it, and points at
    // the trigger's center.
    const trigger = elementOf(named("Details")).getBoundingClientRect();
    const box = arrow?.getBoundingClientRect();
    if (box === undefined) throw new Error("Expected the arrow");
    expect(box.top).toBeCloseTo(dialog.getBoundingClientRect().bottom, 0);
    expect(box.left + box.width / 2).toBeCloseTo(trigger.left + trigger.width / 2, 0);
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
      // LTR. The trigger sits where the popup fits only on that physical side.
      const physical = PHYSICAL_SIDE[direction][side];
      const at = physical === "left" ? "end" : "start";
      const twin = mount({ showArrow: true, side: physical, at });
      const expected = arrowFacing(await open());
      expect(expected.popupSide).toBe(physical);
      await twin.stop();

      document.documentElement.dir = direction;
      try {
        mount({ showArrow: true, side, at });
        const dialog = await open();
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
      mount({ side, at: physical === "left" ? "end" : "start" });
      const startX = await enterSlideX(
        (element) => element.matches('[data-slot="popover-content"]'),
        () => userEvent.click(named("Details"))
      );
      const dialog = await popup();
      expect(dialog.getAttribute("data-side")).toBe(side);
      const box = dialog.getBoundingClientRect();
      const trigger = elementOf(named("Details")).getBoundingClientRect();
      expect(box.left + box.width / 2 < trigger.left ? "left" : "right").toBe(physical);
      expect(startX).toBe(SLIDE_START_X[physical]);
    } finally {
      document.documentElement.removeAttribute("dir");
    }
  });

  it("forwards side and align onto the popup", async () => {
    mount({ side: "left", align: "start", at: "end" });
    const dialog = await open();
    expect(dialog.getAttribute("data-side")).toBe("left");
    expect(dialog.getAttribute("data-align")).toBe("start");
  });

  it("keeps the popup collisionPadding pixels from the viewport edge it would cross", async () => {
    mount({ side: "bottom", align: "start", collisionPadding: { left: 40 }, at: "corner" });
    const dialog = await open();
    const trigger = elementOf(named("Details"));
    // Unit under test: the popup's horizontal placement. Oracle: the trigger pinned at the
    // viewport's left edge, plus the requested 40px. Start alignment alone would line the popup up
    // with the trigger, and the default padding would leave it 5px in.
    await vi.waitFor(() => {
      expect(dialog.getBoundingClientRect().left).toBeCloseTo(trigger.getBoundingClientRect().left + 40, 0);
    });
  });

  it("keeps the sideOffset gap under a border-box reset when the popup fills the room on the trigger's left", async () => {
    // Unit under test: the positioner's box when the popup is as wide as the room on the trigger's
    // left, under a preflight's `border-box`, which would take the kit's sideOffset padding out of
    // that room. Oracle: the popup starts at the viewport's edge plus the default 5px
    // collisionPadding, so it fills the room, and ends 4px short of the trigger, the default
    // sideOffset. The side is held, because the kit's flip counts 1px of overflow for a popup that
    // fills its side, as Base UI's does, and would move it below.
    const preflight = document.createElement("style");
    preflight.textContent = "*, ::before, ::after { box-sizing: border-box; }";
    document.head.append(preflight);
    onTestFinished(() => preflight.remove());
    mount({ side: "left", at: "end", collisionAvoidance: { side: "none" } });
    const dialog = await open();
    dialog.style.width = "var(--available-width)";
    const trigger = elementOf(named("Details")).getBoundingClientRect();
    await vi.waitFor(() => {
      expect(dialog.getAttribute("data-side")).toBe("left");
      expect(dialog.getBoundingClientRect().left).toBeCloseTo(
        document.documentElement.getBoundingClientRect().left + 5,
        0
      );
      expect(dialog.getBoundingClientRect().right).toBeCloseTo(trigger.left - 4, 0);
    });
  });

  it("gives the trigger the shared keyboard focus ring", async () => {
    mount();
    await assertFocusRingOnKeyboardAbsentOnMouse(elementOf(named("Before")), elementOf(named("Details")));
  });
});

const ANCHOR_ID = "popover-anchor";

/** An open popover with no trigger, placed against an element named by `anchor`. */
const Anchored = Html.component({
  name: "Anchored",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.attr("style", "padding: 120px").children(
      h.div.attrs({
        id: ANCHOR_ID,
        role: "group",
        "aria-label": "Anchor",
        style: "width: 120px; height: 40px",
      }),
      Popover(h, {
        props: { open: true, anchor: ANCHOR_ID, sideOffset: 8, initialFocus: false },
        onEmit: { RequestedOpen: () => undefined, RequestedClose: () => undefined, Settled: () => undefined },
        view: (parts) => h.div.children(parts.content({}, parts.title(h.h2).children("Dimensions"))),
      })
    ),
});

describe("Popover anchor", () => {
  it("places the popup against an anchor element by id, and follows it as a transform moves it", async () => {
    mountEffect((container, key) => BrowserHost.mount(Anchored, {}, container, { key }));
    const dialog = await popup();
    const anchor = elementOf(page.getByRole("group", { name: "Anchor" }));

    // Unit under test: the popup's placement. Oracle: the anchor's own box, read from the page,
    // with the requested bottom side, 8px offset and centered alignment applied by hand.
    const expectPlacedAgainstAnchor = async () => {
      await vi.waitFor(() => {
        const target = anchor.getBoundingClientRect();
        const box = dialog.getBoundingClientRect();
        expect(box.top).toBeCloseTo(target.bottom + 8, 0);
        expect(box.left + box.width / 2).toBeCloseTo(target.left + target.width / 2, 0);
      });
    };
    expect(dialog.getAttribute("data-side")).toBe("bottom");
    await expectPlacedAgainstAnchor();

    // A transform moves the anchor without a layout change or a scroll.
    const before = dialog.getBoundingClientRect();
    const shift = { x: 48, y: 24 };
    anchor.style.translate = `${String(shift.x)}px ${String(shift.y)}px`;
    await expectPlacedAgainstAnchor();
    const after = dialog.getBoundingClientRect();
    expect(after.left - before.left).toBeCloseTo(shift.x, 0);
    expect(after.top - before.top).toBeCloseTo(shift.y, 0);
  });
});

const POPUP_ID = "shipping-details";

const SplitMessage = UiSchema.TaggedEnum({ Requested: { open: Schema.Boolean } });

/** A Fuse popover with an `id` and no trigger of its own, opened from a `PopoverTrigger` drawn apart. */
const Split = Html.component({
  name: "Split",
  model: Schema.Struct({ open: Schema.Boolean }),
  message: SplitMessage,
}).make({
  init: () => ({ open: false }),
  update: { Requested: ($, { open }) => $.evolve({ open }) },
  view: (h, model) =>
    h.div.children(
      h.header.children(
        PopoverTrigger(h, {
          element: h.button.attr("id", "shipping-trigger"),
          props: { open: model.open, popupId: POPUP_ID },
        }).children("Shipping")
      ),
      Popover(h, {
        props: { open: model.open, id: POPUP_ID, triggerId: "shipping-trigger" },
        onEmit: {
          RequestedOpen: () => SplitMessage.Requested({ open: true }),
          RequestedClose: () => SplitMessage.Requested({ open: false }),
          Settled: () => undefined,
        },
        view: (parts) => h.div.children(parts.content({}, parts.title(h.h2).children("Dimensions"))),
      })
    ),
});

describe("PopoverTrigger", () => {
  it("opens a popover drawn elsewhere, with the trigger's slot, and closes it with focus back on the trigger", async () => {
    mountEffect((container, key) => BrowserHost.mount(Split, {}, container, { key }));
    const trigger = named("Shipping");
    await expect.element(trigger).toHaveAttribute("data-slot", "popover-trigger");
    await userEvent.click(trigger);
    await popup();
    await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{Escape}");
    await closed();
    await expect.element(trigger).toHaveFocus();
  });
});

const LabelledMessage = UiSchema.TaggedEnum({ Requested: { open: Schema.Boolean } });

/**
 * A Fuse popover drawn inside a `<label>` for an input outside it, as a hint beside a field's label
 * text sits, and a link outside the label. With `keepOpen`, the popover stays open when focus
 * leaves it, so its positioner stays in the page while focus is elsewhere.
 */
const Labelled = Html.component({
  name: "Labelled",
  props: Schema.Struct({ keepOpen: Schema.Boolean }),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: LabelledMessage,
}).make({
  init: () => ({ open: false }),
  update: { Requested: ($, { open }) => $.evolve({ open }) },
  view: (h, model) =>
    h.div.children(
      h.label.attr("for", "labelled-name").children(
        "Name ",
        Popover(h, {
          props: { open: model.open },
          onEmit: {
            RequestedOpen: () => LabelledMessage.Requested({ open: true }),
            RequestedClose: () => (h.props.keepOpen ? undefined : LabelledMessage.Requested({ open: false })),
            Settled: () => undefined,
          },
          view: (parts) =>
            h.span.children(
              parts.trigger({ element: h.button }).children("Details"),
              parts.content(
                {},
                parts.title(h.h2).children("Dimensions"),
                parts.description(h.p).children("Set the dimensions for the layer.")
              )
            ),
        })
      ),
      h.input.attr("id", "labelled-name"),
      h.a.attr("href", "#outside").children("Outside link")
    ),
});

const mountLabelled = (keepOpen = false) =>
  mountEffect((container, key) => BrowserHost.mount(Labelled, { keepOpen }, container, { key }));

/** The element, or a failure that names what was missing. */
function present(element: Element | null | undefined, what: string): HTMLElement {
  if (!(element instanceof HTMLElement)) throw new Error(`Expected ${what}`);
  return element;
}

/** The center of `node`'s box, for an element or a text node alike. */
function centerOf(node: Node): readonly [number, number] {
  const range = document.createRange();
  range.selectNodeContents(node);
  const box = range.getBoundingClientRect();
  return [box.left + box.width / 2, box.top + box.height / 2];
}

/** Presses the real mouse at the center of `from` and releases it at the center of `to`. */
async function pressAcross(from: Node, to: Node): Promise<void> {
  await commands.movePointerTo(...centerOf(from));
  await commands.pointerDown();
  try {
    await commands.movePointerTo(...centerOf(to));
  } finally {
    await commands.pointerUp();
  }
}

describe("Popover in a label", () => {
  // A press on the popup's text inside a label would activate the label, which focuses its input
  // and so takes focus out of the popup, closing it.
  it("stays open with focus off the label's input after a press on its text", async () => {
    mountLabelled();
    const dialog = await open();
    await userEvent.click(page.getByText("Set the dimensions for the layer.", { exact: true }));
    expect(page.getByRole("textbox").element()).not.toBe(document.activeElement);
    expect(page.getByRole("dialog").query()).toBe(dialog);
  });

  // The guard tracks one pointer gesture and forgets it on its click, so a later click from the
  // keyboard on a link outside the label keeps its default, while the popover is still drawn.
  it("cancels the click of a press that crosses the popup's edge, and no later keyboard click", async () => {
    mountLabelled(true);
    const dialog = await open();
    const text = present(
      page.getByText("Set the dimensions for the layer.", { exact: true }).element(),
      "the popup's text"
    );
    const crossing: Array<boolean> = [];
    const label = present(document.querySelector("label"), "the label");
    const recordCrossing = (event: MouseEvent) => {
      if (event.target === label) crossing.push(event.defaultPrevented);
    };
    // The crossing press lands its click on the label, which would press the input.
    document.addEventListener("click", recordCrossing);
    try {
      const labelText = label.firstChild;
      if (labelText?.nodeType !== Node.TEXT_NODE) throw new Error("Expected the label's own text first");
      await pressAcross(text, labelText);
    } finally {
      document.removeEventListener("click", recordCrossing);
    }
    expect(crossing, "the crossing press's click on the label").toEqual([true]);
    expect(page.getByRole("textbox").element()).not.toBe(document.activeElement);

    const link = present(page.getByRole("link", { name: "Outside link" }).element(), "the outside link");
    const followed: Array<boolean> = [];
    link.addEventListener("click", (event) => {
      followed.push(!event.defaultPrevented);
      // The page stays where it is.
      event.preventDefault();
    });
    link.focus();
    await userEvent.keyboard("{Enter}");
    expect(followed, "the link's click from Enter").toEqual([true]);
    expect(page.getByRole("dialog").query(), "the popover is still drawn").toBe(dialog);
  });
});

const TallProps = Schema.Struct({
  showArrow: Schema.Boolean,
  popupClass: Schema.String,
  lines: Schema.Finite,
  /** Whether the view composes the parts by hand, with the arrow inside the popup. */
  arrowInside: Schema.optional(Schema.Boolean),
  /** Whether a "Save" button follows the lines, the one control that takes focus at open. */
  save: Schema.optional(Schema.Boolean),
  /** Whether the body is two long paragraphs and a button, in place of the lines. */
  row: Schema.optional(Schema.Boolean),
});

/**
 * A popover of `lines` short lines and an `sr-only` span, its popup open below a trigger in the
 * flow, drawn by `content` or composed with its arrow inside the popup.
 */
const Tall = Html.component({
  name: "Tall",
  props: TallProps,
  model: Schema.Struct({ open: Schema.Boolean }),
  message: DetailsMessage,
}).make({
  init: () => ({ open: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: () => true }),
    RequestedClose: ($) => $.evolve({ open: () => false }),
  },
  view: (h, model) =>
    h.div.attr("style", "padding: 240px 240px 0").children(
      Popover(h, {
        props: { open: model.open, side: "bottom", collisionAvoidance: { fallbackAxisSide: "none" } },
        onEmit: {
          RequestedOpen: () => DetailsMessage.RequestedOpen(),
          RequestedClose: ({ reason }) => DetailsMessage.RequestedClose({ reason }),
          Settled: () => undefined,
        },
        view: (parts) => {
          const body =
            h.props.row === true
              ? [
                  h.p.children("Invoice period and billing address for the customer"),
                  h.p.children("Delivery point and metering identifier for the site"),
                  h.button.attrs({ type: "button", class: "whitespace-nowrap" }).children("Save changes"),
                ]
              : [
                  ...Array.from({ length: h.props.lines }, (_, index) =>
                    h.p.children(`Line ${String(index + 1)}`)
                  ),
                  h.span.attr("class", "sr-only").children("Absolute in the popup"),
                  h.props.save === true ? h.button.attr("type", "button").children("Save") : null,
                ];
          return h.div.children(
            parts.trigger({ element: h.button }).children("Details"),
            h.props.arrowInside === true
              ? parts
                  .portal(h.div)
                  ?.children(
                    parts
                      .positioner(h.div)
                      .children(
                        parts
                          .popup(h.div.attr("aria-label", "Tall").class(h.props.popupClass))
                          .children(...body, parts.arrow(h.div))
                      )
                  )
              : parts.content(
                  { showArrow: h.props.showArrow, class: h.props.popupClass, label: "Tall" },
                  ...body
                )
          );
        },
      })
    ),
});

const mountTall = (props: typeof TallProps.Type) =>
  mountEffect((container, key) => BrowserHost.mount(Tall, props, container, { key }));

/** The tall popup once its enter transition has finished, opened by a press or by Enter. */
async function openTall(by: "press" | "enter" = "press"): Promise<HTMLElement> {
  if (by === "press") {
    await userEvent.click(named("Details"));
  } else {
    elementOf(named("Details")).focus();
    await userEvent.keyboard("{Enter}");
  }
  const dialog = page.getByRole("dialog", { name: "Tall" });
  await expect.element(dialog).toBeInTheDocument();
  const element = elementOf(dialog);
  await vi.waitFor(() => {
    expect(element.hasAttribute("data-starting-style")).toBe(false);
  });
  await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
  return element;
}

describe("Popover taller than the room on its side", () => {
  // Oracle: the popup's own box. Two paragraphs and a button in a 288px popup made a row wrap their
  // text and stay inside it, so nothing scrolls sideways, as a row with no cap lays them out. The
  // 800px viewport turns the `sm:` row on, and the consumer's classes come unlayered after Fuse's.
  it.each(["flex-row", "flex-row flex-wrap", "sm:flex-row sm:*:shrink"])(
    "keeps the parts of a %s popup inside it",
    async (popupClass) => {
      const style = document.createElement("style");
      style.textContent =
        "@media (min-width: 40rem) { .sm\\:flex-row { flex-direction: row } .sm\\:\\*\\:shrink > * { flex-shrink: 1 } }";
      document.head.append(style);
      await page.viewport(800, 896);
      onTestFinished(async () => {
        style.remove();
        await page.viewport(414, 896);
      });
      mountTall({ showArrow: false, popupClass, lines: 0, row: true });
      const dialog = await openTall();
      const first = dialog.firstElementChild?.getBoundingClientRect();
      expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth);
      expect(first?.left).toBeGreaterThanOrEqual(dialog.getBoundingClientRect().left);
    }
  );

  // Oracle: the 896px viewport. Thirty lines below a trigger 240px down run past it, so a popup that
  // stops at the room below its trigger must end inside it and scroll, and an absolute element in it
  // must not grow the page.
  it("stops inside the viewport and scrolls its last line into reach, without growing the page", async () => {
    mountTall({ showArrow: false, popupClass: "", lines: 30 });
    const pageHeight = document.scrollingElement?.scrollHeight ?? 0;
    const dialog = await openTall();
    expect(dialog.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(document.scrollingElement?.scrollHeight).toBe(pageHeight);
    dialog.scrollTop = dialog.scrollHeight;
    const last = page.getByText("Line 30").element().getBoundingClientRect();
    expect(last.bottom).toBeLessThanOrEqual(dialog.getBoundingClientRect().bottom);
  });

  // Oracle: CSS paints the arrow where nothing clips it, so the point at its centre hits it, and it
  // touches the popup's top edge, which faces the trigger above.
  it("keeps the arrow on the popup's edge, unclipped, when the popup is relative", async () => {
    mountTall({ showArrow: true, popupClass: "relative", lines: 2 });
    const dialog = await openTall();
    const arrow = arrowOf(dialog);
    if (!(arrow instanceof HTMLElement)) throw new Error("Expected the arrow");
    const box = arrow.getBoundingClientRect();
    expect(Math.abs(box.bottom - dialog.getBoundingClientRect().top)).toBeLessThanOrEqual(1);
    expect(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)).toBe(arrow);
  });

  // Oracle: the popup's box before it took its height cap, which a popup that holds its arrow
  // keeps. The kit places the arrow from the popup's edge that faces the trigger, so it touches
  // that edge, and CSS paints it where nothing clips it, so the point at its centre hits it.
  it("keeps an arrow composed inside the popup on its edge, unclipped", async () => {
    mountTall({ showArrow: false, popupClass: "", lines: 2, arrowInside: true });
    const dialog = await openTall();
    const arrow = dialog.querySelector(":scope > [data-slot=popover-arrow]");
    if (!(arrow instanceof HTMLElement)) throw new Error("Expected the arrow");
    const box = arrow.getBoundingClientRect();
    expect(Math.abs(box.bottom - dialog.getBoundingClientRect().top)).toBeLessThanOrEqual(1);
    expect(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)).toBe(arrow);
  });

  // Oracle: #1577, a focused control in the popup scrolls clear of its edge. Forty lines put the
  // one button past the room below the trigger, and Enter on the trigger focuses it as the popup
  // opens, so it must show inside the popup and the viewport.
  it("shows the control that takes focus at open", async () => {
    mountTall({ showArrow: false, popupClass: "", lines: 40, save: true });
    const dialog = await openTall("enter");
    const save = named("Save");
    await expect.element(save).toHaveFocus();
    await vi.waitFor(() => {
      const control = elementOf(save).getBoundingClientRect();
      const box = dialog.getBoundingClientRect();
      expect(control.top).toBeGreaterThanOrEqual(box.top);
      expect(control.bottom).toBeLessThanOrEqual(Math.min(box.bottom, window.innerHeight));
    });
  });
});
