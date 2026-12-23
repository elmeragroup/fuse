/**
 * Fuse's Carousel for Effect UI: slides in a native scroll-snap viewport, with Previous and Next,
 * a slide picker or a page count, and optional automatic rotation under an APG rotation control.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: the kit has no Carousel module, so this is a headless component in the kit's style.
 *   The consumer's model holds the page: `props.index` is the current page, and every change is a
 *   `RequestedIndex` event with its `reason`, which the consumer stores and passes back. A carousel
 *   whose consumer keeps its old `index` scrolls back to it once the user's scroll ends, as a
 *   controlled React Fuse Root does. The parts take the consumer's builders.
 * - Engine: the viewport runs core's carousel engine, React Fuse's own, unchanged. The browser's
 *   scroller runs every swipe, wheel turn and keyboard scroll. The engine measures the slides'
 *   snap positions into pages, reports the slides in view and the page a scroll lands on, and
 *   scrolls to the consumer's page with the viewport's own `scroll-behavior`.
 * - Parts and their `data-slot`: `root` (`carousel`), `viewport`, `slide`, `controls`,
 *   `previous`, `next`, `indicators`, `indicator`, `status` and `autoplay`, under React Fuse's
 *   `carousel-*` slots, with React Fuse's recipe. `previous`, `next` and `autoplay` are Fuse
 *   Buttons, `outline` and `icon-sm` unless given a `size`. They rest on the card fill, as React
 *   Fuse's do, unless the consumer's builder has its own background class.
 * - Names: the root is a `region` landmark with the role description "carousel", named by the
 *   required `label` or `labelledBy`. Each slide is a `group` with the role description "slide",
 *   named by its place, such as "3 of 6", unless its builder has an `aria-label` or
 *   `aria-labelledby`. The indicators are a `group` named "Choose slide to display", and each
 *   default dot is named after the first slide on its page. The strings come from the `locale`
 *   prop, else the nearest `LocaleProvider`, else `en-US`.
 * - Presses: Previous, Next, an indicator and each turn of rotation measure the viewport before
 *   they resolve their page, as React Fuse's Root does, since an inherited layout change can move
 *   the slides without any report. The viewport's mount measures, so a press resolves once the
 *   view draws the `viewport` part. Presses made before it measures resolve in order, each from
 *   the page the one before it asked for.
 * - Pages: Previous is disabled on the first page and Next on the last, and both are disabled while
 *   the viewport's last measurement found no slides. A disabled Previous or Next stays focusable.
 *   The current page's indicator is `aria-disabled` with `data-current`. `indicators` draws one dot
 *   per page unless the consumer gives it children, and `status` the page count, such as "3 of 12",
 *   unless given children. A slide fully outside the viewport is `inert`, unless it holds focus,
 *   also focus inside a shadow root in it.
 * - Slide state: the viewport's mount finds the slides by a marker the `slide` part writes,
 *   `data-carousel-slide` with the carousel's own id, so a slide whose `data-slot` the consumer
 *   renames still counts, and writes each slide's `inert` and place name onto the slide's element,
 *   as React Fuse's slide reads its state for its own element. The renderer moves a keyed
 *   slide's element with its key, so the state stays with the slide however the key is chained.
 *   Neither is in server HTML, as in React Fuse, whose slides learn their state once measured.
 * - Focus: the viewport is in the tab order, so the arrow keys scroll it, and it never takes them
 *   from a field inside a slide.
 * - Live regions: the viewport and the status are polite live regions, silent while the pages
 *   rotate.
 * - Rotation: `props.autoplay` with its `delay` turns rotation on, and `autoplay` draws its
 *   control. Rotation starts unless the user prefers reduced motion, and starts paused under a
 *   mouse or pen already over the carousel and stopped with keyboard focus already inside it. It
 *   pauses while a mouse or pen is over the carousel and while the document is hidden. Keyboard
 *   focus anywhere in the carousel, an open shadow root in it included, a swipe, a wheel turn or a control press stops it, until the
 *   rotation control starts it again. After that press, focus and hover no longer stop or pause it.
 *   From the last page it goes back to the first.
 * - Forms: every control is `type="button"`, so a carousel inside a form submits nothing.
 * - Top layer: none. A carousel draws nothing above the page.
 * - Classes: a consumer class chained on a part, before or after the call, wins over a
 *   conflicting Fuse class, as React Fuse's `className` does.
 *
 * **Decided differences from React Fuse**
 *
 * - No `defaultIndex`, `onIndexChange` or `useCarousel()`: the consumer's model owns the page, and
 *   `RequestedIndex` stands for `onIndexChange`. The parts carry the state `useCarousel()` returns:
 *   `index`, `pageCount`, `canPrevious`, `canNext`, `rotating` and `orientation`. A custom control
 *   changes the page through the consumer's own model, so React Fuse's `"action"` reason and its
 *   `goTo`, `previous` and `next` actions have no counterpart, and such a change does not stop
 *   rotation. `play` and `stop` are the rotation control's press.
 * - No `preventBaseUIHandler()` on a control's click: the consumer cancels a page change by not
 *   storing what `RequestedIndex` asks for.
 * - Rotation is the `autoplay` prop, where React Fuse turns it on by mounting `Carousel.Autoplay`.
 *   The prop keeps the delay in the consumer's model, as the kit keeps every setting there. Draw
 *   the `autoplay` control whenever the prop is set, since APG requires one.
 * - The root and the viewport carry the carousel's mounts, so neither takes a mount of the
 *   consumer's.
 * - Each slide carries `data-carousel-slide`, which React Fuse's slides need not write, since they
 *   register through React context. Row F records it without gating.
 * - No portals: the kit draws a slide's popover in place, in the top layer, so keyboard focus in
 *   it is inside the carousel and stops rotation, as focus in React Fuse's portals does. A field
 *   React Fuse portals into another frame has no counterpart, since a view draws nothing outside
 *   its own place in the document.
 * - No kit `Swipe`, `ScrollArea` or `ListNavigation`, decided with the cause for each. `Swipe` is
 *   swipe-to-dismiss, and its documentation rules out content that scrolls along the swipe axis,
 *   which a carousel's viewport is. `ScrollArea` wraps the viewport in a root that carries its own
 *   mount, and puts the slides in a `content` element whose inline `min-width: fit-content` sizes
 *   `basis-full` slides against their own content. It also sets the viewport's `tabindex` to
 *   `-1` when nothing overflows and its inline `overflow` to `scroll` on both axes, and its
 *   scrollbars, its main use, stay hidden in a carousel. `ListNavigation` moves an index on the
 *   arrow keys, and React Fuse's indicators have no arrow keys: each stays in the tab order, as
 *   APG's grouped carousel has them.
 */
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { carouselVariants } from "@elmeragroup/fuse-core/components/carousel/carousel-variants";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { Button } from "./button";
import type { ButtonSize } from "./button";
import { CaretDown, CaretLeft, CaretRight, CaretUp, Pause, Play } from "./icons";
import { CarouselCore, hasContent } from "./internal/carousel-core";
import type { CarouselAutoplay, CarouselEvents, CarouselOrientation } from "./internal/carousel-model";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

export type { CarouselEvents, CarouselIndexReason, CarouselOrientation } from "./internal/carousel-model";

const styles = carouselVariants();
const verticalStyles = carouselVariants({ orientation: "vertical" });

/** The square sizes of Fuse's Button, which the icon-only controls take. */
export type CarouselButtonSize = Extract<ButtonSize, `icon${string}`>;

/** The two edges differ by their icons for each orientation. */
const EDGE_ICONS = {
  previous: { horizontal: CaretLeft, vertical: CaretUp },
  next: { horizontal: CaretRight, vertical: CaretDown },
} as const;

/**
 * An outline Button on the card fill. The fill goes on the builder `Button` returns, so it merges
 * after the outline variant's `bg-transparent` and before the consumer's class. On the builder
 * `Button` takes, the outline variant merges after the fill and the button rests transparent.
 */
const onCardFill = <B extends View.PartTarget<"button">>(button: B) => styled(button, styles.edge());

/**
 * A carousel's accessible name. The root is a region landmark, which needs one. The role
 * description already says "carousel", so leave that word out of the name.
 */
export type CarouselName =
  | {
      /** The id of the carousel's visible heading, the name APG prefers. */
      readonly labelledBy: string;
      readonly label?: string | undefined;
    }
  | {
      readonly labelledBy?: string | undefined;
      /** The carousel's name, when it has no visible heading. */
      readonly label: string;
    };

/**
 * What `previous` and `next` take: the consumer's `h.button` and the button's size. The consumer's
 * own children replace the caret, and an `aria-label` on the builder replaces the dictionary's name.
 *
 * @template Msg - The message the view sends.
 * @template R - The element's requirements.
 */
export type CarouselEdgeOptions<Msg, R = never> = {
  readonly element: TagBuilder<Msg, R, "button">;
  /** The button's square size. `icon-sm` when left out. */
  readonly size?: CarouselButtonSize | undefined;
};

/**
 * What `indicator` takes: the consumer's `h.button`, and the page it shows and scrolls to. With
 * children of the consumer's own, such as a thumbnail, it draws only the focus ring and keeps the
 * 24px target; name it then with an `aria-label` on the builder when the children have no text.
 *
 * @template Msg - The message the view sends.
 * @template R - The element's requirements.
 */
export type CarouselIndicatorOptions<Msg, R = never> = {
  readonly element: TagBuilder<Msg, R, "button">;
  /** The page, from 0. */
  readonly index: number;
};

/**
 * What `autoplay` takes: the consumer's `h.button`, its size, and its names while the pages do and
 * do not rotate.
 *
 * @template Msg - The message the view sends.
 * @template R - The element's requirements.
 */
export type CarouselAutoplayOptions<Msg, R = never> = {
  readonly element: TagBuilder<Msg, R, "button">;
  /** The button's square size. `icon-sm` when left out. */
  readonly size?: CarouselButtonSize | undefined;
  /** The name while the pages do not rotate. The dictionary's "Start automatic slide show" when left out. */
  readonly startLabel?: string | undefined;
  /** The name while the pages rotate. The dictionary's "Stop automatic slide show" when left out. */
  readonly stopLabel?: string | undefined;
};

/**
 * The parts a Fuse carousel gives its `view`, and the state `useCarousel()` returns in React Fuse.
 *
 * @template Msg - The message the view sends.
 */
export type CarouselParts<Msg> = {
  /** The current page, from 0, clamped to the pages the viewport has. */
  readonly index: number;
  /**
   * How many pages the viewport scrolls through, one per distinct snap position. It is 0 before
   * the first measurement, and while the last measurement found no slides.
   */
  readonly pageCount: number;
  /**
   * Whether a page before the current one exists. It is `false` while the last measurement found no
   * slides.
   */
  readonly canPrevious: boolean;
  /**
   * Whether a page after the current one exists. It is `true` before the first measurement, and
   * `false` while the last measurement found no slides.
   */
  readonly canNext: boolean;
  /** Whether rotation is on and nothing stopped it. */
  readonly rotating: boolean;
  /** The axis the viewport scrolls on. */
  readonly orientation: CarouselOrientation;
  /**
   * The consumer's `h.div`, drawn as the named region every part sits in. Put the controls before
   * the viewport when they hold the rotation control, so it comes first in the tab order, and chain
   * `order-last` on the controls to show them below the slides.
   */
  readonly root: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /**
   * The consumer's `h.div`, drawn as the scroll-snap container that holds the slides. Give a
   * vertical carousel's viewport a height, such as `h-40`.
   */
  readonly viewport: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /**
   * The consumer's `h.div`, drawn as one slide that fills the viewport. Size it with a class such
   * as `basis-1/2` to show more at once, and space the slides with a margin such as
   * `me-3 last:me-0`. Key each slide when the slides can change, as `slide(h.div.key(id))` or
   * `slide(h.div).key(id)`. Its state in view, and focus inside it, then stay with its key. An
   * unkeyed slide is known by its place.
   */
  readonly slide: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.div`, drawn as the centered row the controls sit in. */
  readonly controls: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The button that scrolls to the previous page, disabled and still focusable on the first. */
  readonly previous: <R = never>(options: CarouselEdgeOptions<Msg, R>) => TagBuilder<Msg, R, "button">;
  /** The button that scrolls to the next page, disabled and still focusable on the last. */
  readonly next: <R = never>(options: CarouselEdgeOptions<Msg, R>) => TagBuilder<Msg, R, "button">;
  /**
   * The consumer's `h.div`, drawn as the slide picker: one dot per page, unless given children. In
   * the controls row it sits between `previous` and `next` and wraps its dots onto more rows when
   * the row is too narrow for them all.
   */
  readonly indicators: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** One page's button in the slide picker, a dot that becomes a pill on the current page. */
  readonly indicator: <R = never>(options: CarouselIndicatorOptions<Msg, R>) => TagBuilder<Msg, R, "button">;
  /** The consumer's `h.div`, drawn as the visible page count, unless given children. */
  readonly status: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The APG rotation control, named for what a press does. Draw it whenever `props.autoplay` is set. */
  readonly autoplay: <R = never>(options: CarouselAutoplayOptions<Msg, R>) => TagBuilder<Msg, R, "button">;
};

/**
 * Options for `Carousel`.
 *
 * @template Msg - The message the view sends.
 * @template RV - What the view requires.
 */
export type CarouselOptions<Msg, RV> = CarouselName & {
  /** Names the component, as the kit's components are named among their siblings. */
  readonly key?: string | undefined;
  readonly props: {
    /** The current page, from 0, which the consumer's model holds. */
    readonly index: number;
    /** The axis the viewport scrolls on. `horizontal` when left out. */
    readonly orientation?: CarouselOrientation | undefined;
    /** Turns rotation on, showing each page for `delay` milliseconds. */
    readonly autoplay?: typeof CarouselAutoplay.Type | undefined;
    /** The locale of the dictionary's strings, over the nearest `LocaleProvider`'s. */
    readonly locale?: SupportedLocale | undefined;
  };
  /** The message `RequestedIndex` sends, with the page asked for and the reason. */
  readonly onEmit?:
    | ((event: CarouselEvents) => NoInfer<Msg> | undefined)
    | { readonly RequestedIndex: (event: CarouselEvents) => NoInfer<Msg> | undefined }
    | undefined;
  /** Draws the carousel from the parts. */
  readonly view: (parts: CarouselParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Fuse's Carousel. It returns the carousel component's own result.
 *
 * @template Msg - The message the view sends.
 * @template RV - What the view requires.
 * @param h - The consumer's view helper.
 * @param options - The name, the props, `onEmit` for `RequestedIndex` and the `view` over the parts.
 * @returns The carousel component.
 */
export const Carousel = <Msg, RV = never>(h: Html.H<Msg>, options: CarouselOptions<Msg, RV>) => {
  const { key, props, onEmit, view, label, labelledBy } = options;
  // The region's name: the label, the heading's id, or both, as React Fuse's root takes them.
  const names: Record<string, string> = {};
  if (label !== undefined) names["aria-label"] = label;
  if (labelledBy !== undefined) names["aria-labelledby"] = labelledBy;
  return CarouselCore<Msg, RV>(h, {
    key,
    props,
    onEmit,
    view: (core) => {
      const recipe = core.orientation === "vertical" ? verticalStyles : styles;
      const indicator: CarouselParts<Msg>["indicator"] = ({ element, index }) =>
        core
          .indicator(element, index)
          .forward((node) =>
            node.attr(
              "class",
              cn(hasContent(node) ? styles.indicatorContent() : styles.indicator(), node.elementAttrs.class)
            )
          );
      const edge =
        (direction: "previous" | "next"): CarouselParts<Msg>["previous"] =>
        ({ element, size = "icon-sm" }) => {
          const Icon = EDGE_ICONS[direction][core.orientation];
          const enabled = direction === "previous" ? core.canPrevious : core.canNext;
          return onCardFill(
            Button(h, {
              element: core[direction](element),
              variant: "outline",
              size,
              props: { disabled: !enabled, focusableWhenDisabled: true },
            })
          ).forward((node) =>
            hasContent(node)
              ? node
              : node.children(
                  Icon(h, { element: h.svg.attr("aria-hidden", "true").class(recipe.edgeIcon()) })
                )
          );
        };
      return view({
        index: core.index,
        pageCount: core.pageCount,
        canPrevious: core.canPrevious,
        canNext: core.canNext,
        rotating: core.rotating,
        orientation: core.orientation,
        root: (element) => styled(core.root(element), styles.root(), names),
        viewport: (element) => styled(core.viewport(element), recipe.viewport()),
        slide: (element) => styled(core.slide(element), styles.slide()),
        controls: (element) => styled(element, styles.controls(), { "data-slot": "carousel-controls" }),
        previous: edge("previous"),
        next: edge("next"),
        indicators: (element) =>
          styled(core.indicators(element), styles.indicators()).forward((node) =>
            hasContent(node)
              ? node
              : node.children(
                  Array.from({ length: core.pageCount }, (_, page) =>
                    indicator({ element: h.button.key(String(page)), index: page })
                  )
                )
          ),
        indicator,
        status: (element) => styled(core.status(element), styles.status()),
        autoplay: ({ element, size = "icon-sm", startLabel, stopLabel }) =>
          onCardFill(
            Button(h, {
              element: core.autoplay(element, startLabel, stopLabel),
              variant: "outline",
              size,
            })
          ).children((core.rotating ? Pause : Play)(h, { element: h.svg.attr("aria-hidden", "true") })),
      });
    },
  });
};
