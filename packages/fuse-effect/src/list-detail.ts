/**
 * Fuse's ListDetail for Effect UI: a list with the detail of its open item, in a pane beside the
 * list from the root's `split` width and in Fuse's Sheet over the list below it.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built in the kit's style on Fuse's Sheet, the kit's `Drawer`. The
 *   consumer's model holds the selected item and the Sheet's `open`, and stores what the
 *   `RequestedOpen` and `RequestedClose` events ask for, as React Fuse's `onOpenChange` does. The
 *   view gets the parts and draws the detail through `detail`, whose `content` gets the detail's
 *   own `title` and `close`.
 * - Layout: the root is a size container, and the pane shows from Tailwind's `@3xl`, `@4xl` or
 *   `@5xl` container size, `4xl` when left out, or never. The server draws the split layout and CSS
 *   hides the pane in a narrower root; the client follows the same container query through a probe
 *   `<span>`, at the root's layout width and the current root font size, and swaps the pane for the
 *   Sheet below the breakpoint, as in React Fuse. While an ancestor hides the root, such as a closed
 *   tab, the root keeps its layout and the detail stays drawn, also as in React Fuse.
 * - Parts: `list-detail`, `list-detail-list`, `list-detail-detail` and `list-detail-title`, as
 *   React Fuse writes them, with `data-layout` on the root and the detail. In the overlay the
 *   detail's slot is on the Sheet's panel, and the Sheet's other parts keep their own slots. The
 *   focus rules find the list and the detail by private attributes that carry the instance's id, so
 *   a consumer that renames a part's `data-slot` keeps them. The layout finds its probe by the
 *   element its mount records, so a child the consumer appends to the root is not measured.
 * - Naming: the pane is a complementary `<aside>` named by the mounted `title`, or else by the
 *   detail's `aria-label`; below the breakpoint the Sheet's dialog takes the same names.
 * - Events: `RequestedClose` carries the Sheet's reason, or `pane` when the pane takes over an open
 *   Sheet's item. `RequestedOpen` comes when the root stops splitting with focus in the pane.
 * - Focus: a change of layout keeps focus where the user was. Losing the split with focus in the
 *   pane, a menu in it included, opens the Sheet, which takes focus; with focus elsewhere the list
 *   keeps it. Gaining the split with focus in the Sheet, or in a dialog open in it, moves focus to
 *   the pane, and the Sheet returns none; focus the user moves out of the detail before the pane
 *   takes it stays there. A Sheet the root opened on narrowing returns focus, when it closes, to
 *   the list item that last held focus. These hold inside a shadow root too.
 * - Pane stop: the pane takes focus from script with `tabindex="-1"`, and while its content
 *   overflows it takes `tabindex="0"`, so Tab reaches it and the browser's scrolling keys scroll
 *   it, as in React Fuse.
 * - Dialogs in the detail: a Fuse Dialog, AlertDialog or Sheet open in the detail when the layout
 *   changes sends its `RequestedClose`, with the reason `focus-out`, as React Fuse's nested dialog
 *   closes with the Sheet or the pane it was in. The old detail stays drawn for one frame, departing.
 *   Every dialog open in it asks in the flush that draws it departing, a dialog nested in another
 *   one included, before any of their portals leave, and the new layout draws on the next frame.
 *   Focus then moves as above. A dialog opened after that keeps its state, whether or not a Sheet
 *   opened. A dialog drawn only in a SkeletonReveal's skeleton or leaving content asks nothing, as
 *   it never opened there. Popovers and menus close as focus leaves them.
 * - Top layer: the Sheet's, as Fuse's Sheet for Effect UI draws it.
 * - Strings: the Sheet's corner close button is named by `closeLabel`, else by the `close` string
 *   in `locale`, else in the nearest `LocaleProvider`'s locale, else in `en-US`.
 *
 * **Decided differences from React Fuse**
 *
 * - The detail is a `detail(options, content)` part rather than an element: the pane and the Sheet
 *   draw different elements, so the options carry the detail's `aria-label`, `class` and the
 *   Sheet's `size`, `showCloseButton` and `closeLabel`, and `content` gets the `title` and `close`
 *   for the layout drawn.
 * - No `container`: the Sheet's portal stays where the detail is drawn, as Fuse's Sheet for Effect
 *   UI decides, so the Sheet takes its theme from its own ancestors.
 * - No `ref` or `render`: the parts take the consumer's builders.
 * - The Sheet's events carry their reasons, where React Fuse's `onOpenChange` gets only a boolean.
 * - `onEmit` takes one handler for each event, not a single callback.
 */
import type * as Html from "effect/ui/html/Html";
import * as View from "effect/ui/View";

import { listDetailVariants } from "@elmeragroup/fuse-core/components/list-detail/list-detail-variants";
import {
  overlaySizeVariants,
  overlayTitleClass,
} from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { listenerMount } from "./internal/element-mount";
import { DETAIL_MARK, LIST_MARK, ListDetailEvents, ListDetailLayout } from "./internal/list-detail-layout";
import type { ListDetailLayoutName, ListDetailSplit } from "./internal/list-detail-layout";
import { cornerCloseButton } from "./internal/overlay-close";
import { OverlayExclusion } from "./internal/overlay-exclusion";
import { scrollStop } from "./internal/scroll-stop";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";
import { Sheet } from "./sheet";
import type { SheetSize } from "./sheet";

/**
 * The pane's keyboard stop: `tabindex="0"` while the pane's content overflows, and the `-1` the
 * pane takes focus from script with otherwise, as React Fuse's pane.
 */
const PaneScrollStop = listenerMount("Fuse.ListDetail.PaneScrollStop", scrollStop("-1"));

export { ListDetailCloseReason, ListDetailEvents } from "./internal/list-detail-layout";
export type { ListDetailLayoutName, ListDetailSplit } from "./internal/list-detail-layout";

const styles = listDetailVariants();

type Heading = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

/**
 * What the detail's `content` gets: the layout drawn, and the title and close for it.
 *
 * @template Msg - The message the view sends.
 */
export type ListDetailDetailParts<Msg> = {
  /** Where the detail shows: `split` in the pane, `overlay` in the Sheet. */
  readonly layout: ListDetailLayoutName;
  /**
   * The consumer's heading, drawn as the detail's title. It names the pane beside the list and the
   * Sheet's dialog below the breakpoint.
   */
  readonly title: <R = never, T extends Heading = Heading>(
    element: TagBuilder<Msg, R, T>
  ) => TagBuilder<Msg, R, T>;
  /**
   * The consumer's `h.button`, drawn as the control that closes the Sheet, or `undefined` beside
   * the list, where there is no Sheet to close. A detail can keep it in its header in both layouts.
   */
  readonly close: <R = never>(
    element: TagBuilder<Msg, R, "button">
  ) => TagBuilder<Msg, R, "button"> | undefined;
};

/** What `detail` takes besides its content. */
export type ListDetailDetailOptions = {
  /**
   * The pane's or the dialog's name while no `title` is drawn, such as while nothing is selected.
   */
  readonly "aria-label"?: string | undefined;
  /** Classes for the pane, or for the Sheet's panel, merged after the recipe's. */
  readonly class?: string | undefined;
  /** The Sheet's maximum width, as on Sheet's `panel`. It applies only while the detail is a Sheet. */
  readonly size?: SheetSize | undefined;
  /** Whether the Sheet draws its corner close button, `true` when left out. Sheet only. */
  readonly showCloseButton?: boolean | undefined;
  /** The Sheet's corner close button's name, over every locale's. Sheet only. */
  readonly closeLabel?: string | undefined;
};

/**
 * The parts a ListDetail gives its `view`.
 *
 * @template Msg - The message the view sends.
 */
export type ListDetailParts<Msg> = {
  /** Where the detail shows: `split` in the pane beside the list, `overlay` in the Sheet. */
  readonly layout: ListDetailLayoutName;
  /** The consumer's `h.div`, drawn as the root: the size container the breakpoint measures. */
  readonly root: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /**
   * The consumer's `h.div`, drawn as the list column. It takes the width the pane leaves, and
   * records the item that last held focus, where a Sheet the root opened on narrowing returns it.
   */
  readonly list: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /**
   * The open item's detail: a complementary `<aside>` beside the list, and the Sheet's panel below
   * the breakpoint. `content` draws it from the detail's parts. The pane shows at every width from
   * the breakpoint, so draw an empty state while nothing is selected. The content is drawn anew on
   * a change of layout, so keep a draft in the model.
   */
  readonly detail: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: ListDetailDetailOptions,
    content: (detail: ListDetailDetailParts<Msg>) => C
  ) => View.Input<Msg, View.Requirements<C[number]>>;
};

/** What `ListDetail` takes. */
export type ListDetailOptions<Msg, RV> = {
  /** The child's key among its siblings. */
  readonly key?: string | undefined;
  readonly props: {
    /**
     * Whether the detail Sheet is open. The model holds the selected item, and `open` says only
     * whether its Sheet is open. From the breakpoint the pane shows the item instead, so the root
     * answers an `open` there with `RequestedClose` and the reason `pane`.
     */
    readonly open: boolean;
    /** The root width from which the detail is a pane beside the list, `4xl` when left out. */
    readonly split?: ListDetailSplit | undefined;
  };
  /**
   * One handler for each event, as a kit component's `onEmit` takes them. A handler returns the
   * consumer's message, or `undefined` to ignore the event.
   */
  readonly onEmit: {
    readonly RequestedOpen: (event: Extract<ListDetailEvents, { _tag: "RequestedOpen" }>) => Msg | undefined;
    readonly RequestedClose: (
      event: Extract<ListDetailEvents, { _tag: "RequestedClose" }>
    ) => Msg | undefined;
  };
  /** The locale the Sheet's close button is named in, over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
  readonly view: (parts: ListDetailParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Fuse's ListDetail. It returns the call of its headless layout component, whose events are the
 * consumer's to store.
 *
 * @template Msg - The message the view sends.
 * @template RV - What the view requires.
 * @param h - The consumer's view helper.
 * @param options - `open` and `split`, the event handlers, the Sheet's locale and a `view` over the
 *   parts.
 * @returns The layout component's call.
 */
export const ListDetail = <Msg, RV = never>(h: Html.H<Msg>, options: ListDetailOptions<Msg, RV>) => {
  const { key, props, onEmit, locale, view } = options;
  const split = props.split ?? "4xl";
  return ListDetailLayout(h, {
    key,
    props: { open: props.open, split },
    onEmit,
    view: (state) => {
      const slots = listDetailVariants({ split, settled: state.settled });
      // The detail in a scope that, while it departs on a change of layout, closes the dialogs the
      // consumer's model still holds open in it.
      const scoped = <R>(detail: View.Content<Msg, R>) =>
        OverlayExclusion(h, {
          key: "list-detail-content",
          props: { excluded: false, dismissing: state.departing },
          view: () => detail,
        });
      const pane = <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
        options: ListDetailDetailOptions,
        content: (detail: ListDetailDetailParts<Msg>) => C
      ) => {
        // Set as `content` draws the title, read as the pane is built, as the kit's Dialog names
        // its popup.
        let titleId: string | undefined;
        const children = content({
          layout: "split",
          title: (element) => {
            const own = element.elementAttrs.id;
            titleId = own === undefined || own === "" ? state.titleId : own;
            return styled(element, overlayTitleClass, { "data-slot": "list-detail-title" }).attr(
              "id",
              titleId
            );
          },
          close: () => undefined,
        });
        // The ring shows where a change of layout moved focus. The pane takes focus from script, and
        // from the keyboard only while it overflows.
        return scoped(
          state
            .pane(
              styled(h.aside.attr("class", options.class), cn(slots.pane(), selfFocusRingClass), {
                "data-slot": "list-detail-detail",
                "data-layout": "split",
                [DETAIL_MARK]: state.id,
                tabindex: "-1",
              }).onMount(PaneScrollStop())
            )
            .attr("aria-label", options["aria-label"])
            .forward((node) => node.attr("aria-labelledby", titleId))
            .children(...children)
        );
      };
      const sheet = <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
        options: ListDetailDetailOptions,
        content: (detail: ListDetailDetailParts<Msg>) => C
      ) =>
        Sheet(h, {
          key: "list-detail-sheet",
          // A Sheet the root opened on narrowing returns focus to the list, which the layout's
          // mount does; one the user opened returns it as a Sheet does. A Sheet that departs for
          // the pane returns none, so the pane takes focus unless the user moved it meanwhile.
          props: { open: props.open, finalFocus: !state.opened && !state.departing },
          locale,
          onEmit: {
            RequestedOpen: () => undefined,
            RequestedClose: ({ reason }) =>
              onEmit.RequestedClose(ListDetailEvents.RequestedClose({ reason })),
            Settled: () => undefined,
            Snapped: () => undefined,
          },
          view: (parts) => {
            const children = content({
              layout: "overlay",
              title: (element) => parts.title(element).attr("data-slot", "list-detail-title"),
              close: (element) => parts.close(element),
            });
            const closeButton =
              options.showCloseButton === false
                ? undefined
                : cornerCloseButton(h, parts.close, {
                    slot: "sheet-close",
                    key: "sheet-close-label",
                    closeLabel: options.closeLabel,
                    locale,
                  });
            // The kit's portal is absent while the Sheet is closed; an empty text stands in for it.
            return (
              parts.portal(h.div)?.children(
                parts.backdrop(h.div),
                parts.viewport(h.div).children(
                  parts
                    .popup(
                      h.div.class(
                        cn(
                          options.size === undefined
                            ? undefined
                            : overlaySizeVariants({ size: options.size }),
                          options.class
                        )
                      )
                    )
                    .attrs({
                      "data-slot": "list-detail-detail",
                      "data-layout": "overlay",
                      [DETAIL_MARK]: state.id,
                    })
                    .attr("aria-label", options["aria-label"])
                    .children(scoped(parts.content(h.div).children(...children, closeButton)))
                )
              ) ?? View.text("")
            );
          },
        });
      return view({
        layout: state.layout,
        root: (element) =>
          state
            .root(styled(element, styles.root(), { "data-slot": "list-detail", "data-layout": state.layout }))
            .forward((node) =>
              node.children(state.probe(h.span.attr("aria-hidden", "true").class(slots.probe())))
            ),
        list: (element) =>
          styled(element, styles.list(), { "data-slot": "list-detail-list", [LIST_MARK]: state.id }),
        detail: (options, content) =>
          state.layout === "split" ? pane(options, content) : sheet(options, content),
      });
    },
  });
};
