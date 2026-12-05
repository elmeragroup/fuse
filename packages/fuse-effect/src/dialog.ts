/**
 * Fuse's Dialog for Effect UI: the kit's `Dialog`, drawn from Fuse's dialog and overlay recipes,
 * with Fuse's corner close button named in the active locale.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component. Its `content` part draws the portal, the scrim, the popup and
 *   the corner close button at once, as React Fuse's `Dialog.Content` does.
 * - Parts: `dialog-trigger`, `dialog-portal`, `dialog-overlay`, `dialog-content`, `dialog-header`,
 *   `dialog-title`, `dialog-description` and `dialog-close`, as React Fuse writes them.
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
 * - Forms: the portal stays where the dialog is drawn, so a dialog drawn inside a `<form>` belongs
 *   to it, and Enter in a dialog field submits that form. React Fuse moves the popup to the end of
 *   its theme scope.
 * - Moved content: inside a ListDetail's detail, a dialog the consumer's model holds open when the
 *   layout changes sends `RequestedClose` with the reason `focus-out`, the nearest in the kit's
 *   closed set, while the old detail is still drawn, as React Fuse's uncontrolled dialog closes with
 *   the Sheet or the pane it was in. A consumer that ignores it keeps the dialog open in the new
 *   layout.
 * - Strings: the close button's name is `closeLabel` when given, else the `close` string in the
 *   `locale` option, else in the nearest `LocaleProvider`'s locale, else in `en-US`.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { DialogEvents, Dialog as KitDialog } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import {
  dialogContentVariants,
  dialogVariants,
} from "@elmeragroup/fuse-core/components/dialog/dialog-variants";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { cornerCloseButton } from "./internal/overlay-close";
import {
  dismissedOverlay,
  excludedPortal,
  makeOverlayExclusionReader,
  OverlayDismissal,
} from "./internal/overlay-exclusion";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const OverlayExclusionReader = makeOverlayExclusionReader("Dialog");

type Heading = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

type KitDialogParts = Component.Headless.Parts<typeof KitDialog>;

/** The popup width Fuse's Dialog takes, `sm` to `10xl`. */
export type DialogSize = NonNullable<Parameters<typeof dialogContentVariants>[0]>["size"];

/** What `content` draws around the children: the popup's classes, width, scrim and close button. */
export type DialogContentOptions = {
  /** Classes for the popup, merged after its recipe, so a conflicting one wins. */
  readonly class?: string | undefined;
  /** The popup's maximum width, `md` when left out. */
  readonly size?: DialogSize | undefined;
  /** Whether the scrim blurs what it covers. `true` when left out. */
  readonly backdropBlur?: boolean | undefined;
  /** Whether the popup draws its corner close button. `true` when left out. */
  readonly showCloseButton?: boolean | undefined;
  /** The close button's accessible name, which wins over every locale's. */
  readonly closeLabel?: string | undefined;
};

/**
 * The parts a Fuse dialog gives its `view`: the kit dialog's state and its parts drawn from Fuse's
 * dialog recipes, and `content`, which draws the portal, scrim, popup and close button at once.
 *
 * @template Msg - The message the dialog's view sends.
 */
export type DialogParts<Msg> = Omit<KitDialogParts, "trigger" | "title" | "description" | "close"> & {
  /** The consumer's `h.button`, drawn as the trigger with Fuse's focus ring. */
  readonly trigger: <R = never>(element: TagBuilder<Msg, R, "button">) => TagBuilder<Msg, R, "button">;
  /** The consumer's heading, drawn as the title that names the popup. */
  readonly title: <R = never, T extends Heading = Heading>(
    element: TagBuilder<Msg, R, T>
  ) => TagBuilder<Msg, R, T>;
  /** The consumer's `h.p`, drawn as the description. */
  readonly description: <R = never>(element: TagBuilder<Msg, R, "p">) => TagBuilder<Msg, R, "p">;
  /** The consumer's `h.button`, drawn as a close button with Fuse's focus ring. */
  readonly close: <R = never>(element: TagBuilder<Msg, R, "button">) => TagBuilder<Msg, R, "button">;
  /** The consumer's `h.div`, drawn as the header that stacks the title and description. */
  readonly header: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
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
 * Fuse's Dialog drawn on the kit's dialog. It returns the kit call's own result.
 *
 * @template Msg - The message the dialog's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, the locale the close button is named in, and a `view` over
 *   the styled parts.
 * @returns The kit dialog.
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
  const slots = dialogVariants();
  return KitDialog<Msg, RV, RF>(h, {
    ...kit,
    // Inside a SkeletonReveal's ghost or leaving content the dialog draws no portal, so it opens no
    // popup, moves no focus and leaves the page as it is.
    view: (dialog) =>
      OverlayExclusionReader(h, {
        view: (scope) => {
          // A dialog open where its content moves asks to close and keeps its portal until the
          // departing content leaves, so a dialog nested in it is still mounted to ask too.
          const excluded = scope.excluded;
          return OverlayDismissal(h, {
            key: "dialog-dismissal",
            props: { open: kit.props.open, dismissing: scope.dismissing },
            onEmit: {
              Dismissed: () =>
                dismissedOverlay(kit.onEmit, DialogEvents.RequestedClose({ reason: "focus-out" })),
            },
            view: () =>
              view({
                ...dialog,
                portal: excluded ? excludedPortal : dialog.portal,
                trigger: (element) =>
                  dialog.trigger(
                    styled(element.attrs({ "data-slot": "dialog-trigger" }), selfFocusRingClass)
                  ),
                title: (element) =>
                  dialog.title(styled(element.attrs({ "data-slot": "dialog-title" }), slots.title())),
                description: (element) =>
                  dialog.description(
                    styled(element.attrs({ "data-slot": "dialog-description" }), slots.description())
                  ),
                close: (element) =>
                  dialog.close(styled(element.attrs({ "data-slot": "dialog-close" }), selfFocusRingClass)),
                header: (element) => styled(element.attrs({ "data-slot": "dialog-header" }), slots.header()),
                content: (contentOptions, ...body) => {
                  if (excluded) return undefined;
                  const backdropBlur = contentOptions.backdropBlur ?? true;
                  const closeButton =
                    contentOptions.showCloseButton === false
                      ? undefined
                      : cornerCloseButton(h, dialog.close, {
                          slot: "dialog-close",
                          key: "dialog-close-label",
                          closeLabel: contentOptions.closeLabel,
                          locale,
                        });
                  return dialog.portal(h.div.attrs({ "data-slot": "dialog-portal" }))?.children(
                    // Only a modal dialog makes the page inert; `modal: "trap-focus"`, `modal: false` and a
                    // dialog in place (`topLayer: false`, never modal) leave it clickable, so they draw no
                    // scrim over it. The condition is the kit's own (`internal/modal.ts`, `modalOf`).
                    kit.props.topLayer === false || (kit.props.modal ?? true) !== true
                      ? undefined
                      : dialog.backdrop(
                          styled(
                            h.div.attrs({ "data-slot": "dialog-overlay" }),
                            dialogVariants({ backdropBlur }).overlay()
                          )
                        ),
                    dialog
                      .popup(
                        styled(
                          h.div.attrs({ "data-slot": "dialog-content" }).class(contentOptions.class),
                          dialogContentVariants({ size: contentOptions.size ?? "md" })
                        )
                      )
                      .children(...body, closeButton)
                  );
                },
              }),
          });
        },
      }),
  });
};
