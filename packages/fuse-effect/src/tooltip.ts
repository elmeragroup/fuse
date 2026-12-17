/**
 * Fuse's Tooltip for Effect UI: the kit's `Tooltip`, drawn from Fuse's tooltip and overlay recipes,
 * and a `TooltipProvider` that draws the kit's with React Fuse's group delay.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component. The consumer owns `open` and stores what `RequestedOpen` and
 *   `RequestedClose` ask for. The view gets the kit's parts under the kit's names and signatures,
 *   with Fuse's recipe on `positioner`, `popup` and `arrow`, so a popup composed from them is
 *   placed and drawn as Fuse's. `content`, which the kit does not have, draws those three parts at
 *   once, as React Fuse's `Tooltip.Content` does.
 *   `Tooltip` returns a headless reader of the provider's delays, under the tooltip's `key`, so its
 *   result is not the kit call's. The reader draws the kit tooltip, or, when the tooltip has a
 *   `delay`, a kit `TooltipProvider` of its own around it. The reader is the one child it draws in
 *   the consumer's view, so an unkeyed tooltip and an unkeyed `TooltipProvider` drawn side by side
 *   take two paths.
 * - Provider: Fuse's `TooltipProvider` takes the kit's name and its `timeout`, and adds React
 *   Fuse's `delay` and `closeDelay`. It draws the kit's `TooltipProvider`, which groups the
 *   tooltips below it, inside the component that shares the delays. Fuse keeps the kit's provider
 *   private because a tooltip without a `delay` below it would wait 600ms where React Fuse's waits 0.
 * - Parts: `tooltip-trigger` and `tooltip-content`, as React Fuse writes them. The positioner and
 *   the arrow carry no `data-slot`, as in React Fuse. The trigger is the consumer's `h.button` or
 *   `h.a` with Fuse's focus ring.
 * - Description: the popup has `role="tooltip"`, and the trigger's `aria-describedby` names it after
 *   the consumer's own ids, as in React Fuse. The wrapper turns the kit's `describesTrigger` on
 *   when it is left out, where the kit's own default is off. Pass `describesTrigger: false` for a
 *   tooltip that repeats the trigger's name.
 * - Placement: `side`, `align`, `sideOffset`, `alignOffset`, `collisionPadding` and
 *   `collisionAvoidance` go to the kit's `Positioning` through the tooltip's `props`. The defaults
 *   are React Fuse's: `top`, `center`, a 4px `sideOffset` (the kit's own is 0) and 0
 *   `alignOffset`. The popup flips and shifts to stay inside the viewport, and the popup and the
 *   arrow name the side they ended up on in `data-side`. The kit adds `sideOffset` as padding on
 *   the positioner's side facing the trigger, so the popup is `relative` and the arrow is placed
 *   from the popup's edge, where React Fuse's lands, as in Fuse's Popover for Effect UI.
 * - Top layer: the positioner itself is the kit's manual popover in the top layer, so a transformed
 *   or clipping ancestor does not confine it. It takes the shared overlay layer class, and an inline
 *   reset of the box the browser gives a popover: no border, padding, background or overflow clip.
 * - Opening: the pointer resting on the trigger, or keyboard focus that matches `:focus-visible`,
 *   at once. The hover waits the tooltip's own `delay`, else its provider's, 0ms when the provider
 *   has none, else 600ms outside a provider, as React Fuse's does. Below a `TooltipProvider`, once
 *   one tooltip of the group has opened, the next one opens at once until `timeout`, 400ms, after
 *   the last one closed. A tooltip with its own `delay` is a group of its own, as in React Fuse:
 *   another tooltip's open does not skip its wait, and adding or removing its `delay` draws it
 *   anew, as React Fuse remounts its root. Closing waits the tooltip's `closeDelay`, else its
 *   provider's, else 0ms.
 * - Dismissal: the pointer leaving the trigger and the popup, focus leaving the trigger, a press on
 *   the trigger, Escape and a press outside all send `RequestedClose`.
 * - Focus: the tooltip never takes focus. The trigger keeps it throughout.
 * - Forms: a button trigger is `type="button"` unless the consumer gives it a `type`, as Base UI's
 *   trigger is, so a press does not submit its form. The kit's trigger writes no `type`. The popup
 *   holds no form value.
 *
 * **Decided differences from React Fuse**
 *
 * - Viewport edge: React Fuse caps its positioner at the width Base UI reports free on the
 *   popup's side, and this positioner has no cap. The two differ only when the tooltip is as wide
 *   as that room, as on a phone or at 200% text. React Fuse's tooltip then stops 5px inside the
 *   viewport's edge, the collision padding, and this one ends at the edge.
 * - Fractional offsets: the kit rounds the positioner to the nearest device pixel before adding
 *   the `sideOffset` padding. React Fuse rounds the popup's final position, so a fractional gap
 *   can place the popup on a different pixel.
 * - The placement options are props of the tooltip, not of `content`, because the kit's `Tooltip`
 *   owns its `Positioning` and takes them as props.
 * - The trigger is described while the tooltip is closed too, and the popup stays in the page,
 *   hidden, with its text. The kit keeps the positioner drawn so the description is there before
 *   the tooltip opens. React Fuse names the popup in `aria-describedby` only while it is mounted.
 * - The popup's `id` is the kit's generated one. The kit's attributes win over the consumer's, so
 *   a custom popup `id` does not reach the page.
 * - No `container`. The positioner is in the top layer where the tooltip is drawn, so the popup
 *   takes its theme from its own ancestors.
 * - No `defaultOpen`, `onOpenChange` or `actionsRef`: the consumer's model owns `open`, and
 *   `RequestedOpen` and `RequestedClose` stand for `onOpenChange`.
 * - The popup fades, zooms and slides in from the trigger's side when it opens, through
 *   `@starting-style`, but it hides at once when it closes. The kit's tooltip writes no
 *   `data-starting-style` or `data-ending-style`, so the recipe's own transitions never start, and
 *   it hides the positioner as soon as `open` turns false. Below the CSS floor of
 *   `@starting-style` (Chrome 117, Safari 17.5, Firefox 129) the popup shows at once too, and so it
 *   does on a page that loads React Fuse's `styles.css` alone, which lacks these classes. The
 *   starting slide sets both translate axes: WebKit gives a registered custom property no initial
 *   value inside `@starting-style`, so Tailwind's one-axis `translate-y-2` resolves `translate` to
 *   invalid there and WebKit skipped the slide.
 */
import * as Schema from "effect/Schema";
import type * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import { Tooltip as KitTooltip, TooltipProvider as KitTooltipProvider } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { overlayPositionerClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { tooltipVariants } from "@elmeragroup/fuse-core/components/tooltip/tooltip-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { failureBoundary } from "./internal/failure-boundary";
import { excludedLayer, makeOverlayExclusionReader } from "./internal/overlay-exclusion";
import { Positioner } from "./internal/positioner";
import type { PositionerSettings } from "./internal/positioner";
import { styled, withForward } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const OverlayExclusionReader = makeOverlayExclusionReader("Tooltip");

type KitTooltipParts = Component.Headless.Parts<typeof KitTooltip>;

type PositionerParts = Component.Headless.Parts<typeof Positioner>;

/**
 * How a tooltip's positioner is drawn: it is the kit's manual popover, rounded, and has no label
 * guard, as a tooltip holds no text a press would act on and was drawn without one.
 */
const POSITIONER: PositionerSettings = { popoverBox: true, labelGuard: false };

/** The gap between the trigger and the popup that React Fuse's `Tooltip.Content` defaults to. */
const SIDE_OFFSET = 4;

const slots = tooltipVariants();

/**
 * The enter half of the recipe's motion, on `@starting-style`: the fade, the zoom from 95% and the
 * 2-unit slide from the trigger's side that the recipe starts from `data-starting-style`, which the
 * kit's tooltip never writes. A logical side slides in from the physical side it resolves to, which
 * flips under `dir="rtl"`. `translate-0` sets both axes, and the side's class then moves one.
 * WebKit gives a registered `--tw-*` property no initial value inside `@starting-style`, so a slide
 * that set one axis alone would resolve `translate` to invalid there and skip the slide.
 */
const enterClass = cn(
  "starting:opacity-0 motion-safe:starting:translate-0 motion-safe:starting:scale-95",
  "motion-safe:starting:data-[side=bottom]:-translate-y-2 motion-safe:starting:data-[side=top]:translate-y-2",
  "motion-safe:starting:data-[side=left]:translate-x-2 motion-safe:starting:data-[side=right]:-translate-x-2",
  "motion-safe:starting:data-[side=inline-end]:-translate-x-2 motion-safe:starting:data-[side=inline-start]:translate-x-2",
  "motion-safe:starting:data-[side=inline-end]:rtl:translate-x-2 motion-safe:starting:data-[side=inline-start]:rtl:-translate-x-2"
);

/** What `content` draws around the children: the popup's classes. */
export type TooltipContentOptions = {
  /** Classes for the popup, merged after its recipe, so a conflicting one wins. */
  readonly class?: string | undefined;
};

/**
 * The parts a Fuse tooltip gives its `view`: the kit tooltip's state and its parts, each with the
 * kit's name and signature, drawn from Fuse's tooltip and overlay recipes, its trigger drawn with
 * Fuse's focus ring, and `content`, which draws the positioner, popup and arrow at once.
 *
 * @template Msg - The message the tooltip's view sends.
 */
export type TooltipParts<Msg> = KitTooltipParts & {
  /** The consumer's `h.button`, or `h.a` with an `href`, drawn as the trigger the tooltip describes. */
  readonly trigger: KitTooltipParts["trigger"];
  /**
   * The positioner and the popup around `body`, with the arrow after it. Keep it in the view while
   * the tooltip is closed: the positioner hides itself, and the description stays available. It
   * draws the `positioner`, `popup` and `arrow` parts. Hold a `body` of text and the inline
   * elements among it, such as an `h.kbd` or `h.strong`, in one `h.span`, so its words wrap at
   * spaces. The popup breaks a word too long for its line anywhere, and lays out each bare text run
   * beside an element as its own item, which may then split a short word.
   */
  readonly content: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: TooltipContentOptions,
    ...body: C
  ) => TagBuilder<Msg, View.Requirements<C[number]>, "div">;
};

/**
 * Fuse's Tooltip drawn on the kit's tooltip. It draws the kit tooltip inside a reader of the
 * nearest `TooltipProvider`'s delays and, with its own `delay`, inside a kit provider of its own
 * below that reader.
 *
 * @template Msg - The message the tooltip's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, with `sideOffset` 4 and `describesTrigger` on when left out,
 *   `delay` and `closeDelay` from the nearest `TooltipProvider` when left out, and a `view` over
 *   the styled parts.
 * @returns The provider's reader, which draws the kit tooltip.
 */
export const Tooltip = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<Parameters<typeof KitTooltip<Msg, RV, RF>>[1], "view"> & {
    readonly view: (parts: TooltipParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { view, key, ...kit } = options;
  const draw = (
    group: TooltipGroupDelays | undefined,
    excluded: boolean
  ): ReturnType<typeof KitTooltip<Msg, RV, RF>> => {
    // The tooltip's own delays win over its provider's. With neither, the kit's defaults apply.
    return KitTooltip(h, {
      ...kit,
      key,
      props: {
        ...kit.props,
        delay: kit.props.delay ?? group?.delay,
        closeDelay: kit.props.closeDelay ?? group?.closeDelay,
        sideOffset: kit.props.sideOffset ?? SIDE_OFFSET,
        describesTrigger: kit.props.describesTrigger ?? true,
      },
      // Inside a SkeletonReveal's ghost or leaving content the tooltip draws no popup, as Dialog.
      view: (tooltip) =>
        Positioner(h, {
          ...failureBoundary(kit),
          view: (adapter) => view(styledParts(h, tooltip, adapter, excluded)),
        }),
    });
  };
  // The reader is the one child the tooltip draws in the consumer's view, with or without a `delay`,
  // so its path is a Fuse name no other component takes, and the kit provider of a tooltip with its
  // own `delay` sits below it, where a `TooltipProvider` drawn beside it cannot claim its path.
  // That provider takes the tooltip out of its group, as React Fuse's `Tooltip.Root` does by
  // wrapping itself in a provider of its own.
  return TooltipGroupReader(h, {
    key,
    view: ({ group }) =>
      OverlayExclusionReader(h, {
        view: ({ excluded }) =>
          kit.props.delay === undefined
            ? draw(group, excluded)
            : KitTooltipProvider(h, { props: {}, view: () => draw(undefined, excluded) }),
      }),
  });
};

/** The kit tooltip's parts drawn from Fuse's recipes, and `content` drawn from them. */
const styledParts = <Msg>(
  h: Html.H<Msg>,
  tooltip: KitTooltipParts,
  adapter: PositionerParts,
  excluded: boolean
): TooltipParts<Msg> => {
  const positioner: KitTooltipParts["positioner"] = excluded
    ? excludedLayer
    : (element) => tooltip.positioner(styled(adapter.root(element, POSITIONER), overlayPositionerClass));
  // The kit writes `sideOffset` as padding on the positioner, so the arrow's offsets, which the
  // recipe measures from React Fuse's unpadded positioner, are measured from the popup here.
  const popup: KitTooltipParts["popup"] = (element) =>
    tooltip.popup(
      styled(element, cn(slots.popup(), enterClass, "relative"), { "data-slot": "tooltip-content" })
    );
  const arrow: KitTooltipParts["arrow"] = (element) => tooltip.arrow(styled(element, slots.arrow()));
  return {
    ...tooltip,
    positioner,
    popup,
    arrow,
    trigger: (element) =>
      tooltip.trigger(
        // A button without a `type` would submit its form. A link trigger has an `href`.
        withForward(styled(element, selfFocusRingClass, { "data-slot": "tooltip-trigger" }), (node) =>
          node.elementAttrs.type === undefined && node.elementAttrs.href === undefined
            ? { attrs: { type: "button" } }
            : {}
        )
      ),
    content: (contentOptions, ...body) =>
      positioner(h.div).children(popup(h.div.class(contentOptions.class)).children(...body, arrow(h.div))),
  };
};

/** The delays a Fuse `TooltipProvider` gives the tooltips below it. */
const TooltipGroupDelays = Schema.Struct({
  delay: Schema.Finite,
  closeDelay: Schema.optional(Schema.Finite),
});

/** The delays a Fuse `TooltipProvider` gives the tooltips below it. */
type TooltipGroupDelays = typeof TooltipGroupDelays.Type;

/** Props for `TooltipProvider`, React Fuse's provider props. */
export const TooltipProviderProps = Schema.Struct({
  /**
   * Milliseconds the pointer rests on a trigger before its tooltip opens, for every tooltip below
   * that has no `delay` of its own. 0 when left out, as in React Fuse, where a tooltip outside a
   * provider waits 600.
   */
  delay: Schema.optional(Schema.Finite),
  /**
   * Milliseconds after the pointer leaves before a tooltip closes, for every tooltip below that
   * has no `closeDelay` of its own. 0 when left out.
   */
  closeDelay: Schema.optional(Schema.Finite),
  /**
   * Milliseconds after the last tooltip of the group closes during which hovering another opens
   * it at once, 400 when left out.
   */
  timeout: Schema.optional(Schema.Finite),
});

/** The props of a `TooltipProvider`. */
export type TooltipProviderProps = typeof TooltipProviderProps.Type;

/** Shares a Fuse `TooltipProvider`'s delays with the tooltips below it. */
const TooltipGroupDelay = Html.component({
  name: "FuseTooltipGroupDelay",
  props: TooltipGroupDelays,
  model: Schema.Struct({}),
  message: Schema.Never,
  shares: {
    value: ({ props }) => props,
    schema: TooltipGroupDelays,
  },
}).make({
  init: () => ({}),
  update: ($) => $.model,
});

/** Reads the nearest Fuse `TooltipProvider`'s delays, `undefined` with none above. */
const TooltipGroupReader = Html.component({
  name: "FuseTooltipGroupReader",
  model: Schema.Struct({}),
  message: Schema.Never,
  reads: { provider: { provider: TooltipGroupDelay, optional: true } },
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({ group: p.reads.provider }),
});

/**
 * Groups the tooltips below it, as React Fuse's `Tooltip.Provider` does. A tooltip below without a
 * `delay` of its own opens after the provider's `delay`, 0 when left out. Once one tooltip of the
 * group has been open, hovering another opens it at once, until `timeout` milliseconds, 400 when
 * left out, after the last one closed. Only one tooltip of the group shows at a time. It draws the
 * kit's `TooltipProvider`, which takes the same `timeout`, inside the component that shares the delays.
 *
 * @template Msg - The message the view sends.
 * @template RV - What the view requires.
 * @param h - The consumer's view helper.
 * @param options - The key, the props and a `view` closure that returns the grouped content.
 * @returns The delay provider around the kit's tooltip provider.
 */
export const TooltipProvider = <Msg, RV = never>(
  h: Html.H<Msg>,
  options: {
    readonly key?: string | undefined;
    readonly props: TooltipProviderProps;
    readonly view: () => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { delay, closeDelay, timeout } = options.props;
  return TooltipGroupDelay(h, {
    key: options.key,
    props: { delay: delay ?? 0, closeDelay },
    view: () =>
      KitTooltipProvider(h, {
        props: { timeout },
        view: options.view,
      }),
  });
};
