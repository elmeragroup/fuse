/**
 * Fuse's Sheet for Effect UI: the kit's `Drawer`, drawn from Fuse's sheet and overlay recipes, with
 * Fuse's corner close button named in the active locale.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component, the kit's `Drawer`, which is its `Dialog` with a swipe. React
 *   Fuse's Sheet is Base UI's Drawer, so both swipe. The consumer owns `open`. The view gets the
 *   kit's parts under the kit's names and signatures, drawn from Fuse's sheet and overlay recipes.
 *   `panel`, which the kit does not have, draws what React Fuse's `Sheet.Content` draws from them:
 *   the portal, the scrim, the viewport, the panel, its inner column and the corner close button.
 * - Side: `side` picks the edge, `right` when left out, as in React Fuse. The wrapper passes the
 *   kit the matching `swipeDirection` (`top` is `up`, `bottom` is `down`) and writes `data-side`
 *   on the panel, which the recipe reads. `swipeDirection` is not one of this Sheet's props, as in
 *   React Fuse.
 * - Parts: `sheet-trigger`, `sheet-portal`, `sheet-overlay`, `sheet-viewport`, `sheet-content`,
 *   `sheet-content-inner`, `sheet-header`, `sheet-title`, `sheet-description`, `sheet-body`,
 *   `sheet-footer` and `sheet-close`, as React Fuse writes them. The kit's `portal` is
 *   `sheet-portal`, `backdrop` is `sheet-overlay`, `viewport` is `sheet-viewport`, `popup` is the
 *   panel, `sheet-content`, at the recipe's `md` width, and `content`, where a mouse drag selects
 *   text instead of swiping, is the `sheet-content-inner` column. The kit's `swipeArea`,
 *   `snapTrigger` and `snapStatus` reach the view unstyled; React Fuse has no part for them.
 * - Top layer: the kit's portal is a manual popover in the top layer, as in Fuse's Dialog for
 *   Effect UI. The page outside is inert and the panel is `aria-modal`; Base UI hides the page
 *   with `aria-hidden` instead.
 * - Focus: it moves into the panel on open, Tab stays inside, and it returns to the trigger on
 *   close, as in React Fuse.
 * - Dismissal: Escape, a press on the scrim, the corner close button and a `close` part send
 *   `RequestedClose`, and so does a swipe toward the panel's edge, with the reason `swipe`.
 * - Forms: the portal stays where the sheet is drawn, so a sheet drawn inside a `<form>` belongs
 *   to it, and Enter in a sheet field submits that form, as in Fuse's Dialog. React Fuse moves the
 *   panel to the end of its theme scope.
 * - Software keyboard: `virtualKeyboard` is on unless the props turn it off, so the viewport
 *   follows the keyboard, as React Fuse's `VirtualKeyboardProvider` does.
 * - Partial snap points: a bottom sheet resting at one draws the rest of its panel, the footer
 *   included, below the screen, and the user expands the sheet to reach it, as in React Fuse and
 *   in Base UI's own snap-point examples.
 * - Strings: the close button's name is `closeLabel` when given, else the `close` string in the
 *   `locale` option, else in the nearest `LocaleProvider`'s locale, else in `en-US`.
 * - Moved content: inside a ListDetail's detail, a sheet the consumer's model holds open when the
 *   layout changes sends `RequestedClose` with the reason `focus-out`, the nearest in the kit's
 *   closed set, while the old detail is still drawn, as React Fuse's uncontrolled sheet closes with
 *   the Sheet or the pane it was in. A consumer that ignores it keeps the sheet open in the new
 *   layout.
 *
 * **Decided differences from React Fuse**
 *
 * - React Fuse's `Sheet.Content` is `panel` here, because the kit's Drawer has a `content` part of
 *   its own, the inner column, which keeps its name and signature. `panel` takes `Sheet.Content`'s
 *   options and draws the same elements.
 * - No `container`: the portal stays where the sheet is drawn, so the sheet takes its theme from
 *   its own ancestors.
 * - Only a modal sheet draws the scrim, as Fuse's Dialog for Effect UI decides. With
 *   `modal: false`, `modal: "trap-focus"` or `topLayer: false` the kit leaves the page clickable,
 *   and a scrim would take its presses; React Fuse draws the scrim in every mode.
 * - No `defaultOpen`, `defaultSnapPoint`, `defaultTriggerId`, `onOpenChange`,
 *   `onOpenChangeComplete`, `onSnapPointChange`, `actionsRef`, `handle` or payload. The consumer's
 *   model owns `open`, `snapPoint` and `triggerId`; `RequestedOpen`, `RequestedClose`, `Settled`
 *   and `Snapped` stand for the callbacks.
 * - Snap points pass through to the kit, as React Fuse passes them to Base UI, and a top or bottom
 *   sheet rests at its snap point in both. Base UI writes `--drawer-snap-point-offset` negative for
 *   a top sheet and the shared recipe adds it; the kit writes it positive, so the panel takes a
 *   top transform of its own that subtracts it. A top sheet at a partial snap point draws its corner
 *   close button 16px below the panel's visible top, in both.
 * - `SheetProvider` is the kit's `DrawerProvider` under Fuse's name, and each Sheet below it
 *   reports to it. React Fuse has no provider.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { DrawerEvents, Drawer as KitDrawer, DrawerProvider as KitDrawerProvider } from "effect/ui/kit";
import type { DrawerProviderProps } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import {
  overlayLayer,
  overlayScrimVariants,
  overlaySizeVariants,
  overlayTitleClass,
} from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { overlayCornerCloseClass } from "@elmeragroup/fuse-core/components/overlay/overlay-corner-close-class";
import {
  SIDE_TO_SWIPE_DIRECTION,
  sheetBodyClass,
  sheetContentInnerClass,
  sheetContentVariants,
  sheetDescriptionClass,
  sheetFooterClass,
  sheetHeaderClass,
  sheetOverlayMotionClass,
  sheetTopCloseClass,
  sheetViewportClass,
} from "@elmeragroup/fuse-core/components/sheet/sheet-variants";
import type { SheetSide } from "@elmeragroup/fuse-core/components/sheet/sheet-variants";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { cornerCloseButton } from "./internal/overlay-close";
import {
  dismissedOverlay,
  excludedPortal,
  makeOverlayExclusionReader,
  OverlayDismissal,
} from "./internal/overlay-exclusion";
import { attributed, styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const OverlayExclusionReader = makeOverlayExclusionReader("Sheet");

export type { SheetSide };

/** The props of a `SheetProvider`: none, as the kit's `DrawerProvider` takes none. */
export type SheetProviderProps = DrawerProviderProps;

/**
 * The kit's `DrawerProvider` under Fuse's name. Each Sheet drawn below it reports to it, so its
 * `indent` part, a `<div>` around the page, gets `data-active` while one of them is open and
 * `data-inactive` otherwise, and `active` says the same. While a sheet is swiped, the indent's
 * `--drawer-swipe-progress` follows the finger. Fuse styles neither part. React Fuse has no
 * provider.
 */
export const SheetProvider: typeof KitDrawerProvider = KitDrawerProvider;

type Heading = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

/**
 * A top panel's resting transform, over the recipe's. The recipe adds `--drawer-snap-point-offset`
 * to the swipe's movement, as Base UI's Drawer docs do, because Base UI writes the offset negative
 * for a drawer that swipes up. The kit writes it positive in both directions, as the height the
 * panel hides, so a top panel subtracts it to slide up rather than down.
 */
const kitTopSnapClass = cn(
  "data-[side=top]:[transform:translateY(calc(var(--drawer-swipe-movement-y,0px)-var(--drawer-snap-point-offset,0px)))]"
);

type KitDrawerParts = Component.Headless.Parts<typeof KitDrawer>;

type KitDrawerOptions<Msg, RV, RF> = Parameters<typeof KitDrawer<Msg, RV, RF>>[1];

/** The panel's maximum width on the `left` and `right` sides, `sm` to `10xl`. */
export type SheetSize = NonNullable<Parameters<typeof sheetContentVariants>[0]>["size"];

/** What `panel` draws around the children: the panel's classes, width, scrim and close button. */
export type SheetPanelOptions = {
  /** Classes for the panel, merged after its recipe, so a conflicting one wins. */
  readonly class?: string | undefined;
  /**
   * The panel's maximum width on the `left` and `right` sides from the `sm` breakpoint up, `md`
   * when left out. Below `sm`, and always on the `top` and `bottom` sides, the panel is full width.
   */
  readonly size?: SheetSize | undefined;
  /** Whether the scrim blurs what it covers. `true` when left out. */
  readonly backdropBlur?: boolean | undefined;
  /** Whether the panel draws its corner close button. `true` when left out. */
  readonly showCloseButton?: boolean | undefined;
  /** The close button's accessible name, which wins over every locale's. */
  readonly closeLabel?: string | undefined;
};

/**
 * The parts a Fuse sheet gives its `view`: the kit drawer's state and its parts, each with the kit's
 * name and signature, drawn from Fuse's sheet and overlay recipes, and `header`, `body`, `footer`
 * and `panel`, which the kit does not have. `panel` draws the portal, scrim, viewport, panel and
 * close button at once.
 *
 * @template Msg - The message the sheet's view sends.
 */
export type SheetParts<Msg> = Omit<KitDrawerParts, "trigger" | "title" | "description" | "close"> & {
  /** The edge the panel slides in from. */
  readonly side: SheetSide;
  /** The consumer's `h.button`, drawn as the trigger with Fuse's focus ring. */
  readonly trigger: <R = never>(element: TagBuilder<Msg, R, "button">) => TagBuilder<Msg, R, "button">;
  /** The consumer's heading, drawn as the title that names the panel. */
  readonly title: <R = never, T extends Heading = Heading>(
    element: TagBuilder<Msg, R, T>
  ) => TagBuilder<Msg, R, T>;
  /** The consumer's `h.p`, drawn as the description. */
  readonly description: <R = never>(element: TagBuilder<Msg, R, "p">) => TagBuilder<Msg, R, "p">;
  /** The consumer's `h.button`, drawn as a close button with Fuse's focus ring. */
  readonly close: <R = never>(element: TagBuilder<Msg, R, "button">) => TagBuilder<Msg, R, "button">;
  /** The consumer's `h.div`, drawn as the header that stacks the title and description. */
  readonly header: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.div`, drawn as the body that scrolls between the header and footer. */
  readonly body: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.div`, drawn as the footer that stacks the actions at the panel's bottom. */
  readonly footer: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /**
   * The portal, the scrim, the viewport and the panel around `body`, with the corner close button
   * after it, or `undefined` while the sheet is closed, as React Fuse's `Sheet.Content` draws them.
   * It draws the `portal`, `backdrop`, `viewport`, `popup` and `content` parts. The kit's portal
   * stays where the sheet is drawn, so a field in a sheet drawn inside a `<form>` belongs to that
   * form.
   */
  readonly panel: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: SheetPanelOptions,
    ...body: C
  ) => TagBuilder<Msg, View.Requirements<C[number]>, "div"> | undefined;
};

/**
 * Fuse's Sheet drawn on the kit's drawer. It returns the kit call's own result.
 *
 * @template Msg - The message the sheet's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options without `swipeDirection`, the edge the panel slides in from,
 *   the locale the close button is named in, and a `view` over the styled parts.
 * @returns The kit drawer.
 */
export const Sheet = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<KitDrawerOptions<Msg, RV, RF>, "view" | "props"> & {
    /** The kit drawer's props, without `swipeDirection`, which `side` sets. */
    readonly props: Omit<KitDrawerOptions<Msg, RV, RF>["props"], "swipeDirection">;
    /** The screen edge the panel slides in from, `right` when left out. A swipe toward it dismisses. */
    readonly side?: SheetSide | undefined;
    /** The locale the default close button is named in, over the nearest `LocaleProvider`'s. */
    readonly locale?: SupportedLocale | undefined;
    readonly view: (parts: SheetParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { locale, view, side: chosenSide, props, ...kit } = options;
  const side = chosenSide ?? "right";
  return KitDrawer<Msg, RV, RF>(h, {
    ...kit,
    props: {
      ...props,
      swipeDirection: SIDE_TO_SWIPE_DIRECTION[side],
      virtualKeyboard: props.virtualKeyboard ?? true,
    },
    // Inside a SkeletonReveal's ghost or leaving content the sheet draws no portal, as Dialog. Open
    // where its content moves, it asks to close and keeps its portal until that content leaves, as
    // Dialog.
    view: (drawer) =>
      OverlayExclusionReader(h, {
        view: (scope) => {
          const excluded = scope.excluded;
          const portal: KitDrawerParts["portal"] = excluded
            ? excludedPortal
            : (element) => drawer.portal(attributed(element, { "data-slot": "sheet-portal" }));
          const backdrop: KitDrawerParts["backdrop"] = (element) =>
            drawer.backdrop(
              styled(element, cn(overlayScrimVariants(), sheetOverlayMotionClass, overlayLayer), {
                "data-slot": "sheet-overlay",
              })
            );
          const viewport: KitDrawerParts["viewport"] = (element) =>
            drawer.viewport(
              styled(element, cn(sheetViewportClass, overlayLayer), { "data-slot": "sheet-viewport" })
            );
          // The panel's width is the recipe's default, `md`; `panel` sets another through its class.
          const popup: KitDrawerParts["popup"] = (element) =>
            drawer.popup(
              styled(element, cn(sheetContentVariants(), kitTopSnapClass), {
                "data-slot": "sheet-content",
                "data-side": side,
              })
            );
          // The kit's content, where a mouse drag selects text instead of swiping, is the inner column.
          const content: KitDrawerParts["content"] = (element) =>
            drawer.content(styled(element, sheetContentInnerClass, { "data-slot": "sheet-content-inner" }));
          return OverlayDismissal(h, {
            key: "sheet-dismissal",
            props: { open: props.open, dismissing: scope.dismissing },
            onEmit: {
              Dismissed: () =>
                dismissedOverlay(kit.onEmit, DrawerEvents.RequestedClose({ reason: "focus-out" })),
            },
            view: () =>
              view({
                ...drawer,
                portal,
                backdrop,
                viewport,
                popup,
                content,
                side,
                trigger: (element) =>
                  drawer.trigger(styled(element.attrs({ "data-slot": "sheet-trigger" }), selfFocusRingClass)),
                title: (element) =>
                  drawer.title(styled(element.attrs({ "data-slot": "sheet-title" }), overlayTitleClass)),
                description: (element) =>
                  drawer.description(
                    styled(element.attrs({ "data-slot": "sheet-description" }), sheetDescriptionClass)
                  ),
                close: (element) =>
                  drawer.close(styled(element.attrs({ "data-slot": "sheet-close" }), selfFocusRingClass)),
                header: (element) => styled(element.attrs({ "data-slot": "sheet-header" }), sheetHeaderClass),
                body: (element) => styled(element.attrs({ "data-slot": "sheet-body" }), sheetBodyClass),
                footer: (element) => styled(element.attrs({ "data-slot": "sheet-footer" }), sheetFooterClass),
                panel: (panelOptions, ...body) => {
                  const closeButton =
                    panelOptions.showCloseButton === false
                      ? undefined
                      : cornerCloseButton(h, drawer.close, {
                          slot: "sheet-close",
                          key: "sheet-close-label",
                          closeLabel: panelOptions.closeLabel,
                          locale,
                          // A top panel at a partial snap point hides its top above the viewport, so the
                          // button moves down by the hidden height, as React Fuse's does.
                          class:
                            side === "top"
                              ? cn("hit-area-1", overlayCornerCloseClass, sheetTopCloseClass)
                              : undefined,
                        });
                  return portal(h.div)?.children(
                    // The scrim follows Fuse's Dialog: only a modal sheet makes the page inert, so only a
                    // modal one draws it. The condition is the kit's own (`internal/modal.ts`, `modalOf`).
                    props.topLayer === false || (props.modal ?? true) !== true
                      ? undefined
                      : backdrop(
                          // The scrim blurs unless told not to; the class replaces the recipe's blur.
                          h.div.class(
                            panelOptions.backdropBlur === false
                              ? "supports-backdrop-filter:backdrop-blur-none"
                              : undefined
                          )
                        ),
                    viewport(h.div).children(
                      popup(
                        h.div.class(
                          cn(
                            panelOptions.size === undefined
                              ? undefined
                              : overlaySizeVariants({ size: panelOptions.size }),
                            panelOptions.class
                          )
                        )
                      ).children(content(h.div).children(...body, closeButton))
                    )
                  );
                },
              }),
          });
        },
      }),
  });
};
