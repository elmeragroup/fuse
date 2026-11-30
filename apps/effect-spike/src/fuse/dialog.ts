// @effect-diagnostics experimentalApiUsage:off -- @effect/ui and @effect/ui-kit mark every export experimental, and this spike exists to try them
import { Dialog } from "@effect/ui-kit";
import type * as Component from "@effect/ui/Component";
import type { Html } from "@effect/ui/html";
import type * as View from "@effect/ui/View";

import {
  buttonVariants,
  cn,
  dialogContentVariants,
  dialogVariants,
  focusRing,
  overlayCornerCloseClass,
} from "@elmeragroup/fuse/recipe-catalog";

import { closeLabel } from "./close-label";
import type { FuseLocale } from "./close-label";
import { cross } from "./icons";
import { styled } from "./styled";
import type { TagBuilder } from "./styled";

type Heading = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

type KitDialogParts = Component.Headless.Parts<typeof Dialog>;

/** The popup width Fuse's Dialog takes, `sm` to `10xl`. */
export type FuseDialogSize = NonNullable<Parameters<typeof dialogContentVariants>[0]>["size"];

/** What `content` draws around the children: the popup's classes, width, scrim and close button. */
export type FuseDialogContentOptions = {
  /** Classes for the popup, merged after its recipe, so a conflicting one wins. */
  readonly class?: string | undefined;
  /** The popup's maximum width, `md` when left out. */
  readonly size?: FuseDialogSize | undefined;
  /** Whether the scrim blurs what it covers. `true` when left out. */
  readonly backdropBlur?: boolean | undefined;
  /** Whether the popup draws its corner close button. `true` when left out. */
  readonly showCloseButton?: boolean | undefined;
  /** The close button's accessible name, which wins over the locale's. */
  readonly closeLabel?: string | undefined;
};

/**
 * The parts a Fuse dialog gives its `view`: the kit dialog's state and its parts drawn from Fuse's
 * dialog recipes, and `content`, which draws the portal, scrim, popup and close button at once.
 *
 * @template Msg - The message the dialog's view sends.
 */
export type FuseDialogParts<Msg> = Omit<KitDialogParts, "trigger" | "title" | "description" | "close"> & {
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
    options: FuseDialogContentOptions,
    ...body: C
  ) => TagBuilder<Msg, View.Requirements<C[number]>, "div"> | undefined;
};

const selfFocusRing = focusRing({ target: "self" }).root();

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
export const FuseDialog = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<Parameters<typeof Dialog<Msg, RV, RF>>[1], "view"> & {
    /** The locale the default close button is named in. */
    readonly locale: FuseLocale;
    readonly view: (parts: FuseDialogParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { locale, view, ...kit } = options;
  const slots = dialogVariants();
  return Dialog<Msg, RV, RF>(h, {
    ...kit,
    view: (dialog) =>
      view({
        ...dialog,
        trigger: (element) =>
          dialog.trigger(styled(element.attr("data-slot", "dialog-trigger"), selfFocusRing)),
        title: (element) => dialog.title(styled(element.attr("data-slot", "dialog-title"), slots.title())),
        description: (element) =>
          dialog.description(styled(element.attr("data-slot", "dialog-description"), slots.description())),
        close: (element) => dialog.close(styled(element.attr("data-slot", "dialog-close"), selfFocusRing)),
        header: (element) => styled(element.attr("data-slot", "dialog-header"), slots.header()),
        content: (contentOptions, ...body) => {
          const backdropBlur = contentOptions.backdropBlur ?? true;
          const closeButton =
            contentOptions.showCloseButton === false
              ? undefined
              : dialog
                  .close(
                    styled(
                      h.button.attrs({
                        "data-slot": "dialog-close",
                        "data-size": "icon-sm",
                        "data-skeleton-part": "button",
                        "aria-label": contentOptions.closeLabel ?? closeLabel(locale),
                      }),
                      cn(
                        buttonVariants({ variant: "ghost", size: "icon-sm" }),
                        "hit-area-1",
                        overlayCornerCloseClass
                      )
                    )
                  )
                  .children(cross(h));
          return dialog
            .portal(h.div.attr("data-slot", "dialog-portal"))
            ?.children(
              dialog.backdrop(
                styled(h.div.attr("data-slot", "dialog-overlay"), dialogVariants({ backdropBlur }).overlay())
              ),
              dialog
                .popup(
                  styled(
                    h.div.attr("data-slot", "dialog-content").class(contentOptions.class),
                    dialogContentVariants({ size: contentOptions.size ?? "md" })
                  )
                )
                .children(...body, closeButton)
            );
        },
      }),
  });
};
