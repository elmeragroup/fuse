import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { DialogEvents, Dialog as KitDialog } from "effect/ui/kit";
import * as View from "effect/ui/View";

import {
  dialogContentVariants,
  dialogVariants,
} from "@elmeragroup/fuse-core/components/dialog/dialog-variants";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import type { DialogBackdropOptions, DialogParts, DialogPopupOptions } from "../dialog";
import {
  dismissedOverlay,
  excludedPortal,
  makeOverlayExclusionReader,
  OverlayDismissal,
} from "./overlay-exclusion";
import { attributed, styled } from "./styled";

const OverlayExclusionReader = makeOverlayExclusionReader("DialogParts");

type Heading = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

type KitDialogParts = Component.Headless.Parts<typeof KitDialog>;

/** The kit dialog's parts as Fuse draws them, which Dialog and AlertDialog both hand their `view`. */
export type StyledDialogParts = Omit<DialogParts<never>, "header" | "footer" | "content">;

const slots = dialogVariants();

/**
 * Draws the consumer's builder as the dialog's footer, from the dialog recipe's footer slot. Dialog's
 * `footer` part and AlertDialog's `content` both draw their footer with it.
 *
 * @param element - The consumer's builder.
 * @returns The builder with the footer's class and `data-slot`.
 */
export const dialogFooter = <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> =>
  styled(element, slots.footer(), { "data-slot": "dialog-footer" });

/** A popup drawn from another recipe than the dialog's, such as CommandDialog's palette. */
export type DialogPopupLook = {
  /** The popup's classes, in place of the dialog content recipe's. */
  readonly class: string;
  /** The popup's `data-slot`, in place of `dialog-content`. */
  readonly slot: string;
};

/** How `decoratedDialogParts` draws the parts. */
export type DialogPartsOptions = {
  /** Whether the scope the dialog is drawn in excludes overlays. */
  readonly excluded: boolean;
  /** The trigger's `data-slot`. */
  readonly triggerSlot: string;
  /** The popup's look, the dialog content recipe's when left out. */
  readonly popup?: DialogPopupLook | undefined;
};

/**
 * Draws each of the kit dialog's parts from Fuse's dialog recipes, once, under the kit's names and
 * signatures. A dialog's `content` composes these same parts, so a view that draws them itself gets
 * the markup `content` draws. Inside an excluded scope the portal draws nothing.
 *
 * @param dialog - The kit dialog's parts, with AlertDialog's guarded popup in place of the kit's.
 * @param options - Whether the scope excludes overlays, the trigger's `data-slot` and the popup's look.
 * @returns The decorated parts, with the kit's state and its other parts as they came.
 */
export const decoratedDialogParts = (
  dialog: KitDialogParts,
  options: DialogPartsOptions
): StyledDialogParts => ({
  ...dialog,
  trigger: View.wrapPart(
    dialog.trigger,
    <B extends View.PartTarget<"button">>(element: B): ReturnType<B["attr"]> =>
      dialog.trigger(styled(element, selfFocusRingClass, { "data-slot": options.triggerSlot }))
  ),
  portal: options.excluded
    ? View.wrapPart(dialog.portal, excludedPortal)
    : View.wrapPart(
        dialog.portal,
        <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> | undefined =>
          dialog.portal(attributed(element, { "data-slot": "dialog-portal" }))
      ),
  backdrop: View.wrapPart(
    dialog.backdrop,
    <B extends View.PartTarget<"div">>(
      element: B,
      { backdropBlur = true }: DialogBackdropOptions = {}
    ): ReturnType<B["attr"]> | undefined =>
      dialog.backdrop(
        styled(element, dialogVariants({ backdropBlur }).overlay(), { "data-slot": "dialog-overlay" })
      )
  ),
  popup: View.wrapPart(
    dialog.popup,
    <B extends View.PartTarget<"div">>(
      element: B,
      { size = "md" }: DialogPopupOptions = {}
    ): ReturnType<B["attr"]> =>
      dialog.popup(
        options.popup === undefined
          ? styled(element, dialogContentVariants({ size }), { "data-slot": "dialog-content" })
          : styled(element, options.popup.class, { "data-slot": options.popup.slot })
      )
  ),
  title: View.wrapPart(
    dialog.title,
    <B extends View.PartTarget<Heading>>(element: B): ReturnType<B["attr"]> =>
      dialog.title(styled(element, slots.title(), { "data-slot": "dialog-title" }))
  ),
  description: View.wrapPart(
    dialog.description,
    <B extends View.PartTarget<"p">>(element: B): ReturnType<B["attr"]> =>
      dialog.description(styled(element, slots.description(), { "data-slot": "dialog-description" }))
  ),
  // The slot is a default, so a close drawn as Fuse's Button that names itself, as AlertDialog's
  // Cancel is a `button` part as in React Fuse, keeps its own.
  close: View.wrapPart(
    dialog.close,
    <B extends View.PartTarget<"button">>(element: B): ReturnType<B["attr"]> =>
      dialog.close(styled(element, selfFocusRingClass, {}, { defaultSlot: "dialog-close" }))
  ),
});

/**
 * The Fuse dialog's frame: the kit's `Dialog` inside the overlay exclusion reader and the
 * dismissal, whose view gets the decorated parts and `header`. Both sit around the kit's call, so
 * a scope that starts or stops excluding redraws the dialog whole, and the kit's parts belong to one
 * render of its view.
 *
 * @template Msg - The message the dialog's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, the trigger's slot and the popup's look, and a `view` over
 *   the decorated parts.
 * @returns The exclusion reader around the kit dialog.
 */
export const DialogFrame = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<Parameters<typeof KitDialog<Msg, RV, RF>>[1], "view"> & {
    /** The trigger's `data-slot`, `dialog-trigger` when left out. */
    readonly triggerSlot?: string | undefined;
    /** The popup's look, the dialog content recipe's when left out. */
    readonly popup?: DialogPopupLook | undefined;
    readonly view: (parts: Omit<DialogParts<Msg>, "footer" | "content">) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { view, triggerSlot = "dialog-trigger", popup, ...kit } = options;
  // Inside a SkeletonReveal's ghost or leaving content the dialog draws no portal, so it opens no
  // popup, moves no focus and leaves the page as it is.
  return OverlayExclusionReader(h, {
    key: kit.key,
    view: (scope) =>
      // A dialog open where its content moves asks to close through `OverlayDismissal`, in the same
      // loop as every other overlay in that content, a dialog nested in it included.
      OverlayDismissal(h, {
        key: "dialog-dismissal",
        props: { open: kit.props.open },
        onEmit: {
          Dismissed: () => dismissedOverlay(kit.onEmit, DialogEvents.RequestedClose({ reason: "focus-out" })),
        },
        view: () =>
          KitDialog<Msg, RV, RF>(h, {
            ...kit,
            view: (dialog) =>
              view({
                ...decoratedDialogParts(dialog, { excluded: scope.excluded, triggerSlot, popup }),
                header: (element) => styled(element, slots.header(), { "data-slot": "dialog-header" }),
              }),
          }),
      }),
  });
};
