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
 * - Parts: `popover-trigger`, `popover-content`, `popover-header`, `popover-title` and
 *   `popover-description`, as React Fuse writes them. The portal, the positioner and the arrow carry
 *   no `data-slot`, as in React Fuse. There is no close button, as in React Fuse.
 * - Placement: `side`, `align`, `sideOffset`, `alignOffset`, `collisionPadding` and
 *   `collisionAvoidance` go to the kit's `Positioning` through the popover's `props`. The defaults
 *   are React Fuse's: `bottom`, `center`, a 4px `sideOffset` (the kit's own is 0) and 0
 *   `alignOffset`. The kit's 5px `collisionPadding` and its popover `collisionAvoidance`, flip on
 *   both axes and then the end of the other axis, match Base UI's. The popup flips and shifts to
 *   stay inside the viewport, and the arrow and the popup name the side and alignment they ended up
 *   on in `data-side` and `data-align`. The kit adds `sideOffset` as padding on the positioner's
 *   side facing the trigger, so the popup lands where Base UI's offset puts it. That padding would
 *   also move the arrow, which the recipe places from the positioner's edge, so the popup is
 *   `relative` here and the arrow is placed from the popup's edge, where React Fuse's lands. Each
 *   time the kit places the positioner, Fuse rounds the popup's place to the device pixel, the
 *   `sideOffset` padding included, as Floating UI rounds Base UI's, so a trigger at a fractional
 *   place or a fractional `sideOffset` puts the popup on React Fuse's pixel.
 * - Top layer: the kit's portal is a manual popover in the top layer, so a transformed or clipping
 *   ancestor does not confine the popup, as in Fuse's Dialog for Effect UI. The positioner takes the
 *   shared overlay layer class, as in React Fuse. The portal is an empty box at the document's
 *   origin, so the positioner is `max-content` wide, up to `--available-width`, the room on its
 *   side: a popup without a set width is as wide as its content up to its cap, and no wider than
 *   the room on its side.
 * - Focus: a press on the trigger moves focus into the popup, to the kit's `initialFocus` part, else
 *   the first element Tab reaches, else the popup. Escape and a press outside on something that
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
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { excludedPortal, makeOverlayExclusionReader } from "./internal/overlay-exclusion";
import { Positioner } from "./internal/positioner";
import type { PositionerSettings } from "./internal/positioner";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const OverlayExclusionReader = makeOverlayExclusionReader("Popover");

type Heading = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

type KitPopoverParts = Component.Headless.Parts<typeof KitPopover>;

/** The gap between the trigger and the popup that React Fuse's `Popover.Content` defaults to. */
const SIDE_OFFSET = 4;

const slots = popoverVariants();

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
  /** Classes for the popup, merged after its recipe, so a conflicting one wins. */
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

/** How a popover's positioner is drawn: inside the kit's portal, rounded, and guarded in a label. */
const POSITIONER: PositionerSettings = { popoverBox: false, coordinates: "device-pixel", labelGuard: true };

/**
 * The parts a Fuse popover gives its `view`: the kit popover's state and its parts, each with the
 * kit's name and signature, drawn from Fuse's popover recipe, and `header` and `content`, which the
 * kit does not have.
 *
 * @template Msg - The message the popover's view sends.
 */
export type PopoverParts<Msg> = Omit<KitPopoverParts, "trigger" | "title" | "description"> & {
  /** The consumer's `h.button`, with the kit trigger's hover options, drawn as the trigger. */
  readonly trigger: <R = never>(options: PopoverTriggerOptions<Msg, R>) => TagBuilder<Msg, R, "button">;
  /** The consumer's heading, drawn as the title that names the popup. */
  readonly title: <R = never, T extends Heading = Heading>(
    element: TagBuilder<Msg, R, T>
  ) => TagBuilder<Msg, R, T>;
  /** The consumer's `h.p`, drawn as the description. */
  readonly description: <R = never>(element: TagBuilder<Msg, R, "p">) => TagBuilder<Msg, R, "p">;
  /** The consumer's `h.div`, drawn as the header that stacks the title and description. */
  readonly header: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /**
   * The portal, the positioner and the popup around `body`, with the arrow after it when
   * `showArrow` is set, or `undefined` while the popover is closed. It draws the `portal`,
   * `positioner`, `popup` and `arrow` parts.
   */
  readonly content: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: PopoverContentOptions,
    ...body: C
  ) => TagBuilder<Msg, View.Requirements<C[number]>, "div"> | undefined;
};

/**
 * Fuse's Popover drawn on the kit's popover. It returns the kit call's own result.
 *
 * @template Msg - The message the popover's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, with `sideOffset` 4 when left out, and a `view` over the
 *   styled parts.
 * @returns The kit popover.
 */
export const Popover = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<Parameters<typeof KitPopover<Msg, RV, RF>>[1], "view"> & {
    readonly view: (parts: PopoverParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { view, ...kit } = options;
  return KitPopover<Msg, RV, RF>(h, {
    ...kit,
    props: { ...kit.props, sideOffset: kit.props.sideOffset ?? SIDE_OFFSET },
    // Inside a SkeletonReveal's ghost or leaving content the popover draws no portal, as Dialog.
    view: (popover) =>
      OverlayExclusionReader(h, {
        view: ({ excluded }) =>
          Positioner(h, {
            view: (adapter) => {
              // The kit's portal is an empty box, so a positioner placed in it would shrink a popup
              // without a set width, such as PopoverInfoButton's, to its narrowest. It takes its
              // content's widest size instead, up to the room on its side.
              const positioner: KitPopoverParts["positioner"] = (element) =>
                popover.positioner(
                  styled(
                    adapter.root(element, POSITIONER),
                    cn(overlayPositionerClass, "w-max max-w-(--available-width)")
                  )
                );
              // The kit writes `sideOffset` as padding on the positioner, so the arrow's offsets, which
              // the recipe measures from React Fuse's unpadded positioner, are measured from the popup
              // here. It paints no border, so its box is the same.
              const popup: KitPopoverParts["popup"] = (element) =>
                popover.popup(
                  styled(element, cn(slots.content(), "relative"), { "data-slot": "popover-content" })
                );
              const arrow: KitPopoverParts["arrow"] = (element) =>
                popover.arrow(styled(element, popoverArrowClass));
              const portal = excluded ? excludedPortal : popover.portal;
              const parts = { ...popover, portal, positioner, popup, arrow };
              return view({
                ...parts,
                trigger: ({ element, ...hover }) =>
                  popover.trigger({
                    ...hover,
                    element: styled(element.attrs({ "data-slot": "popover-trigger" }), selfFocusRingClass),
                  }),
                title: (element) =>
                  popover.title(styled(element.attrs({ "data-slot": "popover-title" }), slots.title())),
                description: (element) =>
                  popover.description(
                    styled(element.attrs({ "data-slot": "popover-description" }), slots.description())
                  ),
                header: (element) => styled(element.attrs({ "data-slot": "popover-header" }), slots.header()),
                content: (contentOptions, ...body) =>
                  parts
                    .portal(h.div)
                    ?.children(
                      parts
                        .positioner(h.div)
                        .children(
                          parts
                            .popup(h.div.attr("aria-label", contentOptions.label).class(contentOptions.class))
                            .children(...body, contentOptions.showArrow === true ? parts.arrow(h.div) : null)
                        )
                    ),
              });
            },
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
