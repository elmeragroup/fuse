/**
 * Fuse's ScrollArea for Effect UI: the kit's `ScrollArea`, its root, viewport, content, scrollbar
 * and thumb drawn as React Fuse draws them, with the viewport's keyboard focus outline.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component over `root`, `viewport`, `content`, `scrollbar` and `corner`.
 *   It returns the kit call's own result. The kit measures the overflow, writes the overflow and
 *   scrolling data attributes and the CSS variables, and drags, presses and wheels the scrollbar,
 *   as Base UI's does.
 * - Parts: `scroll-area`, `scroll-area-viewport`, `scroll-area-content`, `scroll-area-scrollbar`,
 *   `scroll-area-thumb` and `scroll-area-focus-indicator`, as React Fuse writes them. A slot set on a
 *   builder before the part stays, as React Fuse's Attachment renames them. `scrollbar` keeps the
 *   kit's options and adds Fuse's `type`. `focusIndicator` draws the empty `<span>` that paints the
 *   viewport's focus outline; draw it after the scrollbars and the corner. `area` draws React Fuse's
 *   `ScrollArea.Root`: the root, the viewport, the content, one scrollbar, the corner and the focus
 *   indicator, with the consumer's children in the content.
 * - Sizing: the root is a flex column that clips, and the viewport fills it, so a height or a max
 *   height on the root caps the viewport and scrolls it, as on React Fuse's root.
 * - Orientation: `orientation` picks the axis `area` scrolls on and the scrollbar it draws. A
 *   vertical area holds its content to the viewport's width, so a `truncate` line ellipsizes at the
 *   edge. For two axes, draw the parts with a scrollbar per orientation. A viewport scrolls sideways
 *   only beside a horizontal `scrollbar`, so a vertical area clips a child wider than it.
 * - Scrollbar `type`: `hover` shows the scrollbar while the pointer is over the area or it scrolls,
 *   `always` keeps it mounted and shown, and `auto` mounts it only while the content overflows, as
 *   in React Fuse, where `type` sets Base UI's `keepMounted`. A `keepMounted` given wins.
 * - Focus: the kit gives the viewport `tabindex="0"` while its content overflows, so the keyboard
 *   scrolls it natively. The focus outline draws on the focus indicator, inside the root's edge.
 * - Classes: a consumer class chained on a part, before or after it, wins over a conflicting class
 *   of Fuse's, as React Fuse's `className` does.
 *
 * **Decided differences from React Fuse**
 *
 * - One namespace of parts, where React Fuse has `ScrollArea.Root`, `ScrollArea.Viewport` and
 *   `ScrollArea.Bar` and composes the rest from Base UI. `area` stands for `ScrollArea.Root`, and
 *   the parts for the composition.
 * - The parts' root and viewport always carry the flex column, where React Fuse's composed root is
 *   Base UI's own and the consumer sizes the viewport.
 * - The viewport takes Fuse's `no-scrollbar` class. Base UI hides the native scrollbar with a
 *   `::-webkit-scrollbar` rule of its own, and the kit only with an inline `scrollbar-width: none`,
 *   which Chrome 121 and Safari 18.2 first apply, above this package's floor.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { ScrollArea as KitScrollArea } from "effect/ui/kit";
import type { ScrollAreaOrientation } from "effect/ui/kit";
import * as View from "effect/ui/View";

import {
  scrollAreaBarClass,
  scrollAreaHorizontalBarClass,
  scrollAreaThumbClass,
  scrollAreaVerticalBarClass,
  scrollAreaViewportClass,
} from "@elmeragroup/fuse-core/components/scroll-area/scroll-area-classes";
import { scrollbarTypeVariants } from "@elmeragroup/fuse-core/components/scroll-area/scroll-area-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { overlayFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

/** When the scrollbar shows: on hover or scroll, always, or whenever the content overflows. */
export type ScrollAreaType = NonNullable<NonNullable<Parameters<typeof scrollbarTypeVariants>[0]>["type"]>;

/** Whether a scrollbar of each `type` stays mounted when its axis does not overflow. */
const SCROLLBAR_KEEP_MOUNTED = {
  always: true,
  auto: false,
  hover: false,
} as const satisfies Record<ScrollAreaType, boolean>;

/** The kit scroll area's parts. */
type KitParts = Component.Headless.Parts<typeof KitScrollArea>;

/** The options the kit's `scrollbar` takes. */
type KitScrollbarOptions<B, T> = {
  readonly element: B;
  readonly thumb: T;
  readonly orientation?: ScrollAreaOrientation | undefined;
  readonly keepMounted?: boolean | undefined;
};

/** What the kit's `scrollbar` returns: the track's builder, with the thumb's requirements. */
type ScrollbarOf<B extends View.PartTarget<"div">, T extends View.PartTarget<"div">> = View.WithRequirements<
  B,
  View.Requirements<T>
>;

/**
 * The parts a Fuse scroll area gives its `view`: the kit's, drawn as React Fuse draws them, with
 * `focusIndicator` and `area`.
 *
 * @template Msg - The message the scroll area's view sends.
 */
export type ScrollAreaParts<Msg> = Omit<KitParts, "scrollbar"> & {
  /**
   * The kit's scrollbar, its track and thumb drawn from Fuse's classes. `type` is the area's
   * `type` when left out, and sets `keepMounted` unless that is given. `orientation` is the area's
   * when left out.
   */
  readonly scrollbar: (<B extends View.PartTarget<"div">, T extends View.PartTarget<"div">>(
    options: KitScrollbarOptions<B, T> & { readonly type?: ScrollAreaType | undefined }
  ) => ScrollbarOf<B, T> | undefined) &
    Pick<KitParts["scrollbar"], "~R">;
  /**
   * The consumer's `h.span`, drawn as the empty sibling that paints the viewport's focus outline.
   * Draw it after the scrollbars and the corner, as the root's last child.
   */
  readonly focusIndicator: <R = never>(element: TagBuilder<Msg, R, "span">) => TagBuilder<Msg, R, "span">;
  /**
   * The consumer's `h.div`, drawn as React Fuse's `ScrollArea.Root`: the root, with the viewport
   * holding the content and `children`, the area's scrollbar, the corner and the focus indicator.
   * Give the root a height, such as `h-72`, or a max height, such as `max-h-72`.
   */
  readonly area: <R = never>(
    element: TagBuilder<Msg, R, "div">,
    ...children: ReadonlyArray<View.Content<Msg, R>>
  ) => TagBuilder<Msg, R, "div">;
};

/**
 * Options for a Fuse scroll area: the kit's, Fuse's `orientation` and `type`, and a `view` over
 * the styled parts.
 *
 * @template Msg - The message the scroll area's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type ScrollAreaOptions<Msg, RV, RF> = Omit<
  Parameters<typeof KitScrollArea<Msg, RV, RF>>[1],
  "view"
> & {
  /** The axis `area` scrolls on, and the scrollbars' when they name none. `vertical` when left out. */
  readonly orientation?: ScrollAreaOrientation | undefined;
  /** When the scrollbars show. `hover` when left out. */
  readonly type?: ScrollAreaType | undefined;
  readonly view: (parts: ScrollAreaParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Writes the part's `data-slot` and Fuse's classes, keeping a slot the consumer set before the part.
 *
 * @param element - The consumer's builder.
 * @param recipe - Fuse's classes.
 * @param slot - The part's default `data-slot`.
 * @returns The builder, typed as its `attr` returns it.
 */
const slotted = <B extends View.PartTarget<string>>(
  element: B,
  recipe: string,
  slot: string
): ReturnType<B["attr"]> => styled(element, recipe, {}, { defaultSlot: slot });

const ROOT_CLASS = cn("relative flex flex-col overflow-hidden");
// The flex column hands the viewport the root's resolved height, so a max height caps and scrolls
// like a fixed one. The kit's inline `scrollbar-width: none` needs Chrome 121 or Safari 18.2, so
// `no-scrollbar` hides the native scrollbar below them.
const VIEWPORT_CLASS = cn("no-scrollbar", scrollAreaViewportClass, "min-h-0 flex-1");

/**
 * The scrollbar track's classes for an orientation and a type.
 *
 * @param orientation - The scrollbar's axis.
 * @param type - When it shows.
 * @returns The classes.
 */
const scrollbarClass = (orientation: ScrollAreaOrientation, type: ScrollAreaType): string =>
  cn(
    scrollAreaBarClass,
    orientation === "vertical" && scrollAreaVerticalBarClass,
    orientation === "horizontal" && scrollAreaHorizontalBarClass,
    scrollbarTypeVariants({ type })
  );

/**
 * Fuse's ScrollArea drawn on the kit's scroll area. It returns the kit call's own result.
 *
 * @template Msg - The message the scroll area's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, `orientation`, `type` and the `view`.
 * @returns The kit scroll area.
 */
export const ScrollArea = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: ScrollAreaOptions<Msg, RV, RF>
) => {
  const { orientation: areaOrientation = "vertical", type: areaType = "hover", view, ...kit } = options;
  return KitScrollArea<Msg, RV, RF>(h, {
    ...kit,
    view: (scrollArea) => {
      const root = View.wrapPart(
        scrollArea.root,
        <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> =>
          scrollArea.root(slotted(element, ROOT_CLASS, "scroll-area"))
      );
      const viewport = View.wrapPart(
        scrollArea.viewport,
        <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> =>
          scrollArea.viewport(slotted(element, VIEWPORT_CLASS, "scroll-area-viewport"))
      );
      const content = View.wrapPart(
        scrollArea.content,
        <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> =>
          scrollArea.content(slotted(element, "", "scroll-area-content"))
      );
      const scrollbar = View.wrapPart(
        scrollArea.scrollbar,
        <B extends View.PartTarget<"div">, T extends View.PartTarget<"div">>({
          element,
          thumb,
          orientation = areaOrientation,
          type = areaType,
          keepMounted = SCROLLBAR_KEEP_MOUNTED[type],
        }: KitScrollbarOptions<B, T> & { readonly type?: ScrollAreaType | undefined }):
          | ScrollbarOf<B, T>
          | undefined =>
          scrollArea.scrollbar({
            element: slotted(element, scrollbarClass(orientation, type), "scroll-area-scrollbar"),
            thumb: slotted(thumb, scrollAreaThumbClass, "scroll-area-thumb"),
            orientation,
            keepMounted,
          })
      );
      const focusIndicator = <R = never>(element: TagBuilder<Msg, R, "span">): TagBuilder<Msg, R, "span"> =>
        slotted(element.attr("aria-hidden", "true"), overlayFocusRingClass, "scroll-area-focus-indicator");
      return view({
        ...scrollArea,
        root,
        viewport,
        content,
        scrollbar,
        focusIndicator,
        area: (element, ...children) =>
          root(element).children(
            viewport(h.div).children(
              // The kit's inline `min-width: fit-content` grows the content to its widest line, which
              // only a horizontal area needs. The important modifier outranks the inline style.
              // `overflow-x-clip` clips a child wider than the content, so the viewport has no
              // sideways range for a focused child to scroll it into, as React Fuse's area does.
              content(
                areaOrientation === "vertical" ? h.div.class("min-w-0! overflow-x-clip") : h.div
              ).children(...children)
            ),
            scrollbar({ element: h.div, thumb: h.div }),
            scrollArea.corner(h.div),
            focusIndicator(h.span)
          ),
      });
    },
  });
};
