/**
 * Fuse's AlertDialog for Effect UI: the kit's `AlertDialog`, drawn from Fuse's dialog, overlay and
 * alert dialog recipes, with Cancel named in the active locale.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component, the kit's `Dialog` with `role="alertdialog"`, always modal
 *   and always in the top layer. A press outside the popup does not close it, as in Base UI's alert
 *   dialog. The consumer owns `open`. The `content` part draws what React Fuse's
 *   `AlertDialog.Content` draws: the portal, the scrim, the popup, the title with its icon, the
 *   description, Cancel and the action. The view also gets the kit's own parts.
 * - Parts: `alert-dialog-trigger`, then `dialog-portal`, `dialog-overlay`, `dialog-content`,
 *   `dialog-header`, `dialog-title`, `dialog-description` and `dialog-footer`, with Cancel and the
 *   action as `button` parts marked `data-dialog-action-type` `secondary` and `primary`, as React
 *   Fuse writes them. The popup has no corner close button, as in React Fuse.
 * - Top layer: the kit's portal is a manual popover in the top layer, as in Fuse's Dialog for
 *   Effect UI. The page outside is inert and the popup is `aria-modal`; Base UI hides the page
 *   with `aria-hidden` instead.
 * - Focus: on open it goes to Cancel for a `destructive` dialog and to the action for a `neutral`
 *   one, or to Cancel while `isActionDisabled` is set, as in React Fuse. The kit focuses the first
 *   element marked with its `initialFocus` part, so an element in the body marked that way wins, as
 *   React Fuse's `initialFocus` does. Tab stays inside, and focus returns to the trigger on close.
 * - Dismissal: Escape and Cancel send `RequestedClose`, with `escape-key` and `close-press`, except
 *   while `isPerformingAction` is set. A press outside, the scrim's included, sends nothing.
 * - Forms: the portal stays where the dialog is drawn, so a dialog drawn inside a `<form>` belongs
 *   to it. Cancel and the action are `type="button"` and submit nothing. The popup cancels each
 *   auto-repeat of a held Enter, so the Enter that submitted a form and opened the dialog cannot
 *   press Cancel or the action; a fresh press still does. The guard is on the `popup` part, so a
 *   dialog composed from `portal` and `popup` has it too. React Fuse moves the popup to the end of
 *   its theme scope.
 * - Strings: Cancel's text is `cancelLabel` when given, else the `cancel` string in the `locale`
 *   option, else in the nearest `LocaleProvider`'s locale, else in `en-US`.
 * - Moved content: inside a ListDetail's detail, an alert the consumer's model holds open when the
 *   layout changes sends `RequestedClose` with the reason `focus-out`, the nearest in the kit's
 *   closed set, while the old detail is still drawn, as React Fuse's uncontrolled alert closes with
 *   the Sheet or the pane it was in. It sends it even while `isPerformingAction` holds, as the React
 *   alert unmounts. A consumer that ignores it keeps the alert open in the new layout.
 *
 * **Decided differences from React Fuse**
 *
 * - No `onCancel`, because the consumer's model owns `open`. Cancel is the kit's close part, so the consumer reads it as a `RequestedClose`
 *   with `close-press`.
 * - No `isAutomaticallyCloseOnActionEnabled`, for the same reason. The action sends `onAction`, and the consumer's
 *   `update` sets `open` to `false` for it when the dialog should close.
 * - `isPerformingAction` is an option of `AlertDialog`, beside `locale`, where React Fuse has it on
 *   `AlertDialog.Content`. The hold drops the kit's `RequestedClose` events, which reach the
 *   consumer through the `onEmit` of the `AlertDialog` call, and `content` reads the same value.
 *   While it is set, the action is a pending Button and Cancel is disabled and stays focusable, as
 *   in React Fuse. Escape, Cancel and, on Android, the back gesture send nothing, so the dialog
 *   stays open until the consumer sets `open` to `false` or clears `isPerformingAction`. The kit's
 *   close part still hears a press on the disabled Cancel, which is why the hold sits on the events
 *   and not on the button.
 * - No `actionsRef`: the consumer closes the dialog by setting `open`.
 */
import * as Predicate from "effect/Predicate";
import type * as Html from "effect/ui/html/Html";
import { DialogEvents, AlertDialog as KitAlertDialog } from "effect/ui/kit";
import type { AlertDialogParts as KitAlertDialogParts } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { alertDialogVariants } from "@elmeragroup/fuse-core/components/alert-dialog/alert-dialog-variants";
import { alertDialogStrings } from "@elmeragroup/fuse-core/components/alert-dialog/intl/index";
import {
  dialogContentVariants,
  dialogVariants,
} from "@elmeragroup/fuse-core/components/dialog/dialog-variants";
import { Info } from "@elmeragroup/fuse-core/icons/phosphor/info";
import { WarningOctagon } from "@elmeragroup/fuse-core/icons/phosphor/warning-octagon";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { Button } from "./button";
import type { DialogSize } from "./dialog";
import { EnterRepeatGuard } from "./internal/enter-repeat-guard";
import { makeLocaleReader } from "./internal/locale-reader";
import { localizedLabel } from "./internal/overlay-close";
import {
  dismissedOverlay,
  excludedPortal,
  makeOverlayExclusionReader,
  OverlayDismissal,
} from "./internal/overlay-exclusion";
import { phosphorIcon } from "./internal/phosphor-icon";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const LocaleReader = makeLocaleReader("AlertDialog");

const OverlayExclusionReader = makeOverlayExclusionReader("AlertDialog");

const warningIcon = phosphorIcon(WarningOctagon);
const infoIcon = phosphorIcon(Info);

/** The kind of confirmation, which sets the action's style, the fallback icon and the first focus. */
export type AlertDialogVariant = "destructive" | "neutral";

/**
 * What `content` draws: the question, the answers and the popup around them.
 *
 * @template Msg - The message the dialog's view sends.
 */
export type AlertDialogContentOptions<Msg> = {
  /** The question the dialog asks, drawn as the title that names the popup. */
  readonly title: string;
  /**
   * The icon at the end of the title's first line. `WarningOctagon` for a `destructive` dialog and
   * `Info` for a `neutral` one when left out.
   */
  readonly icon?: View.Input<Msg> | undefined;
  /**
   * The kind of confirmation, `destructive` when left out. A `destructive` dialog opens with focus
   * on Cancel and draws a destructive action. A `neutral` one opens with focus on the action, or on
   * Cancel while `isActionDisabled` is set.
   */
  readonly variant?: AlertDialogVariant | undefined;
  /** The action button's label. */
  readonly actionLabel: string;
  /**
   * The message the action button sends. The dialog stays open, so the consumer's `update` sets
   * `open` to `false` once the action is done.
   */
  readonly onAction?: Msg | undefined;
  /**
   * Whether the action button is disabled. Cancel stays enabled, unless the dialog's
   * `isPerformingAction` is also set.
   */
  readonly isActionDisabled?: boolean | undefined;
  /** Cancel's text, which wins over every locale's. */
  readonly cancelLabel?: string | undefined;
  /** Classes for the popup, merged after its recipe, so a conflicting one wins. */
  readonly class?: string | undefined;
  /** The popup's maximum width, `md` when left out. */
  readonly size?: DialogSize | undefined;
  /** Whether the scrim blurs what it covers. `true` when left out. */
  readonly backdropBlur?: boolean | undefined;
};

/**
 * The parts a Fuse alert dialog gives its `view`: the kit alert dialog's state and parts, the
 * trigger drawn with Fuse's focus ring, and `content`, which draws the whole confirmation.
 *
 * @template Msg - The message the dialog's view sends.
 */
export type AlertDialogParts<Msg> = Omit<KitAlertDialogParts, "trigger"> & {
  /** The consumer's `h.button`, drawn as the trigger with Fuse's focus ring. */
  readonly trigger: <R = never>(element: TagBuilder<Msg, R, "button">) => TagBuilder<Msg, R, "button">;
  /**
   * The portal, the scrim and the popup with the title, the icon, `body` as the description, Cancel
   * and the action, or `undefined` while the dialog is closed.
   */
  readonly content: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: AlertDialogContentOptions<Msg>,
    ...body: C
  ) => TagBuilder<Msg, View.Requirements<C[number]>, "div"> | undefined;
};

type KitAlertDialogOptions<Msg, RV, RF> = Parameters<typeof KitAlertDialog<Msg, RV, RF>>[1];

type AlertDialogEmit<Msg> = KitAlertDialogOptions<Msg, never, never>["onEmit"];

/** The consumer's event handling with every `RequestedClose` dropped, for an action that runs. */
const holdingClose =
  <Msg>(onEmit: AlertDialogEmit<Msg>): AlertDialogEmit<Msg> =>
  (event: DialogEvents) => {
    if (onEmit === undefined) return undefined;
    if (Predicate.isFunction(onEmit)) return event._tag === "RequestedClose" ? undefined : onEmit(event);
    switch (event._tag) {
      case "RequestedClose":
        return undefined;
      case "RequestedOpen":
        return onEmit.RequestedOpen(event);
      case "Settled":
        return onEmit.Settled(event);
    }
  };

/**
 * Fuse's AlertDialog drawn on the kit's alert dialog. It returns the kit call's own result.
 *
 * @template Msg - The message the dialog's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, the locale Cancel is named in, and a `view` over the parts.
 * @returns The kit alert dialog.
 */
export const AlertDialog = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<KitAlertDialogOptions<Msg, RV, RF>, "view"> & {
    /** The locale Cancel is named in, over the nearest `LocaleProvider`'s. */
    readonly locale?: SupportedLocale | undefined;
    /**
     * Whether the action is running. The action button shows as pending, as Button's `pending`
     * does, and Cancel is disabled. Both stay focusable. While it is set, Escape, Cancel and, on
     * Android, the back gesture send no `RequestedClose`, so the dialog stays open. Setting `open`
     * to `false` still closes it. Clear it when the action settles, on failure as well as on
     * success, and Escape and Cancel close the dialog again.
     */
    readonly isPerformingAction?: boolean | undefined;
    readonly view: (parts: AlertDialogParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { locale, view, isPerformingAction, ...kit } = options;
  const performing = isPerformingAction ?? false;
  const slots = dialogVariants();
  return KitAlertDialog<Msg, RV, RF>(h, {
    ...kit,
    onEmit: performing ? holdingClose<Msg>(kit.onEmit) : kit.onEmit,
    // Inside a SkeletonReveal's ghost or leaving content the dialog draws no portal, as Dialog.
    view: (dialog) =>
      OverlayExclusionReader(h, {
        view: (scope) => {
          // An alert open where its content moves asks to close, even while its action runs, as a
          // React alert that unmounts with its old place closes. It asks through `OverlayDismissal`,
          // in the same loop as every other overlay in that content.
          const excluded = scope.excluded;
          return OverlayDismissal(h, {
            key: "alert-dialog-dismissal",
            props: { open: kit.props.open },
            onEmit: {
              Dismissed: () =>
                dismissedOverlay(kit.onEmit, DialogEvents.RequestedClose({ reason: "focus-out" })),
            },
            view: () =>
              EnterRepeatGuard(h, {
                view: (guard) => {
                  // The popup carries the guard, so a dialog composed from `portal` and `popup`
                  // ignores the held Enter too.
                  const popup: KitAlertDialogParts["popup"] = View.wrapPart(
                    dialog.popup,
                    <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> =>
                      guard.root(dialog.popup(element))
                  );
                  return view({
                    ...dialog,
                    popup,
                    portal: excluded ? excludedPortal : dialog.portal,
                    trigger: (element) =>
                      dialog.trigger(
                        styled(element.attrs({ "data-slot": "alert-dialog-trigger" }), selfFocusRingClass)
                      ),
                    content: (contentOptions, ...body) => {
                      if (excluded) return undefined;
                      const variant = contentOptions.variant ?? "destructive";
                      const isActionDisabled = contentOptions.isActionDisabled ?? false;
                      const alert = alertDialogVariants({ variant });
                      const focusesCancel = variant === "destructive" || isActionDisabled;
                      const cancel = localizedLabel(
                        h,
                        {
                          reader: LocaleReader,
                          key: "alert-dialog-cancel-label",
                          explicit: contentOptions.cancelLabel,
                          locale,
                          strings: alertDialogStrings,
                          name: "cancel",
                          // Cancel may hold focus, so a label that arrives later keeps the button.
                          keepReader: true,
                        },
                        (label) => {
                          const close = dialog.close(h.button.attr("data-dialog-action-type", "secondary"));
                          return Button(h, {
                            element: focusesCancel ? dialog.initialFocus(close) : close,
                            variant: "ghost",
                            size: "sm",
                            props: { disabled: performing, focusableWhenDisabled: performing },
                          }).children(label);
                        }
                      );
                      const actionElement = h.button.attr("data-dialog-action-type", "primary");
                      const action = Button(h, {
                        element: focusesCancel ? actionElement : dialog.initialFocus(actionElement),
                        variant: variant === "destructive" ? "destructive" : "default",
                        size: "sm",
                        pending: performing,
                        props: { disabled: isActionDisabled },
                        onPress: contentOptions.onAction,
                      }).children(contentOptions.actionLabel);
                      const icon =
                        contentOptions.icon ??
                        (variant === "destructive" ? warningIcon : infoIcon)(h, {
                          element: h.svg.class(alert.icon()),
                        });
                      return dialog.portal(h.div.attrs({ "data-slot": "dialog-portal" }))?.children(
                        dialog.backdrop(
                          styled(
                            h.div.attrs({ "data-slot": "dialog-overlay" }),
                            dialogVariants({ backdropBlur: contentOptions.backdropBlur ?? true }).overlay()
                          )
                        ),
                        popup(
                          styled(
                            h.div.attrs({ "data-slot": "dialog-content" }).class(contentOptions.class),
                            dialogContentVariants({ size: contentOptions.size ?? "md" })
                          )
                        ).children(
                          h.div
                            .attrs({ "data-slot": "dialog-header" })
                            .class(cn(slots.header(), alert.header()))
                            .children(
                              dialog
                                .title(styled(h.h2.attrs({ "data-slot": "dialog-title" }), slots.title()))
                                .class(alert.title())
                                .children(contentOptions.title),
                              h.div.class(alert.titleLine()).children(icon)
                            ),
                          dialog
                            .description(
                              styled(h.p.attrs({ "data-slot": "dialog-description" }), slots.description())
                            )
                            .children(...body),
                          h.div
                            .attrs({ "data-slot": "dialog-footer" })
                            .class(slots.footer())
                            .children(cancel, action)
                        )
                      );
                    },
                  });
                },
              }),
          });
        },
      }),
  });
};
