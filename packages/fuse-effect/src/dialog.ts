/**
 * Fuse's Dialog for Effect UI: the kit's `Dialog`, drawn from Fuse's dialog and overlay recipes,
 * with Fuse's corner close button named in the active locale.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component. Its `content` part draws the portal, the scrim, the popup and
 *   the corner close button at once, as React Fuse's `Dialog.Content` does, from the same `portal`,
 *   `backdrop`, `popup` and `close` parts the view gets, so a dialog the view composes from them
 *   draws the same markup.
 * - Parts: `dialog-trigger`, `dialog-portal`, `dialog-overlay`, `dialog-content`, `dialog-header`,
 *   `dialog-footer`, `dialog-title`, `dialog-description` and `dialog-close`, as React Fuse writes
 *   them. The kit's parts keep their names and signatures. `backdrop` also takes `backdropBlur` and
 *   `popup` takes `size`, which React Fuse's `Dialog.Content` takes. React Fuse has no popup part of
 *   its own.
 * - Footer: `footer` is React Fuse's `Dialog.Footer`. With `showCloseButton`, it draws an outline
 *   Button after the consumer's children, on the kit's `close` part, as React Fuse draws a
 *   `Dialog.Close` there. The corner close button and the footer close button can both show.
 * - Top layer: the kit's portal is a manual popover in the top layer, so a transformed or clipping
 *   ancestor does not confine the popup. That needs the Popover API, which sets this package's
 *   browser floor at Chrome 114, Safari 17 and Firefox 128. Without it the kit draws the popup in
 *   place.
 * - Modality: the kit makes the page outside inert and marks the popup `aria-modal`; Base UI hides
 *   the rest of the page with `aria-hidden`. Only a modal dialog draws the scrim: with
 *   `modal: false`, with `modal: "trap-focus"` and in place (`topLayer: false`) the kit leaves the
 *   page clickable, and this Dialog draws no scrim over it, a decided difference: React Fuse draws
 *   its scrim in every mode, and the scrim takes the presses of a non-modal dialog's page. Base UI draws focus guards; the kit keeps Tab inside
 *   without them. Focus moves into the popup on open and returns to the trigger on close, as in
 *   React Fuse.
 * - Opening focus: Fuse scrolls the control into view when the kit focuses it without scrolling.
 * - Forms: the portal stays where the dialog is drawn, so a dialog drawn inside a `<form>` belongs
 *   to it, and Enter in a dialog field submits that form. React Fuse moves the popup to the end of
 *   its theme scope.
 * - Moved content: inside a ListDetail's detail, a dialog the consumer's model holds open when the
 *   layout changes sends `RequestedClose` with the reason `focus-out`, the nearest in the kit's
 *   closed set, while the old detail is still drawn, as React Fuse's uncontrolled dialog closes with
 *   the Sheet or the pane it was in. A consumer that ignores it keeps the dialog open in the new
 *   layout.
 * - Strings: the corner close button's name and the footer close button's text are each its own
 *   `closeLabel` when given, else the `close` string in the `locale` option, else in the nearest
 *   `LocaleProvider`'s locale, else in `en-US`.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type { Dialog as KitDialog } from "effect/ui/kit";
import * as View from "effect/ui/View";

import type { dialogContentVariants } from "@elmeragroup/fuse-core/components/dialog/dialog-variants";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { Button } from "./button";
import { dialogFooter, DialogFrame } from "./internal/dialog-parts";
import { failureBoundary } from "./internal/failure-boundary";
import { OpeningFocus } from "./internal/opening-focus";
import { cornerCloseButton, footerCloseButton } from "./internal/overlay-close";
import { forwardLast } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

type KitDialogParts = Component.Headless.Parts<typeof KitDialog>;

/** The popup width Fuse's Dialog takes, `sm` to `10xl`. */
export type DialogSize = NonNullable<Parameters<typeof dialogContentVariants>[0]>["size"];

/** What the `backdrop` part draws besides the kit's scrim. */
export type DialogBackdropOptions = {
  /** Whether the scrim blurs what it covers. `true` when left out. */
  readonly backdropBlur?: boolean | undefined;
};

/** What the `popup` part draws besides the kit's popup. */
export type DialogPopupOptions = {
  /** The popup's maximum width, `md` when left out. */
  readonly size?: DialogSize | undefined;
};

/** What `content` draws around the children: the popup's classes, width, scrim and close button. */
export type DialogContentOptions = DialogBackdropOptions &
  DialogPopupOptions & {
    /** Classes for the popup, merged after its recipe, so a conflicting one wins. */
    readonly class?: string | undefined;
    /** Whether the popup draws its corner close button. `true` when left out. */
    readonly showCloseButton?: boolean | undefined;
    /** The close button's accessible name, which wins over every locale's. */
    readonly closeLabel?: string | undefined;
  };

/** What the `footer` part draws besides the consumer's children. */
export type DialogFooterOptions = {
  /**
   * Whether the footer draws an outline close button after its children. It is separate from the
   * corner close button that `content` draws.
   */
  readonly showCloseButton?: boolean | undefined;
  /** The footer close button's text, which wins over every locale's. */
  readonly closeLabel?: string | undefined;
};

/**
 * The parts a Fuse dialog gives its `view`: the kit dialog's state and its parts, under the kit's
 * names and signatures, drawn from Fuse's dialog recipes, `header`, `footer`, and `content`, which
 * draws the portal, scrim, popup and close button at once from those same parts.
 *
 * @template Msg - The message the dialog's view sends.
 */
export type DialogParts<Msg> = Omit<
  KitDialogParts,
  "trigger" | "portal" | "backdrop" | "popup" | "title" | "description" | "close"
> & {
  /** The consumer's `h.button`, drawn as the trigger with Fuse's focus ring. */
  readonly trigger: KitDialogParts["trigger"];
  /**
   * The consumer's `h.div`, drawn as the portal, or `undefined` while the dialog is closed. Inside a
   * SkeletonReveal's ghost or leaving content it is always `undefined`.
   */
  readonly portal: KitDialogParts["portal"];
  /**
   * The consumer's `h.div`, drawn as the scrim on the overlay layer, or `undefined` while the kit
   * draws none. Draw it only for a modal dialog in the top layer, as `content` does.
   */
  readonly backdrop: (<B extends View.PartTarget<"div">>(
    element: B,
    options?: DialogBackdropOptions
  ) => ReturnType<B["attr"]> | undefined) &
    Pick<KitDialogParts["backdrop"], "~R">;
  /** The consumer's `h.div`, drawn as the popup at the width `size` names. */
  readonly popup: (<B extends View.PartTarget<"div">>(
    element: B,
    options?: DialogPopupOptions
  ) => ReturnType<B["attr"]>) &
    Pick<KitDialogParts["popup"], "~R">;
  /** The consumer's heading, drawn as the title that names the popup. */
  readonly title: KitDialogParts["title"];
  /** The consumer's `h.p`, drawn as the description. */
  readonly description: KitDialogParts["description"];
  /**
   * The consumer's `h.button`, drawn as a close button with Fuse's focus ring. It writes
   * `data-slot="dialog-close"` only when the element names no slot of its own.
   */
  readonly close: KitDialogParts["close"];
  /** The consumer's `h.div`, drawn as the header that stacks the title and description. */
  readonly header: <B extends View.PartTarget<"div">>(element: B) => ReturnType<B["attr"]>;
  // A method, so its parameter is checked bivariantly and `DialogParts` stays assignable to a wider
  // message's parts, as it was before the part existed.
  /**
   * The consumer's `h.div`, drawn as the footer that holds the dialog's actions, stacked on narrow
   * screens and in a row at the popup's end from `sm`. With `showCloseButton`, the close button
   * follows the consumer's children and closes the dialog as the `close` part does. Several footers
   * can each show it. Without `closeLabel` or the dialog's `locale`, the close button's text reads
   * the nearest `LocaleProvider` through a reader the footer gets when a parent takes it as a child.
   * Pass the `footer(...)` result to each parent that draws it, and do not place one parent that
   * already holds the footer in two places.
   */
  footer<R = never>(
    element: TagBuilder<Msg, R, "div">,
    options?: DialogFooterOptions
  ): TagBuilder<Msg, R, "div">;
  /**
   * The portal, the scrim and the popup around `body`, with the corner close button after it, or
   * `undefined` while the dialog is closed. The kit's portal stays where the dialog is drawn, so a
   * field in a dialog drawn inside a `<form>` belongs to that form, and Enter in it submits the form.
   */
  readonly content: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: DialogContentOptions,
    ...body: C
  ) => TagBuilder<Msg, View.Requirements<C[number]>, "div"> | undefined;
};

/**
 * Fuse's Dialog drawn on the kit's dialog. It returns the kit call inside the overlay exclusion
 * reader, which redraws the dialog whole when the scope it is drawn in starts or stops excluding.
 *
 * @template Msg - The message the dialog's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, the locale the close button is named in, and a `view` over
 *   the styled parts.
 * @returns The exclusion reader around the kit dialog.
 */
export const Dialog = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<Parameters<typeof KitDialog<Msg, RV, RF>>[1], "view"> & {
    /** The locale the default close button is named in, over the nearest `LocaleProvider`'s. */
    readonly locale?: SupportedLocale | undefined;
    readonly view: (parts: DialogParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { locale, view, ...kit } = options;
  // Only a modal dialog makes the page inert; `modal: "trap-focus"`, `modal: false` and a dialog in
  // place (`topLayer: false`, never modal) leave it clickable, so they draw no scrim over it. The
  // condition is the kit's own (`internal/modal.ts`, `modalOf`).
  const scrim = kit.props.topLayer !== false && (kit.props.modal ?? true) === true;
  return DialogFrame<Msg, RV | NoInfer<RF>, RF>(h, {
    ...kit,
    view: (parts) =>
      OpeningFocus(h, {
        ...failureBoundary(kit),
        view: (focus) => {
          // A footer close's text reader, drawn only when the text comes from the nearest
          // `LocaleProvider`, needs a key unique among this view's children. The count advances in
          // the hook that draws each closing footer, once for every footer built, even when one
          // `footer(...)` builder is keyed twice, and only a reader uses the number. It is declared
          // in each call of this view, so it starts at 0 in every render. A footer drawn before
          // another, or a hook that runs again, shifts a later number, which remounts only that
          // reader's text: the button around it keeps its own key within its footer.
          let footerCloses = 0;
          const popup = View.wrapPart(
            parts.popup,
            <B extends View.PartTarget<"div">>(
              element: B,
              options?: DialogPopupOptions
            ): ReturnType<B["attr"]> => {
              const drawn = parts.popup(element, options);
              return parts.open && kit.props.initialFocus !== false ? focus.root(drawn) : drawn;
            }
          );
          return view({
            ...parts,
            popup,
            footer: (element, { showCloseButton = false, closeLabel }: DialogFooterOptions = {}) => {
              const footer = dialogFooter(element);
              if (!showCloseButton) return footer;
              // The button is drawn on the kit's close part in this render, keyed within its footer
              // so it keeps its node, and its focus, whatever the consumer draws around it. The key
              // derives from this instance's path, so a key the consumer writes on a child of the
              // footer does not match it.
              const button = Button(h, {
                element: parts.close(h.button.attr("data-slot", "button").key(h.id("dialog-footer-close"))),
                variant: "outline",
              });
              // The close button follows every child the consumer gives the footer, its own
              // `forward` hooks' included, as React Fuse's follows `children`.
              return forwardLast(footer, (node) => {
                footerCloses += 1;
                const close = footerCloseButton(h, button, {
                  key: `dialog-footer-close-label-${String(footerCloses)}`,
                  closeLabel,
                  locale,
                });
                return node.children(close);
              });
            },
            content: (contentOptions, ...body) =>
              parts.portal(h.div)?.children(
                scrim ? parts.backdrop(h.div, contentOptions) : undefined,
                popup(h.div.class(contentOptions.class), contentOptions).children(
                  ...body,
                  contentOptions.showCloseButton === false
                    ? undefined
                    : cornerCloseButton(h, parts.close, {
                        slot: "dialog-close",
                        key: "dialog-close-label",
                        closeLabel: contentOptions.closeLabel,
                        locale,
                      })
                )
              ),
          });
        },
      }),
  });
};
