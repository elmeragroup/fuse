/**
 * Fuse's Popover for Effect UI: the kit's `Popover`, a non-modal dialog that the kit's `Positioning`
 * places next to its trigger, drawn from Fuse's popover and overlay recipes.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component. The consumer owns `open` and stores what `RequestedOpen` and
 *   `RequestedClose` ask for. The view gets the kit's parts under the kit's names and signatures,
 *   with Fuse's recipe on `positioner`, `popup` and `arrow`, so a popup composed from them is
 *   placed and drawn as Fuse's. `content`, which the kit does not have, draws the `portal`,
 *   `positioner`, `popup` and optional `arrow` parts at once, as React Fuse's `Popover.Content`
 *   does. `PopoverTrigger` wraps the kit's trigger for a popover drawn elsewhere on the page.
 * - Parts: `popover-trigger`, `popover-content`, `popover-header`, `popover-title`,
 *   `popover-description` and `popover-arrow`, as React Fuse writes them. The portal and the
 *   positioner carry no `data-slot`, as in React Fuse. There is no close button, as in React Fuse.
 * - Placement: `side`, `align`, `sideOffset`, `alignOffset`, `collisionPadding` and
 *   `collisionAvoidance` go to the kit's `Positioning` through the popover's `props`. The defaults
 *   are React Fuse's: `bottom`, `center`, a 4px `sideOffset` (the kit's own is 0) and 0
 *   `alignOffset`. The kit's 5px `collisionPadding` and its popover `collisionAvoidance`, flip on
 *   both axes and then the end of the other axis, match Base UI's. The popup flips and shifts to
 *   stay inside the viewport, and the arrow and the popup name the side and alignment they ended up
 *   on in `data-side` and `data-align`. The kit adds `sideOffset` as padding on the positioner's
 *   side facing the trigger, so the popup lands where Base UI's offset puts it. The arrow is drawn
 *   beside the popup, inside the positioner, as in React Fuse, and takes a margin the size of the
 *   padding on its side, so it lands on the popup's edge, where React Fuse's does. A consumer who
 *   composes the parts draws `parts.arrow` beside `parts.popup`, inside `parts.positioner`, to get
 *   the popup's height cap. A popup that holds its arrow keeps the box it had before the cap: it
 *   grows past the room on its side and does not scroll, so nothing clips the arrow on its edge.
 *   The popup is `relative`, as in React Fuse, so an `absolute` element in it is placed from the
 *   popup and scrolls with it.
 * - Top layer: the kit's portal is a manual popover in the top layer, so a transformed or clipping
 *   ancestor does not confine the popup, as in Fuse's Dialog for Effect UI. The positioner takes the
 *   shared overlay layer class, as in React Fuse. The portal is an empty box at the document's
 *   origin, so the positioner's content box is `max-content` wide, up to `--available-width`, the
 *   room on its side. The kit's `sideOffset` padding sits outside that box. A popup without a set
 *   width is as wide as its content and no wider than that room. One that fills the room keeps the
 *   `sideOffset` gap to the trigger, as in React Fuse.
 * - Focus: a press on the trigger moves focus into the popup, to the kit's `initialFocus` part, else
 *   the first element Tab reaches, else the popup. Once the popup has its height cap, it scrolls
 *   that control into view, as React Fuse's does. Escape and a press outside on something that
 *   takes no focus return focus to the trigger. A press on an element outside that takes focus from
 *   the press leaves focus there. The page stays usable (`modal: false`), as in React Fuse.
 * - Dismissal: Escape, a press outside the popup, a press on the trigger and Tab leaving the popup
 *   send `RequestedClose` with `escape-key`, `outside-press`, `trigger-press` and `focus-out`. A
 *   press on an element outside that takes focus from the press moves focus first, so the kit
 *   reports it as `focus-out`.
 * - Forms: the portal stays where the popover is drawn, so a field in a popover drawn inside a
 *   `<form>` belongs to that form. React Fuse moves the popup to its theme scope.
 * - Labels: for the same reason, a popover drawn in a `<label>` is the label's descendant. A press
 *   on its text would activate the label, press the label's control and take focus out of the
 *   popup, so the positioner cancels a click inside it that no link, button or field of its own
 *   takes, and the click of a press that crosses its edge, while it sits in a label. React Fuse's
 *   popup is portaled out of the label instead.
 *
 * **Decided differences from React Fuse**
 *
 * - Fractional offsets: the kit rounds the positioner to the nearest device pixel before adding
 *   the `sideOffset` padding. React Fuse rounds the popup's final position, so a fractional gap
 *   can place the popup on a different pixel.
 * - Shifted placement: with a `"shift"` side, or `sticky` with a `collisionAvoidance.align` other
 *   than `"none"`, the kit's `--available-width` is the viewport less the collision padding, and the
 *   `sideOffset` padding still sits beside the popup. A popup that fills it stays inside the
 *   collision padding. On the trigger's left in a left-to-right page, or its right in a
 *   right-to-left page, a `sideOffset` larger than `collisionPadding` puts the padding past the
 *   viewport's edge, and the page scrolls by the difference. Issue #1724 tracks this overflow.
 *   React Fuse's popup stays inside the collision padding and does not scroll the page.
 * - The placement options are props of the popover, not of `content`, because the kit's `Popover`
 *   owns its `Positioning` and takes them as props.
 * - `anchor` is the `id` of an element or a `Rect` in the viewport, because the kit's
 *   `Positioning` finds its anchor by selector. React Fuse also takes an element, a ref or a virtual
 *   element.
 * - No `container`. The kit draws the portal in the top layer where the popover is drawn, so the
 *   popup takes its theme from its own ancestors, and nothing has to be moved into a theme scope.
 * - No `defaultOpen`, `onOpenChange`, `actionsRef`, `handle` or payload: the consumer's model owns
 *   `open`, `triggerId` and the content, `RequestedOpen` and `RequestedClose` stand for
 *   `onOpenChange`, and `Settled` for `onOpenChangeComplete`.
 * - `sideOffset` and `alignOffset` take numbers only. The kit's `Positioning` has no function-valued
 *   offsets, where Base UI also takes a function of the popup's and anchor's sizes.
 * - `initialFocus` and `finalFocus` on the props take `false` only, to leave focus where it is. An
 *   element marked with the kit's `initialFocus` or `finalFocus` part takes focus instead, where
 *   React Fuse takes an element, a ref or a function on `Popover.Content`.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Popover as KitPopover, PopoverTrigger as KitPopoverTrigger } from "effect/ui/kit";
import type { PopoverTriggerProps } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { overlayPositionerClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { popoverArrowClass } from "@elmeragroup/fuse-core/components/popover/popover-arrow-class";
import { popoverVariants } from "@elmeragroup/fuse-core/components/popover/popover-variants";
import { isElement, windowShowing } from "@elmeragroup/fuse-core/dom/dom-node";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { listenerMount, mountPart } from "./internal/element-mount";
import { failureBoundary } from "./internal/failure-boundary";
import { popoverFrame } from "./internal/kit-overlay-frame";
import { makeOverlayExclusionReader } from "./internal/overlay-exclusion";
import { styled, withOwnStyle } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const OverlayExclusionReader = makeOverlayExclusionReader("Popover");

type KitPopoverParts = Component.Headless.Parts<typeof KitPopover>;

/** The gap between the trigger and the popup that React Fuse's `Popover.Content` defaults to. */
const SIDE_OFFSET = 4;

const slots = popoverVariants();

/**
 * Scrolls the control the kit focuses at open into the popup once the popup has its height cap.
 * The kit focuses the control as the popup mounts, before the positioner reports the room on the
 * popup's side, so the popup has no cap yet and nothing to scroll. `OpeningFocus`, which Dialog
 * and Sheet take (#1557), reveals the control as it takes focus, which here is before the cap, so
 * it cannot serve. Each frame of the opening, the watch checks for a cap and a focused control
 * inside the popup, and scrolls the control into view once both hold. It stops then, or once the
 * opening transition has ended and a frame later finds no cap, as on a popup with `max-h-none`.
 * Remove it when the kit's popover focuses after its positioner has placed the popup.
 */
const RevealCappedFocus = listenerMount("Fuse.Popover.RevealCappedFocus", (popup) => {
  const { ownerDocument } = popup;
  const view = windowShowing(ownerDocument);
  if (view === null) return () => undefined;
  let settled = false;
  const check = () => {
    const capped = view.getComputedStyle(popup).maxHeight !== "none";
    const control = ownerDocument.activeElement;
    if (capped && isElement(control) && control !== popup && popup.contains(control)) {
      control.scrollIntoView({ block: "nearest", inline: "nearest" });
      return;
    }
    if (popup.hasAttribute("data-starting-style") || !settled) {
      settled = !popup.hasAttribute("data-starting-style");
      frame = view.requestAnimationFrame(check);
    }
  };
  let frame = view.requestAnimationFrame(check);
  return () => {
    windowShowing(ownerDocument)?.cancelAnimationFrame(frame);
  };
});

/** The reveal as a part: `root` goes on the popup of an open popover that takes the opening focus. */
const RevealFocus = mountPart("FusePopoverRevealFocus", RevealCappedFocus);

/**
 * The arrow's classes: the recipe's, and, on an arrow that follows the popup, a margin on the side
 * that faces the trigger, which moves the arrow from the positioner's edge across the kit's
 * `sideOffset` padding to the popup's edge. The arrow writes the padding's size as
 * `--popover-arrow-gap`. A logical side takes the margin of its inline edge, so it follows the
 * writing direction as the kit's padding does. An arrow a consumer draws inside the popup sits on
 * the popup's edge as the kit places it, so it takes no margin.
 */
const arrowClass = cn(
  popoverArrowClass,
  "[[data-slot=popover-content]+&]:data-[side=bottom]:mt-(--popover-arrow-gap) [[data-slot=popover-content]+&]:data-[side=inline-end]:ms-(--popover-arrow-gap) [[data-slot=popover-content]+&]:data-[side=inline-start]:me-(--popover-arrow-gap) [[data-slot=popover-content]+&]:data-[side=left]:mr-(--popover-arrow-gap) [[data-slot=popover-content]+&]:data-[side=right]:ml-(--popover-arrow-gap) [[data-slot=popover-content]+&]:data-[side=top]:mb-(--popover-arrow-gap)"
);

/**
 * The classes of a popup a consumer draws its arrow inside: the box the popup had before it took
 * its height cap, with no cap and no scroll, so the arrow the kit places from the popup's edge is
 * not clipped. Such a popup grows past the room on its side; one with the arrow beside it stops
 * there and scrolls.
 */
const HOLDS_ARROW = cn(
  "has-[>[data-slot=popover-arrow]]:max-h-none has-[>[data-slot=popover-arrow]]:overflow-visible"
);

/**
 * What the trigger part takes: the consumer's `h.button` and the kit trigger's hover options.
 *
 * @template Msg - The message the popover's view sends.
 * @template R - The element's requirements.
 */
export type PopoverTriggerOptions<Msg, R> = {
  /** The consumer's `h.button`, drawn as the trigger with Fuse's focus ring. */
  readonly element: TagBuilder<Msg, R, "button">;
  /** Whether the mouse resting on the trigger opens the popover. */
  readonly openOnHover?: boolean | undefined;
  /** Milliseconds the mouse rests on the trigger before the popover opens, 300 when left out. */
  readonly delay?: number | undefined;
  /** Milliseconds after the pointer leaves before a popover opened by hover closes, 0 when left out. */
  readonly closeDelay?: number | undefined;
  /** Whether the trigger takes no press and no hover. */
  readonly disabled?: boolean | undefined;
};

/** What `content` draws around the children: the popup's classes, its arrow and its name. */
export type PopoverContentOptions = {
  /**
   * Classes for the popup, merged after its recipe, so a conflicting one wins. The default width
   * narrows to the room on the popup's side, and a width class replaces it. An auto width, such as
   * `w-auto`, sizes the popup to its content, no wider than that room. Content that cannot narrow
   * to that room, such as a table or a fixed-width image, scrolls the whole popup sideways. Hold it
   * in an element with `overflow-x-auto`, or add `min-w-min` so the popup grows around it. A set
   * width, such as `w-80`, does not narrow, so pair it with `max-w-(--available-width)`. The popup
   * is at most as tall as the room on its side and scrolls its content past that. A `max-h-*` class
   * replaces the cap, so fold the cap into it, as `max-h-[min(24rem,var(--available-height))]`
   * does. A popup taller than the room above and below the trigger opens beside it, so pass
   * `collisionAvoidance: { fallbackAxisSide: "none" }` in `props` to keep it above or below. The
   * scroll cuts a child's shadow, ring or outline that lies past the popup's box. Add
   * `overflow-visible` to keep it on a popup that never needs to scroll. The popup is `relative`,
   * so an `absolute` element in it is placed from the popup and scrolls with it. A part in the
   * popup keeps its own height, unless a class on it sets its `flex-shrink`. A direction class,
   * such as `flex-row`, replaces the popup's stack, and the parts of that row shrink as in any row.
   * A direction class under a breakpoint, such as `sm:flex-row`, keeps the parts of that row from
   * shrinking, so they can scroll the popup sideways. Add `*:shrink` under the same breakpoint,
   * such as `sm:*:shrink`, beside it.
   */
  readonly class?: string | undefined;
  /**
   * Whether the popup shows an arrow on its edge that points at the trigger, or at `anchor` when
   * set. `false` when left out.
   */
  readonly showArrow?: boolean | undefined;
  /**
   * The popup's accessible name, written as its `aria-label`. A drawn `title` names the popup
   * instead, through `aria-labelledby`, which wins.
   */
  readonly label?: string | undefined;
};

/**
 * The parts a Fuse popover gives its `view`: the kit popover's state and its parts, each with the
 * kit's name and signature, drawn from Fuse's popover recipe, and `header` and `content`, which the
 * kit does not have.
 *
 * @template Msg - The message the popover's view sends.
 */
export type PopoverParts<Msg> = KitPopoverParts & {
  /** The consumer's `h.button`, with the kit trigger's hover options, drawn as the trigger. */
  readonly trigger: KitPopoverParts["trigger"];
  /** The consumer's heading, drawn as the title that names the popup. */
  readonly title: KitPopoverParts["title"];
  /** The consumer's `h.p`, drawn as the description. */
  readonly description: KitPopoverParts["description"];
  /** The consumer's `h.div`, drawn as the header that stacks the title and description. */
  readonly header: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /**
   * The portal, the positioner and the popup around `body`, with the arrow beside the popup in the
   * positioner when `showArrow` is set, or `undefined` while the popover is closed. It draws the
   * `portal`, `positioner`, `popup` and `arrow` parts.
   */
  readonly content: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: PopoverContentOptions,
    ...body: C
  ) => TagBuilder<Msg, View.Requirements<C[number]>, "div"> | undefined;
};

/**
 * Fuse's Popover drawn on the kit's popover.
 *
 * @template Msg - The message the popover's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, with `sideOffset` 4 when left out, and a `view` over the
 *   styled parts.
 * @returns The exclusion reader around the kit popover.
 */
export const Popover = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<Parameters<typeof KitPopover<Msg, RV, RF>>[1], "view"> & {
    readonly view: (parts: PopoverParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { view, ...kit } = options;
  const sideOffset = kit.props.sideOffset ?? SIDE_OFFSET;
  return OverlayExclusionReader(h, {
    key: kit.key,
    view: ({ excluded }): ReturnType<typeof KitPopover<Msg, RV, RF>> =>
      KitPopover(h, {
        ...kit,
        props: { ...kit.props, sideOffset },
        // Inside a SkeletonReveal's ghost or leaving content the popover draws no portal, as Dialog.
        view: (popover) =>
          popoverFrame(h, {
            ...failureBoundary(kit),
            popover,
            excluded,
            // The kit's portal is an empty box, so a positioner placed in it would shrink a popup
            // without a set width, such as PopoverInfoButton's, to its narrowest. It takes its
            // content's widest size instead, up to the room on its side. Unless the kit may shift
            // the popup, its `--available-width` leaves out the `sideOffset` padding it writes on the
            // positioner, so `box-content` keeps that padding outside the cap, where a host's
            // `border-box` reset would take it out of the popup's room. The record's "Shifted
            // placement" covers the overflow that #1724 tracks.
            positionerClass: cn(overlayPositionerClass, "box-content w-max max-w-(--available-width)"),
            view: ({ positioner, portal }) =>
              RevealFocus(h, {
                ...failureBoundary(kit),
                view: (reveal) => {
                  const popup: KitPopoverParts["popup"] = (element) => {
                    const drawn = popover.popup(
                      styled(element, cn(slots.content(), HOLDS_ARROW), { "data-slot": "popover-content" })
                    );
                    return kit.props.initialFocus === false ? drawn : reveal.root(drawn);
                  };
                  const arrow: KitPopoverParts["arrow"] = (element) =>
                    // The kit writes no padding for a negative `sideOffset`.
                    popover.arrow(
                      styled(
                        withOwnStyle(element, `--popover-arrow-gap:${String(Math.max(0, sideOffset))}px`),
                        arrowClass,
                        { "data-slot": "popover-arrow" }
                      )
                    );
                  const parts = { ...popover, portal, positioner, popup, arrow };
                  return view({
                    ...parts,
                    trigger: ({ element, ...hover }) =>
                      popover.trigger({
                        ...hover,
                        element: styled(element, selfFocusRingClass, { "data-slot": "popover-trigger" }),
                      }),
                    title: (element) =>
                      popover.title(styled(element, slots.title(), { "data-slot": "popover-title" })),
                    description: (element) =>
                      popover.description(
                        styled(element, slots.description(), { "data-slot": "popover-description" })
                      ),
                    header: (element) =>
                      styled(element.attrs({ "data-slot": "popover-header" }), slots.header()),
                    content: (contentOptions, ...body) =>
                      parts
                        .portal(h.div)
                        ?.children(
                          parts
                            .positioner(h.div)
                            .children(
                              parts
                                .popup(
                                  h.div.attr("aria-label", contentOptions.label).class(contentOptions.class)
                                )
                                .children(...body),
                              contentOptions.showArrow === true ? parts.arrow(h.div) : null
                            )
                        ),
                  });
                },
              }),
          }),
      }),
  });
};

/**
 * A trigger for a Fuse popover drawn somewhere else on the page: the kit's `PopoverTrigger`, drawn
 * with the `popover-trigger` slot and Fuse's focus ring. Give the popover an `id` and pass it here
 * as `popupId`. It returns the kit trigger's own result.
 *
 * @template Msg - The message the caller's view sends.
 * @template R - The element's requirements.
 * @param h - The caller's view helper.
 * @param options - The caller's `h.button`, `h.button` when left out, and the kit trigger's props.
 * @returns The kit trigger.
 */
export const PopoverTrigger = <Msg, R = never>(
  h: Html.H<Msg>,
  options: {
    /** The caller's `h.button`, to stack a part on it. `h.button` when left out. */
    readonly element?: TagBuilder<Msg, R, "button"> | undefined;
    /** Whether the popover is open for this trigger, the popover's `id`, and the hover options. */
    readonly props: PopoverTriggerProps;
  }
) =>
  KitPopoverTrigger<Msg, R>(h, {
    element: styled(
      (options.element ?? h.button).attrs({ "data-slot": "popover-trigger" }),
      selfFocusRingClass
    ),
    props: options.props,
  });
